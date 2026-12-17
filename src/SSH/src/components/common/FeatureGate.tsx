import React from 'react'
import { Link } from 'react-router-dom'
import { ShieldExclamationIcon } from '@heroicons/react/24/outline'
import { usePermissions } from '../../contexts/PermissionContext'

interface FeatureGateProps {
  featureKey: string
  children: React.ReactNode
  fallback?: React.ReactNode
  hideWhenDisabled?: boolean
}

/**
 * Module 12 Route & UI Guard:
 * Renders children only when `featureKey` is enabled for the active role
 * (or 'public' when unauthenticated) and past any scheduled `visible_from` timestamp.
 */
export const FeatureGate: React.FC<FeatureGateProps> = ({
  featureKey,
  children,
  fallback,
  hideWhenDisabled = false,
}) => {
  const { isFeatureEnabled, isLoading, featureFlagsLoaded } = usePermissions()

  if (isLoading || !featureFlagsLoaded) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4 py-16">
        <div className="flex flex-col items-center gap-3 text-gray-500">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-orange-500" />
          <span className="text-xs font-medium">Loading permissions...</span>
        </div>
      </div>
    )
  }

  if (isFeatureEnabled(featureKey)) {
    return <>{children}</>
  }

  if (hideWhenDisabled) {
    return null
  }

  if (fallback) {
    return <>{fallback}</>
  }

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4 py-16">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-lg border border-orange-100 p-8 text-center">
        <ShieldExclamationIcon className="h-12 w-12 text-orange-500 mx-auto mb-4" />
        <h2 className="text-xl font-bold text-gray-900 mb-2">Feature Currently Unavailable</h2>
        <p className="text-sm text-gray-600 mb-6">
          This capability is not currently enabled for your role. Please check back later or
          contact an administrator.
        </p>
        <Link
          to="/"
          className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-gradient-to-r from-orange-500 to-red-500 text-white text-sm font-medium hover:from-orange-600 hover:to-red-600 transition-colors"
        >
          Return Home
        </Link>
      </div>
    </div>
  )
}

export default FeatureGate
