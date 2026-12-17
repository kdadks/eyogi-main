import { supabaseAdmin } from '../supabase'
import { sendEmailViaAPI } from '../email-service'
import { escapeHtml } from '../../utils/sanitize'
import { uploadFilesToStorage } from '../storage-client'
import type { MediaFile } from './media'
import type { ReceiptTemplate } from '../../types/finance'
import {
  DEFAULT_IRISH_LAW_LEGAL_TEMPLATES,
  DEFAULT_IRISH_LAW_POLICY_TEMPLATES,
  type LegalDocumentType,
} from '../data/irishLawTemplates'
import { generateBrandedDocumentBlob } from '../pdf/legalDocumentGenerator'

export interface DocumentTemplateRecord {
  id: string
  title: string
  document_type: LegalDocumentType
  jurisdiction: string
  governing_law_clause: string
  body_template: string
  merge_fields: string[]
  branding_template_id?: string | null
  version: string
  is_system_template: boolean
  is_active: boolean
  created_by?: string | null
  created_at: string
  updated_at: string
}

export interface DocumentLibraryRecord {
  id: string
  title: string
  description?: string | null
  file_format: string
  storage_bucket: string
  storage_path: string
  file_url?: string | null
  media_file_id?: string | null
  version: string
  category: string
  tags: string[]
  is_default_mandatory: boolean
  target_role?: string | null
  is_active: boolean
  created_by?: string | null
  created_at: string
  updated_at: string
}

export interface GeneratedDocumentRecord {
  id: string
  reference_number: string
  template_id?: string | null
  branding_template_id?: string | null
  document_library_id?: string | null
  title: string
  document_type: string
  party_user_id?: string | null
  party_name: string
  party_email: string
  party_role?: string | null
  merge_values: Record<string, string>
  resolved_content: string
  status: 'Draft' | 'Finalized' | 'Sent' | 'Signed' | 'Voided'
  delivery_channel: 'email' | 'module3_teacher_workflow' | 'both'
  pdf_url?: string | null
  pdf_storage_path?: string | null
  email_sent: boolean
  email_sent_at?: string | null
  finalized_at?: string | null
  created_by?: string | null
  created_at: string
  updated_at: string
}

export interface PolicySopRecord {
  id: string
  document_type: 'policy' | 'sop'
  title: string
  slug?: string | null
  category: string
  statutory_reference?: string | null
  is_system_template: boolean
  version: string
  status: 'Draft' | 'Under Review' | 'Active' | 'Archived'
  content: string
  change_summary?: string | null
  target_roles: string[]
  requires_acknowledgment: boolean
  effective_date?: string | null
  next_review_date?: string | null
  branding_template_id?: string | null
  document_library_id?: string | null
  is_public: boolean
  created_by?: string | null
  created_at: string
  updated_at: string
}

export interface PolicyAcknowledgmentRecord {
  id: string
  policy_id: string
  policy_version: string
  user_id: string
  ip_address?: string | null
  acknowledged_at: string
}

const ALLOWED_DOCUMENT_EXTENSIONS = new Set([
  'pdf',
  'docx',
  'doc',
  'ppt',
  'pptx',
  'png',
  'jpg',
  'jpeg',
])

export function validateDocumentFile(file: File): void {
  const ext = (file.name.split('.').pop() || '').toLowerCase()
  if (!ALLOWED_DOCUMENT_EXTENSIONS.has(ext)) {
    throw new Error(
      `Unsupported document format ".${ext}". Allowed: PDF, DOCX, DOC, PPT, PPTX, PNG, JPG, JPEG.`,
    )
  }
  if (file.size > 25 * 1024 * 1024) {
    throw new Error(`File "${file.name}" exceeds the 25MB limit.`)
  }
}

export async function generateNextDocumentReferenceNumber(
  prefixCode: 'DOC' | 'POL' | 'SOP' = 'DOC',
): Promise<string> {
  const now = new Date()
  const yyyy = now.getFullYear()
  const mm = String(now.getMonth() + 1).padStart(2, '0')
  const prefix = `EYGI/${prefixCode}/${yyyy}/${mm}/`

  const { data, error } = await supabaseAdmin
    .from('generated_documents')
    .select('reference_number')
    .like('reference_number', `${prefix}%`)

  if (error || !data || data.length === 0) {
    return `${prefix}0001`
  }

  let maxSeq = 0
  for (const row of data as Array<{ reference_number?: string }>) {
    const num = parseInt((row.reference_number || '').slice(prefix.length), 10)
    if (!Number.isNaN(num) && num > maxSeq) maxSeq = num
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`
}

// ============================================================================
// 1. Irish-Law Legal Templates
// ============================================================================

export function stripTemplateJurisdictionSuffix(title: string): string {
  return (title || '').replace(/\s*\(Ireland(?:\s*\/\s*EU)?\)\s*$/i, '').trim()
}

let seedLegalTemplatesPromise: Promise<number> | null = null
let seedPolicyTemplatesPromise: Promise<number> | null = null

export async function getDocumentTemplates(): Promise<DocumentTemplateRecord[]> {
  const { data, error } = await supabaseAdmin
    .from('document_templates')
    .select('*')
    .order('is_system_template', { ascending: false })
    .order('created_at', { ascending: false })

  if (error) {
    console.warn('document_templates fetch warning:', error.message)
    return []
  }

  const seen = new Set<string>()
  const uniqueRows: DocumentTemplateRecord[] = []
  for (const row of (data || []) as DocumentTemplateRecord[]) {
    const cleanTitle = row.is_system_template
      ? stripTemplateJurisdictionSuffix(row.title)
      : row.title.trim()
    const key = cleanTitle.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    uniqueRows.push({
      ...row,
      title: cleanTitle,
    })
  }
  return uniqueRows
}

export async function seedDefaultIrishLawLegalTemplates(userId?: string): Promise<number> {
  if (seedLegalTemplatesPromise) return seedLegalTemplatesPromise
  seedLegalTemplatesPromise = (async () => {
    try {
      const existing = await getDocumentTemplates()
      const existingTitles = new Set(
        existing.map((t) => stripTemplateJurisdictionSuffix(t.title).toLowerCase()),
      )
      const missing = DEFAULT_IRISH_LAW_LEGAL_TEMPLATES.filter(
        (seed) => !existingTitles.has(stripTemplateJurisdictionSuffix(seed.title).toLowerCase()),
      )
      if (missing.length === 0) return 0

      const rows = missing.map((seed) => ({
        title: stripTemplateJurisdictionSuffix(seed.title),
        document_type: seed.document_type,
        jurisdiction: seed.jurisdiction,
        governing_law_clause: seed.governing_law_clause,
        body_template: seed.body_template,
        merge_fields: seed.merge_fields,
        version: seed.version,
        is_system_template: true,
        is_active: true,
        created_by: userId || null,
      }))

      const { error } = await supabaseAdmin.from('document_templates').insert(rows)
      if (error) throw new Error(error.message)
      return rows.length
    } finally {
      seedLegalTemplatesPromise = null
    }
  })()
  return seedLegalTemplatesPromise
}

export async function createDocumentTemplate(
  input: Omit<DocumentTemplateRecord, 'id' | 'created_at' | 'updated_at'>,
): Promise<DocumentTemplateRecord> {
  const { data, error } = await supabaseAdmin
    .from('document_templates')
    .insert({
      title: input.title.trim(),
      document_type: input.document_type,
      jurisdiction: input.jurisdiction || 'Ireland',
      governing_law_clause: input.governing_law_clause,
      body_template: input.body_template,
      merge_fields: input.merge_fields || [],
      branding_template_id: input.branding_template_id || null,
      version: input.version || '1.0',
      is_system_template: input.is_system_template ?? false,
      is_active: input.is_active ?? true,
      created_by: input.created_by || null,
    })
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as DocumentTemplateRecord
}

export async function updateDocumentTemplate(
  id: string,
  updates: Partial<DocumentTemplateRecord>,
): Promise<DocumentTemplateRecord> {
  const { data, error } = await supabaseAdmin
    .from('document_templates')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single()
  if (error) throw new Error(error.message)
  return data as DocumentTemplateRecord
}

// ============================================================================
// 2. Interconnected Enterprise Document Library (/ssh-app/admin/media integration)
// ============================================================================

export async function getDocumentLibrary(): Promise<DocumentLibraryRecord[]> {
  const { data, error } = await supabaseAdmin
    .from('document_library')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    console.warn('document_library fetch warning:', error.message)
    return []
  }
  return (data || []) as DocumentLibraryRecord[]
}

export async function uploadAndRegisterDocument(
  file: File,
  metadata: {
    title: string
    description?: string
    category: string
    version?: string
    tags?: string[]
    is_default_mandatory?: boolean
    target_role?: string | null
    confidential?: boolean
    created_by?: string | null
  },
): Promise<DocumentLibraryRecord> {
  validateDocumentFile(file)
  const ext = (file.name.split('.').pop() || 'pdf').toLowerCase()

  let storageBucket = 'media'
  let storagePath = ''
  let fileUrl: string | null = null
  let mediaFileId: string | null = null

  if (metadata.confidential) {
    storageBucket = 'documents-secure'
    const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`
    storagePath = `library/${safeName}`
    const { error: upErr } = await supabaseAdmin.storage
      .from('documents-secure')
      .upload(storagePath, file, { cacheControl: '3600', upsert: false })

    if (upErr) {
      // Fallback to shared media bucket if documents-secure bucket isn't provisioned yet
      const uploaded = await uploadFilesToStorage([file])
      if (uploaded[0]) {
        storageBucket = 'media'
        storagePath = `documents/${uploaded[0].filename}`
        fileUrl = uploaded[0].url
        mediaFileId = uploaded[0].id
      }
    }
  } else {
    // Store directly through /ssh-app/admin/media storage pipeline so both modules stay synchronized
    const uploaded = await uploadFilesToStorage([file])
    if (!uploaded[0]) {
      throw new Error('Failed to upload document to media storage')
    }
    storageBucket = 'media'
    storagePath = `documents/${uploaded[0].filename}`
    fileUrl = uploaded[0].url
    mediaFileId = uploaded[0].id
  }

  const { data, error } = await supabaseAdmin
    .from('document_library')
    .insert({
      title: metadata.title.trim(),
      description: metadata.description || null,
      file_format: ext,
      storage_bucket: storageBucket,
      storage_path: storagePath,
      file_url: fileUrl,
      media_file_id: mediaFileId,
      version: metadata.version || '1.0',
      category: metadata.category,
      tags: metadata.tags || [],
      is_default_mandatory: metadata.is_default_mandatory ?? false,
      target_role: metadata.target_role || null,
      is_active: true,
      created_by: metadata.created_by || null,
    })
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as DocumentLibraryRecord
}

export async function linkMediaFileToDocumentLibrary(
  media: MediaFile,
  metadata: {
    title?: string
    category: string
    version?: string
    tags?: string[]
    is_default_mandatory?: boolean
    target_role?: string | null
    created_by?: string | null
  },
): Promise<DocumentLibraryRecord> {
  const ext = (media.original_name.split('.').pop() || 'pdf').toLowerCase()
  const { data, error } = await supabaseAdmin
    .from('document_library')
    .insert({
      title: (metadata.title || media.title || media.original_name).trim(),
      description: media.description || null,
      file_format: ext,
      storage_bucket: 'media',
      storage_path: `documents/${media.filename}`,
      file_url: media.file_url,
      media_file_id: media.id,
      version: metadata.version || '1.0',
      category: metadata.category,
      tags: metadata.tags || media.tags || [],
      is_default_mandatory: metadata.is_default_mandatory ?? false,
      target_role: metadata.target_role || null,
      is_active: true,
      created_by: metadata.created_by || null,
    })
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as DocumentLibraryRecord
}

export async function updateDocumentLibraryItem(
  id: string,
  updates: Partial<DocumentLibraryRecord>,
): Promise<DocumentLibraryRecord> {
  const { data, error } = await supabaseAdmin
    .from('document_library')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single()
  if (error) throw new Error(error.message)
  return data as DocumentLibraryRecord
}

export async function deleteDocumentLibraryItem(id: string): Promise<void> {
  const { error } = await supabaseAdmin.from('document_library').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

export async function getSignedDocumentUrl(doc: {
  storage_bucket?: string
  storage_path?: string
  file_url?: string | null
}): Promise<string | null> {
  if (doc.file_url) return doc.file_url
  if (!doc.storage_path) return null
  const bucket = doc.storage_bucket || 'documents-secure'
  const { data, error } = await supabaseAdmin.storage
    .from(bucket)
    .createSignedUrl(doc.storage_path, 3600)
  if (error) return null
  return data?.signedUrl || null
}

// ============================================================================
// 3. Generated Irish-Law Documents (Preview -> Finalize -> Email / Module 3)
// ============================================================================

export async function getGeneratedDocuments(): Promise<GeneratedDocumentRecord[]> {
  const { data, error } = await supabaseAdmin
    .from('generated_documents')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    console.warn('generated_documents fetch warning:', error.message)
    return []
  }
  return (data || []) as GeneratedDocumentRecord[]
}

export async function finalizeAndDispatchGeneratedDocument(
  input: {
    reference_number?: string
    template_id?: string | null
    branding_template_id?: string | null
    title: string
    document_type: string
    party_user_id?: string | null
    party_name: string
    party_email: string
    party_role?: string | null
    merge_values: Record<string, string>
    resolved_content: string
    delivery_channel: 'email' | 'module3_teacher_workflow' | 'both'
    created_by?: string | null
  },
  brandingTemplate?: ReceiptTemplate | null,
): Promise<GeneratedDocumentRecord> {
  const ref = input.reference_number || (await generateNextDocumentReferenceNumber('DOC'))
  const nowIso = new Date().toISOString()

  // 1. Render branded PDF with predefined Header & Footer
  const pdfBlob = await generateBrandedDocumentBlob(
    {
      referenceNumber: ref,
      title: input.title,
      documentTypeLabel: input.title,
      jurisdiction: 'Ireland',
      effectiveDate: input.merge_values.effective_date || nowIso.slice(0, 10),
      partyName: input.party_name,
      partyEmail: input.party_email,
      partyRole: input.party_role || undefined,
      bodyText: input.resolved_content,
      orgSignatoryName: input.merge_values.org_signatory_name,
      orgSignatoryTitle: input.merge_values.org_signatory_role || 'President',
      orgSignatureUrl: input.merge_values.org_signature_url || undefined,
    },
    brandingTemplate,
  )

  const pdfFile = new File([pdfBlob], `${ref.replace(/\//g, '-')}.pdf`, {
    type: 'application/pdf',
  })

  // 2. Persist into interconnected Document Library + /ssh-app/admin/media storage
  const libraryEntry = await uploadAndRegisterDocument(pdfFile, {
    title: `${input.title} — ${input.party_name}`,
    description: input.resolved_content,
    category: input.document_type === 'nda' ? 'Legal/NDA' : 'Contracts',
    version: '1.0',
    tags: ['irish-law', input.document_type, ref],
    target_role: input.party_role || null,
    confidential: false,
    created_by: input.created_by || null,
  })

  // 3. Insert generated_documents record
  const sendEmail = input.delivery_channel === 'email' || input.delivery_channel === 'both'
  const sendModule3 =
    input.delivery_channel === 'module3_teacher_workflow' || input.delivery_channel === 'both'

  const { data: saved, error } = await supabaseAdmin
    .from('generated_documents')
    .insert({
      reference_number: ref,
      template_id: input.template_id || null,
      branding_template_id: input.branding_template_id || null,
      document_library_id: libraryEntry.id,
      title: input.title,
      document_type: input.document_type,
      party_user_id: input.party_user_id || null,
      party_name: input.party_name.trim(),
      party_email: input.party_email.trim(),
      party_role: input.party_role || null,
      merge_values: input.merge_values,
      resolved_content: input.resolved_content,
      status: sendEmail ? 'Sent' : 'Finalized',
      delivery_channel: input.delivery_channel,
      pdf_url: libraryEntry.file_url || null,
      pdf_storage_path: libraryEntry.storage_path,
      email_sent: false,
      finalized_at: nowIso,
      created_by: input.created_by || null,
    })
    .select()
    .single()

  if (error) throw new Error(error.message)
  const record = saved as GeneratedDocumentRecord

  // 4. Module 3 Teacher Workflow Dispatch
  if (sendModule3 && input.party_user_id) {
    await supabaseAdmin.from('document_assignments').insert({
      document_id: libraryEntry.id,
      generated_document_id: record.id,
      entity_type: 'teacher',
      entity_id: input.party_user_id,
      workflow_trigger: 'module3_onboarding',
      requires_signature: true,
      status: 'pending',
    })
  }

  // 5. Email Dispatch
  if (sendEmail) {
    const emailOk = await sendGeneratedDocumentEmail(record, brandingTemplate)
    if (emailOk) {
      const sentAt = new Date().toISOString()
      const { data: updated } = await supabaseAdmin
        .from('generated_documents')
        .update({ email_sent: true, email_sent_at: sentAt, status: 'Sent', updated_at: sentAt })
        .eq('id', record.id)
        .select()
        .single()
      if (updated) return updated as GeneratedDocumentRecord
    }
  }

  return record
}

export async function sendGeneratedDocumentEmail(
  doc: GeneratedDocumentRecord,
  brandingTemplate?: ReceiptTemplate | null,
): Promise<boolean> {
  const orgName = brandingTemplate?.template_data.organization_name || 'eYogi Gurukul Foundation'
  const portalUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/ssh-app/dashboard/teacher` : '/ssh-app/'
  const docLinkHtml = doc.pdf_url
    ? `<p><a href="${escapeHtml(doc.pdf_url)}" style="display:inline-block;padding:10px 18px;background:#ea580c;color:#fff;text-decoration:none;border-radius:6px;">Download Official Document (PDF)</a></p>`
    : ''
  const module3Note =
    doc.delivery_channel !== 'email'
      ? `<p>Please also sign in to your <a href="${escapeHtml(portalUrl)}">Teacher Portal</a> to complete electronic signature under your Teacher Onboarding workflow.</p>`
      : ''

  return sendEmailViaAPI({
    to: doc.party_email,
    subject: `${doc.title} (${doc.reference_number}) — ${orgName}`,
    htmlBody: `
      <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1e293b;">
        <h2 style="color: #ea580c;">${escapeHtml(doc.title)}</h2>
        <p>Dear ${escapeHtml(doc.party_name)},</p>
        <p>Please find your official document (<strong>Reference: ${escapeHtml(doc.reference_number)}</strong>) issued by ${escapeHtml(orgName)} under Irish law.</p>
        ${docLinkHtml}
        ${module3Note}
        <div style="margin-top:16px;padding:14px;background:#f8fafc;border-left:4px solid #ea580c;font-size:13px;white-space:pre-wrap;">${escapeHtml(doc.resolved_content.slice(0, 1200))}${doc.resolved_content.length > 1200 ? '\n...' : ''}</div>
        <p style="margin-top:18px;font-size:12px;color:#64748b;">Issued electronically by ${escapeHtml(orgName)}.</p>
      </div>
    `,
  })
}

export async function voidGeneratedDocument(id: string): Promise<void> {
  const { error } = await supabaseAdmin
    .from('generated_documents')
    .update({ status: 'Voided', updated_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw new Error(error.message)
}

export async function countersignGeneratedDocument(input: {
  doc: GeneratedDocumentRecord
  signerRole: 'President' | 'Secretary'
  signerName: string
  signatureUrl?: string
  signerUserId?: string | null
  brandingTemplate?: ReceiptTemplate | null
}): Promise<GeneratedDocumentRecord> {
  const signerName = input.signerName.trim()
  if (signerName.length < 2) {
    throw new Error('Please enter the full legal name of the President or Secretary')
  }
  const signedAt = new Date().toISOString()
  let signatureHash = `org-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = new TextEncoder().encode(
      `${input.doc.id}|${input.signerRole}|${signerName}|${signedAt}`,
    )
    const digest = await crypto.subtle.digest('SHA-256', buf)
    signatureHash = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
  }

  const resolvedSignatureUrl =
    input.signatureUrl || input.doc.merge_values?.org_signature_url || ''
  const nextMerge: Record<string, string> = {
    ...(input.doc.merge_values || {}),
    org_signatory_role: input.signerRole,
    org_signatory_name: signerName,
    org_signed_by_role: input.signerRole,
    org_signed_by_name: signerName,
    ...(resolvedSignatureUrl ? { org_signature_url: resolvedSignatureUrl } : {}),
    org_signed_at: signedAt,
    org_signature_hash: signatureHash,
  }

  let updatedPdfUrl = input.doc.pdf_url || null
  try {
    const pdfBlob = await generateBrandedDocumentBlob(
      {
        referenceNumber: input.doc.reference_number,
        title: input.doc.title,
        documentTypeLabel: input.doc.title,
        jurisdiction: 'Ireland',
        effectiveDate: nextMerge.effective_date || input.doc.created_at.slice(0, 10),
        partyName: input.doc.party_name,
        partyEmail: input.doc.party_email,
        partyRole: input.doc.party_role || undefined,
        bodyText: input.doc.resolved_content,
        signedByName: nextMerge.party_signed_by_name || undefined,
        signedAt: nextMerge.party_signed_at || undefined,
        signatureHash: nextMerge.party_signature_hash || undefined,
        orgSignatoryName: signerName,
        orgSignatoryTitle: input.signerRole,
        orgSignatureUrl: resolvedSignatureUrl || undefined,
        orgSignedAt: signedAt,
        orgSignatureHash: signatureHash,
      },
      input.brandingTemplate,
    )
    const pdfFile = new File(
      [pdfBlob],
      `${input.doc.reference_number.replace(/\//g, '-')}-signed.pdf`,
      { type: 'application/pdf' },
    )
    const uploaded = await uploadFilesToStorage([pdfFile]).catch(() => [])
    if (uploaded[0]?.url) {
      updatedPdfUrl = uploaded[0].url
    }
  } catch (err) {
    console.warn('Countersigned PDF re-upload warning:', err)
  }

  if (input.signerUserId) {
    await supabaseAdmin
      .from('document_signatures')
      .insert({
        user_id: input.signerUserId,
        document_id: input.doc.document_library_id || null,
        generated_document_id: input.doc.id,
        document_title: `${input.doc.title} (${input.signerRole} Sign-Off)`,
        legal_name: signerName,
        ip_address: 'portal-session',
        user_agent: typeof navigator !== 'undefined' ? navigator.userAgent : 'server',
        signed_at: signedAt,
        signature_hash: signatureHash,
        pdf_signed_url: updatedPdfUrl,
      })
      .then(() => undefined, () => undefined)
  }

  const { data, error } = await supabaseAdmin
    .from('generated_documents')
    .update({
      merge_values: nextMerge,
      pdf_url: updatedPdfUrl,
      updated_at: signedAt,
    })
    .eq('id', input.doc.id)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as GeneratedDocumentRecord
}

// ============================================================================
// 4. HR Policies & SOP Management (with Predefined Irish-Law Templates)
// ============================================================================

export async function getPoliciesAndSops(options?: {
  includeTemplates?: boolean
  publicOnly?: boolean
}): Promise<PolicySopRecord[]> {
  let query = supabaseAdmin
    .from('policies_sops')
    .select('*')
    .order('is_system_template', { ascending: false })
    .order('updated_at', { ascending: false })

  if (options?.includeTemplates === false) {
    query = query.eq('is_system_template', false)
  }
  if (options?.publicOnly) {
    query = query.eq('status', 'Active').eq('is_public', true).eq('is_system_template', false)
  }

  const { data, error } = await query
  if (error) {
    console.warn('policies_sops fetch warning:', error.message)
    return []
  }
  const seen = new Set<string>()
  const uniqueRows: PolicySopRecord[] = []
  for (const row of (data || []) as PolicySopRecord[]) {
    const key = `${row.is_system_template ? 'tpl:' : ''}${row.title.trim().toLowerCase()}`
    if (seen.has(key)) continue
    seen.add(key)
    uniqueRows.push(row)
  }
  return uniqueRows
}

export async function seedDefaultIrishLawPolicyTemplates(userId?: string): Promise<number> {
  if (seedPolicyTemplatesPromise) return seedPolicyTemplatesPromise
  seedPolicyTemplatesPromise = (async () => {
    try {
      const existing = await getPoliciesAndSops({ includeTemplates: true })
      const existingTitles = new Set(existing.map((p) => p.title.toLowerCase()))
      const missing = DEFAULT_IRISH_LAW_POLICY_TEMPLATES.filter(
        (seed) => !existingTitles.has(seed.title.toLowerCase()),
      )
      if (missing.length === 0) return 0

      const rows = missing.map((seed) => ({
        document_type: seed.document_type,
        title: seed.title,
        slug: `tpl-${seed.slug}`,
        category: seed.category,
        statutory_reference: seed.statutory_reference,
        is_system_template: true,
        version: '1.0',
        status: 'Draft',
        content: seed.content,
        target_roles: seed.target_roles,
        requires_acknowledgment: seed.requires_acknowledgment,
        is_public: seed.is_public,
        created_by: userId || null,
      }))

      const { error } = await supabaseAdmin.from('policies_sops').insert(rows)
      if (error) throw new Error(error.message)
      return rows.length
    } finally {
      seedPolicyTemplatesPromise = null
    }
  })()
  return seedPolicyTemplatesPromise
}

export async function savePolicyOrSop(
  input: Partial<PolicySopRecord> & {
    id?: string
    title: string
    document_type: 'policy' | 'sop'
    category: string
    content: string
  },
  brandingTemplate?: ReceiptTemplate | null,
  signatory?: {
    role?: 'President' | 'Secretary'
    name?: string
    signatureUrl?: string
  },
): Promise<PolicySopRecord> {
  const slugBase = input.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  const slug =
    input.slug && !input.slug.startsWith('tpl-')
      ? input.slug
      : `${slugBase}-${Date.now().toString(36).slice(-4)}`

  let documentLibraryId = input.document_library_id || null

  // When publishing as Active, automatically archive a branded PDF into the interconnected Document Library
  if (input.status === 'Active' && !input.is_system_template) {
    const ref = `EYGI/${input.document_type === 'sop' ? 'SOP' : 'POL'}/${new Date().getFullYear()}/${String(new Date().getMonth() + 1).padStart(2, '0')}/${slug.slice(0, 8).toUpperCase()}`
    try {
      const pdfBlob = await generateBrandedDocumentBlob(
        {
          referenceNumber: ref,
          title: input.title,
          documentTypeLabel: input.title,
          jurisdiction: input.statutory_reference || 'Ireland',
          effectiveDate: input.effective_date || new Date().toISOString().slice(0, 10),
          version: input.version || '1.0',
          bodyText: input.content,
          orgSignatoryTitle: signatory?.role || 'President',
          orgSignatoryName: signatory?.name?.trim() || undefined,
          orgSignatureUrl: signatory?.signatureUrl || undefined,
        },
        brandingTemplate,
      )
      const pdfFile = new File([pdfBlob], `${slug}-v${input.version || '1.0'}.pdf`, {
        type: 'application/pdf',
      })
      const libEntry = await uploadAndRegisterDocument(pdfFile, {
        title: `${input.title} (v${input.version || '1.0'})`,
        description: input.statutory_reference || input.category,
        category: input.document_type === 'sop' ? 'SOPs' : 'Policies',
        version: input.version || '1.0',
        tags: [input.document_type, input.category, 'irish-law'],
        target_role: input.target_roles?.[0] || null,
        confidential: false,
        created_by: input.created_by || null,
      })
      documentLibraryId = libEntry.id
    } catch (pdfErr) {
      console.warn('Policy PDF archive skipped:', pdfErr)
    }
  }

  const payload = {
    document_type: input.document_type,
    title: input.title.trim(),
    slug,
    category: input.category,
    statutory_reference: input.statutory_reference || null,
    is_system_template: input.is_system_template ?? false,
    version: input.version || '1.0',
    status: input.status || 'Draft',
    content: input.content,
    change_summary: input.change_summary || null,
    target_roles: input.target_roles || [],
    requires_acknowledgment: input.requires_acknowledgment ?? false,
    effective_date: input.effective_date || null,
    next_review_date: input.next_review_date || null,
    branding_template_id: input.branding_template_id || null,
    document_library_id: documentLibraryId,
    is_public: input.is_public ?? false,
    created_by: input.created_by || null,
    updated_at: new Date().toISOString(),
  }

  if (input.id) {
    const { data, error } = await supabaseAdmin
      .from('policies_sops')
      .update(payload)
      .eq('id', input.id)
      .select()
      .single()
    if (error) throw new Error(error.message)
    return data as PolicySopRecord
  }

  const { data, error } = await supabaseAdmin
    .from('policies_sops')
    .insert(payload)
    .select()
    .single()
  if (error) throw new Error(error.message)
  return data as PolicySopRecord
}

export async function deletePolicyOrSop(id: string): Promise<void> {
  const { error } = await supabaseAdmin.from('policies_sops').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

export async function getPolicyAcknowledgments(
  policyId?: string,
): Promise<PolicyAcknowledgmentRecord[]> {
  let query = supabaseAdmin
    .from('policy_acknowledgments')
    .select('*')
    .order('acknowledged_at', { ascending: false })
  if (policyId) query = query.eq('policy_id', policyId)
  const { data, error } = await query
  if (error) return []
  return (data || []) as PolicyAcknowledgmentRecord[]
}

export async function acknowledgePolicySop(
  policyId: string,
  policyVersion: string,
  userId: string,
): Promise<PolicyAcknowledgmentRecord> {
  const { data, error } = await supabaseAdmin
    .from('policy_acknowledgments')
    .upsert(
      {
        policy_id: policyId,
        policy_version: policyVersion,
        user_id: userId,
        ip_address: 'portal-session',
        acknowledged_at: new Date().toISOString(),
      },
      { onConflict: 'policy_id,policy_version,user_id' },
    )
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as PolicyAcknowledgmentRecord
}
