import { supabaseAdmin } from '../supabase'
import { sendEmailViaAPI } from '../email-service'
import type {
  DonationReceipt,
  DonationType,
  DonorType,
  FinancialExpense,
  ReceiptStatus,
  ReceiptTemplate,
  ReceiptTemplateData,
} from '../../types/finance'

export const DEFAULT_RECEIPT_TEMPLATE_DATA: ReceiptTemplateData = {
  layout: 'classic',
  organization_name: 'eYogi Gurukul Foundation',
  organization_address: 'Dublin, Ireland',
  charity_number: 'RCN-EYOGI-2026',
  header_title: 'OFFICIAL DONATION & MEMBERSHIP RECEIPT',
  header_subtitle: 'Thank you for supporting spiritual & scriptural education',
  footer_text:
    'This receipt is issued electronically by eYogi Gurukul Foundation. Please retain for your records.',
  logo_url: '/eyogiLogo.png',
  secondary_logo_url: '/ssh-app/Images/Logo.png',
  signature_url: '',
  signature_name: 'Authorized Signatory',
  signature_title: 'Treasurer / Trustee',
  primary_color: '#ea580c',
  accent_color: '#1e293b',
}

export async function getReceiptTemplates(): Promise<ReceiptTemplate[]> {
  const { data, error } = await supabaseAdmin
    .from('receipt_templates')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching receipt templates:', error)
    throw new Error(error.message)
  }

  return (data || []) as ReceiptTemplate[]
}

export async function createReceiptTemplate(input: {
  name: string
  is_active?: boolean
  template_data: ReceiptTemplateData
  created_by?: string
}): Promise<ReceiptTemplate> {
  const { data, error } = await supabaseAdmin
    .from('receipt_templates')
    .insert({
      name: input.name.trim(),
      is_active: input.is_active ?? true,
      template_data: input.template_data,
      created_by: input.created_by || null,
    })
    .select()
    .single()

  if (error) {
    console.error('Error creating receipt template:', error)
    throw new Error(error.message)
  }

  return data as ReceiptTemplate
}

export async function updateReceiptTemplate(
  id: string,
  updates: Partial<{
    name: string
    is_active: boolean
    template_data: ReceiptTemplateData
  }>,
): Promise<ReceiptTemplate> {
  const { data, error } = await supabaseAdmin
    .from('receipt_templates')
    .update({
      ...updates,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select()
    .single()

  if (error) {
    console.error('Error updating receipt template:', error)
    throw new Error(error.message)
  }

  return data as ReceiptTemplate
}

export async function deleteReceiptTemplate(id: string): Promise<void> {
  const { error } = await supabaseAdmin.from('receipt_templates').delete().eq('id', id)
  if (error) {
    console.error('Error deleting receipt template:', error)
    throw new Error(error.message)
  }
}

export async function generateNextReceiptNumber(paymentDate: string): Promise<string> {
  const parsed = paymentDate ? new Date(paymentDate) : new Date()
  const safeDate = Number.isNaN(parsed.getTime()) ? new Date() : parsed
  const yyyy = safeDate.getFullYear()
  const mm = String(safeDate.getMonth() + 1).padStart(2, '0')
  const prefix = `EYGI/REC/${yyyy}/${mm}/`

  const { data, error } = await supabaseAdmin
    .from('donations_receipts')
    .select('receipt_number')
    .like('receipt_number', `${prefix}%`)

  if (error || !data || data.length === 0) {
    return `${prefix}0001`
  }

  let maxSeq = 0
  for (const row of data) {
    const suffix = String(row.receipt_number || '').slice(prefix.length)
    const num = parseInt(suffix, 10)
    if (!Number.isNaN(num) && num > maxSeq) {
      maxSeq = num
    }
  }

  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`
}

export async function getDonationReceipts(): Promise<DonationReceipt[]> {
  const { data, error } = await supabaseAdmin
    .from('donations_receipts')
    .select('*')
    .order('payment_date', { ascending: false })
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching donation receipts:', error)
    throw new Error(error.message)
  }

  return (data || []).map((row) => ({
    ...row,
    amount: Number(row.amount || 0),
  })) as DonationReceipt[]
}

export interface CreateDonationReceiptInput {
  receipt_number?: string
  member_id?: string | null
  donor_type: DonorType
  donor_name: string
  donor_email: string
  donor_phone?: string
  donor_address?: string
  donation_type: DonationType
  amount: number
  currency?: string
  payment_method: string
  payment_date: string
  template_id?: string | null
  notes?: string
  status?: ReceiptStatus
  created_by?: string
}

export async function createDonationReceipt(
  input: CreateDonationReceiptInput,
): Promise<DonationReceipt> {
  const receiptNumber =
    input.receipt_number?.trim() || (await generateNextReceiptNumber(input.payment_date))

  const { data, error } = await supabaseAdmin
    .from('donations_receipts')
    .insert({
      receipt_number: receiptNumber,
      member_id: input.member_id || null,
      donor_type: input.donor_type,
      donor_name: input.donor_name.trim(),
      donor_email: input.donor_email.trim(),
      donor_phone: input.donor_phone?.trim() || null,
      donor_address: input.donor_address?.trim() || null,
      donation_type: input.donation_type,
      amount: Number(input.amount || 0),
      currency: input.currency || 'EUR',
      payment_method: input.payment_method,
      payment_date: input.payment_date,
      template_id: input.template_id || null,
      notes: input.notes?.trim() || null,
      status: input.status || 'Issued',
      created_by: input.created_by || null,
    })
    .select()
    .single()

  if (error) {
    console.error('Error creating donation receipt:', error)
    throw new Error(error.message)
  }

  return {
    ...data,
    amount: Number(data.amount || 0),
  } as DonationReceipt
}

export async function updateDonationReceiptStatus(
  id: string,
  status: ReceiptStatus,
): Promise<DonationReceipt> {
  const { data, error } = await supabaseAdmin
    .from('donations_receipts')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single()

  if (error) {
    console.error('Error updating receipt status:', error)
    throw new Error(error.message)
  }

  return {
    ...data,
    amount: Number(data.amount || 0),
  } as DonationReceipt
}

export async function reissueDonationReceipt(
  id: string,
  updates: Partial<CreateDonationReceiptInput>,
): Promise<DonationReceipt> {
  const payload: Record<string, unknown> = {
    status: 'Issued',
    updated_at: new Date().toISOString(),
  }
  if (updates.member_id !== undefined) payload.member_id = updates.member_id || null
  if (updates.donor_type !== undefined) payload.donor_type = updates.donor_type
  if (updates.donor_name !== undefined) payload.donor_name = updates.donor_name.trim()
  if (updates.donor_email !== undefined) payload.donor_email = updates.donor_email.trim()
  if (updates.donor_phone !== undefined) payload.donor_phone = updates.donor_phone?.trim() || null
  if (updates.donor_address !== undefined)
    payload.donor_address = updates.donor_address?.trim() || null
  if (updates.donation_type !== undefined) payload.donation_type = updates.donation_type
  if (updates.amount !== undefined) payload.amount = Number(updates.amount || 0)
  if (updates.currency !== undefined) payload.currency = updates.currency
  if (updates.payment_method !== undefined) payload.payment_method = updates.payment_method
  if (updates.payment_date !== undefined) payload.payment_date = updates.payment_date
  if (updates.template_id !== undefined) payload.template_id = updates.template_id || null
  if (updates.notes !== undefined) payload.notes = updates.notes?.trim() || null

  const { data, error } = await supabaseAdmin
    .from('donations_receipts')
    .update(payload)
    .eq('id', id)
    .select()
    .single()

  if (error) {
    console.error('Error reissuing receipt:', error)
    throw new Error(error.message)
  }

  return {
    ...data,
    amount: Number(data.amount || 0),
  } as DonationReceipt
}

export async function uploadReceiptPdfToStorage(
  receipt: DonationReceipt,
  pdfBlob: Blob,
): Promise<DonationReceipt> {
  const safeName = receipt.receipt_number.replace(/\//g, '-')
  const storagePath = `${safeName}.pdf`

  const { error: uploadError } = await supabaseAdmin.storage
    .from('receipts')
    .upload(storagePath, pdfBlob, {
      contentType: 'application/pdf',
      cacheControl: '3600',
      upsert: true,
    })

  if (uploadError) {
    console.warn('Receipt PDF storage upload failed:', uploadError.message)
    return receipt
  }

  const { data: urlData } = supabaseAdmin.storage.from('receipts').getPublicUrl(storagePath)
  const pdfUrl = urlData?.publicUrl || null

  const { data: updated, error: updateError } = await supabaseAdmin
    .from('donations_receipts')
    .update({
      pdf_url: pdfUrl,
      pdf_storage_path: storagePath,
      updated_at: new Date().toISOString(),
    })
    .eq('id', receipt.id)
    .select()
    .single()

  if (updateError || !updated) {
    return { ...receipt, pdf_url: pdfUrl, pdf_storage_path: storagePath }
  }

  return {
    ...updated,
    amount: Number(updated.amount || 0),
  } as DonationReceipt
}

export async function sendReceiptEmail(
  receipt: DonationReceipt,
  template?: ReceiptTemplate | null,
): Promise<boolean> {
  const t = template?.template_data || DEFAULT_RECEIPT_TEMPLATE_DATA
  const formattedAmount = new Intl.NumberFormat('en-IE', {
    style: 'currency',
    currency: receipt.currency || 'EUR',
  }).format(receipt.amount)

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; max-width: 640px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 12px; overflow: hidden;">
      <div style="background: ${t.primary_color || '#ea580c'}; color: #ffffff; padding: 24px;">
        <h2 style="margin: 0; font-size: 20px;">${t.organization_name}</h2>
        <p style="margin: 6px 0 0; opacity: 0.9; font-size: 13px;">${t.header_title}</p>
      </div>
      <div style="padding: 24px; color: #1f2937;">
        <p>Dear <strong>${receipt.donor_name}</strong>,</p>
        <p>${t.header_subtitle || 'Thank you for your generous contribution.'}</p>
        <table style="width: 100%; border-collapse: collapse; margin: 18px 0; font-size: 14px;">
          <tr><td style="padding: 8px 0; color: #6b7280;">Receipt Number</td><td style="padding: 8px 0; font-weight: 700; text-align: right;">${receipt.receipt_number}</td></tr>
          <tr><td style="padding: 8px 0; color: #6b7280;">Contribution Type</td><td style="padding: 8px 0; text-align: right;">${receipt.donation_type}</td></tr>
          <tr><td style="padding: 8px 0; color: #6b7280;">Payment Date</td><td style="padding: 8px 0; text-align: right;">${receipt.payment_date}</td></tr>
          <tr><td style="padding: 8px 0; color: #6b7280;">Payment Method</td><td style="padding: 8px 0; text-align: right;">${receipt.payment_method}</td></tr>
          <tr style="border-top: 2px solid #e5e7eb;"><td style="padding: 12px 0; font-weight: 700;">Total Received</td><td style="padding: 12px 0; font-weight: 800; font-size: 18px; color: ${t.primary_color || '#ea580c'}; text-align: right;">${formattedAmount}</td></tr>
        </table>
        ${receipt.notes ? `<p style="font-size: 13px; color: #4b5563;"><strong>Notes:</strong> ${receipt.notes}</p>` : ''}
        <p style="font-size: 12px; color: #6b7280; border-top: 1px solid #e5e7eb; padding-top: 16px; margin-top: 20px;">
          ${t.footer_text}
        </p>
      </div>
    </div>
  `

  const sent = await sendEmailViaAPI({
    to: receipt.donor_email,
    subject: `Official Receipt ${receipt.receipt_number} — ${t.organization_name}`,
    htmlBody,
  })

  if (sent) {
    await supabaseAdmin
      .from('donations_receipts')
      .update({
        email_sent: true,
        email_sent_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', receipt.id)
  }

  return sent
}

export async function getFinancialExpenses(): Promise<FinancialExpense[]> {
  const { data, error } = await supabaseAdmin
    .from('financial_expenses')
    .select('*')
    .order('expense_date', { ascending: false })

  if (error) {
    console.error('Error fetching financial expenses:', error)
    return []
  }

  return (data || []).map((row) => ({
    ...row,
    amount: Number(row.amount || 0),
  })) as FinancialExpense[]
}

export async function createFinancialExpense(input: {
  title: string
  category: string
  amount: number
  expense_date: string
  notes?: string
}): Promise<FinancialExpense> {
  const { data, error } = await supabaseAdmin
    .from('financial_expenses')
    .insert({
      title: input.title.trim(),
      category: input.category.trim() || 'Operations',
      amount: Number(input.amount || 0),
      expense_date: input.expense_date,
      notes: input.notes?.trim() || null,
    })
    .select()
    .single()

  if (error) {
    console.error('Error creating expense:', error)
    throw new Error(error.message)
  }

  return {
    ...data,
    amount: Number(data.amount || 0),
  } as FinancialExpense
}
