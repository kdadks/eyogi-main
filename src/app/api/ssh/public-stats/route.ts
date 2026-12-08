import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

function loadSshEnvFallback(): Record<string, string> {
  const sshEnv: Record<string, string> = {}
  for (const envFile of ['src/SSH/.env', 'src/SSH/.env.local']) {
    const sshEnvPath = path.resolve(process.cwd(), envFile)
    if (existsSync(sshEnvPath)) {
      Object.assign(sshEnv, dotenv.parse(readFileSync(sshEnvPath, 'utf8')))
    }
  }
  return sshEnv
}

export async function GET() {
  try {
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
    const { count, error } = await adminClient
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'student')

    if (error) {
      console.error('[ssh/public-stats] Failed to count student profiles:', error)
      return Response.json({ error: 'Failed to load public student count' }, { status: 500 })
    }
    if (count === null) {
      console.error('[ssh/public-stats] Student profile count was missing')
      return Response.json({ error: 'Failed to load public student count' }, { status: 500 })
    }

    return Response.json(
      { studentCount: count },
      { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } },
    )
  } catch (error) {
    console.error('[ssh/public-stats] Unexpected error:', error)
    return Response.json({ error: 'Failed to load public student count' }, { status: 500 })
  }
}
