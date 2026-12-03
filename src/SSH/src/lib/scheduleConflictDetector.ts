import type { CourseSchedule, TeacherAvailabilitySlot } from '../types'

export interface ScheduleCandidate {
  id?: string
  teacher_id: string
  schedule_date: string // YYYY-MM-DD
  start_time: string // HH:MM or HH:MM:SS
  end_time: string // HH:MM or HH:MM:SS
}

function toMinutes(timeStr: string): number {
  const [h = '0', m = '0'] = timeStr.split(':')
  return Number(h) * 60 + Number(m)
}

/**
 * Returns true if [startA, endA) overlaps with [startB, endB).
 */
export function doTimeRangesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string,
): boolean {
  const aStart = toMinutes(startA)
  const aEnd = toMinutes(endA)
  const bStart = toMinutes(startB)
  const bEnd = toMinutes(endB)
  return aStart < bEnd && aEnd > bStart
}

/**
 * Finds any existing non-cancelled schedules for the same teacher on the same date
 * whose time range overlaps with `candidate`.
 */
export function detectScheduleConflicts(
  candidate: ScheduleCandidate,
  existingSchedules: CourseSchedule[],
): CourseSchedule[] {
  return existingSchedules.filter((existing) => {
    if (existing.status === 'Cancelled') return false
    if (candidate.id && existing.id === candidate.id) return false
    if (existing.teacher_id !== candidate.teacher_id) return false
    if (existing.schedule_date !== candidate.schedule_date) return false
    return doTimeRangesOverlap(
      candidate.start_time,
      candidate.end_time,
      existing.start_time,
      existing.end_time,
    )
  })
}

/**
 * Checks whether `candidate` falls within the teacher's configured availability slots
 * (respecting explicit unavailable overrides on specific dates first, then specific-date
 * available slots, then recurring day-of-week slots).
 */
export function isWithinTeacherAvailability(
  candidate: ScheduleCandidate,
  availabilitySlots: TeacherAvailabilitySlot[],
): { available: boolean; reason?: string } {
  const teacherSlots = availabilitySlots.filter((s) => s.teacher_id === candidate.teacher_id)
  if (teacherSlots.length === 0) {
    return {
      available: false,
      reason: 'Teacher has no configured availability slots for this period.',
    }
  }

  const candStart = toMinutes(candidate.start_time)
  const candEnd = toMinutes(candidate.end_time)
  if (candEnd <= candStart) {
    return { available: false, reason: 'End time must be after start time.' }
  }

  // 1. Check explicit unavailability overrides on that specific date
  const unavailableOverride = teacherSlots.find(
    (s) =>
      !s.is_available &&
      s.specific_date === candidate.schedule_date &&
      doTimeRangesOverlap(candidate.start_time, candidate.end_time, s.start_time, s.end_time),
  )
  if (unavailableOverride) {
    return {
      available: false,
      reason: `Teacher marked ${candidate.schedule_date} (${unavailableOverride.start_time}-${unavailableOverride.end_time}) as unavailable.`,
    }
  }

  // 2. Check specific-date available slots
  const specificMatch = teacherSlots.some(
    (s) =>
      s.is_available &&
      s.specific_date === candidate.schedule_date &&
      toMinutes(s.start_time) <= candStart &&
      toMinutes(s.end_time) >= candEnd,
  )
  if (specificMatch) {
    return { available: true }
  }

  // 3. Check recurring day-of-week slots
  const dayOfWeek = new Date(`${candidate.schedule_date}T00:00:00`).getDay()
  const recurringMatch = teacherSlots.some((s) => {
    if (!s.is_available || !s.is_recurring || s.day_of_week !== dayOfWeek) return false
    if (s.effective_start && candidate.schedule_date < s.effective_start) return false
    if (s.effective_end && candidate.schedule_date > s.effective_end) return false
    return toMinutes(s.start_time) <= candStart && toMinutes(s.end_time) >= candEnd
  })

  if (recurringMatch) {
    return { available: true }
  }

  return {
    available: false,
    reason: 'Proposed time falls outside the teacher’s configured availability.',
  }
}

/**
 * Generates session date/time entries between `startDate` and `endDate`
 * for the specified days of week (0 = Sunday .. 6 = Saturday).
 */
export function generateBatchScheduleDates(
  startDate: string,
  endDate: string,
  daysOfWeek: number[],
  startTime: string,
  endTime: string,
): Array<{ schedule_date: string; start_time: string; end_time: string }> {
  const results: Array<{ schedule_date: string; start_time: string; end_time: string }> = []
  if (!startDate || !endDate || daysOfWeek.length === 0) return results

  const current = new Date(`${startDate}T00:00:00`)
  const end = new Date(`${endDate}T00:00:00`)
  if (Number.isNaN(current.getTime()) || Number.isNaN(end.getTime()) || current > end) {
    return results
  }

  const daySet = new Set(daysOfWeek)
  // Cap at 366 iterations to prevent accidental infinite loops
  for (let i = 0; i < 366 && current <= end; i++) {
    if (daySet.has(current.getDay())) {
      const yyyy = current.getFullYear()
      const mm = String(current.getMonth() + 1).padStart(2, '0')
      const dd = String(current.getDate()).padStart(2, '0')
      results.push({
        schedule_date: `${yyyy}-${mm}-${dd}`,
        start_time: startTime,
        end_time: endTime,
      })
    }
    current.setDate(current.getDate() + 1)
  }

  return results
}
