import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { mockCreateClient, mockFrom, mockSelect, mockEq } = vi.hoisted(() => ({
  mockCreateClient: vi.fn(),
  mockFrom: vi.fn(),
  mockSelect: vi.fn(),
  mockEq: vi.fn(),
}))

vi.mock('../../../../../node_modules/@supabase/supabase-js/dist/main/index.js', () => ({
  createClient: mockCreateClient,
}))

import { GET } from '../../../../app/api/ssh/public-stats/route'

describe('GET /api/ssh/public-stats', () => {
  beforeEach(() => {
    vi.stubEnv('SUPABASE_URL', 'https://supabase.example')
    vi.stubEnv('SUPABASE_SECRET_KEY', 'server-only-key')
    mockCreateClient.mockReset().mockReturnValue({ from: mockFrom })
    mockFrom.mockReset().mockReturnValue({ select: mockSelect })
    mockSelect.mockReset().mockReturnValue({ eq: mockEq })
    mockEq.mockReset()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('returns only the exact student profile count', async () => {
    mockEq.mockResolvedValueOnce({ count: 321, error: null })

    const response = await GET()

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ studentCount: 321 })
    expect(response.headers.get('Cache-Control')).toContain('s-maxage=300')
    expect(mockCreateClient).toHaveBeenCalledWith(
      'https://supabase.example',
      'server-only-key',
      { auth: { autoRefreshToken: false, persistSession: false } },
    )
    expect(mockFrom).toHaveBeenCalledWith('profiles')
    expect(mockSelect).toHaveBeenCalledWith('id', { count: 'exact', head: true })
    expect(mockEq).toHaveBeenCalledWith('role', 'student')
  })

  it('does not turn a failed or missing count into a successful zero', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    mockEq.mockResolvedValueOnce({ count: null, error: new Error('database unavailable') })

    const response = await GET()

    expect(response.status).toBe(500)
    await expect(response.json()).resolves.toEqual({
      error: 'Failed to load public student count',
    })
    expect(consoleError).toHaveBeenCalled()
  })

})
