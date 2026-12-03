import { supabaseAdmin } from '../supabase'
import type { UserRole, UserRoleAssignment } from '../../types'

export const ALL_ASSIGNABLE_ROLES: Array<{
  value: UserRole
  label: string
  description: string
}> = [
  { value: 'student', label: 'Student', description: 'Enrolled learner portal' },
  { value: 'parent', label: 'Parent', description: 'Parent & guardian portal' },
  { value: 'teacher', label: 'Teacher (Guru)', description: 'Instructor & grading portal' },
  {
    value: 'teacher_admin',
    label: 'Teacher Admin',
    description: '11-module academic operations suite',
  },
  {
    value: 'business_admin',
    label: 'Business Admin',
    description: 'Finance, invoices, payments & operations',
  },
  { value: 'admin', label: 'Admin', description: 'Standard system administrator' },
  { value: 'super_admin', label: 'Super Admin', description: 'Root system administrator' },
]

export function getRoleLabel(role: UserRole | string): string {
  const match = ALL_ASSIGNABLE_ROLES.find((r) => r.value === role)
  if (match) return match.label
  return role
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

export function getDashboardPathForRole(role: UserRole): string {
  switch (role) {
    case 'student':
      return '/dashboard/student'
    case 'teacher':
      return '/dashboard/teacher'
    case 'teacher_admin':
      return '/dashboard/teacher_admin'
    case 'parent':
      return '/dashboard/parent'
    case 'business_admin':
    case 'admin':
    case 'super_admin':
      return '/admin/dashboard'
    default:
      return '/dashboard'
  }
}

export async function getUserRoleAssignments(userId: string): Promise<UserRoleAssignment[]> {
  try {
    const { data, error } = await supabaseAdmin
      .from('user_roles')
      .select('*')
      .eq('user_id', userId)
      .eq('is_active', true)
      .order('is_primary', { ascending: false })
      .order('created_at', { ascending: true })

    if (error) {
      // Table may not be migrated yet in some environments; fall back silently
      return []
    }

    return (data || []) as UserRoleAssignment[]
  } catch {
    return []
  }
}

export async function getUserRoles(
  userId: string,
  fallbackPrimaryRole?: UserRole | null,
): Promise<UserRole[]> {
  const assignments = await getUserRoleAssignments(userId)
  const roles = assignments.map((a) => a.role)

  if (fallbackPrimaryRole && !roles.includes(fallbackPrimaryRole)) {
    return [fallbackPrimaryRole, ...roles]
  }

  return roles
}

export async function getRolesForUsers(
  userIds: string[],
): Promise<Record<string, UserRole[]>> {
  if (userIds.length === 0) return {}
  try {
    const { data, error } = await supabaseAdmin
      .from('user_roles')
      .select('user_id, role, is_primary')
      .in('user_id', userIds)
      .eq('is_active', true)
      .order('is_primary', { ascending: false })

    if (error || !data) return {}

    const map: Record<string, UserRole[]> = {}
    for (const row of data as Array<{ user_id: string; role: UserRole }>) {
      if (!map[row.user_id]) map[row.user_id] = []
      if (!map[row.user_id].includes(row.role)) {
        map[row.user_id].push(row.role)
      }
    }
    return map
  } catch {
    return {}
  }
}

export async function setUserRoles(
  userId: string,
  primaryRole: UserRole,
  roles: UserRole[],
  assignedBy?: string | null,
): Promise<{ success: boolean; error?: string }> {
  const uniqueRoles = Array.from(new Set<UserRole>([primaryRole, ...roles]))

  try {
    // 1. Delete roles no longer assigned
    const { data: existing, error: fetchError } = await supabaseAdmin
      .from('user_roles')
      .select('id, role')
      .eq('user_id', userId)

    if (fetchError) {
      return { success: false, error: fetchError.message }
    }

    const existingRows = (existing || []) as Array<{ id: string; role: UserRole }>
    const rolesToRemove = existingRows
      .filter((r) => !uniqueRoles.includes(r.role))
      .map((r) => r.role)

    if (rolesToRemove.length > 0) {
      const { error: deleteError } = await supabaseAdmin
        .from('user_roles')
        .delete()
        .eq('user_id', userId)
        .in('role', rolesToRemove)

      if (deleteError) {
        return { success: false, error: deleteError.message }
      }
    }

    // 2. Upsert all selected roles
    const now = new Date().toISOString()
    const payload = uniqueRoles.map((role) => ({
      user_id: userId,
      role,
      is_active: true,
      is_primary: role === primaryRole,
      assigned_by: assignedBy || null,
      updated_at: now,
    }))

    const { error: upsertError } = await supabaseAdmin
      .from('user_roles')
      .upsert(payload, { onConflict: 'user_id,role' })

    if (upsertError) {
      return { success: false, error: upsertError.message }
    }

    return { success: true }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to update user roles',
    }
  }
}
