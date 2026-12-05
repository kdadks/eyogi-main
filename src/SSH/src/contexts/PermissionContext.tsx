import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { useSupabaseAuth as useAuth } from '../hooks/useSupabaseAuth'
import { useOptionalMultiRole } from './MultiRoleContext'
import { supabaseAdmin } from '../lib/supabase'
import { isFeatureActive } from '../lib/featureFlags'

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
  const multiRole = useOptionalMultiRole()
  const [isLoading, setIsLoading] = useState(true)
  const [featureFlags, setFeatureFlags] = useState<Record<string, FeatureFlagRecord>>({})
  const [registeredFeatureKeys, setRegisteredFeatureKeys] = useState<Set<string>>(new Set())
  const [featureFlagsLoaded, setFeatureFlagsLoaded] = useState(false)

  useEffect(() => {
    setIsLoading(authLoading)
  }, [authLoading])

  const getUserRole = useCallback((): string => {
    if (multiRole?.activeRole) {
      return multiRole.activeRole
    }
    if (user && !profile) {
      return 'super_admin'
    }
    if (!user && !profile) {
      return 'public'
    }
    return profile?.role || 'public'
  }, [multiRole?.activeRole, user, profile])

  const activeRole = getUserRole()
  const isSuperAdmin = activeRole === 'super_admin'

  const refreshFeatureFlags = useCallback(async () => {
    try {
      const [{ data, error }, { data: allPerms }] = await Promise.all([
        supabaseAdmin
          .from('role_permissions')
          .select('role, is_enabled, menu_visible, visible_from, permissions(feature_key, resource, action)')
          .eq('role', activeRole),
        supabaseAdmin
          .from('permissions')
          .select('feature_key, resource, action')
          .eq('is_active', true),
      ])

      if (allPerms) {
        const keys = new Set<string>()
        allPerms.forEach((p: { feature_key?: string; resource?: string; action?: string }) => {
          if (p.feature_key) keys.add(p.feature_key)
          if (p.resource && p.action) keys.add(`${p.resource}.${p.action}`)
        })
        setRegisteredFeatureKeys(keys)
      }

      if (error) {
        // Gracefully fall back if migration hasn't been applied yet
        setFeatureFlagsLoaded(true)
        return
      }

      const map: Record<string, FeatureFlagRecord> = {}
      ;(data || []).forEach(
        (row: {
          is_enabled?: boolean
          menu_visible?: boolean
          visible_from?: string | null
          permissions?:
            | { feature_key?: string; resource?: string; action?: string }
            | Array<{ feature_key?: string; resource?: string; action?: string }>
            | null
        }) => {
          const perm = Array.isArray(row.permissions) ? row.permissions[0] : row.permissions
          if (!perm) return
          const record: FeatureFlagRecord = {
            is_enabled: row.is_enabled ?? true,
            menu_visible: row.menu_visible ?? true,
            visible_from: row.visible_from ?? null,
          }
          if (perm.feature_key) {
            map[perm.feature_key] = record
          }
          if (perm.resource && perm.action) {
            map[`${perm.resource}.${perm.action}`] = record
          }
        },
      )
      setFeatureFlags(map)
      setFeatureFlagsLoaded(true)
    } catch {
      setFeatureFlagsLoaded(true)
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
    if (user && !profile && !multiRole?.activeRole) {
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
    const userPermissions = getUserPermissions()
    return userPermissions.includes(permissionKey)
  }
  const hasAnyPermission = (permissions: string[]): boolean => {
    const userPermissions = getUserPermissions()
    return permissions.some((permission) => userPermissions.includes(permission))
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
  const value: PermissionContextType = {
    canAccess,
    hasAnyPermission,
    getUserPermissions,
    isFeatureEnabled,
    isMenuVisible,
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
