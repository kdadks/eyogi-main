import { describe, it, expect, vi, beforeEach } from 'vitest'

const mockLike = vi.fn()
const mockSelect = vi.fn(() => ({ like: mockLike }))
const mockFrom = vi.fn(() => ({ select: mockSelect }))

vi.mock('../supabase', () => ({
  supabaseAdmin: {
    from: (...args: unknown[]) => mockFrom(...args),
  },
}))

import { formatMemberNumber, generateNextMemberNumber } from '../api/members'
import { DEFAULT_RECEIPT_TEMPLATE_DATA, generateNextReceiptNumber } from '../api/receipts'

describe('Members & Receipts Utilities', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('formats member number following EYGI/MEM/YYYY/MM/[Increment]', () => {
    expect(formatMemberNumber('2026-12-04', 1)).toBe('EYGI/MEM/2026/12/001')
    expect(formatMemberNumber('2026-03-15', 42)).toBe('EYGI/MEM/2026/03/042')
    expect(formatMemberNumber('2027-01-01', 1050)).toBe('EYGI/MEM/2027/01/1050')
  })

  it('increments next member number from existing rows in same YYYY/MM', async () => {
    mockLike.mockResolvedValueOnce({
      data: [
        { member_number: 'EYGI/MEM/2026/12/001' },
        { member_number: 'EYGI/MEM/2026/12/007' },
      ],
      error: null,
    })

    const nextId = await generateNextMemberNumber('2026-12-04')
    expect(nextId).toBe('EYGI/MEM/2026/12/008')
  })

  it('increments next receipt number from existing rows in same YYYY/MM', async () => {
    mockLike.mockResolvedValueOnce({
      data: [{ receipt_number: 'EYGI/REC/2026/12/0004' }],
      error: null,
    })

    const nextRec = await generateNextReceiptNumber('2026-12-04')
    expect(nextRec).toBe('EYGI/REC/2026/12/0005')
  })

  it('provides a complete default receipt template configuration', () => {
    expect(DEFAULT_RECEIPT_TEMPLATE_DATA.layout).toBe('classic')
    expect(DEFAULT_RECEIPT_TEMPLATE_DATA.organization_name).toBeTruthy()
    expect(DEFAULT_RECEIPT_TEMPLATE_DATA.header_title).toBeTruthy()
    expect(DEFAULT_RECEIPT_TEMPLATE_DATA.footer_text).toBeTruthy()
  })
})
