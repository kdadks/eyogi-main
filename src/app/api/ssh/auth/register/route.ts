import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import CryptoJS from 'crypto-js'
import dotenv from 'dotenv'
import { z } from 'zod'

const registerSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  full_name: z.string().trim().min(2, 'Full name must be at least 2 characters'),
  // Strictly allow self-registration for non-admin roles only.
  role: z.enum(['student', 'teacher', 'parent']),
  phone: z.string().trim().optional().nullable(),
  date_of_birth: z.string().trim().optional().nullable(),
  age: z.number().int().min(1).max(120).optional().nullable(),
  country: z.string().trim().optional().nullable(),
  state: z.string().trim().optional().nullable(),
  city: z.string().trim().optional().nullable(),
  emergency_contact: z
    .object({
      name: z.string().optional(),
      phone: z.string().optional(),
      email: z.string().optional(),
      relationship: z.string().optional(),
    })
    .optional()
    .nullable(),
})

function hashPassword(password: string): string {
  return createHash('sha256')
    .update(password + 'eyogi-salt-2024')
    .digest('hex')
}

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&')
}

function loadSshEnvFallback(): Record<string, string> {
  const merged: Record<string, string> = {}
  for (const filename of ['.env', '.env.local']) {
    const filePath = path.resolve(process.cwd(), 'src/SSH', filename)
    if (!existsSync(filePath)) continue
    try {
      Object.assign(merged, dotenv.parse(readFileSync(filePath, 'utf8')))
    } catch {
      // Ignore unreadable env fallback files.
    }
  }
  return merged
}

function encryptField(value: string | null | undefined, key: string): string | null {
  if (!value || value.trim() === '') return null
  if (!key) return value
  return CryptoJS.AES.encrypt(value, key).toString()
}

async function generateStudentId(
  adminClient: SupabaseClient,
  country: string,
  state: string | null,
  city?: string | null,
): Promise<string> {
  const countryCode = country.toUpperCase()
  const stateCode = state ? state.toUpperCase() : city ? city.substring(0, 2).toUpperCase() : 'XX'
  const year = new Date().getFullYear()
  const prefix = `${countryCode}${stateCode}${year}`

  const { data, error } = await adminClient
    .from('profiles')
    .select('student_id')
    .not('student_id', 'is', null)
    .ilike('student_id', `${escapeLikePattern(prefix)}%`)

  let nextNumber = 1
  if (!error && data && data.length > 0) {
    const numbers = data
      .map((row) => {
        const sid = row.student_id as string | null
        if (!sid || sid.length < 5) return 0
        const num = parseInt(sid.slice(-5), 10)
        return Number.isNaN(num) ? 0 : num
      })
      .filter((n) => n > 0)
    if (numbers.length > 0) {
      nextNumber = Math.max(...numbers) + 1
    }
  } else if (error) {
    return `${prefix}${Date.now().toString().slice(-5)}`
  }

  return `${prefix}${nextNumber.toString().padStart(5, '0')}`
}

async function generateSequentialCode(
  adminClient: SupabaseClient,
  role: 'teacher' | 'parent',
  column: 'teacher_code' | 'parent_code',
  prefix: 'EYG-TCH-' | 'EYG-PNT-',
): Promise<string> {
  const { data, error } = await adminClient
    .from('profiles')
    .select(column)
    .eq('role', role)
    .not(column, 'is', null)
    .order(column, { ascending: false })
    .limit(1)

  if (error) {
    return `${prefix}${Date.now().toString().slice(-4)}`
  }

  let nextNumber = 1
  const rawCode = data?.[0]?.[column as keyof (typeof data)[0]] as string | null | undefined
  if (rawCode) {
    const match = rawCode.match(new RegExp(`${prefix}(\\d+)`))
    if (match) {
      nextNumber = parseInt(match[1], 10) + 1
    }
  }

  return `${prefix}${nextNumber.toString().padStart(4, '0')}`
}

async function generateRoleId(
  adminClient: SupabaseClient,
  role: 'student' | 'teacher' | 'parent',
  country?: string | null,
  state?: string | null,
  city?: string | null,
): Promise<{ student_id?: string; teacher_code?: string; parent_code?: string }> {
  if (role === 'student') {
    if (!country) {
      throw new Error('Country is required for student ID generation')
    }
    if (!state && !city) {
      throw new Error('Either state or city is required for student ID generation')
    }
    return { student_id: await generateStudentId(adminClient, country, state || null, city) }
  }
  if (role === 'teacher') {
    return {
      teacher_code: await generateSequentialCode(adminClient, 'teacher', 'teacher_code', 'EYG-TCH-'),
    }
  }
  return {
    parent_code: await generateSequentialCode(adminClient, 'parent', 'parent_code', 'EYG-PNT-'),
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null)
    const parsed = registerSchema.safeParse(body)
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || 'Invalid registration details'
      return Response.json({ error: firstIssue }, { status: 400 })
    }

    const sshEnv = loadSshEnvFallback()
    const getEnv = (key: string) => process.env[key] || sshEnv[key]

    const supabaseUrl =
      getEnv('SUPABASE_URL') || getEnv('NEXT_PUBLIC_SUPABASE_URL') || getEnv('VITE_SUPABASE_URL')
    const supabaseSecretKey =
      getEnv('SUPABASE_SECRET_KEY') ||
      getEnv('VITE_SUPABASE_SECRET_KEY') ||
      getEnv('SUPABASE_SERVICE_ROLE_KEY') ||
      getEnv('VITE_SUPABASE_SERVICE_ROLE_KEY')
    const encryptionKey = getEnv('ENCRYPTION_KEY') || getEnv('VITE_ENCRYPTION_KEY') || ''

    if (!supabaseUrl || !supabaseSecretKey) {
      console.error('[ssh/auth/register] Missing Supabase server credentials')
      return Response.json(
        { error: 'Registration service is not configured. Please contact support.' },
        { status: 500 },
      )
    }

    const adminClient = createClient(supabaseUrl, supabaseSecretKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    const userData = parsed.data
    const normalizedEmail = userData.email.trim().toLowerCase()

    // Case-insensitive duplicate check using secret key (no anon SELECT on profiles).
    const { data: existingUser, error: lookupError } = await adminClient
      .from('profiles')
      .select('id')
      .ilike('email', escapeLikePattern(normalizedEmail))
      .limit(1)
      .maybeSingle()

    if (lookupError) {
      console.error('[ssh/auth/register] Duplicate email check failed:', lookupError)
      return Response.json(
        { error: `Failed to create account: ${lookupError.message}` },
        { status: 500 },
      )
    }

    if (existingUser) {
      return Response.json({ error: 'An account with this email already exists' }, { status: 409 })
    }

    const passwordHash = hashPassword(userData.password)

    let createdProfile: { id: string } | null = null
    let lastInsertError: { code?: string; message: string } | null = null

    for (let attempt = 0; attempt < 5; attempt++) {
      let roleIds: { student_id?: string; teacher_code?: string; parent_code?: string }
      try {
        roleIds = await generateRoleId(
          adminClient,
          userData.role,
          userData.country,
          userData.state,
          userData.city,
        )
      } catch (idError) {
        return Response.json(
          { error: idError instanceof Error ? idError.message : 'Failed to generate account ID' },
          { status: 400 },
        )
      }

      const encryptedProfile = {
        email: normalizedEmail,
        password_hash: passwordHash,
        full_name: encryptField(userData.full_name, encryptionKey),
        role: userData.role,
        status: 'pending_verification',
        onboarding_stage: userData.role === 'teacher' ? 'nda_pending' : 'approved',
        is_approved: userData.role !== 'teacher',
        phone: encryptField(userData.phone || null, encryptionKey),
        date_of_birth: encryptField(userData.date_of_birth || null, encryptionKey),
        age:
          userData.age !== null && userData.age !== undefined
            ? encryptField(String(userData.age), encryptionKey)
            : null,
        preferences: {},
        address_line_1: null,
        address_line_2: null,
        city: encryptField(userData.city || null, encryptionKey),
        state: userData.state || null,
        zip_code: null,
        country: userData.country || null,
        emergency_contact: userData.emergency_contact
          ? encryptField(JSON.stringify(userData.emergency_contact), encryptionKey)
          : null,
        avatar_url: null,
        parent_id: null,
        ...roleIds,
      }

      const { data: inserted, error: insertError } = await adminClient
        .from('profiles')
        .insert(encryptedProfile)
        .select('id')
        .single()

      if (!insertError && inserted) {
        createdProfile = inserted
        break
      }

      lastInsertError = insertError
      // Retry only on unique code collisions (e.g. concurrent registrations).
      const isCodeCollision =
        insertError?.code === '23505' &&
        /student_id|teacher_code|parent_code/i.test(insertError.message || '')
      if (!isCodeCollision) {
        break
      }
    }

    if (!createdProfile) {
      if (lastInsertError?.code === '23505' && /email/i.test(lastInsertError.message || '')) {
        return Response.json(
          { error: 'An account with this email already exists' },
          { status: 409 },
        )
      }
      console.error('[ssh/auth/register] Profile creation failed:', lastInsertError)
      return Response.json(
        { error: `Failed to create account: ${lastInsertError?.message || 'Unknown error'}` },
        { status: 500 },
      )
    }

    // Provision matching Supabase Auth user so future sign-ins have auth.uid() = profile.id.
    const { error: createAuthError } = await adminClient.auth.admin.createUser({
      id: createdProfile.id,
      email: normalizedEmail,
      password: userData.password,
      email_confirm: true,
    })
    if (createAuthError) {
      // Non-fatal: login route also provisions/syncs missing auth users on first sign-in.
      console.warn('[ssh/auth/register] Auth user provisioning warning:', createAuthError.message)
    }

    return Response.json(
      {
        userId: createdProfile.id,
        full_name: userData.full_name,
      },
      { status: 201 },
    )
  } catch (error) {
    console.error('[ssh/auth/register] Unexpected error:', error)
    return Response.json(
      {
        error: `Failed to create account: ${error instanceof Error ? error.message : 'Unknown error'}`,
      },
      { status: 500 },
    )
  }
}
