import { supabaseAdmin } from '../supabase'
import type { Member, MemberStatus, PaymentFrequency } from '../../types/finance'

export interface MemberInput {
  member_number?: string
  full_name: string
  email: string
  phone?: string
  address?: string
  membership_start_date: string
  payment_amount: number
  payment_frequency: PaymentFrequency
  status?: MemberStatus
  notes?: string
}

/**
 * Format a deterministic unique Member ID following EYGI/MEM/YYYY/MM/[Increment].
 */
export function formatMemberNumber(startDate: string, increment: number): string {
  const parsed = startDate ? new Date(startDate) : new Date()
  const safeDate = Number.isNaN(parsed.getTime()) ? new Date() : parsed
  const yyyy = safeDate.getFullYear()
  const mm = String(safeDate.getMonth() + 1).padStart(2, '0')
  const seq = String(Math.max(1, increment)).padStart(3, '0')
  return `EYGI/MEM/${yyyy}/${mm}/${seq}`
}

/**
 * Query existing member numbers for the YYYY/MM prefix and return the next EYGI/MEM/YYYY/MM/[Increment].
 */
export async function generateNextMemberNumber(startDate: string): Promise<string> {
  const parsed = startDate ? new Date(startDate) : new Date()
  const safeDate = Number.isNaN(parsed.getTime()) ? new Date() : parsed
  const yyyy = safeDate.getFullYear()
  const mm = String(safeDate.getMonth() + 1).padStart(2, '0')
  const prefix = `EYGI/MEM/${yyyy}/${mm}/`

  const { data, error } = await supabaseAdmin
    .from('members')
    .select('member_number')
    .like('member_number', `${prefix}%`)

  if (error || !data || data.length === 0) {
    return `${prefix}001`
  }

  let maxSeq = 0
  for (const row of data) {
    const suffix = String(row.member_number || '').slice(prefix.length)
    const num = parseInt(suffix, 10)
    if (!Number.isNaN(num) && num > maxSeq) {
      maxSeq = num
    }
  }

  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`
}

export async function getMembers(): Promise<Member[]> {
  const { data, error } = await supabaseAdmin
    .from('members')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching members:', error)
    throw new Error(error.message)
  }

  return (data || []).map((row) => ({
    ...row,
    payment_amount: Number(row.payment_amount || 0),
  })) as Member[]
}

export async function createMember(input: MemberInput): Promise<Member> {
  const memberNumber =
    input.member_number?.trim() || (await generateNextMemberNumber(input.membership_start_date))

  const { data, error } = await supabaseAdmin
    .from('members')
    .insert({
      member_number: memberNumber,
      full_name: input.full_name.trim(),
      email: input.email.trim(),
      phone: input.phone?.trim() || null,
      address: input.address?.trim() || null,
      membership_start_date: input.membership_start_date,
      payment_amount: Number(input.payment_amount || 0),
      payment_frequency: input.payment_frequency,
      status: input.status || 'Active',
      notes: input.notes?.trim() || null,
    })
    .select()
    .single()

  if (error) {
    console.error('Error creating member:', error)
    throw new Error(error.message)
  }

  return {
    ...data,
    payment_amount: Number(data.payment_amount || 0),
  } as Member
}

export async function updateMember(id: string, updates: Partial<MemberInput>): Promise<Member> {
  const payload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  }
  if (updates.full_name !== undefined) payload.full_name = updates.full_name.trim()
  if (updates.email !== undefined) payload.email = updates.email.trim()
  if (updates.phone !== undefined) payload.phone = updates.phone?.trim() || null
  if (updates.address !== undefined) payload.address = updates.address?.trim() || null
  if (updates.membership_start_date !== undefined)
    payload.membership_start_date = updates.membership_start_date
  if (updates.payment_amount !== undefined) payload.payment_amount = Number(updates.payment_amount)
  if (updates.payment_frequency !== undefined) payload.payment_frequency = updates.payment_frequency
  if (updates.status !== undefined) payload.status = updates.status
  if (updates.notes !== undefined) payload.notes = updates.notes?.trim() || null

  const { data, error } = await supabaseAdmin
    .from('members')
    .update(payload)
    .eq('id', id)
    .select()
    .single()

  if (error) {
    console.error('Error updating member:', error)
    throw new Error(error.message)
  }

  return {
    ...data,
    payment_amount: Number(data.payment_amount || 0),
  } as Member
}

export async function deleteMember(id: string): Promise<void> {
  const { error } = await supabaseAdmin.from('members').delete().eq('id', id)
  if (error) {
    console.error('Error deleting member:', error)
    throw new Error(error.message)
  }
}
