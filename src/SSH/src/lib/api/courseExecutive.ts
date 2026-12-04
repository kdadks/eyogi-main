import { supabaseAdmin } from '../supabase'
import { decryptProfileFields } from '../encryption'
import type {
  BatchStudentSummary,
  CourseBatchBreakdown,
  EnterpriseCourseSummary,
} from '../../types/finance'

function computeAge(ageValue: unknown, dobValue: unknown): number | null {
  if (typeof ageValue === 'number' && !Number.isNaN(ageValue) && ageValue > 0) {
    return ageValue
  }
  if (typeof dobValue === 'string' && dobValue.trim()) {
    const dob = new Date(dobValue)
    if (!Number.isNaN(dob.getTime())) {
      const years = Math.floor((Date.now() - dob.getTime()) / 31557600000)
      return years >= 0 && years < 120 ? years : null
    }
  }
  return null
}

function formatLocation(profile: Record<string, unknown> | null | undefined): string {
  if (!profile) return '—'
  const parts = [profile.city, profile.state, profile.country]
    .map((v) => (typeof v === 'string' ? v.trim() : ''))
    .filter(Boolean)
  return parts.length > 0 ? parts.join(', ') : '—'
}

export async function getEnterpriseCourseSummaries(): Promise<EnterpriseCourseSummary[]> {
  const [
    coursesRes,
    gurukulsRes,
    batchesRes,
    batchCoursesRes,
    batchStudentsRes,
    enrollmentsRes,
    schedulesRes,
    attendanceRes,
  ] = await Promise.all([
    supabaseAdmin
      .from('courses')
      .select('id, course_number, title, level, delivery_method, is_active, gurukul_id')
      .order('title', { ascending: true }),
    supabaseAdmin.from('gurukuls').select('id, name'),
    supabaseAdmin
      .from('batches')
      .select('id, name, status, start_date, end_date, max_students, is_active'),
    supabaseAdmin.from('batch_courses').select('batch_id, course_id, is_active'),
    supabaseAdmin
      .from('batch_students')
      .select(
        `
        batch_id,
        student_id,
        is_active,
        student:profiles!batch_students_student_id_fkey(
          id,
          full_name,
          age,
          date_of_birth,
          city,
          state,
          country
        )
      `,
      ),
    supabaseAdmin.from('enrollments').select('id, course_id, status'),
    supabaseAdmin
      .from('course_schedules')
      .select('id, course_id, batch_id, status, schedule_date'),
    supabaseAdmin.from('attendance_records').select('id, batch_id, student_id, status, class_date'),
  ])

  const courses = coursesRes.data || []
  const gurukulMap = new Map<string, string>(
    (gurukulsRes.data || []).map((g) => [String(g.id), String(g.name || 'General')]),
  )
  const batches = batchesRes.data || []
  const batchById = new Map(batches.map((b) => [String(b.id), b]))
  const batchCourses = batchCoursesRes.data || []
  const enrollments = enrollmentsRes.data || []
  const schedules = schedulesRes.data || []
  const attendanceRecords = attendanceRes.data || []

  const todayIso = new Date().toISOString().slice(0, 10)

  // Group active students by batch_id with decrypted profile details
  const studentsByBatch = new Map<string, Array<{ student_id: string; profile: Record<string, unknown> | null }>>()
  for (const bs of batchStudentsRes.data || []) {
    if (bs.is_active === false) continue
    const bid = String(bs.batch_id)
    const rawProfile = Array.isArray(bs.student) ? bs.student[0] : bs.student
    const decrypted = rawProfile ? decryptProfileFields(rawProfile as Record<string, unknown>) : null
    if (!studentsByBatch.has(bid)) studentsByBatch.set(bid, [])
    studentsByBatch.get(bid)!.push({
      student_id: String(bs.student_id),
      profile: decrypted,
    })
  }

  // Map course_id -> Set<batch_id> from batch_courses (and fallback from course_schedules)
  const batchIdsByCourse = new Map<string, Set<string>>()
  for (const bc of batchCourses) {
    if (bc.is_active === false) continue
    const cid = String(bc.course_id)
    const bid = String(bc.batch_id)
    if (!batchIdsByCourse.has(cid)) batchIdsByCourse.set(cid, new Set())
    batchIdsByCourse.get(cid)!.add(bid)
  }
  for (const s of schedules) {
    if (!s.course_id || !s.batch_id) continue
    const cid = String(s.course_id)
    const bid = String(s.batch_id)
    if (!batchIdsByCourse.has(cid)) batchIdsByCourse.set(cid, new Set())
    batchIdsByCourse.get(cid)!.add(bid)
  }

  return courses.map((course) => {
    const cid = String(course.id)
    const courseBatchIdSet = batchIdsByCourse.get(cid) || new Set<string>()
    const courseBatches = Array.from(courseBatchIdSet)
      .map((bid) => batchById.get(bid))
      .filter((b): b is NonNullable<typeof b> => Boolean(b))

    const courseEnrollments = enrollments.filter((e) => String(e.course_id) === cid)
    const courseSchedules = schedules.filter((s) => String(s.course_id) === cid)

    const batchBreakdowns: CourseBatchBreakdown[] = courseBatches.map((b) => {
      const bid = String(b.id)
      const bSchedules = courseSchedules.filter((s) => String(s.batch_id) === bid)
      const bAttendance = attendanceRecords.filter((a) => String(a.batch_id) === bid)
      const presentCount = bAttendance.filter(
        (a) => a.status === 'present' || a.status === 'late',
      ).length
      const markedCount = bAttendance.length
      const batchStudentRows = studentsByBatch.get(bid) || []

      const studentSummaries: BatchStudentSummary[] = batchStudentRows.map(({ student_id, profile }) => {
        const sAtt = bAttendance.filter((a) => String(a.student_id) === student_id)
        const sPresent = sAtt.filter((a) => a.status === 'present' || a.status === 'late').length
        const sMarked = sAtt.length
        return {
          student_id,
          full_name: String(profile?.full_name || 'Student'),
          age: computeAge(profile?.age, profile?.date_of_birth),
          location: formatLocation(profile),
          attendance_marked: sMarked,
          attendance_present: sPresent,
          attendance_rate: sMarked > 0 ? Math.round((sPresent / sMarked) * 100) : 0,
        }
      })

      // Count completed classes from Completed status, past non-cancelled sessions, or attendance dates
      const completedScheduleCount = bSchedules.filter(
        (s) =>
          s.status === 'Completed' ||
          (s.status !== 'Cancelled' && Boolean(s.schedule_date) && s.schedule_date < todayIso),
      ).length
      const distinctAttendanceDates = new Set(
        bAttendance.map((a) => a.class_date).filter(Boolean),
      ).size
      const classesCompleted = Math.max(completedScheduleCount, distinctAttendanceDates)

      return {
        batch_id: bid,
        batch_name: String(b.name || 'Unnamed Batch'),
        status: String(b.status || 'inactive'),
        start_date: b.start_date || null,
        end_date: b.end_date || null,
        enrolled_count: batchStudentRows.length,
        max_students: Number(b.max_students || 0),
        classes_total: Math.max(bSchedules.length, classesCompleted),
        classes_completed: classesCompleted,
        attendance_marked: markedCount,
        attendance_present: presentCount,
        attendance_rate: markedCount > 0 ? Math.round((presentCount / markedCount) * 100) : 0,
        students: studentSummaries,
      }
    })

    const totalBatches = courseBatches.length
    const activeBatches = courseBatches.filter(
      (b) => b.is_active && (b.status === 'active' || b.status === 'in_progress'),
    ).length
    const totalEnrollments = courseEnrollments.length
    const approvedEnrollments = courseEnrollments.filter(
      (e) => e.status === 'approved' || e.status === 'completed',
    ).length
    const totalCapacity = courseBatches.reduce((sum, b) => sum + Number(b.max_students || 0), 0)
    const totalClasses = Math.max(
      courseSchedules.length,
      batchBreakdowns.reduce((sum, b) => sum + b.classes_total, 0),
    )
    const completedClasses = Math.max(
      courseSchedules.filter(
        (s) =>
          s.status === 'Completed' ||
          (s.status !== 'Cancelled' && Boolean(s.schedule_date) && s.schedule_date < todayIso),
      ).length,
      batchBreakdowns.reduce((sum, b) => sum + b.classes_completed, 0),
    )
    const upcomingClasses = Math.max(0, totalClasses - completedClasses)

    const courseAttendance = attendanceRecords.filter((a) =>
      courseBatchIdSet.has(String(a.batch_id)),
    )
    const attendanceSessionsMarked = courseAttendance.length
    const attendancePresentCount = courseAttendance.filter(
      (a) => a.status === 'present' || a.status === 'late',
    ).length
    const attendanceAbsentCount = courseAttendance.filter((a) => a.status === 'absent').length
    const attendanceRate =
      attendanceSessionsMarked > 0
        ? Math.round((attendancePresentCount / attendanceSessionsMarked) * 100)
        : 0

    return {
      course_id: cid,
      course_number: String(course.course_number || ''),
      title: String(course.title || 'Untitled Course'),
      level: String(course.level || 'basic'),
      delivery_method: String(course.delivery_method || 'remote'),
      is_active: Boolean(course.is_active),
      gurukul_name: gurukulMap.get(String(course.gurukul_id)) || 'General',
      total_batches: totalBatches,
      active_batches: activeBatches,
      total_enrollments: totalEnrollments,
      approved_enrollments: approvedEnrollments,
      total_capacity: totalCapacity,
      capacity_utilization:
        totalCapacity > 0
          ? Math.min(100, Math.round((approvedEnrollments / totalCapacity) * 100))
          : 0,
      total_classes: totalClasses,
      completed_classes: completedClasses,
      upcoming_classes: upcomingClasses,
      attendance_sessions_marked: attendanceSessionsMarked,
      attendance_present_count: attendancePresentCount,
      attendance_absent_count: attendanceAbsentCount,
      attendance_rate: attendanceRate,
      batches: batchBreakdowns,
    }
  })
}
