// @vitest-environment jsdom
import React, { act } from 'react'
import { createRoot, Root } from 'react-dom/client'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import CourseManagement from '../CourseManagement'
import type { Course } from '@/types'

const sampleCourse: Course & { part?: string } = {
  id: 'course-123',
  gurukul_id: 'gurukul-1',
  course_number: 'VD-101',
  title: 'Vedic Foundations',
  slug: 'vedic-foundations',
  description: '<p>Short description text</p>',
  detailed_description: '<p>Detailed description text</p>',
  level: 'basic',
  age_group_min: 8,
  age_group_max: 14,
  duration_weeks: 8,
  duration_hours: 16,
  price: 75,
  currency: 'EUR',
  max_students: 20,
  min_students: 5,
  delivery_method: 'remote',
  prerequisites: ['<ul><li>Basic reading</li></ul>'],
  learning_outcomes: ['Understand Vedic basics', 'Chant core mantras'],
  includes_certificate: true,
  certificate_template_id: 'tpl-1',
  image_url: 'https://example.com/thumb.png',
  cover_image_url: 'https://example.com/cover.png',
  video_preview_url: 'https://example.com/preview.mp4',
  syllabus: {
    modules: [{ title: 'Module One', sessions: 4 }],
  } as unknown as Course['syllabus'],
  resources: [{ name: 'Study Guide', url: 'https://example.com/guide.pdf', type: 'pdf' }],
  is_active: true,
  featured: true,
  tags: ['vedic', 'mantra'],
  meta_title: 'Vedic SEO Title',
  meta_description: 'Vedic SEO Description',
  part: 'A',
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-02T00:00:00.000Z',
}

vi.mock('@/contexts/RefreshContext', () => ({
  useRefresh: () => ({ refreshKey: 0 }),
}))

vi.mock('@/lib/api/courses', () => ({
  getCourses: vi.fn(async () => ({ courses: [sampleCourse], total: 1 })),
  getCourse: vi.fn(async (id: string) => (id === sampleCourse.id ? sampleCourse : null)),
  createCourse: vi.fn(),
  updateCourse: vi.fn(),
  deleteCourse: vi.fn(),
  checkSlugExists: vi.fn(async () => false),
}))

vi.mock('@/lib/api/gurukuls', () => ({
  getGurukuls: vi.fn(async () => ({
    gurukuls: [{ id: 'gurukul-1', name: 'Vedic Gurukul', slug: 'vedic', is_active: true }],
    total: 1,
  })),
}))

vi.mock('@/components/MediaSelectorButton', () => ({
  default: ({ label, value }: { label?: string; value?: string | null }) => (
    <div data-testid="mock-media-selector" data-label={label}>
      {value}
    </div>
  ),
}))

vi.mock('@/components/CourseImageSelector', () => ({
  default: ({ coverImageUrl, videoPreviewUrl }: { coverImageUrl?: string | null; videoPreviewUrl?: string | null }) => (
    <div data-testid="mock-course-image-selector">
      <span>{coverImageUrl}</span>
      <span>{videoPreviewUrl}</span>
    </div>
  ),
}))

describe('CourseManagement routes & Edit modal parity', () => {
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

  const renderAt = async (initialEntry: string) => {
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={[initialEntry]}>
          <Routes>
            <Route path="/admin/courses" element={<CourseManagement />} />
            <Route path="/admin/courses/new" element={<CourseManagement />} />
            <Route path="/admin/courses/add" element={<CourseManagement />} />
            <Route path="/admin/courses/:courseId" element={<CourseManagement />} />
            <Route path="/admin/courses/:courseId/edit" element={<CourseManagement />} />
          </Routes>
        </MemoryRouter>,
      )
    })
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20))
    })
  }

  it('opens Add Course modal on /admin/courses/new', async () => {
    await renderAt('/admin/courses/new')
    expect(container.textContent).toContain('Create New Course')
  })

  it('opens View Course modal on /admin/courses/:courseId', async () => {
    await renderAt('/admin/courses/course-123')
    expect(container.textContent).toContain('Course Details')
    expect(container.textContent).toContain('Vedic Foundations')
  })

  it('opens Edit Course modal on /admin/courses/:courseId/edit with all course details', async () => {
    await renderAt('/admin/courses/course-123/edit')
    expect(container.textContent).toContain('Edit Course')
    const editors = Array.from(container.querySelectorAll('.ql-editor')).map(
      (el) => el.innerHTML,
    )
    expect(editors.some((q) => q?.includes('Short description text'))).toBe(true)
    expect(editors.some((q) => q?.includes('Detailed description text'))).toBe(true)
    expect(editors.some((q) => q?.includes('Basic reading'))).toBe(true)
    expect(editors.some((q) => q?.includes('Understand Vedic basics'))).toBe(true)
    expect(editors.some((q) => q?.includes('Chant core mantras'))).toBe(true)
    const inputs = Array.from(container.querySelectorAll('input')).map((i) => i.value)
    expect(inputs).toContain('Vedic Foundations')
    expect(inputs).toContain('A')
    expect(inputs).toContain('Study Guide')
    expect(inputs).toContain('Module One')
    expect(inputs).toContain('vedic')
    expect(inputs).toContain('Vedic SEO Title')
  })
})
