import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { useSupabaseAuth as useAuth } from '../hooks/useSupabaseAuth'
import { useWebsiteAuth } from './WebsiteAuthContext'
import { useOptionalMultiRole } from './MultiRoleContext'
import { supabaseAdmin } from '../lib/supabase'
import { DEFAULT_FEATURE_CATALOG, isFeatureActive } from '../lib/featureFlags'

interface FeatureFlagRecord {
  is_enabled: boolean
  menu_visible: boolean
  visible_from: string | null
}

interface PermissionContextType {
  canAccess: (resource: string, action: string) => boolean
  hasAnyPermission: (permissions: string[]) => boolean
  getUserPermissions: () => string[]
  isFeatureEnabled: (featureKey: string) => boolean
  isMenuVisible: (featureKey: string) => boolean
  isPublicMenuVisible: (featureKey: string) => boolean
  isSuperAdmin: boolean
  featureFlagsLoaded: boolean
  refreshFeatureFlags: () => Promise<void>
  isLoading: boolean
}
const PermissionContext = createContext<PermissionContextType | undefined>(undefined)
export const usePermissions = () => {
  const context = useContext(PermissionContext)
  if (context === undefined) {
    throw new Error('usePermissions must be used within a PermissionProvider')
  }
  return context
}
interface PermissionProviderProps {
  children: React.ReactNode
}
// Enhanced permission system with granular controls
const ROLE_PERMISSIONS: Record<string, string[]> = {
  super_admin: [
    // Full access to everything
    'users.create',
    'users.read',
    'users.update',
    'users.delete',
    'courses.create',
    'courses.read',
    'courses.update',
    'courses.delete',
    'enrollments.read',
    'enrollments.update',
    'enrollments.approve',
    'certificates.read',
    'certificates.create',
    'certificates.delete',
    'analytics.read',
    'analytics.export',
    'settings.read',
    'settings.update',
    'permissions.read',
    'permissions.update',
    'content.create',
    'content.read',
    'content.update',
    'content.delete',
    'admin.access',
    'admin.dashboard',
  ],
  admin: [
    // Standard admin permissions
    'users.create',
    'users.read',
    'users.update',
    'users.delete',
    'courses.create',
    'courses.read',
    'courses.update',
    'courses.delete',
    'enrollments.read',
    'enrollments.update',
    'certificates.read',
    'certificates.create',
    'analytics.read',
    'settings.read',
    'permissions.read',
    'content.create',
    'content.read',
    'content.update',
    'content.delete',
    'admin.access',
    'admin.dashboard',
  ],
  teacher: [
    // Teacher permissions - can manage courses and view students
    'courses.create',
    'courses.read',
    'courses.update',
    'enrollments.read',
    'enrollments.update',
    'certificates.read',
    'certificates.create',
    'users.read', // Can view student profiles
    'content.create',
    'content.read',
    'content.update',
    'admin.access', // Can access admin interface with limited features
  ],
  teacher_admin: [
    'courses.create',
    'courses.read',
    'courses.update',
    'enrollments.read',
    'enrollments.update',
    'certificates.read',
    'certificates.create',
    'users.read',
    'content.read',
    'teacher_admin.access',
    'admin.access',
  ],
  student: [
    // Student permissions - view only for own data
    'courses.read',
    'enrollments.read', // Own enrollments only
    'certificates.read', // Own certificates only
    'content.read',
    // No admin access
  ],
  parent: [
    // Parent permissions - NO default permissions
    // All permissions must be granted through admin console
  ],
}
export const PermissionProvider: React.FC<PermissionProviderProps> = ({ children }) => {
  const { user, profile, loading: authLoading } = useAuth()
  const { user: websiteUser } = useWebsiteAuth()
  const multiRole = useOptionalMultiRole()
  const [isLoading, setIsLoading] = useState(true)
  const [featureFlags, setFeatureFlags] = useState<Record<string, FeatureFlagRecord>>({})
  const [publicFeatureFlags, setPublicFeatureFlags] = useState<Record<string, FeatureFlagRecord>>({})
  const [registeredFeatureKeys, setRegisteredFeatureKeys] = useState<Set<string>>(new Set())
  const [loadedRole, setLoadedRole] = useState<string | null>(null)

  useEffect(() => {
    setIsLoading(authLoading)
  }, [authLoading])

  const getUserRole = useCallback((): string => {
    if (multiRole?.activeRole) {
      return multiRole.activeRole
    }
    if (profile?.role) {
      return profile.role
    }
    if (websiteUser?.role) {
      return websiteUser.role
    }
    if (user && !profile) {
      return 'super_admin'
    }
    return 'public'
  }, [multiRole?.activeRole, user, profile, websiteUser])

  const activeRole = getUserRole()
  const isSuperAdmin = activeRole === 'super_admin'
  const featureFlagsLoaded = !authLoading && loadedRole === activeRole

  const buildFeatureFlagMap = (
    rows: Array<{
      permission_id?: string
      is_enabled?: boolean
      menu_visible?: boolean
      visible_from?: string | null
    }> | null,
    permById: Map<string, { feature_key?: string | null; resource?: string; action?: string }>,
    catalogKeyByResourceAction: Map<string, string>,
  ): Record<string, FeatureFlagRecord> => {
    const map: Record<string, FeatureFlagRecord> = {}
    ;(rows || []).forEach((row) => {
      if (!row.permission_id) return
      const perm = permById.get(row.permission_id)
      if (!perm) return
      const record: FeatureFlagRecord = {
        is_enabled: row.is_enabled ?? true,
        menu_visible: row.menu_visible ?? true,
        visible_from: row.visible_from ?? null,
      }
      const resAction =
        perm.resource && perm.action ? `${perm.resource.toLowerCase()}.${perm.action}` : ''
      const resolvedFeatureKey =
        perm.feature_key || (resAction ? catalogKeyByResourceAction.get(resAction) : undefined)
      if (resolvedFeatureKey) {
        map[resolvedFeatureKey] = record
      }
      if (resAction) {
        map[resAction] = record
      }
    })
    return map
  }

  const fetchAllPermissions = async () => {
    const primary = await supabaseAdmin
      .from('permissions')
      .select('id, feature_key, resource, action')
    if (!primary.error && primary.data) {
      return primary.data as Array<{
        id: string
        feature_key?: string | null
        resource?: string
        action?: string
      }>
    }
    const fallback = await supabaseAdmin.from('permissions').select('id, resource, action')
    return (fallback.data || []) as Array<{
      id: string
      feature_key?: string | null
      resource?: string
      action?: string
    }>
  }

  const fetchRolePermissionRows = async (role: string) => {
    const primary = await supabaseAdmin
      .from('role_permissions')
      .select('permission_id, role, is_enabled, menu_visible, visible_from')
      .eq('role', role)
    if (!primary.error && primary.data) {
      return {
        data: primary.data as Array<{
          permission_id?: string
          is_enabled?: boolean
          menu_visible?: boolean
          visible_from?: string | null
        }>,
        error: null,
      }
    }
    const fallback = await supabaseAdmin
      .from('role_permissions')
      .select('permission_id, role')
      .eq('role', role)
    return {
      data: (fallback.data || []) as Array<{
        permission_id?: string
        is_enabled?: boolean
        menu_visible?: boolean
        visible_from?: string | null
      }>,
      error: fallback.error,
    }
  }

  const refreshFeatureFlags = useCallback(async () => {
    const roleToLoad = activeRole
    try {
      let allPerms: Array<{
        id: string
        feature_key?: string | null
        resource?: string
        action?: string
      }> = []
      let activeRows: Array<{
        permission_id?: string
        is_enabled?: boolean
        menu_visible?: boolean
        visible_from?: string | null
      }> | null = null
      let publicRows: Array<{
        permission_id?: string
        is_enabled?: boolean
        menu_visible?: boolean
        visible_from?: string | null
      }> | null = null

      // Prefer server-side API route (uses service-role key, bypassing anon/non-admin RLS)
      let loadedFromServer = false
      if (typeof fetch === 'function') {
        try {
          const res = await fetch(
            `/api/ssh/permissions/flags?role=${encodeURIComponent(roleToLoad)}`,
            { cache: 'no-store' },
          )
          if (res.ok) {
            const json = (await res.json()) as {
              permissions?: typeof allPerms
              activeRolePermissions?: NonNullable<typeof activeRows>
              publicRolePermissions?: NonNullable<typeof publicRows>
            }
            if (Array.isArray(json.permissions)) {
              allPerms = json.permissions
              activeRows = json.activeRolePermissions || []
              publicRows = json.publicRolePermissions || []
              loadedFromServer = true
            }
          }
        } catch {
          // Fall back to direct Supabase client queries (e.g., standalone Vite dev or Vitest)
        }
      }

      if (!loadedFromServer) {
        const [dbPerms, activeRes, publicRes] = await Promise.all([
          fetchAllPermissions(),
          fetchRolePermissionRows(roleToLoad),
          roleToLoad === 'public'
            ? Promise.resolve({ data: null, error: null })
            : fetchRolePermissionRows('public'),
        ])
        allPerms = dbPerms
        if (!activeRes.error && activeRes.data) {
          activeRows = activeRes.data
        }
        if (!publicRes.error && publicRes.data) {
          publicRows = publicRes.data
        }
      }

      const catalogKeyByResourceAction = new Map<string, string>()
      DEFAULT_FEATURE_CATALOG.forEach((item) => {
        const resAction = `${item.resource.toLowerCase()}.${item.action}`
        catalogKeyByResourceAction.set(resAction, item.feature_key)
      })
      // Support common action aliases in legacy permissions rows
      if (!catalogKeyByResourceAction.has('schedule.read')) {
        catalogKeyByResourceAction.set('schedule.read', 'live_course_schedule')
      }
      if (!catalogKeyByResourceAction.has('gurus.view')) {
        catalogKeyByResourceAction.set('gurus.view', 'public_guru_directory')
      }

      // Only register feature keys that actually exist in the DB permissions table
      const keys = new Set<string>()
      const permById = new Map<
        string,
        { feature_key?: string | null; resource?: string; action?: string }
      >()
      allPerms.forEach((p) => {
        permById.set(p.id, p)
        if (p.feature_key) keys.add(p.feature_key)
        if (p.resource && p.action) {
          const resAction = `${p.resource.toLowerCase()}.${p.action}`
          keys.add(resAction)
          const canonicalKey = catalogKeyByResourceAction.get(resAction)
          if (canonicalKey) keys.add(canonicalKey)
        }
      })
      setRegisteredFeatureKeys(keys)

      if (activeRows) {
        const activeMap = buildFeatureFlagMap(activeRows, permById, catalogKeyByResourceAction)
        setFeatureFlags(activeMap)
        if (roleToLoad === 'public') {
          setPublicFeatureFlags(activeMap)
        }
      }
      if (publicRows) {
        setPublicFeatureFlags(
          buildFeatureFlagMap(publicRows, permById, catalogKeyByResourceAction),
        )
      }

      setLoadedRole(roleToLoad)
    } catch {
      setLoadedRole(roleToLoad)
    }
  }, [activeRole])

  useEffect(() => {
    if (!authLoading) {
      refreshFeatureFlags()
    }
  }, [authLoading, refreshFeatureFlags])

  useEffect(() => {
    const channel = supabaseAdmin
      .channel(`role_permissions_${activeRole}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'role_permissions' },
        () => {
          refreshFeatureFlags()
        },
      )
      .subscribe()

    return () => {
      supabaseAdmin.removeChannel(channel)
    }
  }, [activeRole, refreshFeatureFlags])

  const getUserPermissions = (): string[] => {
    return ROLE_PERMISSIONS[activeRole] || []
  }
  const canAccess = (resource: string, action: string): boolean => {
    if (user && !profile && !websiteUser && !multiRole?.activeRole) {
      return true
    }
    if (activeRole === 'super_admin' || activeRole === 'admin') {
      return true
    }
    const permissionKey = `${resource}.${action}`
    const flag = featureFlags[permissionKey]
    if (flag) {
      return isFeatureActive(flag)
    }
    if (registeredFeatureKeys.has(permissionKey)) {
      return false
    }
    const userPermissions = getUserPermissions()
    return userPermissions.includes(permissionKey)
  }
  const hasAnyPermission = (permissions: string[]): boolean => {
    return permissions.some((permission) => {
      const [resource, action] = permission.split('.')
      return resource && action ? canAccess(resource, action) : false
    })
  }
  const isFeatureEnabled = useCallback(
    (featureKey: string): boolean => {
      if (isSuperAdmin) return true
      const flag = featureFlags[featureKey]
      // If feature is registered in permissions DB but no row is granted for activeRole, deny access
      if (!flag) {
        return !registeredFeatureKeys.has(featureKey)
      }
      return isFeatureActive(flag)
    },
    [featureFlags, registeredFeatureKeys, isSuperAdmin],
  )
  const isMenuVisible = useCallback(
    (featureKey: string): boolean => {
      if (isSuperAdmin) return true
      const flag = featureFlags[featureKey]
      if (!flag) {
        return !registeredFeatureKeys.has(featureKey)
      }
      return isFeatureActive(flag) && flag.menu_visible !== false
    },
    [featureFlags, registeredFeatureKeys, isSuperAdmin],
  )
  const isPublicMenuVisible = useCallback(
    (featureKey: string): boolean => {
      const flag = publicFeatureFlags[featureKey]
      if (!flag) {
        return !registeredFeatureKeys.has(featureKey)
      }
      return isFeatureActive(flag) && flag.menu_visible !== false
    },
    [publicFeatureFlags, registeredFeatureKeys],
  )
  const value: PermissionContextType = {
    canAccess,
    hasAnyPermission,
    getUserPermissions,
    isFeatureEnabled,
    isMenuVisible,
    isPublicMenuVisible,
    isSuperAdmin,
    featureFlagsLoaded,
    refreshFeatureFlags,
    isLoading,
  }
  return <PermissionContext.Provider value={value}>{children}</PermissionContext.Provider>
}
// Helper component for conditional rendering based on permissions
interface PermissionGateProps {
  resource: string
  action: string
  children: React.ReactNode
  fallback?: React.ReactNode
}
export const PermissionGate: React.FC<PermissionGateProps> = ({
  resource,
  action,
  children,
  fallback = null,
}) => {
  const { canAccess } = usePermissions()
  if (canAccess(resource, action)) {
    return <>{children}</>
  }
  return <>{fallback}</>
}
// Hook for role-based UI customization
export const useRoleBasedUI = () => {
  const { user, profile } = useAuth()
  const { canAccess, getUserPermissions } = usePermissions()
  const getUserRole = (): string => {
    if (user && !profile) return 'super_admin'
    return profile?.role || 'student'
  }
  const isStudent = (): boolean => {
    return getUserRole() === 'student'
  }
  const isTeacher = (): boolean => {
    return getUserRole() === 'teacher'
  }
  const isAdmin = (): boolean => {
    const role = getUserRole()
    return role === 'admin' || role === 'super_admin'
  }
  const canAccessAdminConsole = (): boolean => {
    return canAccess('admin', 'access')
  }
  const shouldShowAnalytics = (): boolean => {
    return canAccess('analytics', 'read')
  }
  return {
    getUserRole,
    isStudent,
    isTeacher,
    isAdmin,
    canAccessAdminConsole,
    shouldShowAnalytics,
    canAccess,
    getUserPermissions,
  }
}
export default PermissionProvider
