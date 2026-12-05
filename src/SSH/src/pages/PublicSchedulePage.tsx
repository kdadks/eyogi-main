import React, { useEffect, useMemo, useState, useCallback } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  CalendarDaysIcon,
  ClockIcon,
  UserGroupIcon,
  AcademicCapIcon,
  MapPinIcon,
  XMarkIcon,
  ArrowRightIcon,
  FunnelIcon,
  Squares2X2Icon,
  BookOpenIcon,
  CheckCircleIcon,
} from '@heroicons/react/24/outline'
import type { CourseSchedule, PublicScheduleEntry } from '../types'
import { getPublicLiveSchedule } from '../lib/api/schedules'
import { getPageSettings, type PageSettings } from '../lib/api/pageSettings'
import { supabaseAdmin } from '../lib/supabase'
import FeatureGate from '../components/common/FeatureGate'
import { sanitizeHtml } from '../utils/sanitize'
import MasterCalendarView from '../components/schedule/MasterCalendarView'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'

function formatDeliveryMethod(method?: string | null): string {
  if (!method) return ''
  switch (method.toLowerCase()) {
    case 'remote':
    case 'online':
      return 'Online'
    case 'physical':
      return 'Physical'
    case 'hybrid':
      return 'Hybrid'
    default:
      return method.charAt(0).toUpperCase() + method.slice(1)
  }
}

function extractLearningOutcomeSnippets(outcomes?: string[] | null): string[] {
  if (!outcomes || outcomes.length === 0) return []
  const items: string[] = []
  outcomes.forEach((raw) => {
    const trimmed = raw?.trim()
    if (!trimmed) return
    if (trimmed.includes('<')) {
      const div = document.createElement('div')
      div.innerHTML = sanitizeHtml(trimmed)
      const lis = div.querySelectorAll('li')
      if (lis.length > 0) {
        lis.forEach((li) => {
          const text = li.textContent?.trim()
          if (text) items.push(text)
        })
      } else {
        const text = div.textContent?.trim()
        if (text) items.push(text)
      }
    } else {
      trimmed.split('\n').forEach((line) => {
        const clean = line.trim()
        if (clean) items.push(clean)
      })
    }
  })
  return items
}

/**
 * Module 8.3: Live Course Schedule Dashboard (/ssh-app/schedule & /ssh-app/schedule/:scheduleId)
 * Visible to 'public' and all authenticated roles when enabled in Module 12 (/ssh-app/admin/permissions).
 * Shows live seat availability and a direct enrollment link option.
 */
const PublicScheduleContent: React.FC = () => {
  const { scheduleId } = useParams<{ scheduleId?: string }>()
  const navigate = useNavigate()
  const [entries, setEntries] = useState<PublicScheduleEntry[]>([])
  const [pageSettings, setPageSettings] = useState<PageSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedTeacher, setSelectedTeacher] = useState('all')
  const [onlyAvailableSeats, setOnlyAvailableSeats] = useState(false)
  const [viewMode, setViewMode] = useState<'cards' | 'calendar'>('calendar')
  const [courseOutcomesMap, setCourseOutcomesMap] = useState<Record<string, string[]>>({})

  const loadSchedule = useCallback(async () => {
    const [data, settings] = await Promise.all([
      getPublicLiveSchedule(),
      getPageSettings('schedule'),
    ])
    setEntries(data)
    setPageSettings(settings)
    setLoading(false)
  }, [])

  useEffect(() => {
    loadSchedule()

    // Live updates on course_schedules, batch_students, and enrollments changes
    const channel = supabaseAdmin
      .channel('public_live_schedule_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'course_schedules' }, () => {
        loadSchedule()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'batch_students' }, () => {
        loadSchedule()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'enrollments' }, () => {
        loadSchedule()
      })
      .subscribe()

    return () => {
      supabaseAdmin.removeChannel(channel)
    }
  }, [loadSchedule])

  const teachers = useMemo(() => {
    const set = new Set<string>()
    entries.forEach((e) => {
      if (e.teacher_name) set.add(e.teacher_name)
    })
    return Array.from(set).sort()
  }, [entries])

  const filteredEntries = useMemo(() => {
    return entries.filter((entry) => {
      if (onlyAvailableSeats && entry.available_seats <= 0) return false
      if (selectedTeacher !== 'all' && entry.teacher_name !== selectedTeacher) return false
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase()
        const hay = `${entry.course_title} ${entry.batch_name} ${entry.teacher_name || ''} ${entry.gurukul_name || ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [entries, onlyAvailableSeats, selectedTeacher, searchTerm])

  const selectedEntry = useMemo(
    () => (scheduleId ? entries.find((e) => e.schedule_id === scheduleId) || null : null),
    [entries, scheduleId],
  )

  useEffect(() => {
    if (!selectedEntry?.course_id) return
    const courseId = selectedEntry.course_id
    if (courseOutcomesMap[courseId]) return

    let cancelled = false
    supabaseAdmin
      .from('courses')
      .select('learning_outcomes')
      .eq('id', courseId)
      .single()
      .then(({ data }) => {
        if (cancelled) return
        const snippets = extractLearningOutcomeSnippets(
          (data as { learning_outcomes?: string[] | null } | null)?.learning_outcomes,
        )
        setCourseOutcomesMap((prev) => ({ ...prev, [courseId]: snippets }))
      })
    return () => {
      cancelled = true
    }
  }, [selectedEntry?.course_id, courseOutcomesMap])

  const batchCardGroups = useMemo(() => {
    const groups = new Map<
      string,
      {
        entry: PublicScheduleEntry
        classCount: number
        latestDate: string
      }
    >()

    filteredEntries.forEach((entry) => {
      const existing = groups.get(entry.batch_id)
      if (!existing) {
        groups.set(entry.batch_id, {
          entry,
          classCount: 1,
          latestDate: entry.schedule_date,
        })
      } else {
        existing.classCount += 1
        if (entry.schedule_date > existing.latestDate) {
          existing.latestDate = entry.schedule_date
        }
      }
    })

    return Array.from(groups.values()).map(({ entry, classCount, latestDate }) => ({
      entry,
      classCount,
      batchEndDate: entry.batch_end_date ? entry.batch_end_date.slice(0, 10) : latestDate,
    }))
  }, [filteredEntries])

  const calendarSchedules = useMemo<CourseSchedule[]>(() => {
    return filteredEntries.map((e) => ({
      id: e.schedule_id,
      course_id: e.course_id,
      batch_id: e.batch_id,
      teacher_id: e.teacher_id || '',
      schedule_date: e.schedule_date,
      start_time: e.start_time,
      end_time: e.end_time,
      duration_minutes: e.duration_minutes ?? undefined,
      status: e.status as CourseSchedule['status'],
      room_or_zoom_link: e.room_or_zoom_link,
      created_at: e.schedule_date,
      updated_at: e.schedule_date,
      course: {
        id: e.course_id,
        title: e.course_title,
        slug: e.course_slug || '',
        delivery_method: e.delivery_method || undefined,
      },
      batch: {
        id: e.batch_id,
        name: e.batch_name,
        max_students: e.max_students,
      },
      teacher: e.teacher_name
        ? {
            id: e.teacher_id || '',
            full_name: e.teacher_name,
            email: '',
          }
        : undefined,
    }))
  }, [filteredEntries])

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-red-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="bg-white rounded-2xl shadow-sm border border-orange-100 p-6 sm:p-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-green-50 text-green-700 text-xs font-semibold mb-3">
                <span className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                {pageSettings?.hero_subtitle || 'Live Course Schedule Dashboard'}
              </div>
              <h1 className="text-3xl font-bold text-gray-900">
                {pageSettings?.hero_title || 'Upcoming & Active Course Schedule'}
              </h1>
              <p className="text-gray-600 mt-1">
                {pageSettings?.hero_description ||
                  'Browse live class schedules, check real-time seat availability, and enroll directly into open batches.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div
                className="inline-flex rounded-lg border border-orange-200 bg-orange-50/50 p-1"
                role="group"
                aria-label="Schedule view mode"
              >
                <button
                  type="button"
                  onClick={() => setViewMode('cards')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                    viewMode === 'cards'
                      ? 'bg-white text-orange-700 shadow-sm'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <Squares2X2Icon className="h-4 w-4" />
                  <span>Cards</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('calendar')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                    viewMode === 'calendar'
                      ? 'bg-white text-orange-700 shadow-sm'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <CalendarDaysIcon className="h-4 w-4" />
                  <span>Calendar</span>
                </button>
              </div>
              <Link
                to={pageSettings?.hero_cta_button_link || '/courses'}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-orange-200 text-orange-700 text-sm font-medium hover:bg-orange-50"
              >
                {pageSettings?.hero_cta_button_text || 'Browse All Courses'}
              </Link>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="mt-6 grid grid-cols-1 md:grid-cols-4 gap-3 items-center">
            <div className="md:col-span-2">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by course, batch, teacher, or Gurukul..."
                className="w-full px-4 py-2.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
              />
            </div>
            <select
              aria-label="Filter by teacher"
              value={selectedTeacher}
              onChange={(e) => setSelectedTeacher(e.target.value)}
              className="px-3 py-2.5 rounded-lg border border-gray-300 text-sm bg-white"
            >
              <option value="all">All Teachers / Gurus</option>
              {teachers.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <label className="inline-flex items-center gap-2 px-3 py-2.5 rounded-lg border border-gray-200 bg-gray-50 text-sm text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyAvailableSeats}
                onChange={(e) => setOnlyAvailableSeats(e.target.checked)}
                className="rounded text-orange-500 focus:ring-orange-400"
              />
              <FunnelIcon className="h-4 w-4 text-orange-500" />
              <span>Open seats only</span>
            </label>
          </div>
        </div>

        {/* Schedule Grid or Calendar */}
        {loading ? (
          <div className="text-center py-16 text-gray-500">Loading live course schedule...</div>
        ) : filteredEntries.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center">
            <CalendarDaysIcon className="h-12 w-12 text-gray-400 mx-auto mb-3" />
            <h3 className="text-lg font-semibold text-gray-900">No Matching Scheduled Sessions</h3>
            <p className="text-sm text-gray-500 mt-1">
              Try adjusting your filters or check back soon for newly scheduled batches.
            </p>
          </div>
        ) : viewMode === 'calendar' ? (
          <MasterCalendarView
            schedules={calendarSchedules}
            onSelectSchedule={(s) => navigate(`/schedule/${s.id}`)}
            showFilters={false}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {batchCardGroups.map(({ entry, classCount, batchEndDate }) => {
              const isFull = entry.available_seats <= 0
              const enrollPath = `/courses/${entry.course_id}?batch=${entry.batch_id}&action=enroll`
              return (
                <div
                  key={entry.batch_id}
                  className="bg-white rounded-2xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between p-6"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <Badge
                        variant={isFull ? 'secondary' : 'default'}
                        className={
                          isFull
                            ? 'bg-red-100 text-red-700'
                            : 'bg-green-100 text-green-800 border border-green-200'
                        }
                      >
                        {isFull
                          ? 'Batch Full (0 seats left)'
                          : `${entry.available_seats} of ${entry.max_students} seats available`}
                      </Badge>
                      {entry.delivery_method && (
                        <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-orange-50 text-orange-700">
                          {formatDeliveryMethod(entry.delivery_method)}
                        </span>
                      )}
                    </div>

                    <div>
                      <button
                        type="button"
                        onClick={() => navigate(`/schedule/${entry.schedule_id}`)}
                        className="text-left text-lg font-bold text-gray-900 hover:text-orange-600 transition-colors"
                      >
                        {entry.course_title}
                      </button>
                      <p className="text-sm text-gray-500">Batch: {entry.batch_name}</p>
                    </div>

                    <div className="space-y-1.5 text-sm text-gray-700 pt-1">
                      <div className="flex items-center gap-2">
                        <CalendarDaysIcon className="h-4 w-4 text-orange-500 shrink-0" />
                        <span>
                          {entry.schedule_date}
                          {batchEndDate ? ` – ${batchEndDate}` : ''}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <BookOpenIcon className="h-4 w-4 text-orange-500 shrink-0" />
                        <span>
                          {classCount} {classCount === 1 ? 'Class' : 'Classes'} Scheduled
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <ClockIcon className="h-4 w-4 text-orange-500 shrink-0" />
                        <span>
                          {entry.start_time.slice(0, 5)} – {entry.end_time.slice(0, 5)}
                        </span>
                      </div>
                      {entry.teacher_name && (
                        <div className="flex items-center gap-2">
                          <AcademicCapIcon className="h-4 w-4 text-orange-500 shrink-0" />
                          <span>Guru: {entry.teacher_name}</span>
                        </div>
                      )}
                      {entry.gurukul_name && (
                        <div className="flex items-center gap-2">
                          <MapPinIcon className="h-4 w-4 text-orange-500 shrink-0" />
                          <span>{entry.gurukul_name}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-2">
                        <UserGroupIcon className="h-4 w-4 text-orange-500 shrink-0" />
                        <span>
                          {entry.enrolled_count} enrolled • {entry.available_seats} seats available
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 pt-4 border-t border-gray-100 flex items-center justify-between gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => navigate(`/schedule/${entry.schedule_id}`)}
                    >
                      Details
                    </Button>

                    {isFull ? (
                      <Button size="sm" disabled className="bg-gray-200 text-gray-500 cursor-not-allowed">
                        Batch Full
                      </Button>
                    ) : (
                      <Link
                        to={enrollPath}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-orange-500 to-red-500 text-white text-sm font-semibold hover:from-orange-600 hover:to-red-600 transition-colors"
                      >
                        <span>Enroll Now</span>
                        <ArrowRightIcon className="h-4 w-4" />
                      </Link>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Dedicated Route Modal (/schedule/:scheduleId) */}
      {selectedEntry && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-xl font-bold text-gray-900">{selectedEntry.course_title}</h2>
                <p className="text-sm text-gray-500">Batch: {selectedEntry.batch_name}</p>
              </div>
              <button
                type="button"
                aria-label="Close session details"
                onClick={() => navigate('/schedule')}
                className="p-1.5 rounded-lg hover:bg-gray-100"
              >
                <XMarkIcon className="h-5 w-5 text-gray-500" />
              </button>
            </div>

            <div className="space-y-2 text-sm text-gray-700 bg-orange-50/60 p-4 rounded-xl">
              <div>
                <strong>Date:</strong> {selectedEntry.schedule_date}
              </div>
              <div>
                <strong>Time:</strong> {selectedEntry.start_time.slice(0, 5)} –{' '}
                {selectedEntry.end_time.slice(0, 5)}
              </div>
              <div>
                <strong>Guru:</strong> {selectedEntry.teacher_name || 'TBA'}
              </div>
              {selectedEntry.delivery_method && (
                <div>
                  <strong>Mode:</strong> {formatDeliveryMethod(selectedEntry.delivery_method)}
                </div>
              )}
              <div>
                <strong>Seats Available:</strong>{' '}
                {selectedEntry.available_seats > 0
                  ? `${selectedEntry.available_seats} of ${selectedEntry.max_students} seats available`
                  : 'Batch Full (0 seats available)'}
              </div>
            </div>

            {(() => {
              const outcomes = courseOutcomesMap[selectedEntry.course_id] || []
              if (outcomes.length === 0) return null
              const preview = outcomes.slice(0, 4)
              return (
                <div className="border border-gray-100 rounded-xl p-4 bg-gray-50/70 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-gray-900">
                    <BookOpenIcon className="h-4 w-4 text-orange-500" />
                    <span>What You&apos;ll Learn</span>
                  </div>
                  <ul className="space-y-1.5 text-sm text-gray-700">
                    {preview.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircleIcon className="h-4 w-4 text-green-600 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                  {outcomes.length > 4 && (
                    <p className="text-xs text-gray-500">
                      +{outcomes.length - 4} more learning outcome{outcomes.length - 4 > 1 ? 's' : ''} on the course page
                    </p>
                  )}
                </div>
              )
            })()}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <Link
                to={`/courses/${selectedEntry.course_id}`}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-orange-600 hover:text-orange-700 underline underline-offset-2"
              >
                <BookOpenIcon className="h-4 w-4" />
                <span>View Course Details</span>
              </Link>
              <div className="flex items-center gap-3">
                <Button variant="outline" onClick={() => navigate('/schedule')}>
                  Close
                </Button>
                {selectedEntry.available_seats > 0 && (
                  <Link
                    to={`/courses/${selectedEntry.course_id}?batch=${selectedEntry.batch_id}&action=enroll`}
                    className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-gradient-to-r from-orange-500 to-red-500 text-white text-sm font-semibold"
                  >
                    <span>Enroll Now</span>
                    <ArrowRightIcon className="h-4 w-4" />
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export const PublicSchedulePage: React.FC = () => (
  <FeatureGate featureKey="live_course_schedule">
    <PublicScheduleContent />
  </FeatureGate>
)

export default PublicSchedulePage
