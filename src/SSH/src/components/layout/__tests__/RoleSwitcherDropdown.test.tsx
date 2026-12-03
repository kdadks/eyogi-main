// @vitest-environment jsdom
import React from 'react'
import { act } from 'react'
import { createRoot, Root } from 'react-dom/client'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import RoleSwitcherDropdown from '../RoleSwitcherDropdown'

const mockSwitchRole = vi.fn()
const mockNavigate = vi.fn()
let mockMultiRoleValue: {
  availableRoles: string[]
  activeRole: string | null
  hasMultipleRoles: boolean
  switchRole: typeof mockSwitchRole
}

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  }
})

vi.mock('../../../contexts/MultiRoleContext', () => ({
  useOptionalMultiRole: () => mockMultiRoleValue,
}))

describe('RoleSwitcherDropdown', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    vi.clearAllMocks()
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

  it('renders nothing when user has only one role', () => {
    mockMultiRoleValue = {
      availableRoles: ['teacher'],
      activeRole: 'teacher',
      hasMultipleRoles: false,
      switchRole: mockSwitchRole,
    }

    act(() => {
      root.render(
        <MemoryRouter>
          <RoleSwitcherDropdown />
        </MemoryRouter>,
      )
    })

    expect(container.textContent).toBe('')
  })

  it('renders dropdown and switches role + navigates when user has multiple roles', () => {
    mockMultiRoleValue = {
      availableRoles: ['teacher', 'teacher_admin', 'parent'],
      activeRole: 'teacher',
      hasMultipleRoles: true,
      switchRole: mockSwitchRole,
    }

    act(() => {
      root.render(
        <MemoryRouter>
          <RoleSwitcherDropdown />
        </MemoryRouter>,
      )
    })

    const trigger = container.querySelector('button[aria-haspopup="listbox"]') as HTMLButtonElement
    expect(trigger).not.toBeNull()
    expect(trigger.textContent).toContain('Teacher (Guru)')

    act(() => {
      trigger.click()
    })

    const options = Array.from(container.querySelectorAll('button[role="option"]'))
    expect(options).toHaveLength(3)

    const teacherAdminOption = options.find((el) =>
      el.textContent?.includes('Teacher Admin'),
    ) as HTMLButtonElement
    expect(teacherAdminOption).toBeDefined()

    act(() => {
      teacherAdminOption.click()
    })

    expect(mockSwitchRole).toHaveBeenCalledWith('teacher_admin')
    expect(mockNavigate).toHaveBeenCalledWith('/dashboard/teacher_admin')
  })
})
