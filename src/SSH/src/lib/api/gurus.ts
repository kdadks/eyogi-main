import { supabaseAdmin } from '../supabase'
import { decryptField } from '../encryption'
import { getAllTeachers } from './users'
import type { GuruCredential, GuruProfile, User } from '../../types'

const UUID_SLUG_REGEX = /^guru-[0-9a-f]{32}$/i
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function normalizeGuruRow(row: GuruProfile): GuruProfile {
  const decryptedName = (decryptField(row.full_name) || row.full_name || '').trim()
  const safeName =
    decryptedName && !UUID_REGEX.test(decryptedName) ? decryptedName : 'Acharya'
  const decryptedEmail = row.email ? decryptField(row.email) || row.email : null
  const cleanSlug =
    !row.slug || UUID_SLUG_REGEX.test(row.slug)
      ? slugifyGuruName(safeName) || 'acharya'
      : row.slug

  return {
    ...row,
    full_name: safeName,
    email: decryptedEmail,
    slug: cleanSlug,
  }
}

export function slugifyGuruName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function generateGuruStructuredData(guru: GuruProfile) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: guru.full_name,
    jobTitle: guru.teaching_specialties.join(', ') || 'Vedic Educator / Guru',
    ...(guru.photo_url ? { image: guru.photo_url } : {}),
    description: guru.bio,
    alumniOf: (guru.credentials || []).map((c) => ({
      '@type': 'EducationalOrganization',
      name: c.institution,
    })),
    knowsAbout: guru.teaching_specialties,
  }
}

export async function getPublicGurus(): Promise<GuruProfile[]> {
  const { data, error } = await supabaseAdmin
    .from('gurus')
    .select('*')
    .eq('is_active', true)
    .order('sort_order', { ascending: true })
    .order('full_name', { ascending: true })

  if (error) {
    console.error('Error fetching public gurus:', error)
    return []
  }
  return ((data || []) as GuruProfile[]).map(normalizeGuruRow)
}

export async function getAllGurus(): Promise<GuruProfile[]> {
  const { data, error } = await supabaseAdmin
    .from('gurus')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('full_name', { ascending: true })

  if (error) {
    console.error('Error fetching all gurus:', error)
    return []
  }
  return ((data || []) as GuruProfile[]).map(normalizeGuruRow)
}

export async function getGuruBySlug(slug: string): Promise<GuruProfile | null> {
  const { data, error } = await supabaseAdmin
    .from('gurus')
    .select('*')
    .eq('slug', slug)
    .maybeSingle()

  if (error) {
    console.error('Error fetching guru by slug:', error)
    return null
  }
  return data ? normalizeGuruRow(data as GuruProfile) : null
}

export async function createGuru(payload: {
  profile_id?: string | null
  slug?: string
  full_name: string
  email?: string | null
  photo_url?: string | null
  bio: string
  credentials?: GuruCredential[]
  achievements?: string[]
  teaching_specialties?: string[]
  extracurricular?: string[]
  sort_order?: number
  is_active?: boolean
}): Promise<{ data?: GuruProfile; error?: string }> {
  const baseSlug = slugifyGuruName(payload.slug || payload.full_name) || `guru-${Date.now()}`
  const { data, error } = await supabaseAdmin
    .from('gurus')
    .insert({
      profile_id: payload.profile_id || null,
      slug: baseSlug,
      full_name: payload.full_name.trim(),
      email: payload.email?.trim() || null,
      photo_url: payload.photo_url?.trim() || null,
      bio: payload.bio.trim(),
      credentials: payload.credentials || [],
      achievements: payload.achievements || [],
      teaching_specialties: payload.teaching_specialties || [],
      extracurricular: payload.extracurricular || [],
      sort_order: payload.sort_order ?? 0,
      is_active: payload.is_active ?? true,
    })
    .select('*')
    .single()

  if (error) return { error: error.message }
  return { data: data as GuruProfile }
}

export async function updateGuru(
  id: string,
  updates: Partial<{
    profile_id: string | null
    slug: string
    full_name: string
    email: string | null
    photo_url: string | null
    bio: string
    credentials: GuruCredential[]
    achievements: string[]
    teaching_specialties: string[]
    extracurricular: string[]
    sort_order: number
    is_active: boolean
  }>,
): Promise<{ data?: GuruProfile; error?: string }> {
  const { data, error } = await supabaseAdmin
    .from('gurus')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('*')
    .single()

  if (error) return { error: error.message }
  return { data: data as GuruProfile }
}

export async function deleteGuru(id: string): Promise<{ error?: string }> {
  const { error } = await supabaseAdmin.from('gurus').delete().eq('id', id)
  return error ? { error: error.message } : {}
}

/**
 * Syncs existing teachers from public.profiles (role = 'teacher', decrypted)
 * into public.gurus via profile_id so every teacher has a public Guru record.
 */
export async function syncTeachersToGurus(): Promise<{
  syncedCount: number
  teachers: User[]
  error?: string
}> {
  const [teachers, { data: rawExisting }] = await Promise.all([
    getAllTeachers(),
    supabaseAdmin.from('gurus').select('*'),
  ])
  const existingRows = (rawExisting || []) as GuruProfile[]
  const byProfileId = new Map<string, GuruProfile>()
  existingRows.forEach((g) => {
    if (g.profile_id) byProfileId.set(g.profile_id, g)
  })
  const usedSlugs = new Set(
    existingRows.map((g) => g.slug).filter((s) => s && !UUID_SLUG_REGEX.test(s)),
  )

  let syncedCount = 0
  for (const teacher of teachers) {
    const displayName = teacher.full_name?.trim() || teacher.email || 'Acharya'
    const baseSlug = slugifyGuruName(displayName) || 'acharya'
    let uniqueSlug = baseSlug
    let counter = 2
    while (usedSlugs.has(uniqueSlug)) {
      uniqueSlug = `${baseSlug}-${counter}`
      counter += 1
    }

    const existing = byProfileId.get(teacher.id)
    if (!existing) {
      usedSlugs.add(uniqueSlug)
      const res = await createGuru({
        profile_id: teacher.id,
        slug: uniqueSlug,
        full_name: displayName,
        email: teacher.email || null,
        photo_url: teacher.avatar_url || null,
        bio: teacher.bio?.trim() || `${displayName} is an Acharya & Educator at eYogi Gurukul.`,
        teaching_specialties: teacher.specialization ? [teacher.specialization] : [],
        is_active: teacher.status === 'active',
      })
      if (!res.error) syncedCount += 1
    } else if (
      UUID_SLUG_REGEX.test(existing.slug) ||
      existing.full_name !== displayName
    ) {
      // Repair SQL-backfilled rows that had encrypted names or UUID slugs
      usedSlugs.add(uniqueSlug)
      const res = await updateGuru(existing.id, {
        slug: UUID_SLUG_REGEX.test(existing.slug) ? uniqueSlug : existing.slug,
        full_name: displayName,
        email: teacher.email || null,
        photo_url: existing.photo_url || teacher.avatar_url || null,
      })
      if (!res.error) syncedCount += 1
    }
  }

  return { syncedCount, teachers }
}
