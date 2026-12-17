import React, { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import {
  DocumentTextIcon,
  PlusIcon,
  EnvelopeIcon,
  CheckCircleIcon,
  ArrowDownTrayIcon,
  MagnifyingGlassIcon,
  NoSymbolIcon,
} from '@heroicons/react/24/outline'
import { Button } from '../ui/Button'
import { Badge } from '../ui/Badge'
import { useSupabaseAuth } from '../../contexts/AuthContextTypes'
import { useWebsiteAuth } from '../../contexts/WebsiteAuthContext'
import { getAllStudents } from '../../lib/api/users'
import { getReceiptTemplates } from '../../lib/api/receipts'
import { downloadBrandedDocumentPDF } from '../../lib/pdf/legalDocumentGenerator'
import {
  createInvoice,
  getInvoices,
  markInvoicePaid,
  sendInvoiceEmail,
  updateInvoiceStatus,
  type InvoiceRecord,
  type InvoiceStatus,
} from '../../lib/api/invoicesAndPayments'
import type { ReceiptTemplate } from '../../types/finance'

const STATUS_CLASS: Record<InvoiceStatus, string> = {
  Draft: 'bg-gray-100 text-gray-800',
  Sent: 'bg-blue-100 text-blue-800',
  Paid: 'bg-emerald-100 text-emerald-800',
  Overdue: 'bg-red-100 text-red-800',
  Voided: 'bg-slate-200 text-slate-600',
}

const InvoiceManagement: React.FC = () => {
  const { user: authUser } = useSupabaseAuth()
  const { user: websiteUser } = useWebsiteAuth()
  const currentUserId = authUser?.id || websiteUser?.id || null

  const [invoices, setInvoices] = useState<InvoiceRecord[]>([])
  const [templates, setTemplates] = useState<ReceiptTemplate[]>([])
  const [students, setStudents] = useState<Array<{ id: string; full_name: string; email: string }>>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | InvoiceStatus>('all')
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [saving, setSaving] = useState(false)

  const [form, setForm] = useState({
    student_id: '',
    recipient_name: '',
    recipient_email: '',
    description: 'Gurukul Course Enrollment Fee',
    amount: 100,
    tax_amount: 0,
    currency: 'EUR',
    issue_date: new Date().toISOString().slice(0, 10),
    due_date: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    notes: '',
  })

  const loadAll = async () => {
    setLoading(true)
    try {
      const [inv, st, tpls] = await Promise.all([
        getInvoices(),
        getAllStudents().catch(() => []),
        getReceiptTemplates().catch(() => []),
      ])
      setInvoices(inv)
      setStudents(st.map((s) => ({ id: s.id, full_name: s.full_name, email: s.email })))
      setTemplates(tpls)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAll()
  }, [])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return invoices.filter((i) => {
      if (statusFilter !== 'all' && i.status !== statusFilter) return false
      if (!q) return true
      return (
        i.invoice_number.toLowerCase().includes(q) ||
        i.recipient_name.toLowerCase().includes(q) ||
        i.recipient_email.toLowerCase().includes(q) ||
        i.description.toLowerCase().includes(q)
      )
    })
  }, [invoices, search, statusFilter])

  const totals = useMemo(() => {
    return {
      paid: invoices.filter((i) => i.status === 'Paid').reduce((s, i) => s + Number(i.total_amount), 0),
      outstanding: invoices
        .filter((i) => i.status === 'Sent' || i.status === 'Overdue' || i.status === 'Draft')
        .reduce((s, i) => s + Number(i.total_amount), 0),
    }
  }, [invoices])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.recipient_name.trim() || !form.recipient_email.trim()) {
      toast.error('Recipient name and email are required')
      return
    }
    setSaving(true)
    try {
      await createInvoice({
        ...form,
        student_id: form.student_id || null,
        created_by: currentUserId,
      })
      toast.success('Invoice created')
      setShowCreateModal(false)
      await loadAll()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create invoice')
    } finally {
      setSaving(false)
    }
  }

  const handleDownloadPdf = async (inv: InvoiceRecord) => {
    const tpl = templates.find((t) => t.is_active) || templates[0] || null
    await downloadBrandedDocumentPDF(
      {
        referenceNumber: inv.invoice_number,
        title: `Invoice — ${inv.description}`,
        documentTypeLabel: 'OFFICIAL INVOICE',
        jurisdiction: 'Ireland',
        effectiveDate: inv.issue_date,
        partyName: inv.recipient_name,
        partyEmail: inv.recipient_email,
        bodyText: `INVOICE DETAILS\n\nInvoice Number: ${inv.invoice_number}\nStatus: ${inv.status}\nIssue Date: ${inv.issue_date}\nDue Date: ${inv.due_date}\n\nDESCRIPTION\n${inv.description}\n\nSUMMARY\nSubtotal: ${inv.currency} ${Number(inv.amount).toFixed(2)}\nTax: ${inv.currency} ${Number(inv.tax_amount).toFixed(2)}\nTotal Amount Due: ${inv.currency} ${Number(inv.total_amount).toFixed(2)}\n\n${inv.notes ? `Notes: ${inv.notes}` : ''}`,
      },
      tpl,
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Invoice Management</h1>
          <p className="text-sm text-gray-600 mt-0.5">
            Create, preview, email, and track enrollment &amp; institutional invoices.
          </p>
        </div>
        <Button
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-1.5 bg-orange-600 hover:bg-orange-700 text-white"
        >
          <PlusIcon className="h-4 w-4" />
          Create Invoice
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border p-4">
          <div className="text-xs text-gray-500 font-medium">Total Invoices</div>
          <div className="text-2xl font-bold text-gray-900 mt-1">{invoices.length}</div>
        </div>
        <div className="bg-white rounded-xl border p-4">
          <div className="text-xs text-gray-500 font-medium">Paid Revenue</div>
          <div className="text-2xl font-bold text-emerald-600 mt-1">
            EUR {totals.paid.toFixed(2)}
          </div>
        </div>
        <div className="bg-white rounded-xl border p-4">
          <div className="text-xs text-gray-500 font-medium">Outstanding / Draft</div>
          <div className="text-2xl font-bold text-amber-600 mt-1">
            EUR {totals.outstanding.toFixed(2)}
          </div>
        </div>
      </div>

      <div className="bg-white p-3 rounded-xl border flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <MagnifyingGlassIcon className="h-4 w-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice #, recipient, or description..."
            className="w-full pl-9 pr-3 py-1.5 text-sm border border-gray-300 rounded-lg"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | InvoiceStatus)}
          className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm bg-white"
        >
          <option value="all">All Statuses</option>
          <option value="Draft">Draft</option>
          <option value="Sent">Sent</option>
          <option value="Paid">Paid</option>
          <option value="Overdue">Overdue</option>
          <option value="Voided">Voided</option>
        </select>
      </div>

      <div className="bg-white rounded-xl border overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center text-sm text-gray-500">Loading invoices...</div>
        ) : (
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-gray-50 text-xs text-gray-600 uppercase">
              <tr>
                <th className="px-4 py-3 text-left">Invoice #</th>
                <th className="px-4 py-3 text-left">Recipient</th>
                <th className="px-4 py-3 text-left">Description</th>
                <th className="px-4 py-3 text-left">Due Date</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((inv) => (
                <tr key={inv.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-mono text-xs font-semibold">
                    {inv.invoice_number}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div className="font-medium text-gray-900">{inv.recipient_name}</div>
                    <div className="text-gray-500">{inv.recipient_email}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-700">{inv.description}</td>
                  <td className="px-4 py-3 text-xs text-gray-600">{inv.due_date}</td>
                  <td className="px-4 py-3 text-right font-semibold text-xs">
                    {inv.currency} {Number(inv.total_amount).toFixed(2)}
                  </td>
                  <td className="px-4 py-3">
                    <Badge className={STATUS_CLASS[inv.status]}>{inv.status}</Badge>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap text-xs">
                    <button
                      type="button"
                      onClick={() => handleDownloadPdf(inv)}
                      className="text-orange-600 hover:underline inline-flex items-center gap-0.5"
                    >
                      <ArrowDownTrayIcon className="h-3.5 w-3.5" />
                      PDF
                    </button>
                    {inv.status !== 'Voided' && (
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await sendInvoiceEmail(inv)
                          if (ok) {
                            toast.success(`Invoice emailed to ${inv.recipient_email}`)
                            await loadAll()
                          } else toast.error('Failed to send invoice email')
                        }}
                        className="text-blue-600 hover:underline inline-flex items-center gap-0.5"
                      >
                        <EnvelopeIcon className="h-3.5 w-3.5" />
                        Send
                      </button>
                    )}
                    {inv.status !== 'Paid' && inv.status !== 'Voided' && (
                      <button
                        type="button"
                        onClick={async () => {
                          await markInvoicePaid(inv, 'bank_transfer', currentUserId)
                          toast.success(`Invoice ${inv.invoice_number} marked Paid`)
                          await loadAll()
                        }}
                        className="text-emerald-600 hover:underline inline-flex items-center gap-0.5"
                      >
                        <CheckCircleIcon className="h-3.5 w-3.5" />
                        Mark Paid
                      </button>
                    )}
                    {inv.status !== 'Voided' && inv.status !== 'Paid' && (
                      <button
                        type="button"
                        onClick={async () => {
                          await updateInvoiceStatus(inv.id, 'Voided')
                          toast.success('Invoice voided')
                          await loadAll()
                        }}
                        className="text-red-600 hover:underline inline-flex items-center gap-0.5"
                      >
                        <NoSymbolIcon className="h-3.5 w-3.5" />
                        Void
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-xs text-gray-500">
                    No invoices found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center gap-2">
              <DocumentTextIcon className="h-5 w-5 text-orange-600" />
              <h3 className="font-bold text-gray-900">Create Invoice</h3>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Select Student (Optional)
                </label>
                <select
                  value={form.student_id}
                  onChange={(e) => {
                    const st = students.find((s) => s.id === e.target.value)
                    setForm({
                      ...form,
                      student_id: e.target.value,
                      recipient_name: st?.full_name || form.recipient_name,
                      recipient_email: st?.email || form.recipient_email,
                    })
                  }}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
                >
                  <option value="">-- Manual Recipient --</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name} ({s.email})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Recipient Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.recipient_name}
                    onChange={(e) => setForm({ ...form, recipient_name: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Recipient Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={form.recipient_email}
                    onChange={(e) => setForm({ ...form, recipient_email: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Description *
                </label>
                <input
                  type="text"
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Amount *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Tax</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.tax_amount}
                    onChange={(e) => setForm({ ...form, tax_amount: Number(e.target.value) })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Due Date</label>
                  <input
                    type="date"
                    value={form.due_date}
                    onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t">
              <Button type="button" variant="outline" onClick={() => setShowCreateModal(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Creating...' : 'Create Invoice'}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export default InvoiceManagement
