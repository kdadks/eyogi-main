import React, { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { Link } from 'react-router-dom'
import {
  DocumentCheckIcon,
  EyeIcon,
  PaperAirplaneIcon,
  ArrowLeftIcon,
  ArrowDownTrayIcon,
  ShieldCheckIcon,
  MagnifyingGlassIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline'
import { Button } from '../ui/Button'
import { useSupabaseAuth } from '../../contexts/AuthContextTypes'
import { useWebsiteAuth } from '../../contexts/WebsiteAuthContext'
import { getAllUsers } from '../../lib/api/users'
import { DEFAULT_RECEIPT_TEMPLATE_DATA, getReceiptTemplates } from '../../lib/api/receipts'
import type { ReceiptTemplate } from '../../types/finance'
import {
  DEFAULT_IRISH_LAW_LEGAL_TEMPLATES,
  resolveMergePlaceholders,
  type LegalDocumentType,
} from '../../lib/data/irishLawTemplates'
import {
  finalizeAndDispatchGeneratedDocument,
  generateNextDocumentReferenceNumber,
  getDocumentTemplates,
  seedDefaultIrishLawLegalTemplates,
  type DocumentTemplateRecord,
  type GeneratedDocumentRecord,
} from '../../lib/api/documents'
import { downloadBrandedDocumentPDF } from '../../lib/pdf/legalDocumentGenerator'
import SignaturePadInput from '../common/SignaturePadInput'

interface LegalDocumentBuilderProps {
  onSuccess?: (doc: GeneratedDocumentRecord) => void
  onCancel?: () => void
  initialTemplateId?: string
}

interface PartyOption {
  id: string
  full_name: string
  email: string
  role: string
  address?: string
}

export const LegalDocumentBuilder: React.FC<LegalDocumentBuilderProps> = ({
  onSuccess,
  onCancel,
  initialTemplateId,
}) => {
  const { user: authUser } = useSupabaseAuth()
  const { user: websiteUser } = useWebsiteAuth()
  const currentUserId = authUser?.id || websiteUser?.id || null

  const [step, setStep] = useState<'form' | 'preview'>('form')
  const [templates, setTemplates] = useState<DocumentTemplateRecord[]>([])
  const [brandingTemplates, setBrandingTemplates] = useState<ReceiptTemplate[]>([])
  const [parties, setParties] = useState<PartyOption[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  const [selectedTemplateKey, setSelectedTemplateKey] = useState<string>(initialTemplateId || '')
  const [selectedBrandingId, setSelectedBrandingId] = useState<string>('')
  const [selectedPartyId, setSelectedPartyId] = useState<string>('')
  const [partySearch, setPartySearch] = useState<string>('')
  const [partyDropdownOpen, setPartyDropdownOpen] = useState<boolean>(false)
  const [referenceNumber, setReferenceNumber] = useState<string>('EYGI/DOC/PREVIEW')

  const [title, setTitle] = useState('')
  const [documentType, setDocumentType] = useState<LegalDocumentType>('nda')
  const [partyName, setPartyName] = useState('')
  const [partyEmail, setPartyEmail] = useState('')
  const [partyAddress, setPartyAddress] = useState('Ireland')
  const [partyRole, setPartyRole] = useState('teacher')
  const [effectiveDate, setEffectiveDate] = useState(new Date().toISOString().slice(0, 10))
  const [compensationOrTerms, setCompensationOrTerms] = useState(
    'Voluntary / Agreed Gurukul schedule remuneration per batch allocation.',
  )
  const [deliveryChannel, setDeliveryChannel] = useState<
    'email' | 'module3_teacher_workflow' | 'both'
  >('both')
  const [orgSignatoryRole, setOrgSignatoryRole] = useState<'President' | 'Secretary'>('President')
  const [orgSignatoryName, setOrgSignatoryName] = useState('')
  const [orgSignatureUrl, setOrgSignatureUrl] = useState('')
  const [bodyContent, setBodyContent] = useState('')
  const [bodyManuallyEdited, setBodyManuallyEdited] = useState(false)

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      try {
        await seedDefaultIrishLawLegalTemplates(currentUserId || undefined).catch(() => 0)
        const [tpls, bTpls, users, nextRef] = await Promise.all([
          getDocumentTemplates(),
          getReceiptTemplates().catch(() => [] as ReceiptTemplate[]),
          getAllUsers().catch(() => []),
          generateNextDocumentReferenceNumber('DOC').catch(() => 'EYGI/DOC/2026/12/0001'),
        ])
        setTemplates(tpls)
        setBrandingTemplates(bTpls)
        setReferenceNumber(nextRef)

        const activeBranding = bTpls.find((b) => b.is_active) || bTpls[0]
        if (activeBranding) setSelectedBrandingId(activeBranding.id)

        const mappedParties: PartyOption[] = (users || [])
          .filter((u) => (u.role || '').toLowerCase() !== 'student')
          .map((u) => ({
            id: u.id,
            full_name: u.full_name || u.email,
            email: u.email,
            role: u.role,
            address: [u.city, u.state, u.country].filter(Boolean).join(', ') || 'Ireland',
          }))
        setParties(mappedParties)

        const initialTpl =
          (initialTemplateId && tpls.find((t) => t.id === initialTemplateId)) || tpls[0]
        if (initialTpl) {
          setSelectedTemplateKey(initialTpl.id)
          setTitle(initialTpl.title)
          setDocumentType(initialTpl.document_type)
        } else {
          const seed = DEFAULT_IRISH_LAW_LEGAL_TEMPLATES[0]
          setSelectedTemplateKey(seed.key)
          setTitle(seed.title)
          setDocumentType(seed.document_type)
        }
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [currentUserId, initialTemplateId])

  const activeBranding = useMemo(
    () => brandingTemplates.find((b) => b.id === selectedBrandingId) || null,
    [brandingTemplates, selectedBrandingId],
  )
  const brandingData = activeBranding?.template_data || DEFAULT_RECEIPT_TEMPLATE_DATA
  const resolvedOrgSignatoryName =
    orgSignatoryName.trim() ||
    (brandingData.signature_name && brandingData.signature_name !== 'Authorized Signatory'
      ? brandingData.signature_name
      : orgSignatoryRole)

  const currentTemplateBody = useMemo(() => {
    const dbMatch = templates.find((t) => t.id === selectedTemplateKey)
    if (dbMatch) return dbMatch.body_template
    const seedMatch = DEFAULT_IRISH_LAW_LEGAL_TEMPLATES.find((s) => s.key === selectedTemplateKey)
    return seedMatch?.body_template || DEFAULT_IRISH_LAW_LEGAL_TEMPLATES[0].body_template
  }, [templates, selectedTemplateKey])

  const mergeValues = useMemo(
    () => ({
      reference_number: referenceNumber,
      effective_date: effectiveDate,
      organization_name: brandingData.organization_name,
      charity_number: brandingData.charity_number || 'RCN-EYOGI-2026',
      organization_address: brandingData.organization_address,
      party_full_name: partyName || '[Party Full Name]',
      party_email: partyEmail || '[party@example.com]',
      party_address: partyAddress || 'Ireland',
      party_role: partyRole || 'Teacher / Recipient',
      compensation_or_terms: compensationOrTerms,
      org_signatory_role: orgSignatoryRole,
      org_signatory_name: resolvedOrgSignatoryName,
      ...(orgSignatureUrl || brandingData.signature_url
        ? { org_signature_url: orgSignatureUrl || brandingData.signature_url || '' }
        : {}),
    }),
    [
      referenceNumber,
      effectiveDate,
      brandingData,
      partyName,
      partyEmail,
      partyAddress,
      partyRole,
      compensationOrTerms,
      orgSignatoryRole,
      resolvedOrgSignatoryName,
      orgSignatureUrl,
    ],
  )

  useEffect(() => {
    if (!bodyManuallyEdited) {
      setBodyContent(resolveMergePlaceholders(currentTemplateBody, mergeValues))
    }
  }, [currentTemplateBody, mergeValues, bodyManuallyEdited])

  const handleTemplateSelect = (keyOrId: string) => {
    setSelectedTemplateKey(keyOrId)
    setBodyManuallyEdited(false)
    const dbMatch = templates.find((t) => t.id === keyOrId)
    if (dbMatch) {
      setTitle(dbMatch.title)
      setDocumentType(dbMatch.document_type)
      return
    }
    const seedMatch = DEFAULT_IRISH_LAW_LEGAL_TEMPLATES.find((s) => s.key === keyOrId)
    if (seedMatch) {
      setTitle(seedMatch.title)
      setDocumentType(seedMatch.document_type)
    }
  }

  const filteredParties = useMemo(() => {
    const q = partySearch.trim().toLowerCase()
    const nonStudentParties = parties.filter((p) => (p.role || '').toLowerCase() !== 'student')
    if (!q) return nonStudentParties
    return nonStudentParties.filter(
      (p) =>
        p.full_name.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.role.toLowerCase().includes(q),
    )
  }, [parties, partySearch])

  const handlePartySelect = (userId: string) => {
    setSelectedPartyId(userId)
    setPartyDropdownOpen(false)
    if (!userId) {
      setPartySearch('')
      return
    }
    const party = parties.find((p) => p.id === userId)
    if (!party) return
    setPartySearch(`${party.full_name} (${party.role})`)
    setPartyName(party.full_name)
    setPartyEmail(party.email)
    setPartyRole(party.role)
    if (party.address) setPartyAddress(party.address)
    if (party.role !== 'teacher' && deliveryChannel === 'module3_teacher_workflow') {
      setDeliveryChannel('email')
    }
  }

  const validateForm = (): boolean => {
    if (!title.trim()) {
      toast.error('Document title is required')
      return false
    }
    if (!partyName.trim() || !partyEmail.trim()) {
      toast.error('Party full name and email address are required')
      return false
    }
    if ((deliveryChannel === 'module3_teacher_workflow' || deliveryChannel === 'both') && !selectedPartyId) {
      toast.error('Select a registered teacher user to assign this document')
      return false
    }
    return true
  }

  const handleOpenPreview = () => {
    if (!validateForm()) return
    setStep('preview')
  }

  const handleFinalize = async () => {
    if (!validateForm()) return
    setSubmitting(true)
    try {
      const dbTpl = templates.find((t) => t.id === selectedTemplateKey)
      const created = await finalizeAndDispatchGeneratedDocument(
        {
          reference_number: referenceNumber,
          template_id: dbTpl?.id || null,
          branding_template_id: activeBranding?.id || null,
          title: title.trim(),
          document_type: documentType,
          party_user_id: selectedPartyId || null,
          party_name: partyName.trim(),
          party_email: partyEmail.trim(),
          party_role: partyRole,
          merge_values: mergeValues,
          resolved_content: bodyContent,
          delivery_channel: deliveryChannel,
          created_by: currentUserId,
        },
        activeBranding,
      )
      toast.success(
        `Document ${created.reference_number} finalized${created.email_sent ? ' & emailed' : ''}${
          deliveryChannel !== 'email' ? ' & assigned to teacher' : ''
        }`,
      )
      onSuccess?.(created)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to finalize document')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="p-8 text-center text-sm text-gray-500 bg-white rounded-xl border">
        Loading Irish-law templates and branding configuration...
      </div>
    )
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="bg-gradient-to-r from-orange-600 to-red-600 px-6 py-4 text-white flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <ShieldCheckIcon className="h-6 w-6" />
          <div>
            <h2 className="text-lg font-bold">
              Irish-Law Document Authoring &amp; Dispatch ({step === 'form' ? 'Step 1: Compose' : 'Step 2: Live Preview'})
            </h2>
            <p className="text-xs text-orange-100">
              Ref: {referenceNumber} • Governed by Laws of Ireland • Branded via /admin/donations/templates
            </p>
          </div>
        </div>
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onCancel}
            className="bg-white/10 text-white border-white/30 hover:bg-white/20"
          >
            Close Builder
          </Button>
        )}
      </div>

      {step === 'form' ? (
        <div className="p-6 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Irish-Law Legal Template *
              </label>
              <select
                value={selectedTemplateKey}
                onChange={(e) => handleTemplateSelect(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
              >
                {templates.length > 0
                  ? templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))
                  : DEFAULT_IRISH_LAW_LEGAL_TEMPLATES.map((s) => (
                      <option key={s.key} value={s.key}>
                        {s.title}
                      </option>
                    ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-gray-700">
                  PDF Header &amp; Footer Template (/admin/donations/templates)
                </label>
                <Link
                  to="/admin/donations/templates"
                  className="text-[11px] text-orange-600 hover:underline font-medium"
                >
                  Configure Templates →
                </Link>
              </div>
              <select
                value={selectedBrandingId}
                onChange={(e) => setSelectedBrandingId(e.target.value)}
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
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-gray-50 rounded-xl border border-gray-200">
            <div className="relative">
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Select Existing Portal Party (Optional — Non-Students)
              </label>
              <div className="relative">
                <MagnifyingGlassIcon className="h-4 w-4 text-gray-400 absolute left-3 top-2.5 pointer-events-none" />
                <input
                  type="text"
                  value={partySearch}
                  onFocus={() => setPartyDropdownOpen(true)}
                  onChange={(e) => {
                    setPartySearch(e.target.value)
                    setPartyDropdownOpen(true)
                    if (!e.target.value.trim()) setSelectedPartyId('')
                  }}
                  placeholder="Smart search by name, email, or role..."
                  className="w-full border border-gray-300 rounded-lg pl-9 pr-8 py-2 text-sm bg-white"
                  aria-label="Smart search portal party"
                />
                {(partySearch || selectedPartyId) && (
                  <button
                    type="button"
                    onClick={() => handlePartySelect('')}
                    className="absolute right-2.5 top-2.5 text-gray-400 hover:text-gray-600"
                    aria-label="Clear selected party"
                  >
                    <XMarkIcon className="h-4 w-4" />
                  </button>
                )}
              </div>
              {partyDropdownOpen && (
                <div className="absolute z-30 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-56 overflow-y-auto">
                  <button
                    type="button"
                    onClick={() => handlePartySelect('')}
                    className="w-full text-left px-3 py-2 text-xs text-gray-600 hover:bg-gray-50 border-b"
                  >
                    -- External / Manual Entry --
                  </button>
                  {filteredParties.length === 0 ? (
                    <div className="px-3 py-2.5 text-xs text-gray-400">
                      No matching staff, teachers, parents, or admins found.
                    </div>
                  ) : (
                    filteredParties.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handlePartySelect(p.id)}
                        className={`w-full text-left px-3 py-2 text-xs hover:bg-orange-50 flex items-center justify-between gap-2 ${
                          selectedPartyId === p.id ? 'bg-orange-50 font-semibold text-orange-800' : 'text-gray-800'
                        }`}
                      >
                        <div className="truncate">
                          <div className="truncate">{p.full_name}</div>
                          <div className="text-[11px] text-gray-500 truncate">{p.email}</div>
                        </div>
                        <span className="text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded bg-gray-100 text-gray-700 shrink-0">
                          {p.role}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Party Full Name *
              </label>
              <input
                type="text"
                value={partyName}
                onChange={(e) => setPartyName(e.target.value)}
                placeholder="e.g., Aoife Murphy"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Party Email *
              </label>
              <input
                type="email"
                value={partyEmail}
                onChange={(e) => setPartyEmail(e.target.value)}
                placeholder="party@example.ie"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Party Address</label>
              <input
                type="text"
                value={partyAddress}
                onChange={(e) => setPartyAddress(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Party Role</label>
              <input
                type="text"
                value={partyRole}
                onChange={(e) => setPartyRole(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Effective Date</label>
              <input
                type="date"
                value={effectiveDate}
                onChange={(e) => setEffectiveDate(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Document Title *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Delivery &amp; Workflow Channel
              </label>
              <select
                value={deliveryChannel}
                onChange={(e) =>
                  setDeliveryChannel(
                    e.target.value as 'email' | 'module3_teacher_workflow' | 'both',
                  )
                }
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
              >
                <option value="both">Email PDF + Assign to Teacher</option>
                <option value="email">Send to Party via Email Only</option>
                <option value="module3_teacher_workflow">
                  Assign to Teacher Only
                </option>
              </select>
            </div>
          </div>

          <div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Organization Signatory Role *
                </label>
                <select
                  value={orgSignatoryRole}
                  onChange={(e) => setOrgSignatoryRole(e.target.value as 'President' | 'Secretary')}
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
                  value={orgSignatoryName}
                  onChange={(e) => setOrgSignatoryName(e.target.value)}
                  placeholder={`e.g., ${orgSignatoryRole} Full Legal Name`}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="mb-4">
              <SignaturePadInput
                label="President / Secretary Signature (Draw or Upload Image)"
                value={orgSignatureUrl}
                onChange={setOrgSignatureUrl}
                signerRoleLabel={orgSignatoryRole}
                compact
              />
            </div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Compensation / Engagement Terms Placeholder
            </label>
            <input
              type="text"
              value={compensationOrTerms}
              onChange={(e) => setCompensationOrTerms(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-gray-700">
                Resolved Irish-Law Agreement Body (Editable before Preview &amp; Finalization)
              </label>
              {bodyManuallyEdited && (
                <button
                  type="button"
                  onClick={() => setBodyManuallyEdited(false)}
                  className="text-xs text-orange-600 hover:underline"
                >
                  Re-sync from template placeholders
                </button>
              )}
            </div>
            <textarea
              rows={12}
              value={bodyContent}
              onChange={(e) => {
                setBodyManuallyEdited(true)
                setBodyContent(e.target.value)
              }}
              className="w-full border border-gray-300 rounded-xl p-3 text-xs font-mono leading-relaxed"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t">
            {onCancel && (
              <Button type="button" variant="outline" onClick={onCancel}>
                Cancel
              </Button>
            )}
            <Button
              type="button"
              onClick={handleOpenPreview}
              className="inline-flex items-center gap-2 bg-orange-600 hover:bg-orange-700 text-white"
            >
              <EyeIcon className="h-4 w-4" />
              Preview Document Before Finalizing
            </Button>
          </div>
        </div>
      ) : (
        <div className="p-6 space-y-5 bg-gray-100">
          {/* Live Branded Document Preview matching /admin/donations/templates */}
          <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden max-w-4xl mx-auto">
            <div
              className="p-5 flex items-center justify-between gap-4"
              style={{
                backgroundColor:
                  brandingData.layout === 'minimal' ? '#ffffff' : brandingData.primary_color,
                color: brandingData.layout === 'minimal' ? brandingData.accent_color : '#ffffff',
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
                <div className="text-xs opacity-90">{title}</div>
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

            <div className="p-6 space-y-5">
              <div className="bg-gray-50 rounded-lg p-4 border border-gray-200 flex flex-wrap justify-between gap-3 text-xs">
                <div>
                  <div className="font-bold text-sm text-gray-900">{title}</div>
                  <div className="text-gray-600 mt-0.5">
                    Party: <strong>{partyName}</strong> ({partyEmail}) • {partyRole}
                  </div>
                </div>
                <div className="text-right text-gray-600">
                  <div className="font-mono font-semibold">{referenceNumber}</div>
                  <div>Effective: {effectiveDate} • Jurisdiction: Ireland</div>
                </div>
              </div>

              <div className="whitespace-pre-wrap text-xs leading-relaxed text-gray-800 font-sans border rounded-lg p-4 bg-white max-h-[420px] overflow-y-auto">
                {bodyContent}
              </div>

              <div className="flex justify-end pt-4 border-t border-gray-200">
                <div className="text-center w-52">
                  {(orgSignatureUrl || brandingData.signature_url) && (
                    <img
                      src={orgSignatureUrl || brandingData.signature_url}
                      alt="Authorized Signature"
                      className="h-10 mx-auto object-contain mb-1"
                    />
                  )}
                  <div className="border-t border-gray-300 pt-1 text-xs font-semibold text-gray-800">
                    {resolvedOrgSignatoryName}
                  </div>
                  <div className="text-[11px] text-gray-500">{orgSignatoryRole}</div>
                </div>
              </div>

              <div className="border-t pt-3 flex items-center justify-between text-[11px] text-gray-500">
                <span>{brandingData.footer_text}</span>
                <span>Ref: {referenceNumber} • Page 1 of 1</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 max-w-4xl mx-auto">
            <Button
              type="button"
              variant="outline"
              onClick={() => setStep('form')}
              className="inline-flex items-center gap-1.5 bg-white"
            >
              <ArrowLeftIcon className="h-4 w-4" />
              Back to Edit
            </Button>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  downloadBrandedDocumentPDF(
                    {
                      referenceNumber,
                      title,
                      documentTypeLabel: title,
                      jurisdiction: 'Ireland',
                      effectiveDate,
                      partyName,
                      partyEmail,
                      partyRole,
                      bodyText: bodyContent,
                      orgSignatoryName: resolvedOrgSignatoryName,
                      orgSignatoryTitle: orgSignatoryRole,
                      orgSignatureUrl: orgSignatureUrl || brandingData.signature_url,
                    },
                    activeBranding,
                  )
                }
                className="inline-flex items-center gap-1.5 bg-white"
              >
                <ArrowDownTrayIcon className="h-4 w-4" />
                Download Draft PDF
              </Button>
              <Button
                type="button"
                disabled={submitting}
                onClick={handleFinalize}
                className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {deliveryChannel === 'email' ? (
                  <PaperAirplaneIcon className="h-4 w-4" />
                ) : (
                  <DocumentCheckIcon className="h-4 w-4" />
                )}
                {submitting
                  ? 'Finalizing & Generating PDF...'
                  : deliveryChannel === 'email'
                    ? 'Finalize & Email to Party'
                    : deliveryChannel === 'module3_teacher_workflow'
                      ? 'Finalize & Assign to Teacher'
                      : 'Finalize, Email & Assign to Teacher'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default LegalDocumentBuilder
