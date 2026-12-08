import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getStudentCount } from '../api/users'

const mockFetch = vi.fn()

describe('getStudentCount', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', mockFetch)
    mockFetch.mockReset()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('loads the count from the server endpoint', async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ studentCount: 123 }), { status: 200 }),
    )

    await expect(getStudentCount()).resolves.toBe(123)
    expect(mockFetch).toHaveBeenCalledWith('/api/ssh/public-stats', {
      headers: { Accept: 'application/json' },
    })
  })

  it('preserves a real zero count', async () => {
    mockFetch.mockResolvedValueOnce(new Response(JSON.stringify({ studentCount: 0 }), { status: 200 }))

    await expect(getStudentCount()).resolves.toBe(0)
  })

  it('rejects failed or invalid count responses instead of returning zero', async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'Server configuration missing' }), { status: 500 }),
    )
    await expect(getStudentCount()).rejects.toThrow(
      'Failed to load public student count (500): Server configuration missing',
    )

    mockFetch.mockResolvedValueOnce(new Response(JSON.stringify({ studentCount: '123' }), { status: 200 }))
    await expect(getStudentCount()).rejects.toThrow('Public student count response was invalid')
  })

  it('reports an HTTP status for empty error bodies and rejects empty success bodies', async () => {
    mockFetch.mockResolvedValueOnce(new Response('', { status: 404 }))
    await expect(getStudentCount()).rejects.toThrow('Failed to load public student count (404)')

    mockFetch.mockResolvedValueOnce(new Response('', { status: 200 }))
    await expect(getStudentCount()).rejects.toThrow(
      'Public student count endpoint returned invalid JSON (200)',
    )
  })
})
