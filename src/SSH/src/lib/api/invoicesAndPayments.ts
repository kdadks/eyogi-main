import { supabaseAdmin } from '../supabase'
import { sendEmailViaAPI } from '../email-service'
import { escapeHtml } from '../../utils/sanitize'

export type InvoiceStatus = 'Draft' | 'Sent' | 'Paid' | 'Overdue' | 'Voided'
export type PaymentGateway = 'sumup' | 'stripe' | 'bank_transfer' | 'cash' | 'card'
export type PaymentTxStatus = 'Pending' | 'Completed' | 'Failed' | 'Refunded'

export interface InvoiceRecord {
  id: string
  invoice_number: string
  student_id?: string | null
  course_id?: string | null
  enrollment_id?: string | null
  recipient_name: string
  recipient_email: string
  description: string
  amount: number
  tax_amount: number
  total_amount: number
  currency: string
  issue_date: string
  due_date: string
  status: InvoiceStatus
  payment_method?: string | null
  paid_at?: string | null
  notes?: string | null
  email_sent: boolean
  email_sent_at?: string | null
  created_by?: string | null
  created_at: string
  updated_at: string
}

export interface PaymentTransactionRecord {
  id: string
  transaction_ref: string
  invoice_id?: string | null
  payer_id?: string | null
  payer_name: string
  payer_email: string
  amount: number
  currency: string
  gateway: PaymentGateway
  gateway_transaction_id?: string | null
  status: PaymentTxStatus
  payment_date: string
  reconciled: boolean
  notes?: string | null
  created_by?: string | null
  created_at: string
  updated_at: string
}

export async function generateNextInvoiceNumber(): Promise<string> {
  const now = new Date()
  const prefix = `EYGI/INV/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/`
  const { data } = await supabaseAdmin
    .from('invoices')
    .select('invoice_number')
    .like('invoice_number', `${prefix}%`)
  let max = 0
  for (const r of (data || []) as Array<{ invoice_number: string }>) {
    const num = parseInt(r.invoice_number.slice(prefix.length), 10)
    if (!Number.isNaN(num) && num > max) max = num
  }
  return `${prefix}${String(max + 1).padStart(4, '0')}`
}

export async function generateNextPaymentRef(): Promise<string> {
  const now = new Date()
  const prefix = `EYGI/PAY/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/`
  const { data } = await supabaseAdmin
    .from('payment_transactions')
    .select('transaction_ref')
    .like('transaction_ref', `${prefix}%`)
  let max = 0
  for (const r of (data || []) as Array<{ transaction_ref: string }>) {
    const num = parseInt(r.transaction_ref.slice(prefix.length), 10)
    if (!Number.isNaN(num) && num > max) max = num
  }
  return `${prefix}${String(max + 1).padStart(4, '0')}`
}

export async function getInvoices(): Promise<InvoiceRecord[]> {
  const { data, error } = await supabaseAdmin
    .from('invoices')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) return []
  return (data || []) as InvoiceRecord[]
}

export async function createInvoice(input: {
  recipient_name: string
  recipient_email: string
  description: string
  amount: number
  tax_amount?: number
  currency?: string
  issue_date?: string
  due_date?: string
  student_id?: string | null
  course_id?: string | null
  notes?: string
  created_by?: string | null
}): Promise<InvoiceRecord> {
  const invoiceNumber = await generateNextInvoiceNumber()
  const amount = Number(input.amount) || 0
  const tax = Number(input.tax_amount) || 0
  const total = Number((amount + tax).toFixed(2))

  const { data, error } = await supabaseAdmin
    .from('invoices')
    .insert({
      invoice_number: invoiceNumber,
      student_id: input.student_id || null,
      course_id: input.course_id || null,
      recipient_name: input.recipient_name.trim(),
      recipient_email: input.recipient_email.trim(),
      description: input.description.trim(),
      amount,
      tax_amount: tax,
      total_amount: total,
      currency: input.currency || 'EUR',
      issue_date: input.issue_date || new Date().toISOString().slice(0, 10),
      due_date:
        input.due_date || new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
      status: 'Draft',
      notes: input.notes || null,
      created_by: input.created_by || null,
    })
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as InvoiceRecord
}

export async function sendInvoiceEmail(invoice: InvoiceRecord): Promise<boolean> {
  const ok = await sendEmailViaAPI({
    to: invoice.recipient_email,
    subject: `Invoice ${invoice.invoice_number} — eYogi Gurukul Foundation`,
    htmlBody: `
      <div style="font-family: Arial, sans-serif; color: #1e293b; line-height: 1.6;">
        <h2 style="color: #ea580c;">Invoice ${escapeHtml(invoice.invoice_number)}</h2>
        <p>Dear ${escapeHtml(invoice.recipient_name)},</p>
        <p>Please find your invoice details below:</p>
        <ul>
          <li><strong>Description:</strong> ${escapeHtml(invoice.description)}</li>
          <li><strong>Total Due:</strong> ${escapeHtml(invoice.currency)} ${invoice.total_amount.toFixed(2)}</li>
          <li><strong>Due Date:</strong> ${escapeHtml(invoice.due_date)}</li>
        </ul>
        <p>Thank you for supporting eYogi Gurukul.</p>
      </div>
    `,
  })

  if (ok) {
    await supabaseAdmin
      .from('invoices')
      .update({
        email_sent: true,
        email_sent_at: new Date().toISOString(),
        status: invoice.status === 'Draft' ? 'Sent' : invoice.status,
        updated_at: new Date().toISOString(),
      })
      .eq('id', invoice.id)
  }
  return ok
}

export async function markInvoicePaid(
  invoice: InvoiceRecord,
  gateway: PaymentGateway = 'bank_transfer',
  userId?: string | null,
): Promise<void> {
  const nowIso = new Date().toISOString()
  const { error } = await supabaseAdmin
    .from('invoices')
    .update({
      status: 'Paid',
      payment_method: gateway,
      paid_at: nowIso,
      updated_at: nowIso,
    })
    .eq('id', invoice.id)
  if (error) throw new Error(error.message)

  await createPaymentTransaction({
    invoice_id: invoice.id,
    payer_id: invoice.student_id || null,
    payer_name: invoice.recipient_name,
    payer_email: invoice.recipient_email,
    amount: invoice.total_amount,
    currency: invoice.currency,
    gateway,
    status: 'Completed',
    reconciled: true,
    notes: `Payment recorded for ${invoice.invoice_number}`,
    created_by: userId || null,
  })
}

export async function updateInvoiceStatus(id: string, status: InvoiceStatus): Promise<void> {
  const { error } = await supabaseAdmin
    .from('invoices')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw new Error(error.message)
}

export async function getPaymentTransactions(): Promise<PaymentTransactionRecord[]> {
  const { data, error } = await supabaseAdmin
    .from('payment_transactions')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) return []
  return (data || []) as PaymentTransactionRecord[]
}

export async function createPaymentTransaction(input: {
  invoice_id?: string | null
  payer_id?: string | null
  payer_name: string
  payer_email: string
  amount: number
  currency?: string
  gateway: PaymentGateway
  gateway_transaction_id?: string | null
  status?: PaymentTxStatus
  payment_date?: string
  reconciled?: boolean
  notes?: string
  created_by?: string | null
}): Promise<PaymentTransactionRecord> {
  const ref = await generateNextPaymentRef()
  const { data, error } = await supabaseAdmin
    .from('payment_transactions')
    .insert({
      transaction_ref: ref,
      invoice_id: input.invoice_id || null,
      payer_id: input.payer_id || null,
      payer_name: input.payer_name.trim(),
      payer_email: input.payer_email.trim(),
      amount: Number(input.amount) || 0,
      currency: input.currency || 'EUR',
      gateway: input.gateway,
      gateway_transaction_id: input.gateway_transaction_id || null,
      status: input.status || 'Completed',
      payment_date: input.payment_date || new Date().toISOString().slice(0, 10),
      reconciled: input.reconciled ?? false,
      notes: input.notes || null,
      created_by: input.created_by || null,
    })
    .select()
    .single()
  if (error) throw new Error(error.message)
  return data as PaymentTransactionRecord
}

export async function togglePaymentReconciled(id: string, reconciled: boolean): Promise<void> {
  const { error } = await supabaseAdmin
    .from('payment_transactions')
    .update({ reconciled, updated_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw new Error(error.message)
}

export async function updatePaymentStatus(id: string, status: PaymentTxStatus): Promise<void> {
  const { error } = await supabaseAdmin
    .from('payment_transactions')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw new Error(error.message)
}
