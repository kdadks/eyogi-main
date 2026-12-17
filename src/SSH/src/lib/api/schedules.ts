import { supabaseAdmin } from '../supabase'
import type { CourseSchedule, PublicScheduleEntry, TeacherAvailabilitySlot } from '../../types'
import { decryptField, decryptProfileFields } from '../encryption'
import {
  detectScheduleConflicts,
  generateBatchScheduleDates,
  isWithinTeacherAvailability,
} from '../scheduleConflictDetector'

// ============================================================================
// Course Schedules (Module 8)
// ============================================================================

export async function getCourseSchedules(filters?: {
  teacher_id?: string
  course_id?: string
  batch_id?: string
  status?: string
  from_date?: string
  to_date?: string
}): Promise<CourseSchedule[]> {
  let query = supabaseAdmin
    .from('course_schedules')
    .select(
      `
      *,
      course:courses(id, title, slug, delivery_method, gurukul_id, max_students),
      batch:batches(id, name, max_students, is_active, status, start_time, end_time),
      teacher:profiles!course_schedules_teacher_id_fkey(id, full_name, email)
    `,
    )
    .order('schedule_date', { ascending: true })
    .order('start_time', { ascending: true })

  if (filters?.teacher_id) query = query.eq('teacher_id', filters.teacher_id)
  if (filters?.course_id) query = query.eq('course_id', filters.course_id)
  if (filters?.batch_id) query = query.eq('batch_id', filters.batch_id)
  if (filters?.status) query = query.eq('status', filters.status)
  if (filters?.from_date) query = query.gte('schedule_date', filters.from_date)
  if (filters?.to_date) query = query.lte('schedule_date', filters.to_date)

  const { data, error } = await query
  if (error) {
    console.error('Error fetching course schedules:', error)
    return []
  }
  return ((data || []) as CourseSchedule[]).map((row) => ({
    ...row,
    teacher: row.teacher ? decryptProfileFields(row.teacher as Record<string, unknown>) as CourseSchedule['teacher'] : row.teacher,
  }))
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function resolveTeacherDisplayName(rawName?: string | null): string | null {
  if (!rawName) return null
  const decrypted = decryptField(rawName) || rawName
  const trimmed = decrypted.trim()
  if (!trimmed || UUID_REGEX.test(trimmed)) return null
  return trimmed
}

export async function getPublicLiveSchedule(): Promise<PublicScheduleEntry[]> {
  const [{ data, error }, { data: activeBatches }] = await Promise.all([
    supabaseAdmin
      .from('public_course_schedule_view')
      .select('*')
      .order('schedule_date', { ascending: true })
      .order('start_time', { ascending: true }),
    supabaseAdmin
      .from('batches')
      .select('id, end_date')
      .eq('is_active', true)
      .in('status', ['active', 'in_progress']),
  ])

  const activeBatchIds = activeBatches ? new Set(activeBatches.map((b) => b.id)) : null
  const batchEndDateMap = new Map<string, string | null>()
  activeBatches?.forEach((b) => {
    batchEndDateMap.set(b.id, (b as { id: string; end_date?: string | null }).end_date ?? null)
  })

  if (!error && data) {
    return (data as PublicScheduleEntry[])
      .filter((entry) => !activeBatchIds || activeBatchIds.has(entry.batch_id))
      .map((entry) => ({
        ...entry,
        batch_end_date: batchEndDateMap.get(entry.batch_id) ?? entry.batch_end_date ?? null,
        teacher_name: resolveTeacherDisplayName(entry.teacher_name),
      }))
  }

  // Graceful fallback if view is not yet migrated or empty: derive from course_schedules
  const schedules = await getCourseSchedules({ status: 'Scheduled' })
  return schedules
    .filter(
      (s) =>
        s.batch?.is_active === true &&
        (s.batch?.status === 'in_progress' || s.batch?.status === 'active'),
    )
    .map((s) => {
      const maxStudents = s.batch?.max_students ?? s.course?.max_students ?? 20
      return {
        schedule_id: s.id,
        course_id: s.course_id,
        course_title: s.course?.title || 'Course Session',
        course_slug: s.course?.slug || null,
        delivery_method: s.course?.delivery_method || null,
        gurukul_id: s.course?.gurukul_id || null,
        gurukul_name: null,
        batch_id: s.batch_id,
        batch_name: s.batch?.name || 'Active Batch',
        max_students: maxStudents,
        enrolled_count: 0,
        available_seats: maxStudents,
        teacher_id: s.teacher_id,
        teacher_name: resolveTeacherDisplayName(s.teacher?.full_name),
        schedule_date: s.schedule_date,
        start_time: s.start_time,
        end_time: s.end_time,
        duration_minutes: s.duration_minutes ?? null,
        status: s.status,
        room_or_zoom_link: s.room_or_zoom_link ?? null,
      }
    })
}

export async function createCourseSchedule(
  payload: {
    course_id: string
    batch_id: string
    teacher_id: string
    schedule_date: string
    start_time: string
    end_time: string
    status?: 'Scheduled' | 'Completed' | 'Cancelled'
    room_or_zoom_link?: string | null
    notes?: string | null
  },
  options?: { allowOutsideAvailabilityOverride?: boolean },
): Promise<{ data?: CourseSchedule; error?: string; warning?: string }> {
  const [existing, availability] = await Promise.all([
    getCourseSchedules({ teacher_id: payload.teacher_id, from_date: payload.schedule_date, to_date: payload.schedule_date }),
    getTeacherAvailability({ teacher_id: payload.teacher_id }),
  ])

  const conflicts = detectScheduleConflicts(payload, existing)
  if (conflicts.length > 0) {
    return {
      error: `Scheduling conflict: teacher already has a session on ${payload.schedule_date} (${conflicts[0].start_time}-${conflicts[0].end_time}).`,
    }
  }

  let warning: string | undefined
  if (availability.length > 0) {
    const availCheck = isWithinTeacherAvailability(payload, availability)
    if (!availCheck.available) {
      if (!options?.allowOutsideAvailabilityOverride) {
        return { error: availCheck.reason || 'Outside teacher availability.' }
      }
      warning = availCheck.reason
    }
  }

  const { data, error } = await supabaseAdmin
    .from('course_schedules')
    .insert({
      ...payload,
      status: payload.status || 'Scheduled',
    })
    .select('*')
    .single()

  if (error) {
    return { error: error.message }
  }
  return { data: data as CourseSchedule, warning }
}

export async function updateCourseSchedule(
  id: string,
  updates: Partial<{
    course_id: string
    batch_id: string
    teacher_id: string
    schedule_date: string
    start_time: string
    end_time: string
    status: 'Scheduled' | 'Completed' | 'Cancelled'
    room_or_zoom_link: string | null
    notes: string | null
  }>,
): Promise<{ data?: CourseSchedule; error?: string }> {
  if (updates.teacher_id && updates.schedule_date && updates.start_time && updates.end_time) {
    const existing = await getCourseSchedules({
      teacher_id: updates.teacher_id,
      from_date: updates.schedule_date,
      to_date: updates.schedule_date,
    })
    const conflicts = detectScheduleConflicts(
      {
        id,
        teacher_id: updates.teacher_id,
        schedule_date: updates.schedule_date,
        start_time: updates.start_time,
        end_time: updates.end_time,
      },
      existing,
    )
    if (conflicts.length > 0) {
      return {
        error: `Scheduling conflict with session ${conflicts[0].start_time}-${conflicts[0].end_time}.`,
      }
    }
  }

  const { data, error } = await supabaseAdmin
    .from('course_schedules')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('*')
    .single()

  if (error) return { error: error.message }
  return { data: data as CourseSchedule }
}

export async function deleteCourseSchedule(id: string): Promise<{ error?: string }> {
  const { error } = await supabaseAdmin.from('course_schedules').delete().eq('id', id)
  return error ? { error: error.message } : {}
}

export async function autoGenerateBatchSchedules(params: {
  course_id: string
  batch_id: string
  teacher_id: string
  start_date: string
  end_date: string
  days_of_week: number[]
  start_time: string
  end_time: string
  room_or_zoom_link?: string | null
}): Promise<{ createdCount: number; skippedConflicts: number; error?: string }> {
  const dates = generateBatchScheduleDates(
    params.start_date,
    params.end_date,
    params.days_of_week,
    params.start_time,
    params.end_time,
  )
  if (dates.length === 0) {
    return { createdCount: 0, skippedConflicts: 0, error: 'No matching dates in range.' }
  }

  const existing = await getCourseSchedules({
    teacher_id: params.teacher_id,
    from_date: params.start_date,
    to_date: params.end_date,
  })

  const toInsert: Array<{
    course_id: string
    batch_id: string
    teacher_id: string
    schedule_date: string
    start_time: string
    end_time: string
    status: 'Scheduled'
    room_or_zoom_link?: string | null
  }> = []
  let skippedConflicts = 0

  for (const slot of dates) {
    const conflicts = detectScheduleConflicts(
      {
        teacher_id: params.teacher_id,
        schedule_date: slot.schedule_date,
        start_time: slot.start_time,
        end_time: slot.end_time,
      },
      existing,
    )
    if (conflicts.length > 0) {
      skippedConflicts++
    } else {
      toInsert.push({
        course_id: params.course_id,
        batch_id: params.batch_id,
        teacher_id: params.teacher_id,
        schedule_date: slot.schedule_date,
        start_time: slot.start_time,
        end_time: slot.end_time,
        status: 'Scheduled',
        room_or_zoom_link: params.room_or_zoom_link ?? null,
      })
    }
  }

  if (toInsert.length === 0) {
    return { createdCount: 0, skippedConflicts }
  }

  const { error } = await supabaseAdmin.from('course_schedules').insert(toInsert)
  if (error) {
    return { createdCount: 0, skippedConflicts, error: error.message }
  }
  return { createdCount: toInsert.length, skippedConflicts }
}

// ============================================================================
// Teacher Availability (Module 9)
// ============================================================================

export async function getTeacherAvailability(filters?: {
  teacher_id?: string
  is_available?: boolean
}): Promise<TeacherAvailabilitySlot[]> {
  let query = supabaseAdmin
    .from('teacher_availability')
    .select(
      `
      *,
      teacher:profiles!teacher_availability_teacher_id_fkey(id, full_name, email, teacher_code)
    `,
    )
    .order('is_recurring', { ascending: false })
    .order('day_of_week', { ascending: true })
    .order('specific_date', { ascending: true })
    .order('start_time', { ascending: true })

  if (filters?.teacher_id) query = query.eq('teacher_id', filters.teacher_id)
  if (filters?.is_available !== undefined) query = query.eq('is_available', filters.is_available)

  const { data, error } = await query
  if (error) {
    console.error('Error fetching teacher availability:', error)
    return []
  }

  const rows = (data || []) as TeacherAvailabilitySlot[]
  const missingTeacherIds = Array.from(
    new Set(rows.filter((r) => !r.teacher && r.teacher_id).map((r) => r.teacher_id)),
  )
  const fallbackTeacherMap = new Map<
    string,
    { id: string; full_name?: string | null; email?: string | null; teacher_code?: string | null }
  >()
  if (missingTeacherIds.length > 0) {
    const { data: profilesData } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name, email, teacher_code')
      .in('id', missingTeacherIds)
    ;(profilesData || []).forEach((p) => {
      const dec = decryptProfileFields(p as Record<string, unknown>) as {
        id: string
        full_name?: string | null
        email?: string | null
        teacher_code?: string | null
      }
      fallbackTeacherMap.set(dec.id, dec)
    })
  }

  return rows.map((row) => ({
    ...row,
    teacher: row.teacher
      ? (decryptProfileFields(row.teacher as Record<string, unknown>) as TeacherAvailabilitySlot['teacher'])
      : fallbackTeacherMap.get(row.teacher_id),
  }))
}

export async function createTeacherAvailability(payload: {
  teacher_id: string
  day_of_week?: number | null
  specific_date?: string | null
  start_time: string
  end_time: string
  is_recurring: boolean
  effective_start?: string
  effective_end?: string | null
  is_available: boolean
  notes?: string | null
}): Promise<{ data?: TeacherAvailabilitySlot; conflictingSchedules?: CourseSchedule[]; error?: string }> {
  const { data, error } = await supabaseAdmin
    .from('teacher_availability')
    .insert({
      ...payload,
      effective_start: payload.effective_start || new Date().toISOString().slice(0, 10),
    })
    .select('*')
    .single()

  if (error) {
    return { error: error.message }
  }

  // If teacher marked a specific date unavailable, check for existing future sessions in conflict
  let conflictingSchedules: CourseSchedule[] = []
  if (!payload.is_available && payload.specific_date) {
    const existing = await getCourseSchedules({
      teacher_id: payload.teacher_id,
      from_date: payload.specific_date,
      to_date: payload.specific_date,
    })
    conflictingSchedules = detectScheduleConflicts(
      {
        teacher_id: payload.teacher_id,
        schedule_date: payload.specific_date,
        start_time: payload.start_time,
        end_time: payload.end_time,
      },
      existing,
    )
  }

  return { data: data as TeacherAvailabilitySlot, conflictingSchedules }
}

export async function updateTeacherAvailability(
  id: string,
  updates: Partial<{
    day_of_week: number | null
    specific_date: string | null
    start_time: string
    end_time: string
    is_recurring: boolean
    effective_start: string
    effective_end: string | null
    is_available: boolean
    notes: string | null
  }>,
): Promise<{ data?: TeacherAvailabilitySlot; conflictingSchedules?: CourseSchedule[]; error?: string }> {
  const { data, error } = await supabaseAdmin
    .from('teacher_availability')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select(
      `
      *,
      teacher:profiles!teacher_availability_teacher_id_fkey(id, full_name, email, teacher_code)
    `,
    )
    .single()

  if (error) {
    return { error: error.message }
  }

  let conflictingSchedules: CourseSchedule[] = []
  const rawUpdated = data as TeacherAvailabilitySlot
  const updated: TeacherAvailabilitySlot = {
    ...rawUpdated,
    teacher: rawUpdated.teacher
      ? (decryptProfileFields(rawUpdated.teacher as Record<string, unknown>) as TeacherAvailabilitySlot['teacher'])
      : rawUpdated.teacher,
  }
  if (updated.is_available === false && updated.specific_date && updated.teacher_id) {
    const existing = await getCourseSchedules({
      teacher_id: updated.teacher_id,
      from_date: updated.specific_date,
      to_date: updated.specific_date,
    })
    conflictingSchedules = detectScheduleConflicts(
      {
        teacher_id: updated.teacher_id,
        schedule_date: updated.specific_date,
        start_time: updated.start_time,
        end_time: updated.end_time,
      },
      existing,
    )
  }

  return { data: updated, conflictingSchedules }
}

export async function deleteTeacherAvailability(id: string): Promise<{ error?: string }> {
  const { error } = await supabaseAdmin.from('teacher_availability').delete().eq('id', id)
  return error ? { error: error.message } : {}
}
