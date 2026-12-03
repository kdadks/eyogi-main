// @vitest-environment jsdom
import React from 'react'
import { act } from 'react'
import { createRoot, Root } from 'react-dom/client'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import AdminSidebar from '../AdminSidebar'

const mockSignOut = vi.fn()
const mockCanAccessResource = vi.fn()
const mockCanShowInMenu = vi.fn()
const mockGetUserRole = vi.fn()
const mockIsSuperAdminRole = vi.fn()

vi.mock('../../../contexts/AuthContextTypes', () => ({
  useSupabaseAuth: () => ({
    user: { email: 'admin@eyogigurukul.com' },
    signOut: mockSignOut,
  }),
}))

vi.mock('../../../hooks/usePermissions', () => ({
  usePermissions: () => ({
    canAccessResource: mockCanAccessResource,
    canShowInMenu: mockCanShowInMenu,
    getUserRole: mockGetUserRole,
    currentUser: { full_name: 'Test Admin' },
    isSuperAdminRole: mockIsSuperAdminRole,
  }),
}))

describe('AdminSidebar', () => {
  let container: HTMLDivElement
  let root: Root

  const renderSidebar = (initialEntry: string) => {
    act(() => {
      root.render(
        <MemoryRouter initialEntries={[initialEntry]}>
          <AdminSidebar isOpen={true} onClose={vi.fn()} />
        </MemoryRouter>,
      )
    })
  }

  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    mockGetUserRole.mockReturnValue('super_admin')
    mockIsSuperAdminRole.mockReturnValue(true)
    mockCanAccessResource.mockReturnValue(true)
    mockCanShowInMenu.mockReturnValue(true)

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

  it('renders Dashboard and all industry categories for super_admin', () => {
    renderSidebar('/admin/dashboard')

    const text = container.textContent || ''
    expect(text).toContain('Dashboard')
    expect(text).toContain('People & Directory')
    expect(text).toContain('Teacher Management')
    expect(text).toContain('Academics & Learning')
    expect(text).toContain('Content & Media')
    expect(text).toContain('Finance & Billing')
    expect(text).toContain('Analytics & Reporting')
    expect(text).toContain('Compliance & Security')

    expect(text).toContain('Parent-Student Binding')
    expect(text).toContain('Teachers')
    expect(text).toContain('Course Assignments')
    expect(text).toContain('Teacher Availability')
    expect(text).toContain('Batch Management')
    expect(text).toContain('Invoice')
    expect(text).toContain('GDPR Requests')
  })

  it('groups all teacher management options under Teacher Management category', () => {
    renderSidebar('/admin/dashboard')

    const buttons = Array.from(container.querySelectorAll('button'))
    const teacherButton = buttons.find((btn) =>
      btn.textContent?.includes('Teacher Management'),
    )
    expect(teacherButton).toBeDefined()
    expect(teacherButton?.getAttribute('aria-expanded')).toBe('true')

    act(() => {
      teacherButton?.click()
    })

    expect(teacherButton?.getAttribute('aria-expanded')).toBe('false')
    expect(container.textContent).not.toContain('Teachers')
    expect(container.textContent).not.toContain('Course Assignments')
    expect(container.textContent).not.toContain('Teacher Availability')

    const saved = JSON.parse(localStorage.getItem('ssh_admin_sidebar_collapsed') || '{}')
    expect(saved['teacher-management']).toBe(true)
  })

  it('toggles category collapse state and persists it in localStorage', () => {
    renderSidebar('/admin/dashboard')

    const buttons = Array.from(container.querySelectorAll('button'))
    const financeButton = buttons.find((btn) =>
      btn.textContent?.includes('Finance & Billing'),
    )
    expect(financeButton).toBeDefined()
    expect(financeButton?.getAttribute('aria-expanded')).toBe('true')
    expect(container.textContent).toContain('Invoice')

    act(() => {
      financeButton?.click()
    })

    expect(financeButton?.getAttribute('aria-expanded')).toBe('false')
    expect(container.textContent).not.toContain('Invoice')

    const saved = JSON.parse(localStorage.getItem('ssh_admin_sidebar_collapsed') || '{}')
    expect(saved['finance-billing']).toBe(true)
  })

  it('auto-expands a collapsed category when its route is active', () => {
    localStorage.setItem(
      'ssh_admin_sidebar_collapsed',
      JSON.stringify({ 'finance-billing': true }),
    )

    renderSidebar('/admin/invoice')

    expect(container.textContent).toContain('Invoice')
  })

  it('hides categories that have no permitted items for non-admin roles', () => {
    mockGetUserRole.mockReturnValue('business_admin')
    mockIsSuperAdminRole.mockReturnValue(false)
    mockCanAccessResource.mockImplementation((resource: string) =>
      ['dashboard', 'courses', 'batches'].includes(resource),
    )
    mockCanShowInMenu.mockReturnValue(true)

    renderSidebar('/admin/dashboard')

    const text = container.textContent || ''
    expect(text).toContain('Academics & Learning')
    expect(text).toContain('Courses')
    expect(text).not.toContain('Finance & Billing')
    expect(text).not.toContain('Compliance & Security')
  })
})
