// @vitest-environment jsdom
import React, { act } from 'react'
import { createRoot, Root } from 'react-dom/client'
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { MasterCalendarView } from '../MasterCalendarView'
import type { CourseSchedule } from '../../../types'

function formatTodayIso(): string {
  const now = new Date()
  const yyyy = now.getFullYear()
  const mm = String(now.getMonth() + 1).padStart(2, '0')
  const dd = String(now.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

const makeSchedule = (overrides: Partial<CourseSchedule> & { id: string }): CourseSchedule => ({
  course_id: 'course-1',
  batch_id: 'batch-1',
  teacher_id: 'teacher-1',
  schedule_date: formatTodayIso(),
  start_time: '09:00:00',
  end_time: '10:00:00',
  status: 'Scheduled',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  course: {
    id: overrides.course_id || 'course-1',
    title: 'Vedic Mathematics',
    slug: 'vedic-math',
  },
  ...overrides,
})

describe('MasterCalendarView course tile styling', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })
    container.remove()
  })

  it('renders course names with thicker font (font-extrabold) and distinct colors per course', async () => {
    const schedules: CourseSchedule[] = [
      makeSchedule({
        id: 'sched-1',
        course_id: 'course-alpha',
        teacher_id: 'teacher-1',
        start_time: '09:00:00',
        end_time: '10:00:00',
        course: { id: 'course-alpha', title: 'Bhagavad Gita Foundations', slug: 'gita' },
      }),
      makeSchedule({
        id: 'sched-2',
        course_id: 'course-beta',
        teacher_id: 'teacher-2',
        start_time: '11:00:00',
        end_time: '12:00:00',
        course: { id: 'course-beta', title: 'Sanskrit Beginners', slug: 'sanskrit' },
      }),
      makeSchedule({
        id: 'sched-3',
        course_id: 'course-gamma',
        teacher_id: 'teacher-3',
        status: 'Cancelled',
        start_time: '14:00:00',
        end_time: '15:00:00',
        course: { id: 'course-gamma', title: 'Cancelled Session', slug: 'cancelled' },
      }),
    ]

    await act(async () => {
      root.render(<MasterCalendarView schedules={schedules} showFilters={false} />)
    })

    const gitaButton = container.querySelector('button[title="Bhagavad Gita Foundations"]')
    const sanskritButton = container.querySelector('button[title="Sanskrit Beginners"]')
    const cancelledButton = container.querySelector('button[title="Cancelled Session"]')

    expect(gitaButton).not.toBeNull()
    expect(sanskritButton).not.toBeNull()
    expect(cancelledButton).not.toBeNull()

    const gitaTitle = gitaButton?.querySelector('span')
    const sanskritTitle = sanskritButton?.querySelector('span')
    expect(gitaTitle?.className).toContain('font-extrabold')
    expect(sanskritTitle?.className).toContain('font-extrabold')

    expect(gitaButton?.className).toContain('bg-gradient-to-br')
    expect(sanskritButton?.className).toContain('bg-gradient-to-br')
    expect(gitaButton?.className).not.toEqual(sanskritButton?.className)
    expect(cancelledButton?.className).toContain('bg-gray-100')
  })
})
