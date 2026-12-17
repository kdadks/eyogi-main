import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  ShieldCheckIcon,
  DocumentTextIcon,
  PlusIcon,
  EyeIcon,
  ArrowDownTrayIcon,
  TrashIcon,
  PencilSquareIcon,
  CheckBadgeIcon,
  MagnifyingGlassIcon,
  ClipboardDocumentCheckIcon,
} from '@heroicons/react/24/outline'
import { Button } from '../ui/Button'
import { Badge } from '../ui/Badge'
import { useSupabaseAuth } from '../../contexts/AuthContextTypes'
import { useWebsiteAuth } from '../../contexts/WebsiteAuthContext'
import { DEFAULT_RECEIPT_TEMPLATE_DATA, getReceiptTemplates } from '../../lib/api/receipts'
import type { ReceiptTemplate } from '../../types/finance'
import { DEFAULT_IRISH_LAW_POLICY_TEMPLATES } from '../../lib/data/irishLawTemplates'
import {
  deletePolicyOrSop,
  getPoliciesAndSops,
  getPolicyAcknowledgments,
  savePolicyOrSop,
  seedDefaultIrishLawPolicyTemplates,
  type PolicyAcknowledgmentRecord,
  type PolicySopRecord,
} from '../../lib/api/documents'
import { downloadBrandedDocumentPDF } from '../../lib/pdf/legalDocumentGenerator'
import SignaturePadInput from '../common/SignaturePadInput'

const POLICY_CATEGORIES = [
  'Child Safeguarding & Vetting',
  'Charity Governance',
  'GDPR & Data Protection',
  'HR & Teaching Staff',
  'Finance & Fundraising',
  'Health & Safety',
  'Academic Operations',
]

const STATUS_BADGE: Record<PolicySopRecord['status'], string> = {
  Draft: 'bg-gray-100 text-gray-800',
  'Under Review': 'bg-amber-100 text-amber-800',
  Active: 'bg-emerald-100 text-emerald-800',
  Archived: 'bg-slate-200 text-slate-700',
}

export const PolicyManagement: React.FC = () => {
  const location = useLocation()
  const navigate = useNavigate()
  const { policyId } = useParams<{ policyId?: string }>()
  const { user: authUser } = useSupabaseAuth()
  const { user: websiteUser } = useWebsiteAuth()
  const currentUserId = authUser?.id || websiteUser?.id || null

  const isTemplatesRoute = location.pathname.endsWith('/policies/templates')

  const [activeTab, setActiveTab] = useState<'policies' | 'templates' | 'compliance'>(
    isTemplatesRoute ? 'templates' : 'policies',
  )

  const [items, setItems] = useState<PolicySopRecord[]>([])
  const [acknowledgments, setAcknowledgments] = useState<PolicyAcknowledgmentRecord[]>([])
  const [brandingTemplates, setBrandingTemplates] = useState<ReceiptTemplate[]>([])
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState<'all' | 'policy' | 'sop'>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | PolicySopRecord['status']>('all')

  const [editorOpen, setEditorOpen] = useState(false)
  const [editorStep, setEditorStep] = useState<'form' | 'preview'>('form')
  const [saving, setSaving] = useState(false)
  const [previewingPolicy, setPreviewingPolicy] = useState<PolicySopRecord | null>(null)
  const [templateBrandingId, setTemplateBrandingId] = useState<string>('')
  const [templateSignatoryRole, setTemplateSignatoryRole] = useState<'President' | 'Secretary'>(
    'President',
  )
  const [templateSignatoryName, setTemplateSignatoryName] = useState<string>('')
  const [templateSignatureUrl, setTemplateSignatureUrl] = useState<string>('')

  const [form, setForm] = useState<{
    id?: string
    document_type: 'policy' | 'sop'
    title: string
    category: string
    statutory_reference: string
    version: string
    status: PolicySopRecord['status']
    content: string
    change_summary: string
    target_roles: string[]
    requires_acknowledgment: boolean
    effective_date: string
    next_review_date: string
    branding_template_id: string
    org_signatory_role: 'President' | 'Secretary'
    org_signatory_name: string
    org_signature_url: string
    is_public: boolean
  }>({
    document_type: 'policy',
    title: '',
    category: POLICY_CATEGORIES[0],
    statutory_reference: '',
    version: '1.0',
    status: 'Draft',
    content: '',
    change_summary: '',
    target_roles: ['teacher'],
    requires_acknowledgment: true,
    effective_date: new Date().toISOString().slice(0, 10),
    next_review_date: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
    branding_template_id: '',
    org_signatory_role: 'President',
    org_signatory_name: '',
    org_signature_url: '',
    is_public: false,
  })

  useEffect(() => {
    if (isTemplatesRoute) setActiveTab('templates')
  }, [isTemplatesRoute])

  const loadAll = useCallback(async () => {
    setLoading(true)
    try {
      await seedDefaultIrishLawPolicyTemplates(currentUserId || undefined).catch(() => 0)
      const [allRows, acks, bTpls] = await Promise.all([
        getPoliciesAndSops({ includeTemplates: true }),
        getPolicyAcknowledgments(),
        getReceiptTemplates().catch(() => [] as ReceiptTemplate[]),
      ])
      setItems(allRows)
      setAcknowledgments(acks)
      setBrandingTemplates(bTpls)
      const defBrand = bTpls.find((b) => b.is_active) || bTpls[0]
      if (defBrand) {
        setTemplateBrandingId((prev) => prev || defBrand.id)
      }
    } finally {
      setLoading(false)
    }
  }, [currentUserId])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  // Handle direct /admin/policies/:policyId/preview route
  useEffect(() => {
    if (policyId && items.length > 0) {
      const match = items.find((i) => i.id === policyId)
      if (match) setPreviewingPolicy(match)
    }
  }, [policyId, items])

  const managedPolicies = useMemo(
    () => items.filter((i) => !i.is_system_template),
    [items],
  )
  const systemTemplates = useMemo(
    () => items.filter((i) => i.is_system_template),
    [items],
  )

  const filteredManaged = useMemo(() => {
    const q = search.trim().toLowerCase()
    return managedPolicies.filter((p) => {
      if (typeFilter !== 'all' && p.document_type !== typeFilter) return false
      if (statusFilter !== 'all' && p.status !== statusFilter) return false
      if (!q) return true
      return (
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.statutory_reference || '').toLowerCase().includes(q)
      )
    })
  }, [managedPolicies, typeFilter, statusFilter, search])

  const ackCountMap = useMemo(() => {
    const map = new Map<string, number>()
    for (const a of acknowledgments) {
      const key = `${a.policy_id}:${a.policy_version}`
      map.set(key, (map.get(key) || 0) + 1)
    }
    return map
  }, [acknowledgments])

  const openNewFromTemplate = (tpl: {
    document_type: 'policy' | 'sop'
    title: string
    category: string
    statutory_reference?: string | null
    content: string
    target_roles: string[]
    requires_acknowledgment: boolean
    is_public: boolean
  }) => {
    const defaultBrand =
      brandingTemplates.find((b) => b.id === templateBrandingId) ||
      brandingTemplates.find((b) => b.is_active) ||
      brandingTemplates[0]
    setForm({
      document_type: tpl.document_type,
      title: tpl.title,
      category: tpl.category,
      statutory_reference: tpl.statutory_reference || '',
      version: '1.0',
      status: 'Draft',
      content: tpl.content,
      change_summary: 'Created from predefined Irish-law governance template',
      target_roles: tpl.target_roles.length ? tpl.target_roles : ['teacher'],
      requires_acknowledgment: tpl.requires_acknowledgment,
      effective_date: new Date().toISOString().slice(0, 10),
      next_review_date: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
      branding_template_id: defaultBrand?.id || '',
      org_signatory_role: templateSignatoryRole,
      org_signatory_name: templateSignatoryName,
      org_signature_url: templateSignatureUrl,
      is_public: tpl.is_public,
    })
    setEditorStep('form')
    setEditorOpen(true)
  }

  const openEditPolicy = (policy: PolicySopRecord) => {
    const parts = (policy.version || '1.0').split('.')
    const nextMinor =
      parts.length === 2 && !Number.isNaN(Number(parts[1]))
        ? `${parts[0]}.${Number(parts[1]) + 1}`
        : policy.version
    setForm({
      id: policy.id,
      document_type: policy.document_type,
      title: policy.title,
      category: policy.category,
      statutory_reference: policy.statutory_reference || '',
      version: policy.status === 'Active' ? nextMinor : policy.version,
      status: policy.status,
      content: policy.content,
      change_summary: policy.change_summary || '',
      target_roles: policy.target_roles || [],
      requires_acknowledgment: policy.requires_acknowledgment,
      effective_date: policy.effective_date || new Date().toISOString().slice(0, 10),
      next_review_date:
        policy.next_review_date || new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
      branding_template_id: policy.branding_template_id || templateBrandingId || '',
      org_signatory_role: templateSignatoryRole,
      org_signatory_name: templateSignatoryName,
      org_signature_url: templateSignatureUrl,
      is_public: policy.is_public,
    })
    setEditorStep('form')
    setEditorOpen(true)
  }

  const toggleTargetRole = (role: string) => {
    setForm((prev) => ({
      ...prev,
      target_roles: prev.target_roles.includes(role)
        ? prev.target_roles.filter((r) => r !== role)
        : [...prev.target_roles, role],
    }))
  }

  const activeBranding =
    brandingTemplates.find((b) => b.id === form.branding_template_id) || brandingTemplates[0] || null
  const brandingData = activeBranding?.template_data || DEFAULT_RECEIPT_TEMPLATE_DATA

  const handleSave = async (overrideStatus?: PolicySopRecord['status']) => {
    if (!form.title.trim() || !form.content.trim()) {
      toast.error('Title and policy/SOP content are required')
      return
    }
    setSaving(true)
    try {
      const nextStatus = overrideStatus || form.status
      await savePolicyOrSop(
        {
          id: form.id,
          document_type: form.document_type,
          title: form.title,
          category: form.category,
          statutory_reference: form.statutory_reference,
          is_system_template: false,
          version: form.version,
          status: nextStatus,
          content: form.content,
          change_summary: form.change_summary,
          target_roles: form.target_roles,
          requires_acknowledgment: form.requires_acknowledgment,
          effective_date: form.effective_date,
          next_review_date: form.next_review_date,
          branding_template_id: form.branding_template_id || null,
          is_public: form.is_public,
          created_by: currentUserId,
        },
        activeBranding,
        {
          role: form.org_signatory_role,
          name: form.org_signatory_name || templateSignatoryName,
          signatureUrl: form.org_signature_url || templateSignatureUrl || undefined,
        },
      )
      toast.success(
        nextStatus === 'Active'
          ? `Published "${form.title}" (v${form.version}) & archived branded PDF`
          : `Saved "${form.title}" as ${nextStatus}`,
      )
      setEditorOpen(false)
      await loadAll()
      setActiveTab('policies')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save policy/SOP')
    } finally {
      setSaving(false)
    }
  }

  const handleExportPdf = async (policy: PolicySopRecord, overrideBrandingId?: string) => {
    const targetBrandId = overrideBrandingId || policy.branding_template_id || templateBrandingId
    const tpl =
      brandingTemplates.find((b) => b.id === targetBrandId) ||
      brandingTemplates[0] ||
      null
    await downloadBrandedDocumentPDF(
      {
        referenceNumber: `EYGI-${policy.document_type.toUpperCase()}-v${policy.version}`,
        title: policy.title,
        documentTypeLabel: policy.title,
        jurisdiction: policy.statutory_reference || 'Ireland',
        effectiveDate: policy.effective_date || new Date().toISOString().slice(0, 10),
        version: policy.version,
        bodyText: policy.content,
        orgSignatoryTitle: templateSignatoryRole,
        orgSignatoryName: templateSignatoryName.trim() || templateSignatoryRole,
        orgSignatureUrl: templateSignatureUrl || undefined,
      },
      tpl,
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Policies &amp; Standard Operating Procedures (SOPs)
          </h1>
          <p className="text-sm text-gray-600 mt-0.5">
            Irish-law charity, Children First safeguarding, GDPR &amp; governance policies with
            version control, branded PDF export, and mandatory acknowledgment tracking.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setActiveTab('templates')
              navigate('/admin/policies/templates')
            }}
          >
            Browse Irish-Law Templates (
            {systemTemplates.length || DEFAULT_IRISH_LAW_POLICY_TEMPLATES.length})
          </Button>
          <Button
            size="sm"
            onClick={() =>
              openNewFromTemplate({
                document_type: 'policy',
                title: '',
                category: POLICY_CATEGORIES[0],
                statutory_reference: '',
                content: '',
                target_roles: ['teacher'],
                requires_acknowledgment: true,
                is_public: false,
              })
            }
            className="inline-flex items-center gap-1.5 bg-orange-600 hover:bg-orange-700 text-white"
          >
            <PlusIcon className="h-4 w-4" />
            Create Policy / SOP
          </Button>
        </div>
      </div>

      {/* Stats Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border p-4">
          <div className="text-xs font-medium text-gray-500">Active Policies &amp; SOPs</div>
          <div className="text-2xl font-bold text-emerald-600 mt-1">
            {managedPolicies.filter((p) => p.status === 'Active').length}
          </div>
        </div>
        <div className="bg-white rounded-xl border p-4">
          <div className="text-xs font-medium text-gray-500">Drafts / Under Review</div>
          <div className="text-2xl font-bold text-amber-600 mt-1">
            {managedPolicies.filter((p) => p.status === 'Draft' || p.status === 'Under Review').length}
          </div>
        </div>
        <div className="bg-white rounded-xl border p-4">
          <div className="text-xs font-medium text-gray-500">Irish-Law Predefined Templates</div>
          <div className="text-2xl font-bold text-orange-600 mt-1">
            {systemTemplates.length || DEFAULT_IRISH_LAW_POLICY_TEMPLATES.length}
          </div>
        </div>
        <div className="bg-white rounded-xl border p-4">
          <div className="text-xs font-medium text-gray-500">Recorded Acknowledgments</div>
          <div className="text-2xl font-bold text-blue-600 mt-1">{acknowledgments.length}</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-3">
        {[
          { id: 'policies', label: `Policies & SOPs (${managedPolicies.length})`, path: '/admin/policies' },
          {
            id: 'templates',
            label: `Irish-Law Charity & Children Templates (${systemTemplates.length || DEFAULT_IRISH_LAW_POLICY_TEMPLATES.length})`,
            path: '/admin/policies/templates',
          },
          {
            id: 'compliance',
            label: `Acknowledgment Compliance (${acknowledgments.length})`,
            path: '/admin/policies',
          },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setActiveTab(t.id as typeof activeTab)
              if (t.path !== location.pathname) navigate(t.path)
            }}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
              activeTab === t.id
                ? 'bg-orange-600 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'policies' && (
        <>
          <div className="flex flex-col sm:flex-row gap-3 bg-white p-3 rounded-xl border">
            <div className="relative flex-1">
              <MagnifyingGlassIcon className="h-4 w-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, category, or Irish statute..."
                className="w-full pl-9 pr-3 py-1.5 text-sm border border-gray-300 rounded-lg"
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | 'policy' | 'sop')}
              className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm bg-white"
            >
              <option value="all">All Types</option>
              <option value="policy">Policies</option>
              <option value="sop">SOPs</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | PolicySopRecord['status'])
              }
              className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm bg-white"
            >
              <option value="all">All Statuses</option>
              <option value="Draft">Draft</option>
              <option value="Under Review">Under Review</option>
              <option value="Active">Active</option>
              <option value="Archived">Archived</option>
            </select>
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-gray-500 bg-white rounded-xl border">
              Loading policies and SOPs...
            </div>
          ) : filteredManaged.length === 0 ? (
            <div className="p-8 text-center text-sm text-gray-500 bg-white rounded-xl border space-y-3">
              <p>No custom/published policies or SOPs yet.</p>
              <Button
                size="sm"
                onClick={() => {
                  setActiveTab('templates')
                  navigate('/admin/policies/templates')
                }}
              >
                Start from an Irish-Law Template
              </Button>
            </div>
          ) : (
            <div className="bg-white rounded-xl border overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead className="bg-gray-50 text-xs text-gray-600 uppercase">
                  <tr>
                    <th className="px-4 py-3 text-left">Policy / SOP</th>
                    <th className="px-4 py-3 text-left">Category &amp; Statute</th>
                    <th className="px-4 py-3 text-left">Audience</th>
                    <th className="px-4 py-3 text-left">Version</th>
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-left">Acks</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredManaged.map((p) => (
                    <tr key={p.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Badge className="bg-orange-50 text-orange-700 uppercase text-[10px]">
                            {p.document_type}
                          </Badge>
                          <span className="font-semibold text-gray-900">{p.title}</span>
                        </div>
                        {p.is_public && (
                          <span className="text-[11px] text-emerald-700">Publicly visible on /policies</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-medium text-gray-800">{p.category}</div>
                        <div className="text-gray-500">{p.statutory_reference || 'Ireland'}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-600">
                        {p.target_roles.join(', ') || 'All'}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">v{p.version}</td>
                      <td className="px-4 py-3">
                        <Badge className={STATUS_BADGE[p.status]}>{p.status}</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold text-blue-700">
                        {ackCountMap.get(`${p.id}:${p.version}`) || 0}
                      </td>
                      <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setPreviewingPolicy(p)
                            navigate(`/admin/policies/${p.id}/preview`)
                          }}
                          className="text-xs text-gray-700 hover:text-orange-600"
                          title="Preview"
                        >
                          <EyeIcon className="h-4 w-4 inline" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExportPdf(p)}
                          className="text-xs text-orange-600 hover:underline"
                          title="Export Branded PDF"
                        >
                          <ArrowDownTrayIcon className="h-4 w-4 inline" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditPolicy(p)}
                          className="text-xs text-blue-600 hover:text-blue-800"
                          title="Edit / New Version"
                        >
                          <PencilSquareIcon className="h-4 w-4 inline" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await deletePolicyOrSop(p.id)
                            toast.success('Policy/SOP deleted')
                            await loadAll()
                          }}
                          className="text-xs text-red-600 hover:text-red-800"
                          title="Delete"
                        >
                          <TrashIcon className="h-4 w-4 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {activeTab === 'templates' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-gray-200 p-4 grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                PDF Header &amp; Footer Template (/admin/donations/templates)
              </label>
              <select
                value={templateBrandingId}
                onChange={(e) => setTemplateBrandingId(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
              >
                <option value="">Default Organization Header &amp; Footer</option>
                {brandingTemplates.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.template_data.layout})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Signatory Role (PDF &amp; Preview)
              </label>
              <select
                value={templateSignatoryRole}
                onChange={(e) =>
                  setTemplateSignatoryRole(e.target.value as 'President' | 'Secretary')
                }
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
              >
                <option value="President">President</option>
                <option value="Secretary">Secretary</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Signatory Name (Optional)
              </label>
              <input
                type="text"
                value={templateSignatoryName}
                onChange={(e) => setTemplateSignatoryName(e.target.value)}
                placeholder={`e.g., ${templateSignatoryRole} Full Legal Name`}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div className="md:col-span-3 pt-2 border-t border-gray-100">
              <SignaturePadInput
                label="President / Secretary Signature for Template PDF & Preview (Draw or Upload)"
                value={templateSignatureUrl}
                onChange={setTemplateSignatureUrl}
                signerRoleLabel={templateSignatoryRole}
                compact
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(systemTemplates.length > 0 ? systemTemplates : DEFAULT_IRISH_LAW_POLICY_TEMPLATES).map(
              (tpl, idx) => (
                <div
                  key={'id' in tpl ? tpl.id : tpl.key || idx}
                  className="bg-white rounded-xl border border-gray-200 p-5 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <ShieldCheckIcon className="h-5 w-5 text-orange-600 shrink-0" />
                        <h3 className="font-semibold text-gray-900 text-sm">{tpl.title}</h3>
                      </div>
                      <Badge className="bg-orange-50 text-orange-700 uppercase text-[10px]">
                        {tpl.document_type}
                      </Badge>
                    </div>
                    <div className="text-xs font-medium text-emerald-700">
                      {tpl.statutory_reference}
                    </div>
                    <div className="text-xs text-gray-500">
                      Category: {tpl.category} • Target Roles: {tpl.target_roles.join(', ')}
                    </div>
                    <p className="text-xs text-gray-600 line-clamp-3 whitespace-pre-line">
                      {tpl.content}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100">
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setPreviewingPolicy({
                            id: 'id' in tpl ? tpl.id : tpl.key,
                            document_type: tpl.document_type,
                            title: tpl.title,
                            slug: tpl.slug || null,
                            category: tpl.category,
                            statutory_reference: tpl.statutory_reference || null,
                            is_system_template: true,
                            version: '1.0',
                            status: 'Draft',
                            content: tpl.content,
                            target_roles: tpl.target_roles,
                            requires_acknowledgment: tpl.requires_acknowledgment,
                            branding_template_id: templateBrandingId || null,
                            is_public: tpl.is_public,
                            created_at: new Date().toISOString(),
                            updated_at: new Date().toISOString(),
                          })
                        }
                      >
                        <EyeIcon className="h-3.5 w-3.5 mr-1" />
                        Preview PDF Layout
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          handleExportPdf(
                            {
                              id: 'id' in tpl ? tpl.id : tpl.key,
                              document_type: tpl.document_type,
                              title: tpl.title,
                              category: tpl.category,
                              statutory_reference: tpl.statutory_reference || null,
                              is_system_template: true,
                              version: '1.0',
                              status: 'Draft',
                              content: tpl.content,
                              target_roles: tpl.target_roles,
                              requires_acknowledgment: tpl.requires_acknowledgment,
                              branding_template_id: templateBrandingId || null,
                              is_public: tpl.is_public,
                              created_at: new Date().toISOString(),
                              updated_at: new Date().toISOString(),
                            },
                            templateBrandingId,
                          )
                        }
                      >
                        <ArrowDownTrayIcon className="h-3.5 w-3.5 mr-1" />
                        PDF
                      </Button>
                    </div>
                    <Button size="sm" onClick={() => openNewFromTemplate(tpl)}>
                      Customize &amp; Publish Template
                    </Button>
                  </div>
                </div>
              ),
            )}
          </div>
        </div>
      )}

      {activeTab === 'compliance' && (
        <div className="bg-white rounded-xl border overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-gray-50 text-xs text-gray-600 uppercase">
              <tr>
                <th className="px-4 py-3 text-left">Policy / SOP</th>
                <th className="px-4 py-3 text-left">Version</th>
                <th className="px-4 py-3 text-left">User ID</th>
                <th className="px-4 py-3 text-left">Acknowledged At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-xs">
              {acknowledgments.map((ack) => {
                const pol = managedPolicies.find((p) => p.id === ack.policy_id)
                return (
                  <tr key={ack.id}>
                    <td className="px-4 py-3 font-medium text-gray-900">
                      {pol?.title || ack.policy_id}
                    </td>
                    <td className="px-4 py-3 font-mono">v{ack.policy_version}</td>
                    <td className="px-4 py-3 font-mono text-gray-600">{ack.user_id}</td>
                    <td className="px-4 py-3 text-gray-600">
                      {new Date(ack.acknowledged_at).toLocaleString()}
                    </td>
                  </tr>
                )
              })}
              {acknowledgments.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-gray-500">
                    No policy acknowledgments recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Editor & Live Preview Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 bg-gradient-to-r from-orange-600 to-red-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ClipboardDocumentCheckIcon className="h-5 w-5" />
                <h3 className="font-bold">
                  {form.id ? 'Update Policy / SOP' : 'Create Policy / SOP'} ({editorStep === 'form' ? 'Edit' : 'Preview'})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="text-xs bg-white/15 px-3 py-1 rounded-lg hover:bg-white/25"
              >
                Close
              </button>
            </div>

            {editorStep === 'form' ? (
              <div className="p-6 overflow-y-auto space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Title *
                    </label>
                    <input
                      type="text"
                      value={form.title}
                      onChange={(e) => setForm({ ...form, title: e.target.value })}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Type</label>
                    <select
                      value={form.document_type}
                      onChange={(e) =>
                        setForm({ ...form, document_type: e.target.value as 'policy' | 'sop' })
                      }
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
                    >
                      <option value="policy">Policy</option>
                      <option value="sop">Standard Operating Procedure (SOP)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Category
                    </label>
                    <select
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
                    >
                      {POLICY_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Irish Statutory Reference
                    </label>
                    <input
                      type="text"
                      value={form.statutory_reference}
                      onChange={(e) => setForm({ ...form, statutory_reference: e.target.value })}
                      placeholder="e.g. Children First Act 2015"
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      PDF Header/Footer Template
                    </label>
                    <select
                      value={form.branding_template_id}
                      onChange={(e) => setForm({ ...form, branding_template_id: e.target.value })}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
                    >
                      <option value="">Default Organization Branding</option>
                      {brandingTemplates.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Version
                    </label>
                    <input
                      type="text"
                      value={form.version}
                      onChange={(e) => setForm({ ...form, version: e.target.value })}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Status</label>
                    <select
                      value={form.status}
                      onChange={(e) =>
                        setForm({ ...form, status: e.target.value as PolicySopRecord['status'] })
                      }
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
                    >
                      <option value="Draft">Draft</option>
                      <option value="Under Review">Under Review</option>
                      <option value="Active">Active</option>
                      <option value="Archived">Archived</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Effective Date
                    </label>
                    <input
                      type="date"
                      value={form.effective_date}
                      onChange={(e) => setForm({ ...form, effective_date: e.target.value })}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Next Review Date
                    </label>
                    <input
                      type="date"
                      value={form.next_review_date}
                      onChange={(e) => setForm({ ...form, next_review_date: e.target.value })}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Target Roles
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {['teacher', 'teacher_admin', 'business_admin', 'admin', 'parent', 'student'].map(
                      (r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => toggleTargetRole(r)}
                          className={`px-3 py-1 rounded-full text-xs font-medium border ${
                            form.target_roles.includes(r)
                              ? 'bg-orange-600 text-white border-orange-600'
                              : 'bg-gray-50 text-gray-700 border-gray-300'
                          }`}
                        >
                          {r}
                        </button>
                      ),
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-6 text-xs text-gray-700">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.requires_acknowledgment}
                      onChange={(e) =>
                        setForm({ ...form, requires_acknowledgment: e.target.checked })
                      }
                    />
                    Require mandatory user acknowledgment
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.is_public}
                      onChange={(e) => setForm({ ...form, is_public: e.target.checked })}
                    />
                    Publish to public /ssh-app/policies directory
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Organization Signatory Role
                    </label>
                    <select
                      value={form.org_signatory_role}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          org_signatory_role: e.target.value as 'President' | 'Secretary',
                        })
                      }
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
                    >
                      <option value="President">President</option>
                      <option value="Secretary">Secretary</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Organization Signatory Name (Optional)
                    </label>
                    <input
                      type="text"
                      value={form.org_signatory_name}
                      onChange={(e) => setForm({ ...form, org_signatory_name: e.target.value })}
                      placeholder={`e.g., ${form.org_signatory_role} Full Legal Name`}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <SignaturePadInput
                  label="President / Secretary Signature (Draw or Upload Image)"
                  value={form.org_signature_url}
                  onChange={(url) => setForm({ ...form, org_signature_url: url })}
                  signerRoleLabel={form.org_signatory_role}
                  compact
                />

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Policy / SOP Content *
                  </label>
                  <textarea
                    rows={10}
                    value={form.content}
                    onChange={(e) => setForm({ ...form, content: e.target.value })}
                    className="w-full border border-gray-300 rounded-xl p-3 text-xs font-mono leading-relaxed"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t">
                  <Button type="button" variant="outline" onClick={() => setEditorStep('preview')}>
                    <EyeIcon className="h-4 w-4 mr-1" />
                    Preview Before Publishing
                  </Button>
                  <Button type="button" variant="outline" disabled={saving} onClick={() => handleSave()}>
                    Save Draft / Status
                  </Button>
                  <Button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSave('Active')}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    <CheckBadgeIcon className="h-4 w-4 mr-1" />
                    {saving ? 'Publishing...' : 'Publish Active Policy'}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="p-6 overflow-y-auto space-y-4 bg-gray-100">
                <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow">
                  <div
                    className="p-5 flex items-center justify-between gap-4"
                    style={{
                      backgroundColor:
                        brandingData.layout === 'minimal' ? '#fff' : brandingData.primary_color,
                      color:
                        brandingData.layout === 'minimal' ? brandingData.accent_color : '#fff',
                      borderBottom:
                        brandingData.layout === 'minimal'
                          ? `3px solid ${brandingData.primary_color}`
                          : 'none',
                    }}
                  >
                    {brandingData.logo_url ? (
                      <img src={brandingData.logo_url} alt="Logo" className="h-12 w-12 object-contain" />
                    ) : (
                      <div className="h-12 w-12" />
                    )}
                    <div className="text-center flex-1">
                      <div className="font-bold text-base">{brandingData.organization_name}</div>
                      <div className="text-xs opacity-90">{form.title}</div>
                      <div className="text-[11px] opacity-80">
                        {[brandingData.organization_address, brandingData.charity_number]
                          .filter(Boolean)
                          .join(' • ')}
                      </div>
                    </div>
                    {brandingData.secondary_logo_url ? (
                      <img
                        src={brandingData.secondary_logo_url}
                        alt="Secondary Logo"
                        className="h-12 w-12 object-contain"
                      />
                    ) : (
                      <div className="h-12 w-12" />
                    )}
                  </div>
                  <div className="p-6 space-y-4">
                    <div className="bg-gray-50 rounded-lg p-3.5 border border-gray-200 flex flex-wrap justify-between gap-3 text-xs">
                      <div>
                        <div className="font-bold text-sm text-gray-900">{form.title}</div>
                        <div className="text-gray-600 mt-0.5">
                          {form.category} • {form.statutory_reference || 'Ireland'}
                        </div>
                      </div>
                      <div className="text-right text-gray-600">
                        <div className="font-mono font-semibold">
                          EYGI-{form.document_type.toUpperCase()}-v{form.version}
                        </div>
                        <div>Effective: {form.effective_date}</div>
                      </div>
                    </div>
                    <div className="whitespace-pre-wrap text-xs text-gray-800 leading-relaxed border rounded-lg p-4 bg-white max-h-[380px] overflow-y-auto">
                      {form.content}
                    </div>
                    <div className="flex justify-end pt-3 border-t border-gray-200">
                      <div className="text-center w-52">
                        {(form.org_signature_url || templateSignatureUrl || brandingData.signature_url) && (
                          <img
                            src={form.org_signature_url || templateSignatureUrl || brandingData.signature_url}
                            alt="Authorized Signature"
                            className="h-10 mx-auto object-contain mb-1"
                          />
                        )}
                        <div className="border-t border-gray-300 pt-1 text-xs font-semibold text-gray-800">
                          {form.org_signatory_name || templateSignatoryName || form.org_signatory_role}
                        </div>
                        <div className="text-[11px] text-gray-500">{form.org_signatory_role}</div>
                      </div>
                    </div>
                    <div className="border-t pt-2 flex items-center justify-between text-[11px] text-gray-500">
                      <span>{brandingData.footer_text}</span>
                      <span>
                        Ref: EYGI-{form.document_type.toUpperCase()}-v{form.version} • Page 1 of 1
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex justify-between">
                  <Button variant="outline" onClick={() => setEditorStep('form')}>
                    Back to Edit
                  </Button>
                  <Button
                    disabled={saving}
                    onClick={() => handleSave('Active')}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    Publish Active Policy &amp; Archive PDF
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Standalone Preview Modal (/admin/policies/:policyId/preview) */}
      {previewingPolicy && (() => {
        const previewBrand =
          brandingTemplates.find(
            (b) => b.id === (previewingPolicy.branding_template_id || templateBrandingId),
          ) || brandingTemplates[0] || null
        const pData = previewBrand?.template_data || DEFAULT_RECEIPT_TEMPLATE_DATA
        return (
          <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden">
              <div className="px-6 py-4 border-b flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <DocumentTextIcon className="h-5 w-5 text-orange-600" />
                  <h3 className="font-bold text-gray-900">
                    Branded PDF Layout Preview — {previewingPolicy.title}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleExportPdf(previewingPolicy)}
                  >
                    Download Branded PDF
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      setPreviewingPolicy(null)
                      if (policyId) navigate('/admin/policies')
                    }}
                  >
                    Close
                  </Button>
                </div>
              </div>
              <div className="p-6 overflow-y-auto bg-gray-100">
                <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow">
                  <div
                    className="p-5 flex items-center justify-between gap-4"
                    style={{
                      backgroundColor:
                        pData.layout === 'minimal' ? '#fff' : pData.primary_color,
                      color: pData.layout === 'minimal' ? pData.accent_color : '#fff',
                      borderBottom:
                        pData.layout === 'minimal' ? `3px solid ${pData.primary_color}` : 'none',
                    }}
                  >
                    {pData.logo_url ? (
                      <img src={pData.logo_url} alt="Logo" className="h-12 w-12 object-contain" />
                    ) : (
                      <div className="h-12 w-12" />
                    )}
                    <div className="text-center flex-1">
                      <div className="font-bold text-base">{pData.organization_name}</div>
                      <div className="text-xs opacity-90">{previewingPolicy.title}</div>
                      <div className="text-[11px] opacity-80">
                        {[pData.organization_address, pData.charity_number].filter(Boolean).join(' • ')}
                      </div>
                    </div>
                    {pData.secondary_logo_url ? (
                      <img
                        src={pData.secondary_logo_url}
                        alt="Secondary Logo"
                        className="h-12 w-12 object-contain"
                      />
                    ) : (
                      <div className="h-12 w-12" />
                    )}
                  </div>
                  <div className="p-6 space-y-4">
                    <div className="bg-gray-50 rounded-lg p-3.5 border border-gray-200 flex flex-wrap justify-between gap-3 text-xs">
                      <div>
                        <div className="font-bold text-sm text-gray-900">
                          {previewingPolicy.title}
                        </div>
                        <div className="text-gray-600 mt-0.5">
                          {previewingPolicy.category} •{' '}
                          {previewingPolicy.statutory_reference || 'Ireland'}
                        </div>
                      </div>
                      <div className="text-right text-gray-600">
                        <div className="font-mono font-semibold">
                          EYGI-{previewingPolicy.document_type.toUpperCase()}-v
                          {previewingPolicy.version}
                        </div>
                        <div>
                          Effective:{' '}
                          {previewingPolicy.effective_date || new Date().toISOString().slice(0, 10)}
                        </div>
                      </div>
                    </div>
                    <div className="whitespace-pre-wrap text-xs text-gray-800 leading-relaxed border rounded-lg p-4 bg-white">
                      {previewingPolicy.content}
                    </div>
                    <div className="flex justify-end pt-3 border-t border-gray-200">
                      <div className="text-center w-52">
                        {(templateSignatureUrl || pData.signature_url) && (
                          <img
                            src={templateSignatureUrl || pData.signature_url}
                            alt="Authorized Signature"
                            className="h-10 mx-auto object-contain mb-1"
                          />
                        )}
                        <div className="border-t border-gray-300 pt-1 text-xs font-semibold text-gray-800">
                          {templateSignatoryName.trim() || templateSignatoryRole}
                        </div>
                        <div className="text-[11px] text-gray-500">{templateSignatoryRole}</div>
                      </div>
                    </div>
                    <div className="border-t pt-2 flex items-center justify-between text-[11px] text-gray-500">
                      <span>{pData.footer_text}</span>
                      <span>
                        Ref: EYGI-{previewingPolicy.document_type.toUpperCase()}-v
                        {previewingPolicy.version} • Page 1 of 1
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )
      })()}
    </div>
  )
}

export default PolicyManagement
