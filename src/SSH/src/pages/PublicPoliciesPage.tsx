import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  ShieldCheckIcon,
  DocumentTextIcon,
  ArrowDownTrayIcon,
  CheckCircleIcon,
  MagnifyingGlassIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { useWebsiteAuth } from '../contexts/WebsiteAuthContext'
import { useSupabaseAuth } from '../contexts/AuthContextTypes'
import {
  acknowledgePolicySop,
  getPoliciesAndSops,
  getPolicyAcknowledgments,
  type PolicyAcknowledgmentRecord,
  type PolicySopRecord,
} from '../lib/api/documents'
import { getReceiptTemplates } from '../lib/api/receipts'
import { downloadBrandedDocumentPDF } from '../lib/pdf/legalDocumentGenerator'
import type { ReceiptTemplate } from '../types/finance'

export const PublicPoliciesPage: React.FC<{ portalMode?: boolean }> = ({ portalMode = false }) => {
  const { slug } = useParams<{ slug?: string }>()
  const navigate = useNavigate()
  const { user: websiteUser } = useWebsiteAuth()
  const { user: authUser, profile } = useSupabaseAuth()
  const currentUserId = authUser?.id || websiteUser?.id || null
  const currentRole = profile?.role || websiteUser?.role || null

  const [policies, setPolicies] = useState<PolicySopRecord[]>([])
  const [acks, setAcks] = useState<PolicyAcknowledgmentRecord[]>([])
  const [brandingTemplates, setBrandingTemplates] = useState<ReceiptTemplate[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [selectedPolicy, setSelectedPolicy] = useState<PolicySopRecord | null>(null)
  const [acknowledgingId, setAcknowledgingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [rows, bTpls, ackRows] = await Promise.all([
        getPoliciesAndSops({ includeTemplates: false, publicOnly: !portalMode }),
        getReceiptTemplates().catch(() => [] as ReceiptTemplate[]),
        currentUserId ? getPolicyAcknowledgments() : Promise.resolve([]),
      ])
      const visible = portalMode
        ? rows.filter(
            (r) =>
              r.status === 'Active' &&
              (r.target_roles.length === 0 ||
                r.target_roles.includes('all') ||
                (currentRole ? r.target_roles.includes(currentRole) : false)),
          )
        : rows
      setPolicies(visible)
      setBrandingTemplates(bTpls)
      setAcks(ackRows.filter((a) => a.user_id === currentUserId))
    } finally {
      setLoading(false)
    }
  }, [portalMode, currentUserId, currentRole])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (!slug || policies.length === 0) return
    const match = policies.find((p) => p.slug === slug || p.id === slug)
    if (match) setSelectedPolicy(match)
  }, [slug, policies])

  const ackedKeys = useMemo(
    () => new Set(acks.map((a) => `${a.policy_id}:${a.policy_version}`)),
    [acks],
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return policies
    return policies.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.statutory_reference || '').toLowerCase().includes(q),
    )
  }, [policies, search])

  const handleAcknowledge = async (policy: PolicySopRecord) => {
    if (!currentUserId) return
    setAcknowledgingId(policy.id)
    try {
      await acknowledgePolicySop(policy.id, policy.version, currentUserId)
      toast.success(`Acknowledged "${policy.title}" (v${policy.version})`)
      await load()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to record acknowledgment')
    } finally {
      setAcknowledgingId(null)
    }
  }

  const handleDownloadPdf = async (policy: PolicySopRecord) => {
    const tpl =
      brandingTemplates.find((b) => b.id === policy.branding_template_id) ||
      brandingTemplates[0] ||
      null
    await downloadBrandedDocumentPDF(
      {
        referenceNumber: `EYGI-${policy.document_type.toUpperCase()}-v${policy.version}`,
        title: policy.title,
        documentTypeLabel:
          policy.document_type === 'sop'
            ? 'STANDARD OPERATING PROCEDURE (SOP)'
            : 'INSTITUTIONAL POLICY (IRELAND)',
        jurisdiction: policy.statutory_reference || 'Ireland',
        effectiveDate: policy.effective_date || policy.created_at.slice(0, 10),
        version: policy.version,
        bodyText: policy.content,
      },
      tpl,
    )
  }

  return (
    <div className={portalMode ? 'space-y-4' : 'max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6'}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-orange-700 bg-orange-50 px-3 py-1 rounded-full mb-2">
            <ShieldCheckIcon className="h-4 w-4" />
            Governance, Safeguarding &amp; Irish Law Compliance
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
            {portalMode ? 'Policies & Standard Operating Procedures' : 'eYogi Gurukul Policies & Governance'}
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Official Child Safeguarding, GDPR, Charity Governance, and operational policies.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <MagnifyingGlassIcon className="h-4 w-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search policies..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-xl bg-white"
          />
        </div>
      </div>

      {loading ? (
        <div className="p-10 text-center text-sm text-gray-500 bg-white rounded-xl border">
          Loading published policies...
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-10 text-center text-sm text-gray-500 bg-white rounded-xl border">
          No published policies available at this time.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((policy) => {
            const isAcked = ackedKeys.has(`${policy.id}:${policy.version}`)
            return (
              <div
                key={policy.id}
                className="bg-white rounded-2xl border border-gray-200 p-5 flex flex-col justify-between gap-4 shadow-sm hover:shadow-md transition-shadow"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <DocumentTextIcon className="h-5 w-5 text-orange-600 shrink-0" />
                      <h2 className="font-bold text-gray-900 text-base">{policy.title}</h2>
                    </div>
                    <Badge className="bg-orange-50 text-orange-700 text-[11px]">
                      v{policy.version}
                    </Badge>
                  </div>
                  <div className="text-xs font-medium text-emerald-700">
                    {policy.statutory_reference || policy.category}
                  </div>
                  <p className="text-xs text-gray-600 line-clamp-3 whitespace-pre-line">
                    {policy.content}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-gray-100">
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSelectedPolicy(policy)
                        if (!portalMode && policy.slug) navigate(`/policies/${policy.slug}`)
                      }}
                    >
                      Read Full Policy
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => handleDownloadPdf(policy)}>
                      <ArrowDownTrayIcon className="h-4 w-4 mr-1" />
                      PDF
                    </Button>
                  </div>

                  {currentUserId && policy.requires_acknowledgment && (
                    isAcked ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                        <CheckCircleIcon className="h-4 w-4" />
                        Acknowledged
                      </span>
                    ) : (
                      <Button
                        size="sm"
                        disabled={acknowledgingId === policy.id}
                        onClick={() => handleAcknowledge(policy)}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white"
                      >
                        {acknowledgingId === policy.id ? 'Saving...' : 'Acknowledge'}
                      </Button>
                    )
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {selectedPolicy && (
        <div className="fixed inset-0 z-[140] bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 bg-gradient-to-r from-orange-600 to-red-600 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-lg">{selectedPolicy.title}</h3>
                <p className="text-xs text-orange-100">
                  {selectedPolicy.category} • v{selectedPolicy.version} •{' '}
                  {selectedPolicy.statutory_reference || 'Ireland'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedPolicy(null)
                  if (!portalMode && slug) navigate('/policies')
                }}
                className="p-1.5 rounded-lg hover:bg-white/20"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto whitespace-pre-wrap text-sm text-gray-800 leading-relaxed">
              {selectedPolicy.content}
            </div>
            <div className="px-6 py-4 border-t bg-gray-50 flex items-center justify-between">
              <Button variant="outline" onClick={() => handleDownloadPdf(selectedPolicy)}>
                <ArrowDownTrayIcon className="h-4 w-4 mr-1.5" />
                Download Branded PDF
              </Button>
              {currentUserId &&
                selectedPolicy.requires_acknowledgment &&
                !ackedKeys.has(`${selectedPolicy.id}:${selectedPolicy.version}`) && (
                  <Button
                    disabled={acknowledgingId === selectedPolicy.id}
                    onClick={() => handleAcknowledge(selectedPolicy)}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    I Have Read &amp; Acknowledge This Policy
                  </Button>
                )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default PublicPoliciesPage
