import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import { z } from 'zod'

const loginSchema = z.object({
  email: z.string().min(1, 'Email is required'),
  password: z.string().min(1, 'Password is required'),
})

function hashPassword(password: string): string {
  return createHash('sha256')
    .update(password + 'eyogi-salt-2024')
    .digest('hex')
}

function stripOuter(value: string): string {
  return value.replace(/^[\s\u00A0\u200B-\u200D\uFEFF]+|[\s\u00A0\u200B-\u200D\uFEFF]+$/g, '')
}

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&')
}

function loadSshEnvFallback(): Record<string, string> {
  const sshEnvPath = path.resolve(process.cwd(), 'src/SSH/.env')
  if (!existsSync(sshEnvPath)) {
    return {}
  }
  try {
    return dotenv.parse(readFileSync(sshEnvPath, 'utf8'))
  } catch {
    return {}
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null)
    const parsed = loginSchema.safeParse(body)
    if (!parsed.success) {
      return Response.json({ error: 'Email and password are required' }, { status: 400 })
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
    const supabasePublishableKey =
      getEnv('SUPABASE_PUBLISHABLE_KEY') ||
      getEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY') ||
      getEnv('VITE_SUPABASE_PUBLISHABLE_KEY') ||
      getEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY') ||
      getEnv('VITE_SUPABASE_ANON_KEY')

    if (!supabaseUrl || !supabaseSecretKey) {
      console.error('[ssh/auth/login] Missing Supabase server credentials')
      return Response.json(
        { error: 'Authentication service is not configured. Please contact support.' },
        { status: 500 },
      )
    }

    const adminClient = createClient(supabaseUrl, supabaseSecretKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const authClient = createClient(supabaseUrl, supabasePublishableKey || supabaseSecretKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    const normalizedEmail = parsed.data.email.trim().toLowerCase()
    const rawPassword = parsed.data.password
    const nfcPassword = rawPassword.normalize ? rawPassword.normalize('NFC') : rawPassword
    const normalizedPassword = stripOuter(nfcPassword)

    // Profiles may store mixed-case emails (e.g. Swetajain1@gmail.com), so use
    // case-insensitive matching against the normalized email.
    const { data: userData, error: userError } = await adminClient
      .from('profiles')
      .select('*')
      .ilike('email', escapeLikePattern(normalizedEmail))
      .limit(1)
      .maybeSingle()

    if (userError || !userData) {
      console.warn('[ssh/auth/login] email not found in profiles', {
        normalizedEmail,
        error: userError?.message,
      })
      return Response.json({ error: 'Invalid email or password' }, { status: 401 })
    }

    if (!userData.password_hash) {
      return Response.json(
        { error: 'Account not properly configured. Please contact support.' },
        { status: 400 },
      )
    }

    const matchedNormalized = hashPassword(normalizedPassword) === userData.password_hash
    const matchedRaw =
      !matchedNormalized &&
      normalizedPassword !== rawPassword &&
      hashPassword(rawPassword) === userData.password_hash

    if (!matchedNormalized && !matchedRaw) {
      console.warn('[ssh/auth/login] password mismatch', { email: normalizedEmail })
      return Response.json({ error: 'Invalid email or password' }, { status: 401 })
    }

    if (userData.status === 'suspended') {
      return Response.json(
        {
          error:
            'Your account has been suspended. For activation, kindly get in touch with the administrator.',
        },
        { status: 403 },
      )
    }

    if (userData.role === 'student' && userData.parent_id) {
      return Response.json(
        {
          error:
            'This student account is managed by a parent. Please contact your parent or the administrator.',
        },
        { status: 403 },
      )
    }

    const authPassword = matchedNormalized ? normalizedPassword : rawPassword

    // Ensure a matching Supabase Auth user exists (with id = profile.id) so RLS
    // policies using auth.uid() work for website users after sign-in.
    let { data: signInData, error: signInError } = await authClient.auth.signInWithPassword({
      email: normalizedEmail,
      password: authPassword,
    })

    if (signInError || !signInData.session) {
      const { data: existingAuthUser } = await adminClient.auth.admin.getUserById(userData.id)

      if (existingAuthUser?.user) {
        const { error: updateAuthError } = await adminClient.auth.admin.updateUserById(
          userData.id,
          {
            email: normalizedEmail,
            password: authPassword,
            email_confirm: true,
          },
        )
        if (updateAuthError) {
          console.error('[ssh/auth/login] Failed to sync auth user password:', updateAuthError)
        }
      } else {
        const { error: createAuthError } = await adminClient.auth.admin.createUser({
          id: userData.id,
          email: normalizedEmail,
          password: authPassword,
          email_confirm: true,
        })
        if (createAuthError) {
          console.error('[ssh/auth/login] Failed to provision auth user:', createAuthError)
        }
      }

      const retry = await authClient.auth.signInWithPassword({
        email: normalizedEmail,
        password: authPassword,
      })
      signInData = retry.data
      signInError = retry.error
    }

    if (signInError || !signInData.session) {
      console.error('[ssh/auth/login] Failed to establish Supabase Auth session:', signInError)
      return Response.json(
        { error: 'Failed to establish authenticated session. Please try again.' },
        { status: 500 },
      )
    }

    const { password_hash: _removed, ...safeProfile } = userData

    // Also resolve active role permissions server-side so dashboards still render
    // even if role_permissions RLS restricts direct non-admin SELECTs.
    let permissions: Array<{ resource: string; action: string }> = []
    try {
      const { data: userRoles } = await adminClient
        .from('user_roles')
        .select('role')
        .eq('user_id', userData.id)
        .eq('is_active', true)

      const roles = new Set<string>()
      if (userData.role) roles.add(userData.role)
      for (const r of userRoles || []) {
        if (r.role) roles.add(r.role)
      }

      if (roles.size > 0) {
        const { data: rolePerms } = await adminClient
          .from('role_permissions')
          .select('is_enabled, permission:permissions(resource, action, is_active)')
          .in('role', Array.from(roles))

        const seen = new Set<string>()
        for (const row of rolePerms || []) {
          if (row.is_enabled === false) continue
          const perm = Array.isArray(row.permission) ? row.permission[0] : row.permission
          if (!perm?.resource || !perm?.action || perm.is_active === false) continue
          const key = `${perm.resource}:${perm.action}`
          if (!seen.has(key)) {
            seen.add(key)
            permissions.push({ resource: perm.resource, action: perm.action })
          }
        }
      }
    } catch (permErr) {
      console.warn('[ssh/auth/login] Failed to load role permissions:', permErr)
    }

    return Response.json({
      session: {
        access_token: signInData.session.access_token,
        refresh_token: signInData.session.refresh_token,
      },
      profile: safeProfile,
      permissions,
    })
  } catch (error) {
    console.error('[ssh/auth/login] Unexpected error:', error)
    return Response.json({ error: 'Failed to sign in. Please try again.' }, { status: 500 })
  }
}
