import { supabaseAdmin } from '../supabase'
import { decryptProfileFields, decryptField } from '../encryption'
import { generateTeacherId } from '../id-generator'
import { sendEmailViaAPI } from '../email-service'
import { DEFAULT_IRISH_LAW_LEGAL_TEMPLATES, resolveMergePlaceholders } from '../data/irishLawTemplates'
import { DEFAULT_RECEIPT_TEMPLATE_DATA } from './receipts'
import { uploadFilesToStorage, validateStorageUploadFile } from '../storage-client'
import { generateBrandedDocumentBlob } from '../pdf/legalDocumentGenerator'

export type TeacherOnboardingStage =
  | 'registered'
  | 'nda_pending'
  | 'nda_signed'
  | 'admin_review'
  | 'approved'
  | 'rejected'

export interface TeacherOnboardingRecord {
  id: string
  email: string
  full_name: string
  teacher_code?: string | null
  status: string
  onboarding_stage: TeacherOnboardingStage
  is_approved: boolean
  nda_signed_at?: string | null
  approved_at?: string | null
  onboarding_notes?: string | null
  created_at: string
  signatures: DocumentSignatureRecord[]
  pendingAssignments: TeacherDocumentTask[]
}

export interface DocumentSignatureRecord {
  id: string
  user_id: string
  document_id?: string | null
  generated_document_id?: string | null
  document_title: string
  legal_name: string
  ip_address: string
  user_agent: string
  signed_at: string
  signature_hash: string
  signature_data_url?: string | null
  pdf_signed_url?: string | null
}

export interface TeacherDocumentTask {
  assignment_id?: string
  document_id?: string | null
  generated_document_id?: string | null
  reference_number?: string | null
  branding_template_id?: string | null
  title: string
  category: string
  content: string
  file_url?: string | null
  effective_date?: string | null
  party_name?: string | null
  party_email?: string | null
  party_role?: string | null
  party_signature_url?: string | null
  org_signatory_name?: string | null
  org_signatory_role?: string | null
  org_signature_url?: string | null
  org_signed_at?: string | null
  org_signature_hash?: string | null
  signed_by_name?: string | null
  signed_at?: string | null
  signature_hash?: string | null
  pdf_signed_url?: string | null
  requires_signature: boolean
  status: string
}

async function computeSignatureHash(payload: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(payload)
    const digest = await crypto.subtle.digest('SHA-256', data)
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
  }
  return `sig-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

export async function getTeacherOnboardingState(userId: string): Promise<{
  onboarding_stage: TeacherOnboardingStage
  is_approved: boolean
  status: string
  teacher_code?: string | null
  nda_signed_at?: string | null
  pendingDocuments: TeacherDocumentTask[]
  allDocuments: TeacherDocumentTask[]
  signatures: DocumentSignatureRecord[]
}> {
  const [
    { data: profile },
    { data: signatures },
    { data: assignments },
    { data: defaultDocs },
    { data: generatedForParty },
  ] = await Promise.all([
    supabaseAdmin
      .from('profiles')
      .select('id, full_name, email, status, teacher_code, onboarding_stage, is_approved, nda_signed_at')
      .eq('id', userId)
      .maybeSingle(),
    supabaseAdmin
      .from('document_signatures')
      .select('*')
      .eq('user_id', userId)
      .order('signed_at', { ascending: false }),
    supabaseAdmin
      .from('document_assignments')
      .select('*, document:document_id(*), generated_doc:generated_document_id(*)')
      .eq('entity_id', userId)
      .order('created_at', { ascending: false }),
    supabaseAdmin
      .from('document_library')
      .select('*')
      .eq('is_active', true)
      .eq('is_default_mandatory', true)
      .in('target_role', ['teacher', 'all']),
    supabaseAdmin
      .from('generated_documents')
      .select('*')
      .eq('party_user_id', userId)
      .neq('status', 'Voided')
      .order('created_at', { ascending: false }),
  ])

  const decrypted = profile ? decryptProfileFields(profile) : null
  const sigRows = (signatures || []) as DocumentSignatureRecord[]
  const sigByDocId = new Map<string, DocumentSignatureRecord>()
  const sigByGenId = new Map<string, DocumentSignatureRecord>()
  for (const s of sigRows) {
    if (s.document_id && !sigByDocId.has(s.document_id)) sigByDocId.set(s.document_id, s)
    if (s.generated_document_id && !sigByGenId.has(s.generated_document_id)) {
      sigByGenId.set(s.generated_document_id, s)
    }
  }

  const allDocuments: TeacherDocumentTask[] = []
  const pendingDocuments: TeacherDocumentTask[] = []
  const seenDocIds = new Set<string>()
  const seenGenIds = new Set<string>()

  for (const raw of assignments || []) {
    const a = raw as {
      id: string
      document_id?: string | null
      generated_document_id?: string | null
      requires_signature?: boolean
      status: string
      document?: { title?: string; category?: string; description?: string; file_url?: string } | null
      generated_doc?: {
        id?: string
        reference_number?: string
        branding_template_id?: string | null
        title?: string
        document_type?: string
        resolved_content?: string
        pdf_url?: string | null
        party_name?: string
        party_email?: string
        party_role?: string | null
        merge_values?: Record<string, string> | null
        status?: string
        created_at?: string
      } | null
    }
    const sigMatch =
      (a.generated_document_id && sigByGenId.get(a.generated_document_id)) ||
      (a.document_id && sigByDocId.get(a.document_id)) ||
      null
    const isSigned =
      Boolean(sigMatch) || a.status === 'signed' || a.generated_doc?.status === 'Signed'
    const mv = a.generated_doc?.merge_values || {}
    if (a.document_id) seenDocIds.add(a.document_id)
    if (a.generated_document_id) seenGenIds.add(a.generated_document_id)

    const task: TeacherDocumentTask = {
      assignment_id: a.id,
      document_id: a.document_id || null,
      generated_document_id: a.generated_document_id || null,
      reference_number: a.generated_doc?.reference_number || null,
      branding_template_id: a.generated_doc?.branding_template_id || null,
      title: a.generated_doc?.title || a.document?.title || 'Mandatory Teacher Agreement',
      category: a.document?.category || 'Legal/NDA',
      content: a.generated_doc?.resolved_content || a.document?.description || '',
      file_url: sigMatch?.pdf_signed_url || a.generated_doc?.pdf_url || a.document?.file_url || null,
      effective_date: mv.effective_date || a.generated_doc?.created_at?.slice(0, 10) || null,
      party_name: a.generated_doc?.party_name || String(decrypted?.full_name || ''),
      party_email: a.generated_doc?.party_email || String(decrypted?.email || ''),
      party_role: a.generated_doc?.party_role || 'teacher',
      org_signatory_name: mv.org_signed_by_name || mv.org_signatory_name || null,
      org_signatory_role: mv.org_signed_by_role || mv.org_signatory_role || null,
      org_signature_url: mv.org_signature_url || null,
      org_signed_at: mv.org_signed_at || null,
      org_signature_hash: mv.org_signature_hash || null,
      party_signature_url: sigMatch?.signature_data_url || mv.party_signature_url || null,
      signed_by_name: sigMatch?.legal_name || mv.party_signed_by_name || null,
      signed_at: sigMatch?.signed_at || mv.party_signed_at || null,
      signature_hash: sigMatch?.signature_hash || mv.party_signature_hash || null,
      pdf_signed_url: sigMatch?.pdf_signed_url || null,
      requires_signature: a.requires_signature ?? true,
      status: isSigned ? 'signed' : a.status || 'pending',
    }
    allDocuments.push(task)
    if (!isSigned) {
      pendingDocuments.push(task)
    }
  }

  for (const rawGen of generatedForParty || []) {
    const g = rawGen as {
      id: string
      document_library_id?: string | null
      reference_number: string
      branding_template_id?: string | null
      title: string
      resolved_content: string
      pdf_url?: string | null
      party_name: string
      party_email: string
      party_role?: string | null
      merge_values?: Record<string, string> | null
      status: string
      created_at: string
    }
    if (seenGenIds.has(g.id)) continue
    seenGenIds.add(g.id)
    if (g.document_library_id) seenDocIds.add(g.document_library_id)

    const sigMatch =
      sigByGenId.get(g.id) ||
      (g.document_library_id ? sigByDocId.get(g.document_library_id) : undefined) ||
      null
    const isSigned = Boolean(sigMatch) || g.status === 'Signed'
    const mv = g.merge_values || {}

    const task: TeacherDocumentTask = {
      document_id: g.document_library_id || null,
      generated_document_id: g.id,
      reference_number: g.reference_number,
      branding_template_id: g.branding_template_id || null,
      title: g.title,
      category: 'Legal/NDA',
      content: g.resolved_content,
      file_url: sigMatch?.pdf_signed_url || g.pdf_url || null,
      effective_date: mv.effective_date || g.created_at.slice(0, 10),
      party_name: g.party_name,
      party_email: g.party_email,
      party_role: g.party_role || 'teacher',
      org_signatory_name: mv.org_signed_by_name || mv.org_signatory_name || null,
      org_signatory_role: mv.org_signed_by_role || mv.org_signatory_role || null,
      org_signature_url: mv.org_signature_url || null,
      org_signed_at: mv.org_signed_at || null,
      org_signature_hash: mv.org_signature_hash || null,
      party_signature_url: sigMatch?.signature_data_url || mv.party_signature_url || null,
      signed_by_name: sigMatch?.legal_name || mv.party_signed_by_name || null,
      signed_at: sigMatch?.signed_at || mv.party_signed_at || null,
      signature_hash: sigMatch?.signature_hash || mv.party_signature_hash || null,
      pdf_signed_url: sigMatch?.pdf_signed_url || null,
      requires_signature: true,
      status: isSigned ? 'signed' : 'pending',
    }
    allDocuments.push(task)
    if (!isSigned) {
      pendingDocuments.push(task)
    }
  }

  for (const rawDoc of defaultDocs || []) {
    const doc = rawDoc as {
      id: string
      title: string
      category: string
      description?: string
      file_url?: string
    }
    if (seenDocIds.has(doc.id)) continue
    seenDocIds.add(doc.id)
    const sigMatch = sigByDocId.get(doc.id) || null
    const isSigned = Boolean(sigMatch)

    const task: TeacherDocumentTask = {
      document_id: doc.id,
      title: doc.title,
      category: doc.category,
      content: doc.description || '',
      file_url: sigMatch?.pdf_signed_url || doc.file_url || null,
      signed_by_name: sigMatch?.legal_name || null,
      signed_at: sigMatch?.signed_at || null,
      signature_hash: sigMatch?.signature_hash || null,
      pdf_signed_url: sigMatch?.pdf_signed_url || null,
      requires_signature: true,
      status: isSigned ? 'signed' : 'pending',
    }
    allDocuments.push(task)
    if (!isSigned) {
      pendingDocuments.push(task)
    }
  }

  // Always ensure at least the standard Irish-law NDA is available when onboarding_stage === 'nda_pending'
  const stage = (decrypted?.onboarding_stage ||
    (decrypted?.status === 'pending_verification' ? 'nda_pending' : 'approved')) as TeacherOnboardingStage

  if (stage === 'nda_pending' && pendingDocuments.length === 0) {
    const ndaSeed = DEFAULT_IRISH_LAW_LEGAL_TEMPLATES[0]
    const fallbackTask: TeacherDocumentTask = {
      document_id: null,
      reference_number: 'ONBOARDING-NDA',
      title: ndaSeed.title,
      category: 'Legal/NDA',
      content: resolveMergePlaceholders(ndaSeed.body_template, {
        reference_number: 'ONBOARDING-NDA',
        effective_date: new Date().toISOString().slice(0, 10),
        organization_name: DEFAULT_RECEIPT_TEMPLATE_DATA.organization_name,
        charity_number: DEFAULT_RECEIPT_TEMPLATE_DATA.charity_number || 'RCN-EYOGI-2026',
        organization_address: DEFAULT_RECEIPT_TEMPLATE_DATA.organization_address,
        party_full_name: String(decrypted?.full_name || 'Teacher'),
        party_email: String(decrypted?.email || ''),
        party_address: 'Registered Address on File',
        party_role: 'Teacher / Guru',
      }),
      effective_date: new Date().toISOString().slice(0, 10),
      party_name: String(decrypted?.full_name || 'Teacher'),
      party_email: String(decrypted?.email || ''),
      party_role: 'Teacher / Guru',
      requires_signature: true,
      status: 'pending',
    }
    pendingDocuments.push(fallbackTask)
    allDocuments.push(fallbackTask)
  }

  return {
    onboarding_stage: stage,
    is_approved: decrypted?.is_approved ?? decrypted?.status === 'active',
    status: String(decrypted?.status || 'pending_verification'),
    teacher_code: decrypted?.teacher_code || null,
    nda_signed_at: decrypted?.nda_signed_at || null,
    pendingDocuments,
    allDocuments,
    signatures: sigRows,
  }
}

export async function signTeacherOnboardingDocument(input: {
  userId: string
  legalName: string
  documentTitle: string
  documentId?: string | null
  generatedDocumentId?: string | null
  assignmentId?: string | null
  pdfSignedUrl?: string | null
  signatureDataUrl?: string | null
  task?: TeacherDocumentTask | null
}): Promise<DocumentSignatureRecord> {
  const legalName = input.legalName.trim()
  if (legalName.length < 2) {
    throw new Error('Please enter your full legal name to sign')
  }

  const signedAt = new Date().toISOString()
  const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : 'server'
  const ipAddress = 'portal-session'
  const signatureHash = await computeSignatureHash(
    `${input.userId}|${input.documentTitle}|${legalName}|${signedAt}`,
  )

  let resolvedPdfSignedUrl = input.pdfSignedUrl || null

  // If teacher drew or uploaded a signature image (and no manual scanned copy URL overrides it),
  // render and persist an updated signed PDF with the teacher's signature embedded.
  if (input.signatureDataUrl && input.task && !resolvedPdfSignedUrl?.includes('-signed-copy')) {
    try {
      const pdfBlob = await generateBrandedDocumentBlob({
        referenceNumber: input.task.reference_number || 'TEACHER-AGREEMENT',
        title: input.task.title || input.documentTitle,
        documentTypeLabel: input.task.title || input.documentTitle,
        jurisdiction: 'Ireland',
        effectiveDate: input.task.effective_date || signedAt.slice(0, 10),
        partyName: input.task.party_name || legalName,
        partyEmail: input.task.party_email || undefined,
        partyRole: input.task.party_role || 'teacher',
        bodyText: input.task.content || input.documentTitle,
        signedByName: legalName,
        signedAt,
        partySignatureUrl: input.signatureDataUrl,
        orgSignatoryName: input.task.org_signatory_name || undefined,
        orgSignatoryTitle: input.task.org_signatory_role || 'President',
        orgSignatureUrl: input.task.org_signature_url || undefined,
        orgSignedAt: input.task.org_signed_at || undefined,
      })
      const safeRef = (input.task.reference_number || 'AGREEMENT').replace(/[^a-zA-Z0-9-_]/g, '-')
      const pdfFile = new File([pdfBlob], `${safeRef}-teacher-signed.pdf`, {
        type: 'application/pdf',
      })
      const storagePath = `${input.userId}/${Date.now()}-${safeRef}-teacher-signed.pdf`
      const { error: secureErr } = await supabaseAdmin.storage
        .from('documents-secure')
        .upload(storagePath, pdfFile, {
          contentType: 'application/pdf',
          cacheControl: '3600',
          upsert: false,
        })
      if (!secureErr) {
        const { data: signedData } = await supabaseAdmin.storage
          .from('documents-secure')
          .createSignedUrl(storagePath, 60 * 60 * 24 * 365)
        if (signedData?.signedUrl) {
          resolvedPdfSignedUrl = signedData.signedUrl
        }
      } else {
        const uploaded = await uploadFilesToStorage([pdfFile]).catch(() => [])
        if (uploaded[0]?.url) {
          resolvedPdfSignedUrl = uploaded[0].url
        }
      }
    } catch {
      // Fall back safely if client environment cannot render PDF blob (e.g., mocked unit tests)
    }
  }

  const baseSigInsert = {
    user_id: input.userId,
    document_id: input.documentId || null,
    generated_document_id: input.generatedDocumentId || null,
    document_title: input.documentTitle,
    legal_name: legalName,
    ip_address: ipAddress,
    user_agent: userAgent,
    signed_at: signedAt,
    signature_hash: signatureHash,
    pdf_signed_url: resolvedPdfSignedUrl,
  }

  let { data: sigRow, error: sigError } = await supabaseAdmin
    .from('document_signatures')
    .insert({
      ...baseSigInsert,
      ...(input.signatureDataUrl ? { signature_data_url: input.signatureDataUrl } : {}),
    })
    .select()
    .single()

  // Graceful fallback if live DB hasn't added signature_data_url column yet
  if (sigError && /signature_data_url/i.test(sigError.message)) {
    const retry = await supabaseAdmin
      .from('document_signatures')
      .insert(baseSigInsert)
      .select()
      .single()
    sigRow = retry.data
    sigError = retry.error
  }

  if (sigError) {
    throw new Error(`Failed to record electronic signature: ${sigError.message}`)
  }

  if (input.assignmentId) {
    await supabaseAdmin
      .from('document_assignments')
      .update({ status: 'signed', updated_at: signedAt })
      .eq('id', input.assignmentId)
  }

  if (input.generatedDocumentId) {
    const { data: existingGen } = await supabaseAdmin
      .from('generated_documents')
      .select('merge_values')
      .eq('id', input.generatedDocumentId)
      .maybeSingle()
    const prevMerge = ((existingGen?.merge_values || {}) as Record<string, string>)
    await supabaseAdmin
      .from('generated_documents')
      .update({
        status: 'Signed',
        ...(resolvedPdfSignedUrl ? { pdf_url: resolvedPdfSignedUrl } : {}),
        merge_values: {
          ...prevMerge,
          party_signed_by_name: legalName,
          party_signed_at: signedAt,
          party_signature_hash: signatureHash,
          ...(input.signatureDataUrl ? { party_signature_url: input.signatureDataUrl } : {}),
        },
        updated_at: signedAt,
      })
      .eq('id', input.generatedDocumentId)
  }

  await supabaseAdmin
    .from('profiles')
    .update({
      onboarding_stage: 'nda_signed',
      nda_signed_at: signedAt,
      updated_at: signedAt,
    })
    .eq('id', input.userId)
    .in('onboarding_stage', ['registered', 'nda_pending'])

  return sigRow as DocumentSignatureRecord
}

export async function uploadSignedTeacherDocumentCopy(input: {
  userId: string
  legalName: string
  file: File
  task: TeacherDocumentTask
  signatureDataUrl?: string | null
}): Promise<DocumentSignatureRecord> {
  validateStorageUploadFile(input.file)
  const ext = (input.file.name.split('.').pop() || '').toLowerCase()
  if (!['pdf', 'png', 'jpg', 'jpeg'].includes(ext)) {
    throw new Error('Signed copy must be a PDF, PNG, JPG, or JPEG file')
  }

  const safeName = `${Date.now()}-signed-copy-${input.file.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`
  const storagePath = `${input.userId}/${safeName}`
  let uploadedUrl: string | null = null

  const { error: secureErr } = await supabaseAdmin.storage
    .from('documents-secure')
    .upload(storagePath, input.file, {
      contentType: input.file.type || 'application/pdf',
      cacheControl: '3600',
      upsert: false,
    })

  if (!secureErr) {
    const { data: signedData } = await supabaseAdmin.storage
      .from('documents-secure')
      .createSignedUrl(storagePath, 60 * 60 * 24 * 30)
    uploadedUrl = signedData?.signedUrl || null
  } else {
    const uploaded = await uploadFilesToStorage([input.file])
    uploadedUrl = uploaded[0]?.url || null
  }

  if (!uploadedUrl) {
    throw new Error('Failed to upload signed document copy')
  }

  const sigRow = await signTeacherOnboardingDocument({
    userId: input.userId,
    legalName: input.legalName || input.task.party_name || 'Teacher Signature',
    documentTitle: input.task.title,
    documentId: input.task.document_id,
    generatedDocumentId: input.task.generated_document_id,
    assignmentId: input.task.assignment_id,
    pdfSignedUrl: uploadedUrl,
    signatureDataUrl: input.signatureDataUrl || null,
    task: input.task,
  })

  if (input.task.generated_document_id) {
    await supabaseAdmin
      .from('generated_documents')
      .update({
        pdf_url: uploadedUrl,
        status: 'Signed',
        updated_at: new Date().toISOString(),
      })
      .eq('id', input.task.generated_document_id)
  }

  return sigRow
}

export async function getTeacherOnboardingQueue(): Promise<TeacherOnboardingRecord[]> {
  const { data: profiles, error } = await supabaseAdmin
    .from('profiles')
    .select('*')
    .eq('role', 'teacher')
    .order('created_at', { ascending: false })

  if (error) {
    throw new Error(error.message)
  }

  const teacherIds = (profiles || []).map((p: { id: string }) => p.id)
  if (teacherIds.length === 0) return []

  const [{ data: sigs }, { data: assigns }, { data: genDocs }] = await Promise.all([
    supabaseAdmin.from('document_signatures').select('*').in('user_id', teacherIds),
    supabaseAdmin
      .from('document_assignments')
      .select('*, document:document_id(title, category), generated_doc:generated_document_id(title)')
      .in('entity_id', teacherIds),
    supabaseAdmin
      .from('generated_documents')
      .select('id, party_user_id, title, document_type, status, delivery_channel')
      .in('party_user_id', teacherIds)
      .in('delivery_channel', ['module3_teacher_workflow', 'both'])
      .neq('status', 'Voided'),
  ])

  const sigMap = new Map<string, DocumentSignatureRecord[]>()
  for (const s of (sigs || []) as DocumentSignatureRecord[]) {
    sigMap.set(s.user_id, [...(sigMap.get(s.user_id) || []), s])
  }

  const assignMap = new Map<string, TeacherDocumentTask[]>()
  const seenGeneratedDocIds = new Map<string, Set<string>>()
  for (const raw of assigns || []) {
    const a = raw as {
      id: string
      entity_id: string
      document_id?: string | null
      generated_document_id?: string | null
      requires_signature?: boolean
      status: string
      document?: { title?: string; category?: string } | null
      generated_doc?: { title?: string } | null
    }
    if (a.generated_document_id) {
      const set = seenGeneratedDocIds.get(a.entity_id) || new Set<string>()
      set.add(a.generated_document_id)
      seenGeneratedDocIds.set(a.entity_id, set)
    }
    const existing = assignMap.get(a.entity_id) || []
    existing.push({
      assignment_id: a.id,
      document_id: a.document_id || null,
      generated_document_id: a.generated_document_id || null,
      title: a.generated_doc?.title || a.document?.title || 'Assigned Document',
      category: a.document?.category || 'Legal/NDA',
      content: '',
      requires_signature: a.requires_signature ?? true,
      status: a.status,
    })
    assignMap.set(a.entity_id, existing)
  }

  for (const raw of genDocs || []) {
    const g = raw as {
      id: string
      party_user_id: string
      title: string
      document_type: string
      status: string
    }
    if (!g.party_user_id) continue
    const alreadySeen = seenGeneratedDocIds.get(g.party_user_id)?.has(g.id)
    if (alreadySeen) continue
    const existing = assignMap.get(g.party_user_id) || []
    existing.push({
      generated_document_id: g.id,
      title: g.title || 'Assigned Legal Document',
      category: g.document_type === 'nda' ? 'Legal/NDA' : 'Contracts',
      content: '',
      requires_signature: true,
      status: g.status === 'Signed' ? 'signed' : 'pending',
    })
    assignMap.set(g.party_user_id, existing)
  }

  return (profiles || []).map((raw: Record<string, unknown>) => {
    const p = decryptProfileFields(raw) as Record<string, unknown>
    const stage = (p.onboarding_stage ||
      (p.status === 'pending_verification' ? 'nda_pending' : 'approved')) as TeacherOnboardingStage
    return {
      id: String(p.id),
      email: String(p.email || ''),
      full_name: String(p.full_name || ''),
      teacher_code: p.teacher_code ? String(p.teacher_code) : null,
      status: String(p.status || 'pending_verification'),
      onboarding_stage: stage,
      is_approved: Boolean(p.is_approved ?? p.status === 'active'),
      nda_signed_at: p.nda_signed_at ? String(p.nda_signed_at) : null,
      approved_at: p.approved_at ? String(p.approved_at) : null,
      onboarding_notes: p.onboarding_notes ? String(p.onboarding_notes) : null,
      created_at: String(p.created_at || ''),
      signatures: sigMap.get(String(p.id)) || [],
      pendingAssignments: assignMap.get(String(p.id)) || [],
    }
  })
}

export async function approveTeacherAccount(
  teacherId: string,
  adminUserId: string,
  notes?: string,
): Promise<{ teacher_code: string; emailSent: boolean }> {
  const { data: existing, error: fetchError } = await supabaseAdmin
    .from('profiles')
    .select('id, email, full_name, teacher_code, onboarding_stage')
    .eq('id', teacherId)
    .single()

  if (fetchError || !existing) {
    throw new Error('Teacher profile not found')
  }

  const decryptedEmail = decryptField(existing.email) || existing.email
  const decryptedName = decryptField(existing.full_name) || existing.full_name
  const teacherCode = existing.teacher_code || (await generateTeacherId())
  const nowIso = new Date().toISOString()

  const { error: updateError } = await supabaseAdmin
    .from('profiles')
    .update({
      status: 'active',
      onboarding_stage: 'approved',
      is_approved: true,
      approved_by: adminUserId,
      approved_at: nowIso,
      teacher_code: teacherCode,
      onboarding_notes: notes || null,
      updated_at: nowIso,
    })
    .eq('id', teacherId)

  if (updateError) {
    throw new Error(`Failed to approve teacher account: ${updateError.message}`)
  }

  await supabaseAdmin
    .from('document_assignments')
    .update({ status: 'approved', updated_at: nowIso })
    .eq('entity_id', teacherId)
    .eq('status', 'signed')

  let emailSent = false
  if (decryptedEmail) {
    const loginUrl =
      typeof window !== 'undefined' ? `${window.location.origin}/ssh-app/` : '/ssh-app/'
    emailSent = await sendEmailViaAPI({
      to: decryptedEmail,
      subject: 'Welcome to eYogi Gurukul — Teacher Account Approved',
      htmlBody: `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1e293b;">
          <h2 style="color: #ea580c;">Namaste ${decryptedName},</h2>
          <p>Your Teacher / Guru account and signed NDA have been verified and approved by our Administration team.</p>
          <p><strong>Teacher Code:</strong> ${teacherCode}</p>
          <p>You can now sign in to your Teacher Portal and be assigned to courses and batches:</p>
          <p><a href="${loginUrl}" style="display:inline-block;padding:10px 18px;background:#ea580c;color:#fff;text-decoration:none;border-radius:6px;">Open Teacher Portal</a></p>
          <p>Warm regards,<br/>eYogi Gurukul Administration</p>
        </div>
      `,
    })
  }

  return { teacher_code: teacherCode, emailSent }
}

export async function rejectTeacherAccount(
  teacherId: string,
  adminUserId: string,
  reason: string,
): Promise<void> {
  if (!reason.trim()) {
    throw new Error('Rejection reason is required')
  }
  const nowIso = new Date().toISOString()
  const { error } = await supabaseAdmin
    .from('profiles')
    .update({
      status: 'inactive',
      onboarding_stage: 'rejected',
      is_approved: false,
      approved_by: adminUserId,
      onboarding_notes: reason.trim(),
      updated_at: nowIso,
    })
    .eq('id', teacherId)

  if (error) {
    throw new Error(`Failed to reject teacher account: ${error.message}`)
  }
}

export async function assertTeacherApprovedForAssignment(teacherId: string): Promise<void> {
  const { data, error } = await supabaseAdmin
    .from('profiles')
    .select('id, role, status, onboarding_stage, is_approved')
    .eq('id', teacherId)
    .maybeSingle()

  if (error || !data) {
    throw new Error('Teacher profile not found')
  }

  if (
    data.role === 'teacher' &&
    (data.is_approved === false ||
      data.status === 'pending_verification' ||
      (data.onboarding_stage && data.onboarding_stage !== 'approved'))
  ) {
    throw new Error('Teacher cannot be assigned to courses until account is verified and approved')
  }
}

export interface SignedTeacherDocumentDetail {
  id: string
  title: string
  reference_number?: string | null
  legal_name: string
  signed_at: string
  pdf_url?: string | null
  party_signature_url?: string | null
  org_signatory_name?: string | null
  org_signatory_role?: string | null
  org_signature_url?: string | null
  org_signed_at?: string | null
  content?: string | null
  source: 'generated_document' | 'document_signature'
}

export async function getTeacherSignedDocumentsForAdmin(
  teacherId: string,
): Promise<SignedTeacherDocumentDetail[]> {
  const [{ data: sigs }, { data: genDocs }] = await Promise.all([
    supabaseAdmin
      .from('document_signatures')
      .select('*')
      .eq('user_id', teacherId)
      .order('signed_at', { ascending: false }),
    supabaseAdmin
      .from('generated_documents')
      .select('*')
      .eq('party_user_id', teacherId)
      .order('updated_at', { ascending: false }),
  ])

  const genMap = new Map<string, Record<string, unknown>>()
  for (const g of (genDocs || []) as Array<Record<string, unknown>>) {
    genMap.set(String(g.id), g)
  }

  const results: SignedTeacherDocumentDetail[] = []
  const seenGenIds = new Set<string>()

  for (const s of (sigs || []) as DocumentSignatureRecord[]) {
    const gen = s.generated_document_id ? genMap.get(s.generated_document_id) : undefined
    if (s.generated_document_id) seenGenIds.add(s.generated_document_id)
    const mv = ((gen?.merge_values || {}) as Record<string, string>)

    results.push({
      id: s.id,
      title: String(gen?.title || s.document_title || 'Signed Document'),
      reference_number: gen?.reference_number ? String(gen.reference_number) : null,
      legal_name: s.legal_name,
      signed_at: s.signed_at,
      pdf_url: s.pdf_signed_url || (gen?.pdf_url ? String(gen.pdf_url) : null),
      party_signature_url: s.signature_data_url || mv.party_signature_url || null,
      org_signatory_name: mv.org_signed_by_name || mv.org_signatory_name || null,
      org_signatory_role: mv.org_signed_by_role || mv.org_signatory_role || null,
      org_signature_url: mv.org_signature_url || null,
      org_signed_at: mv.org_signed_at || null,
      content: gen?.resolved_content ? String(gen.resolved_content) : null,
      source: 'document_signature',
    })
  }

  for (const g of (genDocs || []) as Array<Record<string, unknown>>) {
    const gId = String(g.id)
    if (seenGenIds.has(gId)) continue
    if (g.status !== 'Signed') continue
    const mv = ((g.merge_values || {}) as Record<string, string>)
    results.push({
      id: gId,
      title: String(g.title || 'Signed Document'),
      reference_number: g.reference_number ? String(g.reference_number) : null,
      legal_name: mv.party_signed_by_name || String(g.party_name || 'Teacher'),
      signed_at: mv.party_signed_at || String(g.updated_at || g.created_at),
      pdf_url: g.pdf_url ? String(g.pdf_url) : null,
      party_signature_url: mv.party_signature_url || null,
      org_signatory_name: mv.org_signed_by_name || mv.org_signatory_name || null,
      org_signatory_role: mv.org_signed_by_role || mv.org_signatory_role || null,
      org_signature_url: mv.org_signature_url || null,
      org_signed_at: mv.org_signed_at || null,
      content: g.resolved_content ? String(g.resolved_content) : null,
      source: 'generated_document',
    })
  }

  return results
}
