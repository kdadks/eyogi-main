import React, { useEffect, useMemo, useState, useCallback } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  CalendarDaysIcon,
  PlusIcon,
  SparklesIcon,
  TrashIcon,
  XMarkIcon,
  ArrowPathIcon,
} from '@heroicons/react/24/outline'
import toast from 'react-hot-toast'
import type { Batch, Course, CourseSchedule, User } from '../../types'
import {
  autoGenerateBatchSchedules,
  createCourseSchedule,
  deleteCourseSchedule,
  getCourseSchedules,
  updateCourseSchedule,
} from '../../lib/api/schedules'
import { getCourses } from '../../lib/api/courses'
import { getBatches } from '../../lib/api/batches'
import { getAllTeachers } from '../../lib/api/users'
import MasterCalendarView, { type CalendarGranularity } from '../schedule/MasterCalendarView'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/Card'
import { Button } from '../ui/Button'

type BatchWithCourse = Batch & {
  course?: Course | null
}

export const ScheduleManagement: React.FC = () => {
  const { scheduleId } = useParams<{ scheduleId?: string }>()
  const navigate = useNavigate()
  const [schedules, setSchedules] = useState<CourseSchedule[]>([])
  const [courses, setCourses] = useState<Course[]>([])
  const [batches, setBatches] = useState<BatchWithCourse[]>([])
  const [teachers, setTeachers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [calendarView, setCalendarView] = useState<CalendarGranularity>('week')

  // Manual session creation
  const [courseId, setCourseId] = useState('')
  const [batchId, setBatchId] = useState('')
  const [teacherId, setTeacherId] = useState('')
  const [scheduleDate, setScheduleDate] = useState('')
  const [startTime, setStartTime] = useState('17:00')
  const [endTime, setEndTime] = useState('18:30')
  const [roomLink, setRoomLink] = useState('')
  const [allowOverride, setAllowOverride] = useState(false)

  // Auto-generate active batch form
  const [genEndDate, setGenEndDate] = useState('')
  const [genDays, setGenDays] = useState<number[]>([6]) // Saturday default

  // Selected session edit state
  const [editDate, setEditDate] = useState('')
  const [editStartTime, setEditStartTime] = useState('')
  const [editEndTime, setEditEndTime] = useState('')

  const loadAll = useCallback(async () => {
    setLoading(true)
    const [schedList, courseRes, allBatches, teacherList] = await Promise.all([
      getCourseSchedules(),
      getCourses(),
      getBatches(),
      getAllTeachers(),
    ])
    // Include active AND in_progress batches from /ssh-app/admin/batches
    const activeOrInProgress = (allBatches as BatchWithCourse[]).filter(
      (b) => b.is_active || b.status === 'active' || b.status === 'in_progress',
    )
    setSchedules(schedList)
    setCourses(courseRes.courses || [])
    setBatches(activeOrInProgress)
    setTeachers(teacherList)
    setLoading(false)
  }, [])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  // Synthesize preview calendar entries for active / in_progress batches that have no saved course_schedules yet
  const calendarSchedules = useMemo(() => {
    const savedBatchIds = new Set(schedules.map((s) => s.batch_id))
    const previews: CourseSchedule[] = []

    batches.forEach((b) => {
      if (savedBatchIds.has(b.id)) return
      const resolvedCourseId = b.course?.id || b.course_id
      const resolvedTeacherId = b.teacher_id
      if (!resolvedCourseId || !resolvedTeacherId) return
      const fallbackDate = b.start_date
        ? b.start_date.slice(0, 10)
        : new Date().toISOString().slice(0, 10)

      previews.push({
        id: `preview-${b.id}`,
        course_id: resolvedCourseId,
        batch_id: b.id,
        teacher_id: resolvedTeacherId,
        schedule_date: fallbackDate,
        start_time: b.start_time || '17:00:00',
        end_time: b.end_time || '18:30:00',
        status: 'Scheduled',
        notes: `Derived from ${b.status} batch (${b.name}). Click Sync to persist weekly sessions.`,
        created_at: b.created_at,
        updated_at: b.updated_at,
        course: b.course
          ? {
              id: b.course.id,
              title: `${b.course.title} [${b.status}]`,
              slug: b.course.slug,
              delivery_method: b.course.delivery_method,
              gurukul_id: b.course.gurukul_id,
              max_students: b.course.max_students,
            }
          : { id: resolvedCourseId, title: `${b.name} [${b.status}]` },
        batch: {
          id: b.id,
          name: b.name,
          max_students: b.max_students ?? undefined,
          is_active: b.is_active,
          status: b.status,
        },
        teacher: b.teacher
          ? { id: b.teacher.id, full_name: b.teacher.full_name, email: b.teacher.email }
          : undefined,
      })
    })

    return [...schedules, ...previews]
  }, [schedules, batches])

  const selectedSchedule = scheduleId
    ? calendarSchedules.find((s) => s.id === scheduleId) || null
    : null

  useEffect(() => {
    if (selectedSchedule) {
      setEditDate(selectedSchedule.schedule_date)
      setEditStartTime(selectedSchedule.start_time.slice(0, 5))
      setEditEndTime(selectedSchedule.end_time.slice(0, 5))
    }
  }, [selectedSchedule])

  const handleBatchSelect = (selectedBatchId: string) => {
    setBatchId(selectedBatchId)
    const found = batches.find((b) => b.id === selectedBatchId)
    if (found) {
      if (found.course?.id || found.course_id) {
        setCourseId(found.course?.id || found.course_id || '')
      }
      if (found.teacher_id) {
        setTeacherId(found.teacher_id)
      }
      if (found.start_date) {
        const isoStart = found.start_date.slice(0, 10)
        setScheduleDate(isoStart)
        const startDay = new Date(`${isoStart}T00:00:00`).getDay()
        setGenDays([startDay])
      }
      if (found.end_date) {
        setGenEndDate(found.end_date.slice(0, 10))
      }
      if (found.start_time) {
        setStartTime(found.start_time.slice(0, 5))
      }
      if (found.end_time) {
        setEndTime(found.end_time.slice(0, 5))
      }
    }
  }

  const handleRescheduleSession = async (
    session: CourseSchedule,
    next: { schedule_date: string; start_time?: string; end_time?: string },
  ) => {
    const nextStart = next.start_time || session.start_time
    const nextEnd = next.end_time || session.end_time
    const res = await updateCourseSchedule(session.id, {
      teacher_id: session.teacher_id,
      schedule_date: next.schedule_date,
      start_time: nextStart,
      end_time: nextEnd,
    })
    if (res.error) {
      toast.error(res.error)
      return
    }
    toast.success(
      `Session moved to ${next.schedule_date} (${nextStart.slice(0, 5)}–${nextEnd.slice(0, 5)})`,
    )
    await loadAll()
  }

  const handleSaveSelectedSession = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedSchedule || selectedSchedule.id.startsWith('preview-')) return
    if (!editDate || !editStartTime || !editEndTime) {
      toast.error('Date, start time, and end time are required.')
      return
    }
    if (editEndTime <= editStartTime) {
      toast.error('End time must be after start time.')
      return
    }
    setSubmitting(true)
    const res = await updateCourseSchedule(selectedSchedule.id, {
      teacher_id: selectedSchedule.teacher_id,
      schedule_date: editDate,
      start_time: `${editStartTime}:00`,
      end_time: `${editEndTime}:00`,
    })
    setSubmitting(false)
    if (res.error) {
      toast.error(res.error)
      return
    }
    toast.success('Session schedule updated')
    navigate('/admin/schedule')
    await loadAll()
  }

  const handleSyncAllBatches = async () => {
    const unsynced = batches.filter(
      (b) => !schedules.some((s) => s.batch_id === b.id) && (b.course?.id || b.course_id) && b.teacher_id,
    )
    if (unsynced.length === 0) {
      toast('All active and in-progress batches with course & teacher are already synced.')
      return
    }
    setSubmitting(true)
    let totalCreated = 0
    for (const batch of unsynced) {
      const resolvedCourseId = batch.course?.id || batch.course_id
      if (!resolvedCourseId || !batch.teacher_id) continue
      const start = batch.start_date
        ? batch.start_date.slice(0, 10)
        : new Date().toISOString().slice(0, 10)
      const end = batch.end_date
        ? batch.end_date.slice(0, 10)
        : new Date(new Date(start).getTime() + 28 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
      const startDay = new Date(`${start}T00:00:00`).getDay()
      const batchStartTime = batch.start_time ? batch.start_time.slice(0, 5) : startTime
      const batchEndTime = batch.end_time ? batch.end_time.slice(0, 5) : endTime
      const res = await autoGenerateBatchSchedules({
        course_id: resolvedCourseId,
        batch_id: batch.id,
        teacher_id: batch.teacher_id,
        start_date: start,
        end_date: end,
        days_of_week: [startDay],
        start_time: batchStartTime,
        end_time: batchEndTime,
      })
      totalCreated += res.createdCount
    }
    setSubmitting(false)
    toast.success(`Synced ${unsynced.length} batch(es): ${totalCreated} sessions created`)
    await loadAll()
  }

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!courseId || !batchId || !teacherId || !scheduleDate) {
      toast.error('Please select course, active/in-progress batch, teacher, and date.')
      return
    }
    setSubmitting(true)
    const res = await createCourseSchedule(
      {
        course_id: courseId,
        batch_id: batchId,
        teacher_id: teacherId,
        schedule_date: scheduleDate,
        start_time: startTime,
        end_time: endTime,
        room_or_zoom_link: roomLink || null,
      },
      { allowOutsideAvailabilityOverride: allowOverride },
    )
    setSubmitting(false)

    if (res.error) {
      toast.error(res.error)
      return
    }
    if (res.warning) {
      toast(res.warning)
    }
    toast.success('Course session scheduled')
    await loadAll()
  }

  const handleAutoGenerate = async () => {
    if (!courseId || !batchId || !teacherId || !scheduleDate || !genEndDate) {
      toast.error('Select course, batch, teacher, start date, and end date to auto-generate.')
      return
    }
    setSubmitting(true)
    const res = await autoGenerateBatchSchedules({
      course_id: courseId,
      batch_id: batchId,
      teacher_id: teacherId,
      start_date: scheduleDate,
      end_date: genEndDate,
      days_of_week: genDays,
      start_time: startTime,
      end_time: endTime,
      room_or_zoom_link: roomLink || null,
    })
    setSubmitting(false)

    if (res.error) {
      toast.error(res.error)
      return
    }
    toast.success(
      `Generated ${res.createdCount} sessions (${res.skippedConflicts} conflicts skipped)`,
    )
    await loadAll()
  }

  const handleDelete = async (id: string) => {
    if (id.startsWith('preview-')) {
      navigate('/admin/schedule')
      return
    }
    const res = await deleteCourseSchedule(id)
    if (res.error) {
      toast.error(res.error)
      return
    }
    toast.success('Session removed')
    navigate('/admin/schedule')
    await loadAll()
  }

  const toggleDay = (d: number) => {
    setGenDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]))
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <CalendarDaysIcon className="h-5 w-5 text-orange-500" />
                Create or Auto-Generate Course Sessions
              </CardTitle>
              <CardDescription>
                Select an active or in-progress batch to auto-fill its course, teacher, and date range.
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={submitting || batches.length === 0}
              onClick={handleSyncAllBatches}
              className="flex items-center gap-1.5 shrink-0"
            >
              <ArrowPathIcon className="h-4 w-4" />
              Sync Unscheduled Batches ({batches.length})
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateSession} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <select
                value={batchId}
                onChange={(e) => handleBatchSelect(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
                required
              >
                <option value="">Select Active / In-Progress Batch...</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.status})
                  </option>
                ))}
              </select>

              <select
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
                required
              >
                <option value="">Select Course...</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>

              <select
                value={teacherId}
                onChange={(e) => setTeacherId(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
                required
              >
                <option value="">Select Teacher...</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.full_name || t.email}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
              <input
                type="date"
                aria-label="Start date"
                value={scheduleDate}
                onChange={(e) => setScheduleDate(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                required
              />
              <input
                type="time"
                aria-label="Start time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                required
              />
              <input
                type="time"
                aria-label="End time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                required
              />
              <input
                type="text"
                placeholder="Room or Zoom Link"
                value={roomLink}
                onChange={(e) => setRoomLink(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
              <Button type="submit" disabled={submitting} className="flex items-center justify-center gap-1.5">
                <PlusIcon className="h-4 w-4" />
                {submitting ? 'Saving...' : 'Schedule Session'}
              </Button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-gray-100">
              <label className="inline-flex items-center gap-2 text-xs text-gray-600">
                <input
                  type="checkbox"
                  checked={allowOverride}
                  onChange={(e) => setAllowOverride(e.target.checked)}
                />
                Authorized Admin override if outside teacher availability
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-gray-600">Auto-Generate Until:</span>
                <input
                  type="date"
                  aria-label="Auto-generate end date"
                  value={genEndDate}
                  onChange={(e) => setGenEndDate(e.target.value)}
                  className="px-2 py-1 border border-gray-300 rounded text-xs"
                />
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, idx) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleDay(idx)}
                    className={`px-2 py-1 rounded text-xs ${
                      genDays.includes(idx)
                        ? 'bg-orange-500 text-white'
                        : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {d}
                  </button>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAutoGenerate}
                  disabled={submitting}
                  className="flex items-center gap-1"
                >
                  <SparklesIcon className="h-4 w-4 text-orange-500" />
                  Auto-Generate Batch
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {loading && schedules.length === 0 && batches.length === 0 ? (
        <div className="text-center py-8 text-gray-500">Loading master calendar...</div>
      ) : (
        <MasterCalendarView
          schedules={calendarSchedules}
          view={calendarView}
          onViewChange={setCalendarView}
          onSelectSchedule={(s) => navigate(`/admin/schedule/${s.id}`)}
          onRescheduleSession={handleRescheduleSession}
        />
      )}

      {/* URL-synced session modal (/admin/schedule/:scheduleId) */}
      {selectedSchedule && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-gray-900">
                  {selectedSchedule.course?.title || 'Scheduled Session'}
                </h3>
                <p className="text-xs text-gray-500">
                  Batch: {selectedSchedule.batch?.name || selectedSchedule.batch_id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/admin/schedule')}
                className="p-1 rounded hover:bg-gray-100"
              >
                <XMarkIcon className="h-5 w-5 text-gray-500" />
              </button>
            </div>
            <form onSubmit={handleSaveSelectedSession} className="space-y-3 text-sm text-gray-700">
              {!selectedSchedule.id.startsWith('preview-') ? (
                <>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Date</label>
                    <input
                      type="date"
                      value={editDate}
                      onChange={(e) => setEditDate(e.target.value)}
                      className="w-full border border-gray-300 rounded-lg px-2.5 py-1.5 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">
                        Start Time
                      </label>
                      <input
                        type="time"
                        value={editStartTime}
                        onChange={(e) => setEditStartTime(e.target.value)}
                        className="w-full border border-gray-300 rounded-lg px-2.5 py-1.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">
                        End Time
                      </label>
                      <input
                        type="time"
                        value={editEndTime}
                        onChange={(e) => setEditEndTime(e.target.value)}
                        className="w-full border border-gray-300 rounded-lg px-2.5 py-1.5 text-sm"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <strong>Date:</strong> {selectedSchedule.schedule_date}
                  </div>
                  <div>
                    <strong>Time:</strong> {selectedSchedule.start_time.slice(0, 5)} –{' '}
                    {selectedSchedule.end_time.slice(0, 5)}
                  </div>
                </>
              )}
              <div>
                <strong>Teacher:</strong> {selectedSchedule.teacher?.full_name || 'TBA'}
              </div>
              <div>
                <strong>Status:</strong> {selectedSchedule.status}
              </div>
              {selectedSchedule.notes && (
                <div className="text-xs text-amber-700 bg-amber-50 p-2 rounded">
                  {selectedSchedule.notes}
                </div>
              )}
              <div className="flex items-center justify-between pt-2">
                {!selectedSchedule.id.startsWith('preview-') ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleDelete(selectedSchedule.id)}
                    className="text-red-600 border-red-200 hover:bg-red-50 flex items-center gap-1"
                  >
                    <TrashIcon className="h-4 w-4" />
                    Delete Session
                  </Button>
                ) : (
                  <span className="text-xs text-gray-500">Preview from Batch</span>
                )}
                <div className="flex items-center gap-2">
                  {!selectedSchedule.id.startsWith('preview-') && (
                    <Button type="submit" size="sm" disabled={submitting}>
                      {submitting ? 'Saving...' : 'Save Changes'}
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => navigate('/admin/schedule')}
                  >
                    Close
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default ScheduleManagement
