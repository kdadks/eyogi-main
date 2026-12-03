import React from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useSupabaseAuth as useAuth } from '../../hooks/useSupabaseAuth'
import { useWebsiteAuth } from '../../contexts/WebsiteAuthContext'
import { useOptionalMultiRole } from '../../contexts/MultiRoleContext'
import { getDashboardPathForRole } from '../../lib/api/userRoles'
import type { UserRole } from '../../types'

interface ProtectedRouteProps {
  children: React.ReactNode
  requiredRole?: UserRole
  requiredRoles?: string[]
  redirectTo?: string
}
export default function ProtectedRoute({
  children,
  requiredRole,
  requiredRoles,
  redirectTo = '/auth/signin',
}: ProtectedRouteProps) {
  const { loading: authLoading, isSuperAdmin, user: authUser, profile } = useAuth()
  const { user: websiteUser, loading: websiteLoading } = useWebsiteAuth()
  const multiRole = useOptionalMultiRole()
  const location = useLocation()

  // Show loading spinner while either auth or role context is initializing
  if (authLoading || websiteLoading || multiRole?.isLoadingRoles) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }

  // Check if user is authenticated (either Supabase auth or website user)
  const isAuthenticated = isSuperAdmin || !!authUser || !!websiteUser
  // Redirect to sign in if not authenticated
  if (!isAuthenticated) {
    return <Navigate to={redirectTo} state={{ from: location }} replace />
  }

  const effectiveRoles: string[] =
    multiRole && multiRole.availableRoles.length > 0
      ? multiRole.availableRoles
      : [profile?.role || websiteUser?.role].filter(Boolean) as string[]

  // Super admin has access to everything
  if (isSuperAdmin || effectiveRoles.includes('super_admin')) {
    return <>{children}</>
  }

  // Check if user holds at least one of the allowed roles
  const allowedRoles = requiredRoles || (requiredRole ? [requiredRole] : null)
  if (allowedRoles && !allowedRoles.some((r) => effectiveRoles.includes(r))) {
    const fallbackRole = multiRole?.activeRole || profile?.role || websiteUser?.role
    const dashboardPath = fallbackRole
      ? getDashboardPathForRole(fallbackRole as UserRole)
      : '/dashboard'
    return <Navigate to={dashboardPath} replace />
  }

  return <>{children}</>
}
