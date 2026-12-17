import { supabaseAdmin } from '../supabase'
import { uploadFilesToStorage } from '../storage-client'
import { sendEmailViaAPI } from '../email-service'
import { escapeHtml } from '../../utils/sanitize'

export type MaterialType = 'file_upload' | 'external_video' | 'template_authored'
export type MaterialStatus = 'Draft' | 'Pending Approval' | 'Published' | 'Changes Requested'

export interface MaterialTemplateField {
  id: string
  label: string
  type: 'text' | 'richtext' | 'bullets'
  required?: boolean
}

export interface CourseMaterialTemplateRecord {
  id: string
  title: string
  description?: string | null
  structure_schema: MaterialTemplateField[]
  is_active: boolean
  created_by?: string | null
  created_at: string
  updated_at: string
}

export interface MaterialReviewHistoryEntry {
  action: 'Draft Saved' | 'Submitted' | 'Published' | 'Changes Requested'
  actor_id?: string | null
  note?: string | null
  revision: number
  at: string
}

export interface MaterialVersionSnapshot {
  version: number
  status: MaterialStatus
  actor_id?: string | null
  note?: string | null
  title: string
  description?: string | null
  sections: Record<string, string>
  created_at: string
}

export interface MaterialLmsMeta {
  module_name?: string
  lesson_order?: number
  duration_minutes?: number
  difficulty_level?: 'Beginner' | 'Intermediate' | 'Advanced'
}

export interface MaterialPublishedBaseline {
  version: number
  title: string
  description?: string | null
  sections: Record<string, string>
  published_at: string
}

export function extractLmsMeta(material?: Partial<CourseMaterialRecord> | null): Required<MaterialLmsMeta> {
  const raw = ((material?.content_data as Record<string, unknown> | null)?.__meta as {
    lms?: MaterialLmsMeta
  } | undefined)?.lms
  return {
    module_name: (raw?.module_name || 'Module 1: Core Curriculum').trim() || 'Module 1: Core Curriculum',
    lesson_order: Number(raw?.lesson_order) > 0 ? Number(raw?.lesson_order) : 1,
    duration_minutes: Number(raw?.duration_minutes) > 0 ? Number(raw?.duration_minutes) : 15,
    difficulty_level: raw?.difficulty_level || 'Beginner',
  }
}

function extractCleanSections(contentObj?: Record<string, unknown> | null): Record<string, string> {
  const sections: Record<string, string> = {}
  if (!contentObj) return sections
  for (const [k, v] of Object.entries(contentObj)) {
    if (!k.startsWith('__') && typeof v === 'string') {
      sections[k] = v
    }
  }
  return sections
}

export interface CourseMaterialRecord {
  id: string
  course_id: string
  template_id?: string | null
  title: string
  description?: string | null
  material_type: MaterialType
  file_format?: string | null
  file_path?: string | null
  file_url?: string | null
  external_video_url?: string | null
  content_data?: Record<string, unknown> | null
  status: MaterialStatus
  review_feedback?: string | null
  author_id?: string | null
  reviewed_by?: string | null
  reviewed_at?: string | null
  created_at: string
  updated_at: string
}

/**
 * Validates and converts YouTube / OneDrive / Vimeo URLs into safe HTTPS embed URLs.
 * Rejects javascript:, data:, or non-HTTP(S) schemes.
 */
export function sanitizeVideoEmbedUrl(rawUrl: string): string | null {
  if (!rawUrl || !rawUrl.trim()) return null
  try {
    const parsed = new URL(rawUrl.trim())
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null
    }
    const host = parsed.hostname.toLowerCase()

    // YouTube watch or short URL -> youtube-nocookie embed with download/rel restrictions
    if (host.includes('youtube.com')) {
      const videoId = parsed.searchParams.get('v')
      if (videoId) {
        return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?rel=0&modestbranding=1`
      }
      if (parsed.pathname.startsWith('/embed/')) {
        return `https://www.youtube-nocookie.com${parsed.pathname}?rel=0&modestbranding=1`
      }
    }
    if (host === 'youtu.be') {
      const id = parsed.pathname.replace('/', '')
      if (id) {
        return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?rel=0&modestbranding=1`
      }
    }
    if (host.includes('vimeo.com')) {
      const id = parsed.pathname.split('/').filter(Boolean).pop()
      if (id && /^\d+$/.test(id)) {
        return `https://player.vimeo.com/video/${id}`
      }
    }
    if (host.includes('onedrive.live.com') || host.includes('sharepoint.com')) {
      return parsed.toString()
    }
    return parsed.toString()
  } catch {
    return null
  }
}

export async function getCourseMaterialTemplates(): Promise<CourseMaterialTemplateRecord[]> {
  const { data, error } = await supabaseAdmin
    .from('course_material_templates')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) return []
  return (data || []) as CourseMaterialTemplateRecord[]
}

export async function saveCourseMaterialTemplate(input: {
  id?: string
  title: string
  description?: string
  structure_schema: MaterialTemplateField[]
  is_active?: boolean
  created_by?: string | null
}): Promise<CourseMaterialTemplateRecord> {
  const payload = {
    title: input.title.trim(),
    description: input.description || null,
    structure_schema: input.structure_schema,
    is_active: input.is_active ?? true,
    created_by: input.created_by || null,
    updated_at: new Date().toISOString(),
  }

  if (input.id) {
    const { data, error } = await supabaseAdmin
      .from('course_material_templates')
      .update(payload)
      .eq('id', input.id)
      .select()
      .single()
    if (error) throw new Error(error.message)
    return data as CourseMaterialTemplateRecord
  }

  const { data, error } = await supabaseAdmin
    .from('course_material_templates')
    .insert(payload)
    .select()
    .single()
  if (error) throw new Error(error.message)
  return data as CourseMaterialTemplateRecord
}

export async function deleteCourseMaterialTemplate(id: string): Promise<void> {
  const { error } = await supabaseAdmin
    .from('course_material_templates')
    .delete()
    .eq('id', id)
  if (error) throw new Error(error.message)
}

export async function getCourseMaterials(filters?: {
  courseId?: string
  status?: MaterialStatus
  authorId?: string
}): Promise<CourseMaterialRecord[]> {
  let query = supabaseAdmin
    .from('course_materials')
    .select('*')
    .order('created_at', { ascending: false })

  if (filters?.courseId) query = query.eq('course_id', filters.courseId)
  if (filters?.status) query = query.eq('status', filters.status)
  if (filters?.authorId) query = query.eq('author_id', filters.authorId)

  const { data, error } = await query
  if (error) return []
  return (data || []) as CourseMaterialRecord[]
}

export async function getCourseMaterialById(id: string): Promise<CourseMaterialRecord | null> {
  const { data, error } = await supabaseAdmin
    .from('course_materials')
    .select('*')
    .eq('id', id)
    .maybeSingle()
  if (error || !data) return null
  return data as CourseMaterialRecord
}

export async function saveCourseMaterial(input: {
  id?: string
  course_id: string
  template_id?: string | null
  title: string
  description?: string
  material_type: MaterialType
  file?: File | null
  external_video_url?: string | null
  content_data?: Record<string, unknown> | null
  status?: MaterialStatus
  author_id?: string | null
  review_feedback?: string | null
  actor_id?: string | null
  action_label?: MaterialReviewHistoryEntry['action']
  lms_meta?: MaterialLmsMeta
}): Promise<CourseMaterialRecord> {
  let filePath: string | null = null
  let fileUrl: string | null = null
  let fileFormat: string | null = null
  let safeVideoUrl: string | null = null

  if (input.material_type === 'external_video') {
    safeVideoUrl = sanitizeVideoEmbedUrl(input.external_video_url || '')
    if (!safeVideoUrl) {
      throw new Error('Please provide a valid HTTPS YouTube, OneDrive, or Vimeo video URL')
    }
  } else if (input.material_type === 'file_upload' && input.file) {
    const ext = (input.file.name.split('.').pop() || '').toLowerCase()
    const allowed = new Set(['pdf', 'ppt', 'pptx', 'png', 'jpg', 'jpeg', 'webp'])
    if (!allowed.has(ext)) {
      throw new Error('Only PDF, PowerPoint (PPT/PPTX), or Image files are supported for course materials')
    }
    const uploaded = await uploadFilesToStorage([input.file])
    if (!uploaded[0]) throw new Error('Failed to upload course material file')
    fileUrl = uploaded[0].url
    filePath = `documents/${uploaded[0].filename}`
    fileFormat = ext
  }

  const payload: Record<string, unknown> = {
    course_id: input.course_id,
    template_id: input.template_id || null,
    title: input.title.trim(),
    description: input.description || null,
    material_type: input.material_type,
    status: input.status || 'Draft',
    author_id: input.author_id || null,
    updated_at: new Date().toISOString(),
  }
  if (input.review_feedback !== undefined) {
    payload.review_feedback = input.review_feedback
  }

  const nowIso = new Date().toISOString()
  const existingContent = (input.content_data || {}) as Record<string, unknown>
  const prevMeta = (existingContent.__meta || {}) as {
    revision?: number
    review_history?: MaterialReviewHistoryEntry[]
    version_history?: MaterialVersionSnapshot[]
    published_snapshot?: MaterialPublishedBaseline | null
    lms?: MaterialLmsMeta
  }
  const nextRevision = input.id ? Number(prevMeta.revision || 1) + 1 : 1
  const prevHistory = Array.isArray(prevMeta.review_history) ? prevMeta.review_history : []
  const nextHistory: MaterialReviewHistoryEntry[] = input.action_label
    ? [
        ...prevHistory,
        {
          action: input.action_label,
          actor_id: input.actor_id || input.author_id || null,
          note: input.review_feedback || null,
          revision: nextRevision,
          at: nowIso,
        },
      ]
    : prevHistory

  const cleanSections = extractCleanSections(existingContent)
  const prevVersions = Array.isArray(prevMeta.version_history) ? prevMeta.version_history : []
  const snapshot: MaterialVersionSnapshot = {
    version: nextRevision,
    status: input.status || 'Draft',
    actor_id: input.actor_id || input.author_id || null,
    note: input.review_feedback || null,
    title: input.title.trim(),
    description: input.description || null,
    sections: cleanSections,
    created_at: nowIso,
  }
  const nextVersions: MaterialVersionSnapshot[] = [...prevVersions, snapshot]
  const nextPublishedSnapshot: MaterialPublishedBaseline | null =
    (input.status || 'Draft') === 'Published'
      ? {
          version: nextRevision,
          title: input.title.trim(),
          description: input.description || null,
          sections: cleanSections,
          published_at: nowIso,
        }
      : prevMeta.published_snapshot || null

  const resolvedLmsMeta: MaterialLmsMeta = {
    module_name: input.lms_meta?.module_name || prevMeta.lms?.module_name || 'Module 1: Core Curriculum',
    lesson_order: input.lms_meta?.lesson_order || prevMeta.lms?.lesson_order || 1,
    duration_minutes: input.lms_meta?.duration_minutes || prevMeta.lms?.duration_minutes || 15,
    difficulty_level: input.lms_meta?.difficulty_level || prevMeta.lms?.difficulty_level || 'Beginner',
  }

  const enrichedContent: Record<string, unknown> = {
    ...cleanSections,
    __meta: {
      revision: nextRevision,
      review_history: nextHistory,
      version_history: nextVersions,
      published_snapshot: nextPublishedSnapshot,
      lms: resolvedLmsMeta,
    },
  }

  if (input.material_type === 'external_video') {
    payload.external_video_url = safeVideoUrl
    payload.file_path = null
    payload.file_url = null
    payload.content_data = enrichedContent
  } else if (input.material_type === 'file_upload') {
    if (fileUrl) {
      payload.file_path = filePath
      payload.file_url = fileUrl
      payload.file_format = fileFormat
    }
    payload.external_video_url = null
    payload.content_data = enrichedContent
  } else if (input.material_type === 'template_authored') {
    payload.content_data = enrichedContent
  }

  if (input.id) {
    const { data, error } = await supabaseAdmin
      .from('course_materials')
      .update(payload)
      .eq('id', input.id)
      .select()
      .single()
    if (error) throw new Error(error.message)
    return data as CourseMaterialRecord
  }

  const { data, error } = await supabaseAdmin
    .from('course_materials')
    .insert(payload)
    .select()
    .single()
  if (error) throw new Error(error.message)
  return data as CourseMaterialRecord
}

export async function submitCourseMaterialForReview(
  material: CourseMaterialRecord,
  adminNotifyEmail?: string,
): Promise<CourseMaterialRecord> {
  const nowIso = new Date().toISOString()
  const contentObj = (material.content_data || {}) as Record<string, unknown>
  const meta = (contentObj.__meta || {}) as {
    revision?: number
    review_history?: MaterialReviewHistoryEntry[]
    version_history?: MaterialVersionSnapshot[]
    published_snapshot?: MaterialPublishedBaseline | null
  }
  const revision = Number(meta.revision || 1)
  const history: MaterialReviewHistoryEntry[] = [
    ...(Array.isArray(meta.review_history) ? meta.review_history : []),
    {
      action: 'Submitted',
      actor_id: material.author_id || null,
      note: `Submitted revision #${revision} for Teacher Admin review`,
      revision,
      at: nowIso,
    },
  ]

  const { data, error } = await supabaseAdmin
    .from('course_materials')
    .update({
      status: 'Pending Approval',
      content_data: {
        ...contentObj,
        __meta: {
          ...meta,
          revision,
          review_history: history,
        },
      },
      updated_at: nowIso,
    })
    .eq('id', material.id)
    .select()
    .single()
  if (error) throw new Error(error.message)

  if (adminNotifyEmail) {
    await sendEmailViaAPI({
      to: adminNotifyEmail,
      subject: `Course Material Pending Teacher Admin Approval: ${material.title}`,
      htmlBody: `
        <div style="font-family: Arial, sans-serif; color: #1e293b;">
          <h3 style="color: #ea580c;">New Course Material Submitted for Teacher Admin Review</h3>
          <p><strong>Title:</strong> ${escapeHtml(material.title)} (Revision #${revision})</p>
          <p><strong>Type:</strong> ${escapeHtml(material.material_type)}</p>
          <p>Please review and approve or request changes in the Teacher Admin portal.</p>
        </div>
      `,
    }).catch(() => false)
  }

  return data as CourseMaterialRecord
}

export async function reviewCourseMaterial(
  id: string,
  reviewerId: string,
  decision: 'Published' | 'Changes Requested',
  feedback?: string,
): Promise<CourseMaterialRecord> {
  if (decision === 'Changes Requested' && (!feedback || !feedback.trim())) {
    throw new Error('Mandatory feedback is required when requesting changes')
  }

  const existing = await getCourseMaterialById(id)
  const contentObj = ((existing?.content_data || {}) as Record<string, unknown>)
  const meta = (contentObj.__meta || {}) as {
    revision?: number
    review_history?: MaterialReviewHistoryEntry[]
    version_history?: MaterialVersionSnapshot[]
    published_snapshot?: MaterialPublishedBaseline | null
  }
  const revision = Number(meta.revision || 1)
  const nowIso = new Date().toISOString()
  const history: MaterialReviewHistoryEntry[] = [
    ...(Array.isArray(meta.review_history) ? meta.review_history : []),
    {
      action: decision,
      actor_id: reviewerId,
      note: feedback?.trim() || (decision === 'Published' ? 'Approved by Teacher Admin' : null),
      revision,
      at: nowIso,
    },
  ]

  const cleanSections = extractCleanSections(contentObj)
  const publishedSnapshot: MaterialPublishedBaseline | null =
    decision === 'Published' && existing
      ? {
          version: revision,
          title: existing.title,
          description: existing.description || null,
          sections: cleanSections,
          published_at: nowIso,
        }
      : meta.published_snapshot || null

  const { data, error } = await supabaseAdmin
    .from('course_materials')
    .update({
      status: decision,
      review_feedback: feedback?.trim() || null,
      content_data: {
        ...contentObj,
        __meta: {
          ...meta,
          revision,
          review_history: history,
          published_snapshot: publishedSnapshot,
        },
      },
      reviewed_by: reviewerId,
      reviewed_at: nowIso,
      updated_at: nowIso,
    })
    .eq('id', id)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as CourseMaterialRecord
}

export async function deleteCourseMaterial(id: string): Promise<void> {
  const { error } = await supabaseAdmin
    .from('course_materials')
    .delete()
    .eq('id', id)
  if (error) throw new Error(error.message)
}

export async function duplicateCourseMaterial(
  source: CourseMaterialRecord,
  actorId?: string | null,
): Promise<CourseMaterialRecord> {
  const cleanSections = extractCleanSections(source.content_data as Record<string, unknown> | null)
  const lms = extractLmsMeta(source)
  return saveCourseMaterial({
    course_id: source.course_id,
    template_id: source.template_id || null,
    title: `${source.title} (Copy)`,
    description: source.description || '',
    material_type: source.material_type,
    external_video_url: source.external_video_url || null,
    content_data: cleanSections,
    status: 'Draft',
    author_id: actorId || source.author_id || null,
    actor_id: actorId || source.author_id || null,
    action_label: 'Draft Saved',
    lms_meta: {
      ...lms,
      lesson_order: (lms.lesson_order || 1) + 1,
    },
  })
}
