import { describe, expect, it } from 'vitest'
import {
  detectScheduleConflicts,
  doTimeRangesOverlap,
  generateBatchScheduleDates,
  isWithinTeacherAvailability,
} from '../scheduleConflictDetector'
import type { CourseSchedule, TeacherAvailabilitySlot } from '../../types'

describe('Modules 8 & 9: scheduleConflictDetector', () => {
  it('detects overlapping time ranges accurately', () => {
    expect(doTimeRangesOverlap('17:00', '18:30', '18:00', '19:30')).toBe(true)
    expect(doTimeRangesOverlap('17:00', '18:00', '18:00', '19:00')).toBe(false)
  })

  it('flags conflicting non-cancelled sessions for the same teacher and date', () => {
    const existing: CourseSchedule[] = [
      {
        id: 's1',
        course_id: 'c1',
        batch_id: 'b1',
        teacher_id: 't1',
        schedule_date: '2026-12-10',
        start_time: '17:00',
        end_time: '18:30',
        status: 'Scheduled',
        created_at: '',
        updated_at: '',
      },
      {
        id: 's2',
        course_id: 'c2',
        batch_id: 'b2',
        teacher_id: 't1',
        schedule_date: '2026-12-10',
        start_time: '17:00',
        end_time: '18:30',
        status: 'Cancelled',
        created_at: '',
        updated_at: '',
      },
    ]

    const conflicts = detectScheduleConflicts(
      {
        teacher_id: 't1',
        schedule_date: '2026-12-10',
        start_time: '18:00',
        end_time: '19:00',
      },
      existing,
    )
    expect(conflicts).toHaveLength(1)
    expect(conflicts[0].id).toBe('s1')
  })

  it('validates candidate sessions against recurring availability and unavailable overrides', () => {
    const slots: TeacherAvailabilitySlot[] = [
      {
        id: 'a1',
        teacher_id: 't1',
        day_of_week: 4, // Thursday (2026-12-10 is Thursday)
        specific_date: null,
        start_time: '17:00',
        end_time: '20:00',
        is_recurring: true,
        effective_start: '2026-12-01',
        effective_end: null,
        is_available: true,
        created_at: '',
        updated_at: '',
      },
      {
        id: 'a2',
        teacher_id: 't1',
        day_of_week: null,
        specific_date: '2026-12-17',
        start_time: '17:00',
        end_time: '20:00',
        is_recurring: false,
        effective_start: '2026-12-01',
        effective_end: null,
        is_available: false,
        created_at: '',
        updated_at: '',
      },
    ]

    expect(
      isWithinTeacherAvailability(
        {
          teacher_id: 't1',
          schedule_date: '2026-12-10',
          start_time: '17:30',
          end_time: '18:30',
        },
        slots,
      ).available,
    ).toBe(true)

    expect(
      isWithinTeacherAvailability(
        {
          teacher_id: 't1',
          schedule_date: '2026-12-17',
          start_time: '17:30',
          end_time: '18:30',
        },
        slots,
      ).available,
    ).toBe(false)
  })

  it('generates batch schedule dates for selected days of week', () => {
    const dates = generateBatchScheduleDates('2026-12-07', '2026-12-14', [1, 3], '17:00', '18:00')
    expect(dates.map((d) => d.schedule_date)).toEqual([
      '2026-12-07',
      '2026-12-09',
      '2026-12-14',
    ])
  })
})
