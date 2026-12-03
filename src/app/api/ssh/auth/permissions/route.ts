import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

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

export async function GET(req: Request) {
  try {
    const authHeader = req.headers.get('authorization') || ''
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
    if (!token) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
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

    if (!supabaseUrl || !supabaseSecretKey) {
      return Response.json({ error: 'Server configuration missing' }, { status: 500 })
    }

    const adminClient = createClient(supabaseUrl, supabaseSecretKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    const { data: authData, error: authError } = await adminClient.auth.getUser(token)
    if (authError || !authData.user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const userId = authData.user.id
    const [{ data: profile }, { data: userRoles }] = await Promise.all([
      adminClient.from('profiles').select('role').eq('id', userId).maybeSingle(),
      adminClient
        .from('user_roles')
        .select('role')
        .eq('user_id', userId)
        .eq('is_active', true),
    ])

    const roles = new Set<string>()
    if (profile?.role) roles.add(profile.role)
    for (const r of userRoles || []) {
      if (r.role) roles.add(r.role)
    }

    if (roles.size === 0) {
      return Response.json({ permissions: [] })
    }

    const { data: rolePerms, error: rpError } = await adminClient
      .from('role_permissions')
      .select('is_enabled, permission:permissions(resource, action, is_active)')
      .in('role', Array.from(roles))

    if (rpError) {
      console.error('[ssh/auth/permissions] Failed to load role_permissions:', rpError)
      return Response.json({ permissions: [] })
    }

    const seen = new Set<string>()
    const permissions: Array<{ resource: string; action: string }> = []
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

    return Response.json({ permissions })
  } catch (error) {
    console.error('[ssh/auth/permissions] Unexpected error:', error)
    return Response.json({ permissions: [] })
  }
}
