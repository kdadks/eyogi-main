import React, { useMemo, useState } from 'react'
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CalendarDaysIcon,
  ExclamationTriangleIcon,
  ClockIcon,
  UserIcon,
} from '@heroicons/react/24/outline'
import type { CourseSchedule } from '../../types'
import { detectScheduleConflicts } from '../../lib/scheduleConflictDetector'
import { Button } from '../ui/Button'
import { Badge } from '../ui/Badge'

export type CalendarGranularity = 'day' | 'week' | 'month' | 'year'

interface MasterCalendarViewProps {
  schedules: CourseSchedule[]
  onSelectSchedule?: (schedule: CourseSchedule) => void
  onRescheduleSession?: (
    schedule: CourseSchedule,
    next: { schedule_date: string; start_time?: string; end_time?: string },
  ) => void | Promise<void>
  view?: CalendarGranularity
  onViewChange?: (view: CalendarGranularity) => void
  showTeacherFilter?: boolean
  showFilters?: boolean
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

function formatIsoDate(date: Date): string {
  const yyyy = date.getFullYear()
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

function toMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map((v) => parseInt(v, 10) || 0)
  return h * 60 + m
}

function fromMinutes(totalMins: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMins))
  const hh = String(Math.floor(clamped / 60)).padStart(2, '0')
  const mm = String(clamped % 60).padStart(2, '0')
  return `${hh}:${mm}:00`
}

const DAY_VIEW_HOURS = Array.from({ length: 16 }, (_, i) => i + 6) // 06:00 .. 21:00

interface CourseTileTheme {
  container: string
  title: string
  meta: string
  icon: string
}

const COURSE_TILE_THEMES: CourseTileTheme[] = [
  {
    container:
      'bg-gradient-to-br from-orange-50 to-amber-100/80 border-orange-300 border-l-4 border-l-orange-500 text-orange-950 hover:from-orange-100 hover:to-amber-100',
    title: 'text-orange-950',
    meta: 'text-orange-800/90',
    icon: 'text-orange-600',
  },
  {
    container:
      'bg-gradient-to-br from-emerald-50 to-teal-100/80 border-emerald-300 border-l-4 border-l-emerald-500 text-emerald-950 hover:from-emerald-100 hover:to-teal-100',
    title: 'text-emerald-950',
    meta: 'text-emerald-800/90',
    icon: 'text-emerald-600',
  },
  {
    container:
      'bg-gradient-to-br from-indigo-50 to-blue-100/80 border-indigo-300 border-l-4 border-l-indigo-500 text-indigo-950 hover:from-indigo-100 hover:to-blue-100',
    title: 'text-indigo-950',
    meta: 'text-indigo-800/90',
    icon: 'text-indigo-600',
  },
  {
    container:
      'bg-gradient-to-br from-rose-50 to-pink-100/80 border-rose-300 border-l-4 border-l-rose-500 text-rose-950 hover:from-rose-100 hover:to-pink-100',
    title: 'text-rose-950',
    meta: 'text-rose-800/90',
    icon: 'text-rose-600',
  },
  {
    container:
      'bg-gradient-to-br from-violet-50 to-purple-100/80 border-violet-300 border-l-4 border-l-violet-500 text-violet-950 hover:from-violet-100 hover:to-purple-100',
    title: 'text-violet-950',
    meta: 'text-violet-800/90',
    icon: 'text-violet-600',
  },
  {
    container:
      'bg-gradient-to-br from-sky-50 to-cyan-100/80 border-sky-300 border-l-4 border-l-sky-500 text-sky-950 hover:from-sky-100 hover:to-cyan-100',
    title: 'text-sky-950',
    meta: 'text-sky-800/90',
    icon: 'text-sky-600',
  },
  {
    container:
      'bg-gradient-to-br from-amber-50 to-yellow-100/80 border-amber-300 border-l-4 border-l-amber-500 text-amber-950 hover:from-amber-100 hover:to-yellow-100',
    title: 'text-amber-950',
    meta: 'text-amber-800/90',
    icon: 'text-amber-600',
  },
  {
    container:
      'bg-gradient-to-br from-fuchsia-50 to-pink-100/80 border-fuchsia-300 border-l-4 border-l-fuchsia-500 text-fuchsia-950 hover:from-fuchsia-100 hover:to-pink-100',
    title: 'text-fuchsia-950',
    meta: 'text-fuchsia-800/90',
    icon: 'text-fuchsia-600',
  },
]

function getCourseTileTheme(courseKey: string): CourseTileTheme {
  let hash = 0
  for (let i = 0; i < courseKey.length; i++) {
    hash = (hash * 31 + courseKey.charCodeAt(i)) >>> 0
  }
  return COURSE_TILE_THEMES[hash % COURSE_TILE_THEMES.length]
}

export const MasterCalendarView: React.FC<MasterCalendarViewProps> = ({
  schedules,
  onSelectSchedule,
  onRescheduleSession,
  view: controlledView,
  onViewChange,
  showTeacherFilter = true,
  showFilters = true,
}) => {
  const [internalView, setInternalView] = useState<CalendarGranularity>('week')
  const view = controlledView ?? internalView
  const setView = (nextView: CalendarGranularity) => {
    setInternalView(nextView)
    onViewChange?.(nextView)
  }
  const [cursorDate, setCursorDate] = useState<Date>(new Date())
  const [courseFilter, setCourseFilter] = useState<string>('all')
  const [teacherFilter, setTeacherFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [draggingSessionId, setDraggingSessionId] = useState<string | null>(null)
  const [dropTargetKey, setDropTargetKey] = useState<string | null>(null)

  const uniqueCourses = useMemo(() => {
    const map = new Map<string, string>()
    schedules.forEach((s) => {
      if (s.course_id && s.course?.title) map.set(s.course_id, s.course.title)
    })
    return Array.from(map.entries())
  }, [schedules])

  const uniqueTeachers = useMemo(() => {
    const map = new Map<string, string>()
    schedules.forEach((s) => {
      if (s.teacher_id && s.teacher?.full_name) map.set(s.teacher_id, s.teacher.full_name)
    })
    return Array.from(map.entries())
  }, [schedules])

  const filteredSchedules = useMemo(() => {
    return schedules.filter((s) => {
      if (courseFilter !== 'all' && s.course_id !== courseFilter) return false
      if (teacherFilter !== 'all' && s.teacher_id !== teacherFilter) return false
      if (statusFilter !== 'all' && s.status !== statusFilter) return false
      return true
    })
  }, [schedules, courseFilter, teacherFilter, statusFilter])

  const conflictIds = useMemo(() => {
    const ids = new Set<string>()
    filteredSchedules.forEach((s) => {
      const conflicts = detectScheduleConflicts(
        {
          id: s.id,
          teacher_id: s.teacher_id,
          schedule_date: s.schedule_date,
          start_time: s.start_time,
          end_time: s.end_time,
        },
        filteredSchedules,
      )
      if (conflicts.length > 0) ids.add(s.id)
    })
    return ids
  }, [filteredSchedules])

  const navigate = (direction: -1 | 0 | 1) => {
    if (direction === 0) {
      setCursorDate(new Date())
      return
    }
    const next = new Date(cursorDate)
    if (view === 'day') next.setDate(next.getDate() + direction)
    else if (view === 'week') next.setDate(next.getDate() + direction * 7)
    else if (view === 'month') next.setMonth(next.getMonth() + direction)
    else next.setFullYear(next.getFullYear() + direction)
    setCursorDate(next)
  }

  const weekDays = useMemo(() => {
    const start = new Date(cursorDate)
    start.setDate(start.getDate() - start.getDay())
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start)
      d.setDate(start.getDate() + i)
      return d
    })
  }, [cursorDate])

  const monthDays = useMemo(() => {
    const year = cursorDate.getFullYear()
    const month = cursorDate.getMonth()
    const firstDay = new Date(year, month, 1)
    const startOffset = firstDay.getDay()
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const cells: Array<Date | null> = []
    for (let i = 0; i < startOffset; i++) cells.push(null)
    for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d))
    return cells
  }, [cursorDate])

  const schedulesByDate = useMemo(() => {
    const map = new Map<string, CourseSchedule[]>()
    filteredSchedules.forEach((s) => {
      const list = map.get(s.schedule_date) || []
      list.push(s)
      map.set(s.schedule_date, list)
    })
    return map
  }, [filteredSchedules])

  const headerTitle = useMemo(() => {
    if (view === 'day') return cursorDate.toDateString()
    if (view === 'week') {
      return `${weekDays[0].toLocaleDateString()} – ${weekDays[6].toLocaleDateString()}`
    }
    if (view === 'month') {
      return `${MONTH_NAMES[cursorDate.getMonth()]} ${cursorDate.getFullYear()}`
    }
    return `${cursorDate.getFullYear()}`
  }, [view, cursorDate, weekDays])

  const handleDropOnDate = async (e: React.DragEvent, targetDate: string) => {
    e.preventDefault()
    setDropTargetKey(null)
    if (!onRescheduleSession) return
    const sessionId = e.dataTransfer.getData('text/plain') || draggingSessionId
    setDraggingSessionId(null)
    if (!sessionId) return
    const target = schedules.find((s) => s.id === sessionId)
    if (!target || target.id.startsWith('preview-') || target.schedule_date === targetDate) return
    await onRescheduleSession(target, { schedule_date: targetDate })
  }

  const handleDropOnHour = async (e: React.DragEvent, targetDate: string, hour: number) => {
    e.preventDefault()
    setDropTargetKey(null)
    if (!onRescheduleSession) return
    const sessionId = e.dataTransfer.getData('text/plain') || draggingSessionId
    setDraggingSessionId(null)
    if (!sessionId) return
    const target = schedules.find((s) => s.id === sessionId)
    if (!target || target.id.startsWith('preview-')) return
    const durationMins = Math.max(15, toMinutes(target.end_time) - toMinutes(target.start_time))
    const newStartMins = hour * 60
    const newEndMins = newStartMins + durationMins
    await onRescheduleSession(target, {
      schedule_date: targetDate,
      start_time: fromMinutes(newStartMins),
      end_time: fromMinutes(newEndMins),
    })
  }

  const renderSessionChip = (s: CourseSchedule) => {
    const hasConflict = conflictIds.has(s.id)
    const isCancelled = s.status === 'Cancelled'
    const isDraggable = Boolean(onRescheduleSession && !s.id.startsWith('preview-'))
    const courseTitle = s.course?.title || 'Course Session'
    const theme = getCourseTileTheme(s.course_id || courseTitle)

    const containerColorClasses = hasConflict
      ? 'bg-red-50 border-red-300 border-l-4 border-l-red-600 text-red-950 hover:bg-red-100'
      : isCancelled
        ? 'bg-gray-100 border-gray-200 border-l-4 border-l-gray-400 text-gray-500 line-through'
        : theme.container

    const titleColorClass = hasConflict
      ? 'text-red-950'
      : isCancelled
        ? 'text-gray-500'
        : theme.title

    const metaColorClass = hasConflict
      ? 'text-red-800'
      : isCancelled
        ? 'text-gray-400'
        : theme.meta

    const iconColorClass = hasConflict
      ? 'text-red-600'
      : isCancelled
        ? 'text-gray-400'
        : theme.icon

    return (
      <button
        key={s.id}
        type="button"
        title={courseTitle}
        draggable={isDraggable}
        onDragStart={(e) => {
          if (!isDraggable) return
          e.dataTransfer.setData('text/plain', s.id)
          e.dataTransfer.effectAllowed = 'move'
          setDraggingSessionId(s.id)
        }}
        onDragEnd={() => {
          setDraggingSessionId(null)
          setDropTargetKey(null)
        }}
        onClick={() => onSelectSchedule?.(s)}
        className={`w-full text-left p-2.5 rounded-lg border text-xs transition-all hover:shadow-md ${
          isDraggable ? 'cursor-grab active:cursor-grabbing' : ''
        } ${draggingSessionId === s.id ? 'opacity-50' : ''} ${containerColorClasses}`}
      >
        <div className="flex items-center justify-between gap-1">
          <span className={`truncate font-extrabold text-[13px] tracking-tight ${titleColorClass}`}>
            {courseTitle}
          </span>
          {hasConflict && (
            <ExclamationTriangleIcon className="h-3.5 w-3.5 text-red-600 shrink-0" title="Conflict" />
          )}
        </div>
        <div className={`flex items-center gap-1 text-[11px] font-medium mt-1 ${metaColorClass}`}>
          <ClockIcon className={`h-3 w-3 shrink-0 ${iconColorClass}`} />
          <span>
            {s.start_time.slice(0, 5)}–{s.end_time.slice(0, 5)}
          </span>
        </div>
        {s.teacher?.full_name && (
          <div className={`flex items-center gap-1 text-[11px] truncate mt-0.5 ${metaColorClass}`}>
            <UserIcon className={`h-3 w-3 shrink-0 ${iconColorClass}`} />
            <span className="truncate">{s.teacher.full_name}</span>
          </div>
        )}
      </button>
    )
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-gray-200">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => navigate(-1)} aria-label="Previous">
            <ChevronLeftIcon className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate(0)}>
            Today
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate(1)} aria-label="Next">
            <ChevronRightIcon className="h-4 w-4" />
          </Button>
          <h3 className="ml-2 text-base font-semibold text-gray-900 flex items-center gap-2">
            <CalendarDaysIcon className="h-5 w-5 text-orange-500" />
            {headerTitle}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['day', 'week', 'month', 'year'] as CalendarGranularity[]).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setView(g)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
                view === g
                  ? 'bg-orange-500 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      {/* Filters */}
      {showFilters && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-white p-3 rounded-xl border border-gray-200">
          <select
            aria-label="Filter by course"
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            className="text-sm border border-gray-300 rounded-lg px-3 py-2 bg-white"
          >
            <option value="all">All Courses</option>
            {uniqueCourses.map(([id, title]) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </select>

          {showTeacherFilter && (
            <select
              aria-label="Filter by teacher"
              value={teacherFilter}
              onChange={(e) => setTeacherFilter(e.target.value)}
              className="text-sm border border-gray-300 rounded-lg px-3 py-2 bg-white"
            >
              <option value="all">All Teachers</option>
              {uniqueTeachers.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-sm border border-gray-300 rounded-lg px-3 py-2 bg-white"
          >
            <option value="all">All Statuses</option>
            <option value="Scheduled">Scheduled</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>
      )}

      {/* Day View */}
      {view === 'day' && (() => {
        const dayIso = formatIsoDate(cursorDate)
        const daySessions = schedulesByDate.get(dayIso) || []
        if (!onRescheduleSession) {
          return (
            <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-2">
              {daySessions.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-8">
                  No scheduled sessions for {cursorDate.toDateString()}.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {daySessions.map(renderSessionChip)}
                </div>
              )}
            </div>
          )
        }
        return (
          <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-1.5">
            <p className="text-xs text-gray-500 pb-1">
              Drag a session onto any hour slot to adjust its time, or click a session to edit details.
            </p>
            {DAY_VIEW_HOURS.map((hour) => {
              const slotKey = `hour-${dayIso}-${hour}`
              const slotSessions = daySessions.filter(
                (s) => Math.floor(toMinutes(s.start_time) / 60) === hour,
              )
              const label = `${String(hour).padStart(2, '0')}:00`
              return (
                <div
                  key={slotKey}
                  onDragOver={(e) => {
                    e.preventDefault()
                    setDropTargetKey(slotKey)
                  }}
                  onDragLeave={() => setDropTargetKey((prev) => (prev === slotKey ? null : prev))}
                  onDrop={(e) => handleDropOnHour(e, dayIso, hour)}
                  className={`flex items-stretch gap-3 rounded-lg border p-2 min-h-[52px] transition-colors ${
                    dropTargetKey === slotKey
                      ? 'border-orange-400 bg-orange-50/70'
                      : 'border-gray-100 bg-gray-50/40'
                  }`}
                >
                  <div className="w-14 shrink-0 text-xs font-medium text-gray-500 pt-1">{label}</div>
                  <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-2">
                    {slotSessions.map(renderSessionChip)}
                  </div>
                </div>
              )
            })}
          </div>
        )
      })()}

      {/* Week View */}
      {view === 'week' && (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-2">
          {weekDays.map((day) => {
            const iso = formatIsoDate(day)
            const daySessions = schedulesByDate.get(iso) || []
            const isToday = iso === formatIsoDate(new Date())
            const isDropTarget = dropTargetKey === `week-${iso}`
            return (
              <div
                key={iso}
                onDragOver={(e) => {
                  if (!onRescheduleSession) return
                  e.preventDefault()
                  setDropTargetKey(`week-${iso}`)
                }}
                onDragLeave={() =>
                  setDropTargetKey((prev) => (prev === `week-${iso}` ? null : prev))
                }
                onDrop={(e) => handleDropOnDate(e, iso)}
                className={`bg-white rounded-xl border p-2.5 min-h-[180px] flex flex-col gap-2 transition-colors ${
                  isDropTarget
                    ? 'border-orange-500 ring-2 ring-orange-200 bg-orange-50/40'
                    : isToday
                      ? 'border-orange-400 ring-1 ring-orange-200'
                      : 'border-gray-200'
                }`}
              >
                <div className="flex items-center justify-between border-b pb-1.5">
                  <span className="text-xs font-semibold text-gray-700">
                    {day.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' })}
                  </span>
                  {daySessions.length > 0 && (
                    <Badge variant="secondary" className="text-[10px]">
                      {daySessions.length}
                    </Badge>
                  )}
                </div>
                <div className="space-y-1.5 flex-1">
                  {daySessions.length === 0 ? (
                    <span className="text-[11px] text-gray-400 block text-center pt-4">
                      Available
                    </span>
                  ) : (
                    daySessions.map(renderSessionChip)
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Month View */}
      {view === 'month' && (
        <div className="bg-white rounded-xl border border-gray-200 p-3">
          <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-gray-500 pb-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {monthDays.map((day, idx) => {
              if (!day) return <div key={`empty-${idx}`} className="min-h-[90px] bg-gray-50 rounded" />
              const iso = formatIsoDate(day)
              const daySessions = schedulesByDate.get(iso) || []
              const isDropTarget = dropTargetKey === `month-${iso}`
              return (
                <div
                  key={iso}
                  onDragOver={(e) => {
                    if (!onRescheduleSession) return
                    e.preventDefault()
                    setDropTargetKey(`month-${iso}`)
                  }}
                  onDragLeave={() =>
                    setDropTargetKey((prev) => (prev === `month-${iso}` ? null : prev))
                  }
                  onDrop={(e) => handleDropOnDate(e, iso)}
                  className={`min-h-[90px] border rounded p-1.5 space-y-1 transition-colors ${
                    isDropTarget
                      ? 'border-orange-500 bg-orange-50/50'
                      : 'border-gray-100 bg-white'
                  }`}
                >
                  <div className="text-xs font-medium text-gray-700">{day.getDate()}</div>
                  <div className="space-y-1">
                    {daySessions.slice(0, 2).map(renderSessionChip)}
                    {daySessions.length > 2 && (
                      <div className="text-[10px] text-orange-600 font-medium pl-1">
                        +{daySessions.length - 2} more
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Year View */}
      {view === 'year' && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {MONTH_NAMES.map((name, monthIdx) => {
            const year = cursorDate.getFullYear()
            const prefix = `${year}-${String(monthIdx + 1).padStart(2, '0')}`
            const count = filteredSchedules.filter((s) => s.schedule_date.startsWith(prefix)).length
            return (
              <button
                key={name}
                type="button"
                onClick={() => {
                  setCursorDate(new Date(year, monthIdx, 1))
                  setView('month')
                }}
                className="bg-white border border-gray-200 rounded-xl p-4 text-left hover:border-orange-300 hover:shadow-sm transition-all"
              >
                <div className="font-semibold text-gray-900">{name}</div>
                <div className="text-xs text-gray-500 mt-1">
                  {count} {count === 1 ? 'session' : 'sessions'} scheduled
                </div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default MasterCalendarView
