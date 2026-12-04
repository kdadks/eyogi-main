import React, { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  DocumentArrowDownIcon,
  EnvelopeIcon,
  PlusIcon,
  SwatchIcon,
  PencilSquareIcon,
  TrashIcon,
  XMarkIcon,
  NoSymbolIcon,
  MagnifyingGlassIcon,
  EyeIcon,
  ArrowPathIcon,
} from '@heroicons/react/24/outline'
import { Button } from '../ui/Button'
import { Badge } from '../ui/Badge'
import { getMembers } from '../../lib/api/members'
import {
  createDonationReceipt,
  DEFAULT_RECEIPT_TEMPLATE_DATA,
  deleteReceiptTemplate,
  generateNextReceiptNumber,
  getDonationReceipts,
  getReceiptTemplates,
  reissueDonationReceipt,
  sendReceiptEmail,
  updateDonationReceiptStatus,
  uploadReceiptPdfToStorage,
  type CreateDonationReceiptInput,
} from '../../lib/api/receipts'
import { downloadReceiptPDF, generateReceiptPDFBlob } from '../../lib/pdf/receiptGenerator'
import ReceiptTemplateEditorModal from './ReceiptTemplateEditorModal'
import type {
  DonationReceipt,
  DonationType,
  DonorType,
  Member,
  ReceiptTemplate,
} from '../../types/finance'

const DonationReceiptManagement: React.FC = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const { receiptId, templateId } = useParams<{ receiptId?: string; templateId?: string }>()

  const isTemplatesRoute = location.pathname.includes('/admin/donations/templates')
  const isNewTemplateRoute = location.pathname.endsWith('/admin/donations/templates/new')
  const isEditTemplateRoute = Boolean(templateId && location.pathname.includes('/templates/'))
  const isIssueRoute = location.pathname.endsWith('/admin/donations/issue')
  const isReissueRoute = Boolean(receiptId && location.pathname.endsWith('/reissue'))

  const [activeTab, setActiveTab] = useState<'repository' | 'templates'>(
    isTemplatesRoute ? 'templates' : 'repository',
  )
  const [receipts, setReceipts] = useState<DonationReceipt[]>([])
  const [templates, setTemplates] = useState<ReceiptTemplate[]>([])
  const [members, setMembers] = useState<Member[]>([])
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState<'all' | DonationType>('all')
  const [donorFilter, setDonorFilter] = useState<'all' | DonorType>('all')

  // Issue / Reissue Modal State
  const [issueModalStep, setIssueModalStep] = useState<'form' | 'preview'>('form')
  const [previewReceiptNumber, setPreviewReceiptNumber] = useState('')
  const [issuing, setIssuing] = useState(false)
  const [form, setForm] = useState<CreateDonationReceiptInput>({
    donor_type: 'Member',
    member_id: null,
    donor_name: '',
    donor_email: '',
    donor_phone: '',
    donor_address: '',
    donation_type: 'Membership Dues',
    amount: 25,
    currency: 'EUR',
    payment_method: 'Bank Transfer',
    payment_date: new Date().toISOString().slice(0, 10),
    template_id: null,
    notes: '',
  })

  const loadAll = async () => {
    setLoading(true)
    try {
      const [rData, tData, mData] = await Promise.all([
        getDonationReceipts(),
        getReceiptTemplates(),
        getMembers(),
      ])
      setReceipts(rData)
      setTemplates(tData)
      setMembers(mData)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load donations & receipts')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAll()
  }, [])

  // Sync tab with URL
  useEffect(() => {
    if (isTemplatesRoute) {
      setActiveTab('templates')
    } else if (location.pathname === '/admin/donations' || location.pathname === '/admin/receipts') {
      setActiveTab('repository')
    }
  }, [isTemplatesRoute, location.pathname])

  // Initialize form when entering /admin/donations/issue or /admin/donations/:receiptId/reissue
  useEffect(() => {
    if (isIssueRoute) {
      const firstActiveTemplate = templates.find((t) => t.is_active) || templates[0] || null
      const today = new Date().toISOString().slice(0, 10)
      setIssueModalStep('form')
      setForm({
        donor_type: 'Member',
        member_id: null,
        donor_name: '',
        donor_email: '',
        donor_phone: '',
        donor_address: '',
        donation_type: 'Membership Dues',
        amount: 25,
        currency: 'EUR',
        payment_method: 'Bank Transfer',
        payment_date: today,
        template_id: firstActiveTemplate?.id || null,
        notes: '',
      })
      generateNextReceiptNumber(today)
        .then(setPreviewReceiptNumber)
        .catch(() => setPreviewReceiptNumber('EYGI/REC/PREVIEW'))
    } else if (isReissueRoute && receiptId) {
      const existing = receipts.find((r) => r.id === receiptId)
      if (existing) {
        setIssueModalStep('form')
        setPreviewReceiptNumber(existing.receipt_number)
        setForm({
          receipt_number: existing.receipt_number,
          donor_type: existing.donor_type,
          member_id: existing.member_id || null,
          donor_name: existing.donor_name,
          donor_email: existing.donor_email,
          donor_phone: existing.donor_phone || '',
          donor_address: existing.donor_address || '',
          donation_type: existing.donation_type,
          amount: existing.amount,
          currency: existing.currency || 'EUR',
          payment_method: existing.payment_method,
          payment_date: existing.payment_date,
          template_id: existing.template_id || null,
          notes: existing.notes || '',
        })
      }
    }
  }, [isIssueRoute, isReissueRoute, receiptId, receipts, templates])

  const templateMap = useMemo(() => new Map(templates.map((t) => [t.id, t])), [templates])

  const editingTemplate = useMemo(
    () => (isEditTemplateRoute && templateId ? templateMap.get(templateId) || null : null),
    [isEditTemplateRoute, templateId, templateMap],
  )

  const filteredReceipts = useMemo(() => {
    const q = search.trim().toLowerCase()
    return receipts.filter((r) => {
      if (typeFilter !== 'all' && r.donation_type !== typeFilter) return false
      if (donorFilter !== 'all' && r.donor_type !== donorFilter) return false
      if (!q) return true
      return (
        r.receipt_number.toLowerCase().includes(q) ||
        r.donor_name.toLowerCase().includes(q) ||
        r.donor_email.toLowerCase().includes(q)
      )
    })
  }, [receipts, search, typeFilter, donorFilter])

  const handleSelectMember = (memberId: string) => {
    const member = members.find((m) => m.id === memberId)
    if (!member) {
      setForm((prev) => ({ ...prev, member_id: null }))
      return
    }
    setForm((prev) => ({
      ...prev,
      member_id: member.id,
      donor_type: 'Member',
      donor_name: member.full_name,
      donor_email: member.email,
      donor_phone: member.phone || '',
      donor_address: member.address || '',
      amount: prev.donation_type === 'Membership Dues' ? member.payment_amount : prev.amount,
    }))
  }

  const validateReceiptForm = (): boolean => {
    if (!form.donor_name.trim() || !form.donor_email.trim()) {
      toast.error('Donor Name and Email are required')
      return false
    }
    if (Number(form.amount) <= 0) {
      toast.error('Amount must be greater than 0')
      return false
    }
    return true
  }

  const handlePreviewClick = async () => {
    if (!validateReceiptForm()) return
    if (isIssueRoute) {
      const nextNum = await generateNextReceiptNumber(form.payment_date).catch(
        () => previewReceiptNumber || 'EYGI/REC/PREVIEW',
      )
      setPreviewReceiptNumber(nextNum)
    }
    setIssueModalStep('preview')
  }

  const handleIssueOrReissueSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validateReceiptForm()) return
    setIssuing(true)
    try {
      let savedReceipt: DonationReceipt
      if (isReissueRoute && receiptId) {
        savedReceipt = await reissueDonationReceipt(receiptId, form)
        toast.success(`Receipt ${savedReceipt.receipt_number} updated & reissued`)
      } else {
        savedReceipt = await createDonationReceipt({
          ...form,
          receipt_number: previewReceiptNumber || undefined,
        })
        toast.success(`Receipt ${savedReceipt.receipt_number} issued`)
      }

      const tpl = savedReceipt.template_id
        ? templateMap.get(savedReceipt.template_id)
        : templates[0] || null

      // Generate PDF and store in Supabase Storage ('media' bucket -> receipts/)
      try {
        const pdfBlob = await generateReceiptPDFBlob(savedReceipt, tpl)
        savedReceipt = await uploadReceiptPdfToStorage(savedReceipt, pdfBlob)
      } catch (storageErr) {
        console.warn('Receipt PDF storage upload skipped:', storageErr)
      }

      // Automatically send receipt to donor's email ID
      const sent = await sendReceiptEmail(savedReceipt, tpl)
      if (sent) {
        toast.success(`Receipt emailed to ${savedReceipt.donor_email}`)
      } else {
        toast('Receipt saved to repository, but email delivery is currently unavailable', {
          icon: 'ℹ️',
        })
      }

      navigate('/admin/donations')
      await loadAll()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to issue receipt')
    } finally {
      setIssuing(false)
    }
  }

  const handleDownloadPdf = async (receipt: DonationReceipt) => {
    try {
      if (receipt.pdf_url) {
        window.open(receipt.pdf_url, '_blank', 'noopener,noreferrer')
        return
      }
      const tpl = receipt.template_id ? templateMap.get(receipt.template_id) : templates[0] || null
      await downloadReceiptPDF(receipt, tpl)
      toast.success(`Downloaded ${receipt.receipt_number}.pdf`)
    } catch {
      toast.error('Failed to download receipt PDF')
    }
  }

  const handleSendEmail = async (receipt: DonationReceipt) => {
    const tpl = receipt.template_id ? templateMap.get(receipt.template_id) : templates[0] || null
    const sent = await sendReceiptEmail(receipt, tpl)
    if (sent) {
      toast.success(`Receipt emailed to ${receipt.donor_email}`)
      await loadAll()
    } else {
      toast.error('Email delivery failed or email service is unavailable')
    }
  }

  const handleVoidReceipt = async (receipt: DonationReceipt) => {
    if (!window.confirm(`Void receipt ${receipt.receipt_number}?`)) return
    try {
      await updateDonationReceiptStatus(receipt.id, 'Voided')
      toast.success('Receipt voided')
      await loadAll()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to void receipt')
    }
  }

  const handleDeleteTemplate = async (tpl: ReceiptTemplate) => {
    if (!window.confirm(`Delete receipt template "${tpl.name}"?`)) return
    try {
      await deleteReceiptTemplate(tpl.id)
      toast.success('Template deleted')
      await loadAll()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete template')
    }
  }

  const selectedTemplateData =
    (form.template_id ? templateMap.get(form.template_id)?.template_data : null) ||
    templates[0]?.template_data ||
    DEFAULT_RECEIPT_TEMPLATE_DATA

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Donations &amp; Receipt Generation</h1>
          <p className="text-sm text-gray-600">
            Issue PDF &amp; email receipts for recurring membership dues and one-off donations, store
            them in cloud storage, and customize receipt templates.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => navigate('/admin/donations/templates/new')}
            className="inline-flex items-center gap-2"
          >
            <SwatchIcon className="h-4 w-4" />
            <span>New Template</span>
          </Button>
          <Button
            onClick={() => navigate('/admin/donations/issue')}
            className="inline-flex items-center gap-2"
          >
            <PlusIcon className="h-4 w-4" />
            <span>Issue Receipt</span>
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200 flex gap-6">
        <button
          type="button"
          onClick={() => {
            setActiveTab('repository')
            navigate('/admin/donations')
          }}
          className={`pb-3 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'repository'
              ? 'border-orange-600 text-orange-600'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          Issued Receipts Repository ({receipts.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('templates')
            navigate('/admin/donations/templates')
          }}
          className={`pb-3 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'templates'
              ? 'border-orange-600 text-orange-600'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          Receipt Templates ({templates.length})
        </button>
      </div>

      {activeTab === 'repository' ? (
        <div className="space-y-4">
          {/* Filters */}
          <div className="bg-white rounded-xl border border-gray-200 p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="md:col-span-2 relative">
              <MagnifyingGlassIcon className="h-4 w-4 text-gray-400 absolute left-3 top-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by receipt #, donor name, or email..."
                className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
            </div>
            <select
              aria-label="Filter by contribution type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | DonationType)}
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
            >
              <option value="all">All Contribution Types</option>
              <option value="Membership Dues">Membership Dues</option>
              <option value="One-Off Donation">One-Off Donation</option>
            </select>
            <select
              aria-label="Filter by donor type"
              value={donorFilter}
              onChange={(e) => setDonorFilter(e.target.value as 'all' | DonorType)}
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
            >
              <option value="all">All Donors</option>
              <option value="Member">Members</option>
              <option value="Non-Member">Non-Members</option>
            </select>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            {loading ? (
              <div className="p-10 text-center text-sm text-gray-500">Loading receipts...</div>
            ) : filteredReceipts.length === 0 ? (
              <div className="p-10 text-center text-sm text-gray-500">
                No receipts issued yet. Click &ldquo;Issue Receipt&rdquo; to generate one.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200 text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left font-semibold text-gray-600">Receipt #</th>
                      <th className="px-4 py-3 text-left font-semibold text-gray-600">Donor</th>
                      <th className="px-4 py-3 text-left font-semibold text-gray-600">Type</th>
                      <th className="px-4 py-3 text-left font-semibold text-gray-600">Date</th>
                      <th className="px-4 py-3 text-left font-semibold text-gray-600">Amount</th>
                      <th className="px-4 py-3 text-left font-semibold text-gray-600">Email</th>
                      <th className="px-4 py-3 text-left font-semibold text-gray-600">Status</th>
                      <th className="px-4 py-3 text-right font-semibold text-gray-600">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredReceipts.map((r) => (
                      <tr key={r.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3">
                          <div className="font-mono text-xs font-semibold text-orange-700">
                            {r.receipt_number}
                          </div>
                          {r.pdf_url && (
                            <span className="text-[10px] text-emerald-700 font-medium">
                              Stored in DB
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-gray-900">{r.donor_name}</div>
                          <div className="text-xs text-gray-500">
                            {r.donor_email} • {r.donor_type}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-gray-700">{r.donation_type}</td>
                        <td className="px-4 py-3 text-gray-700">{r.payment_date}</td>
                        <td className="px-4 py-3 font-semibold text-gray-900">
                          {r.currency} {r.amount.toFixed(2)}
                        </td>
                        <td className="px-4 py-3">
                          {r.email_sent ? (
                            <Badge className="bg-emerald-100 text-emerald-800">Sent</Badge>
                          ) : (
                            <Badge variant="outline" className="text-gray-500">
                              Not Sent
                            </Badge>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            className={
                              r.status === 'Issued'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-gray-200 text-gray-600'
                            }
                          >
                            {r.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right space-x-1">
                          <button
                            type="button"
                            onClick={() => handleDownloadPdf(r)}
                            className="p-1.5 text-gray-500 hover:text-orange-600 rounded"
                            title="Download PDF Receipt"
                          >
                            <DocumentArrowDownIcon className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSendEmail(r)}
                            className="p-1.5 text-gray-500 hover:text-blue-600 rounded"
                            title="Resend Receipt Email"
                          >
                            <EnvelopeIcon className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate(`/admin/donations/${r.id}/reissue`)}
                            className="p-1.5 text-gray-500 hover:text-indigo-600 rounded"
                            title="Edit & Reissue Receipt"
                          >
                            <ArrowPathIcon className="h-4 w-4" />
                          </button>
                          {r.status === 'Issued' && (
                            <button
                              type="button"
                              onClick={() => handleVoidReceipt(r)}
                              className="p-1.5 text-gray-500 hover:text-red-600 rounded"
                              title="Void Receipt"
                            >
                              <NoSymbolIcon className="h-4 w-4" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.length === 0 ? (
            <div className="col-span-full bg-white rounded-xl border border-gray-200 p-10 text-center text-sm text-gray-500">
              No custom receipt templates yet. A default template is used automatically, or click
              &ldquo;New Template&rdquo; to customize logos, headers, footers, and signatures.
            </div>
          ) : (
            templates.map((tpl) => (
              <div
                key={tpl.id}
                className="bg-white rounded-xl border border-gray-200 p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold text-gray-900">{tpl.name}</h3>
                    <Badge
                      className={
                        tpl.is_active
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-gray-100 text-gray-600'
                      }
                    >
                      {tpl.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    Layout:{' '}
                    <span className="capitalize font-medium">
                      {tpl.template_data?.layout || 'classic'}
                    </span>
                  </p>
                  <p className="text-xs text-gray-600 mt-2">
                    {tpl.template_data?.organization_name}
                  </p>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => navigate(`/admin/donations/templates/${tpl.id}/edit`)}
                    className="inline-flex items-center gap-1"
                  >
                    <PencilSquareIcon className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleDeleteTemplate(tpl)}
                    className="text-red-600 hover:bg-red-50"
                  >
                    <TrashIcon className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Dedicated Route Modal: Record Donation & Issue Receipt OR Edit & Reissue */}
      {(isIssueRoute || isReissueRoute) && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-2xl w-full max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b">
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  {isReissueRoute
                    ? `Edit & Reissue Receipt (${previewReceiptNumber})`
                    : 'Record Donation & Issue Receipt'}
                </h2>
                <p className="text-xs text-gray-500">
                  Preview the receipt before issuing. Upon issue, the PDF is stored and emailed
                  automatically to the donor.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/admin/donations')}
                className="p-1 text-gray-400 hover:text-gray-600"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            </div>

            {issueModalStep === 'form' ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  handleIssueOrReissueSubmit(e)
                }}
                className="p-6 space-y-4"
              >
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Contribution Type
                    </label>
                    <select
                      value={form.donation_type}
                      onChange={(e) => {
                        const val = e.target.value as DonationType
                        setForm((prev) => ({
                          ...prev,
                          donation_type: val,
                          donor_type: val === 'Membership Dues' ? 'Member' : prev.donor_type,
                        }))
                      }}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
                    >
                      <option value="Membership Dues">Membership Dues</option>
                      <option value="One-Off Donation">One-Off Donation</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Donor Type
                    </label>
                    <select
                      value={form.donor_type}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          donor_type: e.target.value as DonorType,
                          member_id: e.target.value === 'Non-Member' ? null : form.member_id,
                        })
                      }
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
                    >
                      <option value="Member">Existing Member</option>
                      <option value="Non-Member">Non-Member</option>
                    </select>
                  </div>
                </div>

                {form.donor_type === 'Member' && (
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Select Member
                    </label>
                    <select
                      value={form.member_id || ''}
                      onChange={(e) => handleSelectMember(e.target.value)}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
                    >
                      <option value="">-- Select a registered member --</option>
                      {members.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.full_name} ({m.member_number}) — EUR {m.payment_amount.toFixed(2)}/
                          {m.payment_frequency}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Donor Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={form.donor_name}
                      onChange={(e) => setForm({ ...form, donor_name: e.target.value })}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Donor Email *
                    </label>
                    <input
                      type="email"
                      required
                      value={form.donor_email}
                      onChange={(e) => setForm({ ...form, donor_email: e.target.value })}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Amount (EUR) *
                    </label>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      required
                      value={form.amount}
                      onChange={(e) =>
                        setForm({ ...form, amount: parseFloat(e.target.value) || 0 })
                      }
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Payment Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={form.payment_date}
                      onChange={(e) => setForm({ ...form, payment_date: e.target.value })}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Payment Method
                    </label>
                    <select
                      value={form.payment_method}
                      onChange={(e) => setForm({ ...form, payment_method: e.target.value })}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
                    >
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="Card">Card</option>
                      <option value="SumUp">SumUp</option>
                      <option value="Stripe">Stripe</option>
                      <option value="Cash">Cash</option>
                      <option value="Cheque">Cheque</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Receipt Template
                    </label>
                    <select
                      value={form.template_id || ''}
                      onChange={(e) => setForm({ ...form, template_id: e.target.value || null })}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
                    >
                      <option value="">Default Template</option>
                      {templates.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Notes</label>
                  <textarea
                    rows={2}
                    value={form.notes || ''}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>

                <div className="flex flex-wrap justify-between items-center gap-3 pt-4 border-t">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handlePreviewClick}
                    className="inline-flex items-center gap-1.5"
                  >
                    <EyeIcon className="h-4 w-4" />
                    <span>Preview Receipt</span>
                  </Button>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => navigate('/admin/donations')}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" disabled={issuing}>
                      {issuing
                        ? 'Processing...'
                        : isReissueRoute
                          ? 'Reissue & Email Receipt'
                          : 'Issue & Email Receipt'}
                    </Button>
                  </div>
                </div>
              </form>
            ) : (
              <div className="p-6 space-y-5">
                {/* Live Receipt Preview */}
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                  <div
                    className="p-5 flex items-center justify-between gap-3"
                    style={{
                      backgroundColor:
                        selectedTemplateData.layout === 'minimal'
                          ? '#ffffff'
                          : selectedTemplateData.primary_color,
                      color:
                        selectedTemplateData.layout === 'minimal'
                          ? selectedTemplateData.accent_color
                          : '#ffffff',
                      borderBottom:
                        selectedTemplateData.layout === 'minimal'
                          ? `3px solid ${selectedTemplateData.primary_color}`
                          : 'none',
                    }}
                  >
                    {selectedTemplateData.logo_url ? (
                      <img
                        src={selectedTemplateData.logo_url}
                        alt="Logo"
                        className="h-10 w-10 object-contain"
                      />
                    ) : (
                      <div className="h-10 w-10" />
                    )}
                    <div className="text-center flex-1">
                      <div className="font-bold text-sm">
                        {selectedTemplateData.organization_name}
                      </div>
                      <div className="text-[11px] opacity-90">
                        {selectedTemplateData.header_title}
                      </div>
                      <div className="text-[10px] opacity-75">
                        {[
                          selectedTemplateData.organization_address,
                          selectedTemplateData.charity_number,
                        ]
                          .filter(Boolean)
                          .join(' • ')}
                      </div>
                    </div>
                    {selectedTemplateData.secondary_logo_url ? (
                      <img
                        src={selectedTemplateData.secondary_logo_url}
                        alt="Secondary Logo"
                        className="h-10 w-10 object-contain"
                      />
                    ) : (
                      <div className="h-10 w-10" />
                    )}
                  </div>

                  <div className="p-5 space-y-4 text-xs">
                    <div className="bg-gray-50 rounded-lg p-3 flex justify-between">
                      <div>
                        <div className="font-bold text-gray-800">
                          Receipt: {previewReceiptNumber || 'EYGI/REC/PREVIEW'}
                        </div>
                        <div className="text-gray-500">Date: {form.payment_date}</div>
                      </div>
                      <div className="text-right text-gray-600">
                        <div>Status: Issued</div>
                        <div>Method: {form.payment_method}</div>
                      </div>
                    </div>

                    <div>
                      <div className="font-semibold text-gray-700 mb-1">Received From</div>
                      <div className="text-gray-900 font-medium">{form.donor_name}</div>
                      <div className="text-gray-500">{form.donor_email}</div>
                      {form.donor_address && (
                        <div className="text-gray-500">{form.donor_address}</div>
                      )}
                    </div>

                    <div className="border-t pt-3 flex justify-between items-center">
                      <span className="font-medium text-gray-700">{form.donation_type}</span>
                      <span
                        className="font-extrabold text-base"
                        style={{ color: selectedTemplateData.primary_color }}
                      >
                        {form.currency || 'EUR'} {Number(form.amount).toFixed(2)}
                      </span>
                    </div>

                    {form.notes && (
                      <div className="text-gray-600 border-t pt-2">
                        <strong>Notes:</strong> {form.notes}
                      </div>
                    )}
                  </div>

                  <div className="p-5 pt-2 space-y-3">
                    <div className="flex justify-end">
                      <div className="text-center w-40">
                        {selectedTemplateData.signature_url && (
                          <img
                            src={selectedTemplateData.signature_url}
                            alt="Signature"
                            className="h-8 mx-auto object-contain mb-1"
                          />
                        )}
                        <div className="border-t border-gray-300 pt-1 text-[11px] font-semibold text-gray-800">
                          {selectedTemplateData.signature_name || 'Authorized Signatory'}
                        </div>
                        <div className="text-[10px] text-gray-500">
                          {selectedTemplateData.signature_title}
                        </div>
                      </div>
                    </div>
                    <div className="border-t pt-2 text-center text-[10px] text-gray-500">
                      {selectedTemplateData.footer_text}
                    </div>
                  </div>
                </div>

                <div className="flex justify-between items-center pt-3 border-t">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIssueModalStep('form')}
                  >
                    Back to Edit
                  </Button>
                  <Button
                    type="button"
                    disabled={issuing}
                    onClick={(e) => handleIssueOrReissueSubmit(e)}
                  >
                    {issuing
                      ? 'Issuing & Sending...'
                      : isReissueRoute
                        ? 'Confirm Reissue & Email'
                        : 'Confirm Issue & Email'}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Dedicated Route Modal: Create or Edit Receipt Template */}
      <ReceiptTemplateEditorModal
        isOpen={isNewTemplateRoute || isEditTemplateRoute}
        template={editingTemplate}
        onClose={() => navigate('/admin/donations/templates')}
        onSaved={() => {
          loadAll()
        }}
      />
    </div>
  )
}

export default DonationReceiptManagement
