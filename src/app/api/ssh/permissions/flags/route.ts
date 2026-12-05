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
    const url = new URL(req.url)
    const activeRole = (url.searchParams.get('role') || 'public').trim() || 'public'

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

    const fetchPermissions = async () => {
      const primary = await adminClient
        .from('permissions')
        .select('id, feature_key, resource, action')
      if (!primary.error && primary.data) {
        return primary.data
      }
      const fallback = await adminClient.from('permissions').select('id, resource, action')
      return fallback.data || []
    }

    const fetchRolePermissions = async (role: string) => {
      const primary = await adminClient
        .from('role_permissions')
        .select('permission_id, role, is_enabled, menu_visible, visible_from')
        .eq('role', role)
      if (!primary.error && primary.data) {
        return primary.data
      }
      const fallback = await adminClient
        .from('role_permissions')
        .select('permission_id, role')
        .eq('role', role)
      return fallback.data || []
    }

    const [permissions, activeRolePermissions, publicRolePermissions] = await Promise.all([
      fetchPermissions(),
      fetchRolePermissions(activeRole),
      activeRole === 'public' ? Promise.resolve(null) : fetchRolePermissions('public'),
    ])

    return Response.json({
      permissions,
      activeRolePermissions,
      publicRolePermissions: activeRole === 'public' ? activeRolePermissions : publicRolePermissions,
    })
  } catch (error) {
    console.error('[ssh/permissions/flags] Unexpected error:', error)
    return Response.json({ error: 'Failed to load permission flags' }, { status: 500 })
  }
}
