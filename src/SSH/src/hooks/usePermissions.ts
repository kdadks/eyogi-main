import { useWebsiteAuth } from '../contexts/WebsiteAuthContext'
import { useOptionalMultiRole } from '../contexts/MultiRoleContext'
import { useSupabaseAuth } from './useSupabaseAuth'
import type { UserRole } from '../types'
import { useState, useEffect } from 'react'
import { supabaseAdmin } from '../lib/supabase'
// Component permissions mapping
const COMPONENT_PERMISSIONS = {
  // Admin components
  AdminDashboard: ['admin', 'business_admin', 'super_admin'],
  AdminSidebar: ['admin', 'business_admin', 'super_admin'],
  CertificateManagement: ['admin', 'business_admin', 'teacher_admin', 'super_admin'],
  CourseManagement: ['admin', 'business_admin', 'teacher_admin', 'teacher', 'super_admin'],
  EnrollmentManagement: ['admin', 'business_admin', 'teacher_admin', 'teacher', 'super_admin'],
  StudentManagement: ['admin', 'business_admin', 'teacher_admin', 'teacher', 'super_admin'],
  GurukulManagement: ['admin', 'business_admin', 'teacher_admin', 'super_admin'],
  ContentManagement: ['admin', 'business_admin', 'super_admin'],
  BatchManagement: ['admin', 'business_admin', 'teacher_admin', 'super_admin'],
  SiteAnalytics: ['admin', 'super_admin'],
  AdminPermissionManagement: ['admin', 'super_admin'],
  AdminUserManagementNew: ['admin', 'super_admin'],
  // Teacher components
  TeacherDashboard: ['teacher', 'admin', 'super_admin'],
  // Student components
  StudentDashboard: ['student', 'admin', 'super_admin'],
} as const
type ComponentName = keyof typeof COMPONENT_PERMISSIONS
export function usePermissions() {
  const { user: websiteUser, canAccess: websiteCanAccess } = useWebsiteAuth()
  const { profile, user: authUser } = useSupabaseAuth()
  const multiRole = useOptionalMultiRole()
  const [menuVisibilityMap, setMenuVisibilityMap] = useState<Record<string, boolean>>({})
  const [rolePermissionsMap, setRolePermissionsMap] = useState<Record<string, boolean>>({})
  const [isLoadingMenuVisibility, setIsLoadingMenuVisibility] = useState(false)

  const activeRole = (multiRole?.activeRole ||
    (authUser && profile ? profile.role : websiteUser?.role) ||
    null) as UserRole | null

  // Load menu visibility and permissions for the current user's active role
  useEffect(() => {
    const loadMenuVisibility = async () => {
      if (!activeRole || (!authUser && !websiteUser)) return

      try {
        setIsLoadingMenuVisibility(true)

        // Fetch role permissions with menu visibility, enabled state, and scheduled go-live
        const { data, error } = await supabaseAdmin
          .from('role_permissions')
          .select(
            'permission_id, is_enabled, menu_visible, visible_from, permissions(resource, action)',
          )
          .eq('role', activeRole)

        if (error) {
          console.error('Error loading menu visibility:', error)
          return
        }

        // Build maps for both menu visibility and permissions
        const visibilityMap: Record<string, boolean> = {}
        const permissionsMap: Record<string, boolean> = {}
        const nowMs = Date.now()

        data?.forEach(
          (rp: {
            is_enabled?: boolean | null
            menu_visible?: boolean | null
            visible_from?: string | null
            permissions?: { resource?: string; action?: string } | Array<{ resource?: string; action?: string }> | null
          }) => {
            const perm = Array.isArray(rp.permissions) ? rp.permissions[0] : rp.permissions
            if (perm?.resource && perm?.action) {
              const key = `${perm.resource.toLowerCase()}.${perm.action}`
              const isEnabled = rp.is_enabled !== false
              const isPastVisibleFrom =
                !rp.visible_from || new Date(rp.visible_from).getTime() <= nowMs
              const isActiveNow = isEnabled && isPastVisibleFrom
              visibilityMap[key] = isActiveNow && (rp.menu_visible ?? true)
              permissionsMap[key] = isActiveNow
            }
          },
        )

        setMenuVisibilityMap(visibilityMap)
        setRolePermissionsMap(permissionsMap)
      } catch (error) {
        console.error('Failed to load menu visibility:', error)
      } finally {
        setIsLoadingMenuVisibility(false)
      }
    }

    loadMenuVisibility()
  }, [activeRole, authUser, websiteUser])
  const canAccessComponent = (componentName: ComponentName): boolean => {
    if (activeRole) {
      const allowedRoles = COMPONENT_PERMISSIONS[componentName]
      return (allowedRoles as readonly string[]).includes(activeRole)
    }
    return false
  }
  const canAccessResource = (resource: string, action: string = 'read'): boolean => {
    if (activeRole === 'super_admin' || activeRole === 'admin') return true

    if (activeRole && Object.keys(rolePermissionsMap).length > 0) {
      const key = `${resource.toLowerCase()}.${action}`
      return rolePermissionsMap[key] ?? false
    }
    if (authUser && profile) {
      const key = `${resource.toLowerCase()}.${action}`
      return rolePermissionsMap[key] ?? false
    }
    // Fallback for website routes when rolePermissionsMap has not loaded
    if (websiteUser) {
      return websiteCanAccess(resource, action)
    }
    return false
  }
  const getUserRole = (): UserRole | null => activeRole
  const isTeacher = (): boolean => {
    return getUserRole() === 'teacher'
  }
  const isBusinessAdmin = (): boolean => {
    return getUserRole() === 'business_admin'
  }
  const isAdmin = (): boolean => {
    return getUserRole() === 'admin'
  }
  const isSuperAdminRole = (): boolean => {
    return getUserRole() === 'super_admin'
  }
  const isStudent = (): boolean => {
    return getUserRole() === 'student'
  }

  const canShowInMenu = (resource: string, action: string = 'read'): boolean => {
    // Super admins and admins always see all menu items when active
    if (activeRole === 'super_admin' || activeRole === 'admin') {
      return true
    }

    // Check menu visibility from database
    const key = `${resource}.${action}`
    const visible = menuVisibilityMap[key] ?? false
    return visible
  }

  return {
    canAccessComponent,
    canAccessResource,
    canShowInMenu,
    getUserRole,
    isTeacher,
    isBusinessAdmin,
    isAdmin,
    isSuperAdminRole,
    isStudent,
    currentUser: authUser && profile ? profile : websiteUser,
    isSuperAdmin: isSuperAdminRole(),
    isLoadingMenuVisibility,
  }
}
