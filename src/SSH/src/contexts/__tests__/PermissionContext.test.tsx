// @vitest-environment jsdom
import React, { act } from 'react'
import { createRoot, Root } from 'react-dom/client'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { PermissionProvider, usePermissions } from '../PermissionContext'
import { FeatureGate } from '../../components/common/FeatureGate'
import { GlossyHeader } from '../../components/layout/GlossyHeader'

// Configurable mock state
const mockState = {
  activeRole: null as string | null,
  authUser: null as { id: string } | null,
  authProfile: null as { id: string; role: string } | null,
  websiteUser: null as { id: string; role: string; full_name?: string; email?: string } | null,
  simulateMissingFeatureKeyColumn: false,
  permissionsRows: [] as Array<{
    id: string
    feature_key?: string | null
    resource: string
    action: string
  }>,
  rolePermissionsRows: [] as Array<{
    permission_id: string
    role: string
    is_enabled: boolean
    menu_visible: boolean
    visible_from: string | null
  }>,
  menuItemsRows: [] as Array<{
    id: string
    title: string
    label?: string
    type: 'custom'
    url: string
    href: string
    sortOrder: number
    isActive: boolean
    metadata?: Record<string, unknown>
  }>,
}

vi.mock('../../hooks/useSupabaseAuth', () => ({
  useSupabaseAuth: () => ({
    user: mockState.authUser,
    profile: mockState.authProfile,
    loading: false,
  }),
}))

vi.mock('../WebsiteAuthContext', () => ({
  useWebsiteAuth: () => ({
    user: mockState.websiteUser,
    signOut: vi.fn(),
  }),
}))

vi.mock('../MultiRoleContext', () => ({
  useOptionalMultiRole: () =>
    mockState.activeRole
      ? {
          activeRole: mockState.activeRole,
          availableRoles: [mockState.activeRole],
          hasMultipleRoles: false,
          switchRole: vi.fn(),
        }
      : null,
}))

vi.mock('../../lib/api/menus', () => ({
  getMenuItemsFromDB: vi.fn(async () => mockState.menuItemsRows),
}))

vi.mock('../../lib/supabase', () => {
  const makeChannel = () => ({
    on: vi.fn().mockReturnThis(),
    subscribe: vi.fn().mockReturnThis(),
  })

  return {
    supabaseAdmin: {
      channel: vi.fn(() => makeChannel()),
      removeChannel: vi.fn(),
      from: vi.fn((table: string) => ({
        select: vi.fn((cols: string) => {
          if (table === 'permissions') {
            if (mockState.simulateMissingFeatureKeyColumn && cols.includes('feature_key')) {
              return Promise.resolve({
                data: null,
                error: { message: 'column permissions.feature_key does not exist' },
              })
            }
            return Promise.resolve({ data: mockState.permissionsRows, error: null })
          }

          if (table === 'role_permissions') {
            return {
              eq: vi.fn((_col: string, roleVal: string) => {
                if (mockState.simulateMissingFeatureKeyColumn && cols.includes('visible_from')) {
                  return Promise.resolve({
                    data: null,
                    error: { message: 'column role_permissions.visible_from does not exist' },
                  })
                }
                const filtered = mockState.rolePermissionsRows.filter((r) => r.role === roleVal)
                return Promise.resolve({ data: filtered, error: null })
              }),
            }
          }

          return Promise.resolve({ data: [], error: null })
        }),
      })),
    },
  }
})

const PermissionProbe: React.FC = () => {
  const {
    featureFlagsLoaded,
    isFeatureEnabled,
    isMenuVisible,
    isPublicMenuVisible,
    canAccess,
  } = usePermissions()

  if (!featureFlagsLoaded) return <div data-testid="loading">loading</div>

  return (
    <div>
      <span data-testid="schedule-public-menu">
        {String(isPublicMenuVisible('live_course_schedule'))}
      </span>
      <span data-testid="gurus-public-menu">
        {String(isPublicMenuVisible('public_guru_directory'))}
      </span>
      <span data-testid="schedule-active-menu">{String(isMenuVisible('live_course_schedule'))}</span>
      <span data-testid="gurus-active-menu">{String(isMenuVisible('public_guru_directory'))}</span>
      <span data-testid="quiz-enabled">{String(isFeatureEnabled('quiz_management'))}</span>
      <span data-testid="feedback-enabled">{String(isFeatureEnabled('bidirectional_feedback'))}</span>
      <span data-testid="students-read">{String(canAccess('students', 'read'))}</span>
    </div>
  )
}

const flush = async () => {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20))
  })
}

describe('PermissionContext & GlossyHeader Functional Tests', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)

    mockState.activeRole = null
    mockState.authUser = null
    mockState.authProfile = null
    mockState.websiteUser = null
    mockState.simulateMissingFeatureKeyColumn = false
    mockState.permissionsRows = [
      { id: 'perm-sched', feature_key: 'live_course_schedule', resource: 'schedule', action: 'view' },
      { id: 'perm-gurus', feature_key: 'public_guru_directory', resource: 'gurus', action: 'read' },
      { id: 'perm-quiz', feature_key: 'quiz_management', resource: 'quizzes', action: 'manage' },
      { id: 'perm-fb', feature_key: 'bidirectional_feedback', resource: 'feedback', action: 'manage' },
      { id: 'perm-stu', feature_key: null, resource: 'students', action: 'read' },
    ]
    mockState.rolePermissionsRows = []
    mockState.menuItemsRows = [
      { id: 'm1', title: 'Home', label: 'Home', type: 'custom', url: '/', href: '/', sortOrder: 1, isActive: true },
      { id: 'm2', title: 'Courses', label: 'Courses', type: 'custom', url: '/courses', href: '/courses', sortOrder: 2, isActive: true },
    ]
  })

  afterEach(async () => {
    await act(async () => {
      root.unmount()
    })
    container.remove()
  })

  const renderTree = async (includeHeader = true) => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <PermissionProvider>
            <PermissionProbe />
            {includeHeader && <GlossyHeader />}
          </PermissionProvider>
        </MemoryRouter>,
      )
    })
    await flush()
  }

  const getTestText = (id: string) =>
    container.querySelector(`[data-testid="${id}"]`)?.textContent

  it('shows Live Schedule when schedule.view is enabled for public and hides Gurus when gurus.read is disabled', async () => {
    mockState.rolePermissionsRows = [
      { permission_id: 'perm-sched', role: 'public', is_enabled: true, menu_visible: true, visible_from: null },
      { permission_id: 'perm-gurus', role: 'public', is_enabled: false, menu_visible: false, visible_from: null },
    ]

    await renderTree(true)

    expect(getTestText('schedule-public-menu')).toBe('true')
    expect(getTestText('gurus-public-menu')).toBe('false')
    expect(getTestText('schedule-active-menu')).toBe('true')
    expect(getTestText('gurus-active-menu')).toBe('false')
    expect(container.textContent).toContain('Live Schedule')
    expect(container.textContent).not.toContain('Gurus')
  })

  it('falls back cleanly when DB permissions.feature_key and visible_from columns are missing', async () => {
    mockState.simulateMissingFeatureKeyColumn = true
    mockState.permissionsRows = [
      { id: 'perm-sched', resource: 'schedule', action: 'view' },
      { id: 'perm-gurus', resource: 'gurus', action: 'read' },
    ]
    mockState.rolePermissionsRows = [
      { permission_id: 'perm-sched', role: 'public', is_enabled: true, menu_visible: true, visible_from: null },
      // perm-gurus omitted (removed from public)
    ]

    await renderTree(true)

    expect(getTestText('schedule-public-menu')).toBe('true')
    expect(getTestText('gurus-public-menu')).toBe('false')
    expect(container.textContent).toContain('Live Schedule')
    expect(container.textContent).not.toContain('Gurus')
  })

  it('respects menu_visible=false and future visible_from schedule gating', async () => {
    const futureIso = new Date(Date.now() + 86_400_000).toISOString()
    mockState.rolePermissionsRows = [
      { permission_id: 'perm-sched', role: 'public', is_enabled: true, menu_visible: false, visible_from: null },
      { permission_id: 'perm-gurus', role: 'public', is_enabled: true, menu_visible: true, visible_from: futureIso },
    ]

    await renderTree(false)

    expect(getTestText('schedule-public-menu')).toBe('false')
    expect(getTestText('gurus-public-menu')).toBe('false')
  })

  it('evaluates multi-role parent permissions and keeps public header menu consistent inside portals', async () => {
    mockState.activeRole = 'parent'
    mockState.websiteUser = { id: 'u-parent', role: 'teacher', full_name: 'Prashant' }
    mockState.rolePermissionsRows = [
      { permission_id: 'perm-sched', role: 'public', is_enabled: true, menu_visible: true, visible_from: null },
      { permission_id: 'perm-stu', role: 'parent', is_enabled: true, menu_visible: true, visible_from: null },
      { permission_id: 'perm-quiz', role: 'parent', is_enabled: true, menu_visible: true, visible_from: null },
      { permission_id: 'perm-fb', role: 'parent', is_enabled: false, menu_visible: false, visible_from: null },
    ]

    await renderTree(true)

    expect(getTestText('students-read')).toBe('true')
    expect(getTestText('quiz-enabled')).toBe('true')
    expect(getTestText('feedback-enabled')).toBe('false')
    expect(getTestText('schedule-public-menu')).toBe('true')
    expect(container.textContent).toContain('Live Schedule')
    expect(container.textContent).not.toContain('Gurus')
  })

  it('keeps Gurus hidden when marked inactive in Header Menu CMS even if public permission is enabled', async () => {
    mockState.rolePermissionsRows = [
      { permission_id: 'perm-sched', role: 'public', is_enabled: true, menu_visible: true, visible_from: null },
      { permission_id: 'perm-gurus', role: 'public', is_enabled: true, menu_visible: true, visible_from: null },
    ]
    mockState.menuItemsRows = [
      { id: 'm1', title: 'Home', label: 'Home', type: 'custom', url: '/', href: '/', sortOrder: 1, isActive: true },
      { id: 'm2', title: 'Gurus', label: 'Gurus', type: 'custom', url: '/gurus', href: '/gurus', sortOrder: 2, isActive: false, metadata: { builtInKey: 'gurus' } },
    ]

    await renderTree(true)

    expect(container.textContent).toContain('Live Schedule')
    expect(container.textContent).not.toContain('Gurus')
  })

  it('shows Live Schedule when schedule.read alias is granted or feature is not yet in DB permissions, while hiding disabled Gurus', async () => {
    mockState.permissionsRows = [
      { id: 'perm-sched-read', feature_key: null, resource: 'schedule', action: 'read' },
      { id: 'perm-gurus', feature_key: null, resource: 'gurus', action: 'read' },
    ]
    mockState.rolePermissionsRows = [
      { permission_id: 'perm-sched-read', role: 'public', is_enabled: true, menu_visible: true, visible_from: null },
      { permission_id: 'perm-gurus', role: 'public', is_enabled: false, menu_visible: false, visible_from: null },
    ]

    await renderTree(true)

    expect(getTestText('schedule-public-menu')).toBe('true')
    expect(getTestText('gurus-public-menu')).toBe('false')
    expect(container.textContent).toContain('Live Schedule')
    expect(container.textContent).not.toContain('Gurus')
  })

  it('uses /api/ssh/permissions/flags server response when available so RLS-restricted anon clients still enforce toggles', async () => {
    const origFetch = globalThis.fetch
    // Simulate client-side Supabase returning empty due to anon RLS
    mockState.permissionsRows = []
    mockState.rolePermissionsRows = []

    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        permissions: [
          { id: 'p-sched', feature_key: 'live_course_schedule', resource: 'schedule', action: 'view' },
          { id: 'p-gurus', feature_key: 'public_guru_directory', resource: 'gurus', action: 'read' },
        ],
        activeRolePermissions: [
          { permission_id: 'p-sched', is_enabled: true, menu_visible: true, visible_from: null },
        ],
        publicRolePermissions: [
          { permission_id: 'p-sched', is_enabled: true, menu_visible: true, visible_from: null },
        ],
      }),
    })) as unknown as typeof fetch

    try {
      await renderTree(true)
      expect(getTestText('schedule-public-menu')).toBe('true')
      expect(getTestText('gurus-public-menu')).toBe('false')
      expect(container.textContent).toContain('Live Schedule')
      expect(container.textContent).not.toContain('Gurus')
    } finally {
      globalThis.fetch = origFetch
    }
  })

  it('TC-SSH-PERM-08: FeatureGate shows loading state instead of flashing Feature Currently Unavailable before activeRole flags load', async () => {
    mockState.authUser = { id: 'ta-1' }
    mockState.authProfile = { id: 'ta-1', role: 'teacher_admin' }
    mockState.activeRole = 'teacher_admin'

    let resolveFetch!: (val: Response) => void
    const pendingFetch = new Promise<Response>((resolve) => {
      resolveFetch = resolve
    })
    const origFetch = globalThis.fetch
    globalThis.fetch = vi.fn(() => pendingFetch) as unknown as typeof fetch

    try {
      await act(async () => {
        root.render(
          <MemoryRouter>
            <PermissionProvider>
              <FeatureGate featureKey="teacher_admin_suite">
                <div data-testid="teacher-admin-portal">Portal Ready</div>
              </FeatureGate>
            </PermissionProvider>
          </MemoryRouter>,
        )
      })

      expect(container.textContent).toContain('Loading permissions...')
      expect(container.textContent).not.toContain('Feature Currently Unavailable')

      await act(async () => {
        resolveFetch({
          ok: true,
          json: async () => ({
            permissions: [
              { id: 'p-ta', feature_key: 'teacher_admin_suite', resource: 'teacher_admin', action: 'access' },
            ],
            activeRolePermissions: [
              { permission_id: 'p-ta', is_enabled: true, menu_visible: true, visible_from: null },
            ],
            publicRolePermissions: [],
          }),
        } as unknown as Response)
        await Promise.resolve()
        await Promise.resolve()
      })

      expect(container.textContent).toContain('Portal Ready')
      expect(container.textContent).not.toContain('Feature Currently Unavailable')
    } finally {
      globalThis.fetch = origFetch
    }
  })
})
