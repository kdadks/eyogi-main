import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useSupabaseAuth } from './AuthContextTypes'
import { useWebsiteAuth } from './WebsiteAuthContext'
import { getUserRoles } from '../lib/api/userRoles'
import type { UserRole } from '../types'

interface MultiRoleContextType {
  availableRoles: UserRole[]
  activeRole: UserRole | null
  primaryRole: UserRole | null
  hasMultipleRoles: boolean
  isLoadingRoles: boolean
  switchRole: (role: UserRole) => void
  hasRole: (role: UserRole) => boolean
  hasAnyRole: (roles: string[]) => boolean
  refreshRoles: () => Promise<void>
}

const MultiRoleContext = createContext<MultiRoleContextType | undefined>(undefined)

const STORAGE_KEY_PREFIX = 'ssh_active_role_'

export const MultiRoleProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user: authUser, profile } = useSupabaseAuth()
  const { user: websiteUser } = useWebsiteAuth()

  const activeUserId = profile?.id || authUser?.id || websiteUser?.id || null
  const primaryRole = (profile?.role || websiteUser?.role || null) as UserRole | null

  const [availableRoles, setAvailableRoles] = useState<UserRole[]>(() =>
    primaryRole ? [primaryRole] : [],
  )
  const [activeRole, setActiveRole] = useState<UserRole | null>(primaryRole)
  const [isLoadingRoles, setIsLoadingRoles] = useState(false)

  const resolveInitialActiveRole = useCallback(
    (userId: string, roles: UserRole[], fallback: UserRole | null): UserRole | null => {
      if (roles.length === 0) return fallback
      try {
        const stored = localStorage.getItem(`${STORAGE_KEY_PREFIX}${userId}`) as UserRole | null
        if (stored && roles.includes(stored)) {
          return stored
        }
      } catch {
        // Ignore storage errors in restricted environments
      }
      return fallback && roles.includes(fallback) ? fallback : roles[0]
    },
    [],
  )

  const refreshRoles = useCallback(async () => {
    if (!activeUserId) {
      setAvailableRoles([])
      setActiveRole(null)
      return
    }

    setIsLoadingRoles(true)
    try {
      const roles = await getUserRoles(activeUserId, primaryRole)
      const normalized = roles.length > 0 ? roles : primaryRole ? [primaryRole] : []
      setAvailableRoles(normalized)
      setActiveRole((prev) => {
        if (prev && normalized.includes(prev)) return prev
        return resolveInitialActiveRole(activeUserId, normalized, primaryRole)
      })
    } finally {
      setIsLoadingRoles(false)
    }
  }, [activeUserId, primaryRole, resolveInitialActiveRole])

  useEffect(() => {
    refreshRoles()
  }, [refreshRoles])

  const switchRole = useCallback(
    (role: UserRole) => {
      if (!availableRoles.includes(role)) return
      setActiveRole(role)
      if (activeUserId) {
        try {
          localStorage.setItem(`${STORAGE_KEY_PREFIX}${activeUserId}`, role)
        } catch {
          // Ignore storage errors
        }
      }
    },
    [activeUserId, availableRoles],
  )

  const hasRole = useCallback(
    (role: UserRole) => availableRoles.includes(role),
    [availableRoles],
  )

  const hasAnyRole = useCallback(
    (roles: string[]) => availableRoles.some((r) => roles.includes(r)),
    [availableRoles],
  )

  const value = useMemo<MultiRoleContextType>(
    () => ({
      availableRoles,
      activeRole,
      primaryRole,
      hasMultipleRoles: availableRoles.length > 1,
      isLoadingRoles,
      switchRole,
      hasRole,
      hasAnyRole,
      refreshRoles,
    }),
    [
      availableRoles,
      activeRole,
      primaryRole,
      isLoadingRoles,
      switchRole,
      hasRole,
      hasAnyRole,
      refreshRoles,
    ],
  )

  return <MultiRoleContext.Provider value={value}>{children}</MultiRoleContext.Provider>
}

export const useMultiRole = () => {
  const ctx = useContext(MultiRoleContext)
  if (!ctx) {
    throw new Error('useMultiRole must be used within a MultiRoleProvider')
  }
  return ctx
}

export const useOptionalMultiRole = () => useContext(MultiRoleContext)
