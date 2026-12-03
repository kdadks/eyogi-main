import React from 'react'
import { Navigate } from 'react-router-dom'
import { useSupabaseAuth as useAuth } from '../../hooks/useSupabaseAuth'
import { useWebsiteAuth } from '../../contexts/WebsiteAuthContext'
import { useOptionalMultiRole } from '../../contexts/MultiRoleContext'
import { getDashboardPathForRole } from '../../lib/api/userRoles'

export default function DashboardPage() {
  const { loading: authLoading, isSuperAdmin } = useAuth()
  const { user: websiteUser, loading: websiteLoading } = useWebsiteAuth()
  const multiRole = useOptionalMultiRole()

  if (authLoading || websiteLoading || multiRole?.isLoadingRoles) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="spinner w-8 h-8 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    )
  }

  // Respect active role from MultiRoleContext when available
  if (multiRole?.activeRole) {
    return <Navigate to={getDashboardPathForRole(multiRole.activeRole)} replace />
  }

  // Redirect super admin to admin console
  if (isSuperAdmin) {
    return <Navigate to="/admin/dashboard" replace />
  }
  // Redirect website users based on role
  if (websiteUser) {
    return <Navigate to={getDashboardPathForRole(websiteUser.role)} replace />
  }
  // Not authenticated
  return <Navigate to="/auth/signin" replace />
}
