// @vitest-environment jsdom
import React, { act } from 'react'
import { createRoot, Root } from 'react-dom/client'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { WebsiteAuthProvider, useWebsiteAuth } from '../WebsiteAuthContext'

const mockSetSession = vi.fn()
const mockSignOut = vi.fn()
const mockGetUserProfile = vi.fn()
const mockGetUserPermissions = vi.fn()

vi.mock('../../lib/supabase', () => ({
  supabase: {
    auth: {
      setSession: (...args: unknown[]) => mockSetSession(...args),
      signOut: (...args: unknown[]) => mockSignOut(...args),
    },
  },
  supabaseAdmin: {
    from: vi.fn(),
  },
}))

vi.mock('../../lib/api/users', () => ({
  getUserProfile: (...args: unknown[]) => mockGetUserProfile(...args),
}))

vi.mock('../../lib/api/permissions', () => ({
  getUserPermissions: (...args: unknown[]) => mockGetUserPermissions(...args),
}))

vi.mock('../../lib/cache', () => ({
  queryCache: {
    invalidatePattern: vi.fn(),
    clear: vi.fn(),
  },
}))

function AuthHarness({ onReady }: { onReady: (ctx: ReturnType<typeof useWebsiteAuth>) => void }) {
  const ctx = useWebsiteAuth()
  React.useEffect(() => {
    if (ctx.initialized) {
      onReady(ctx)
    }
  }, [ctx, onReady])
  return <div data-testid="user-email">{ctx.user?.email ?? 'none'}</div>
}

function ZodFormHarness() {
  const schema = z.object({
    email: z.string().email('Please enter a valid email address'),
    password: z.string().min(1, 'Password is required'),
  })
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    mode: 'onChange',
  })
  return (
    <form onSubmit={handleSubmit(() => {})}>
      <input aria-label="email" {...register('email')} />
      <input aria-label="password" {...register('password')} />
      <span data-testid="email-error">{errors.email?.message ?? ''}</span>
      <button type="submit">Submit</button>
    </form>
  )
}

describe('WebsiteAuthContext & zodResolver v4', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    sessionStorage.clear()
    mockSetSession.mockResolvedValue({ error: null })
    mockSignOut.mockResolvedValue({ error: null })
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

  it('validates with zodResolver on Zod v4 without throwing unhandled ZodError', async () => {
    await act(async () => {
      root.render(<ZodFormHarness />)
    })

    const button = container.querySelector('button')!
    await act(async () => {
      button.click()
      await new Promise((r) => setTimeout(r, 20))
    })

    const errSpan = container.querySelector('[data-testid="email-error"]')!
    expect(errSpan.textContent).toBe('Please enter a valid email address')
  })

  it('signs in via /api/ssh/auth/login and sets Supabase session', async () => {
    const profile = {
      id: 'user-123',
      email: 'swetajain1@gmail.com',
      full_name: 'Sweta Jain',
      role: 'student',
      status: 'active',
    }

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          session: { access_token: 'access-tok', refresh_token: 'refresh-tok' },
          profile,
        }),
      }),
    )
    mockGetUserProfile.mockResolvedValue(profile)
    mockGetUserPermissions.mockResolvedValue([])

    let authCtx: ReturnType<typeof useWebsiteAuth> | null = null
    await act(async () => {
      root.render(
        <WebsiteAuthProvider>
          <AuthHarness
            onReady={(ctx) => {
              authCtx = ctx
            }}
          />
        </WebsiteAuthProvider>,
      )
    })

    expect(authCtx).not.toBeNull()

    let signInResult: { error: string | null } = { error: 'not-called' }
    await act(async () => {
      signInResult = await authCtx!.signIn('swetajain1@gmail.com', 'Secret123!')
    })

    expect(signInResult).toEqual({ error: null })
    expect(mockSetSession).toHaveBeenCalledWith({
      access_token: 'access-tok',
      refresh_token: 'refresh-tok',
    })
    expect(localStorage.getItem('website-user-id')).toBe('user-123')
    expect(sessionStorage.getItem('eyogi-active-session')).toBe('true')
    expect(container.querySelector('[data-testid="user-email"]')!.textContent).toBe(
      'swetajain1@gmail.com',
    )
  })

  it('returns invalid credentials error when /api/ssh/auth/login rejects', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        json: async () => ({ error: 'Invalid email or password' }),
      }),
    )

    let authCtx: ReturnType<typeof useWebsiteAuth> | null = null
    await act(async () => {
      root.render(
        <WebsiteAuthProvider>
          <AuthHarness
            onReady={(ctx) => {
              authCtx = ctx
            }}
          />
        </WebsiteAuthProvider>,
      )
    })

    expect(authCtx).not.toBeNull()

    let signInResult: { error: string | null } = { error: null }
    await act(async () => {
      signInResult = await authCtx!.signIn('swetajain1@gmail.com', 'WrongPass')
    })

    expect(signInResult).toEqual({ error: 'Invalid email or password' })
    expect(mockSetSession).not.toHaveBeenCalled()
  })
})
