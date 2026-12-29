import React, { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { getUserProfile } from '../lib/api/users'
import { getUserPermissions } from '../lib/api/permissions'
import { queryCache } from '../lib/cache'
import type { Database } from '../lib/supabase'
type Profile = Database['public']['Tables']['profiles']['Row']
interface WebsiteAuthContextType {
  // Current website user (from profiles table only)
  user: Profile | null
  loading: boolean
  initialized: boolean
  // Website user authentication
  signIn: (email: string, password: string) => Promise<{ error: string | null }>
  signUp: (userData: {
    email: string
    password: string
    full_name: string
    role: 'student' | 'teacher' | 'admin' | 'business_admin' | 'super_admin' | 'parent'
    phone?: string
    date_of_birth?: string
    age?: number
    country?: string
    state?: string
    city?: string
    emergency_contact?: {
      name?: string
      phone?: string
      email?: string
      relationship?: string
    }
  }) => Promise<{ error: string | null; userId?: string }>
  signOut: () => Promise<void>
  // Check permissions
  canAccess: (resource: string, action: string) => boolean
}
const WebsiteAuthContext = createContext<WebsiteAuthContextType | undefined>(undefined)
// eslint-disable-next-line react-refresh/only-export-components
export const useWebsiteAuth = () => {
  const context = useContext(WebsiteAuthContext)
  if (context === undefined) {
    throw new Error('useWebsiteAuth must be used within a WebsiteAuthProvider')
  }
  return context
}
interface WebsiteAuthProviderProps {
  children: React.ReactNode
}
export const WebsiteAuthProvider: React.FC<WebsiteAuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<Profile | null>(null)
  const [userPermissions, setUserPermissions] = useState<
    Array<{ resource: string; action: string }>
  >([])
  const [loading, setLoading] = useState(true)
  const [initialized, setInitialized] = useState(false)

  // Session management
  const INACTIVITY_TIMEOUT = 30 * 60 * 1000 // 30 minutes
  const inactivityTimerRef = React.useRef<NodeJS.Timeout | null>(null)
  const lastActivityRef = React.useRef<number>(Date.now())

  useEffect(() => {
    // Clear session on page load (browser refresh)
    // Only preserve session if there's an active session flag
    const activeSession = sessionStorage.getItem('eyogi-active-session')

    if (!activeSession) {
      // Browser was refreshed or new tab opened - clear session
      const hadWebsiteSession = !!localStorage.getItem('website-user-id')
      localStorage.removeItem('website-user-id')
      localStorage.removeItem('eyogi-ssh-local-session')
      if (hadWebsiteSession) {
        supabase.auth.signOut().catch(() => {})
      }
      setLoading(false)
      setInitialized(true)
      return
    }

    // Mark session as active for this page load
    sessionStorage.setItem('eyogi-active-session', 'true')

    // Check for stored session
    const storedUserId = localStorage.getItem('website-user-id')
    if (storedUserId) {
      loadUser(storedUserId)
    } else {
      setLoading(false)
      setInitialized(true)
    }

    // Listen for GDPR deletion broadcasts
    const channel = new BroadcastChannel('gdpr-deletion-channel')
    channel.onmessage = (event) => {
      // Only logout if the deleted user is the current user AND they are not an admin
      // Admins performing deletions should not be logged out
      if (
        event.data.type === 'user-deleted' &&
        user?.id === event.data.userId &&
        user?.role !== 'admin' &&
        user?.role !== 'business_admin' &&
        user?.role !== 'super_admin'
      ) {
        // This user has been deleted, force logout and redirect
        setUser(null)
        setUserPermissions([])
        localStorage.removeItem('website-user-id')
        localStorage.removeItem('eyogi-ssh-local-session')
        sessionStorage.removeItem('eyogi-active-session')
        window.location.href = '/'
      }
    }

    return () => {
      channel.close()
    }
  }, [user?.id, user?.role])
  const loadUser = async (userId: string) => {
    try {
      // Invalidate user profile cache to ensure fresh decrypted data
      queryCache.invalidatePattern(`users:profile:${userId}`)

      const userData = await getUserProfile(userId)
      if (!userData) {
        localStorage.removeItem('website-user-id')
        setUser(null)
        setUserPermissions([])
      } else {
        setUser(userData)
        // Load user permissions from database, falling back to /api/ssh/auth/permissions
        // if role_permissions RLS restricts direct non-admin SELECTs.
        try {
          const permissions = await getUserPermissions(userId)
          let permissionMap = permissions
            .map((perm) => ({
              resource: perm.permission?.resource || '',
              action: perm.permission?.action || '',
            }))
            .filter((perm) => perm.resource && perm.action)

          if (permissionMap.length === 0) {
            const { data: sessionData } = await supabase.auth.getSession()
            const token = sessionData.session?.access_token
            if (token) {
              const permRes = await fetch('/api/ssh/auth/permissions', {
                headers: { Authorization: `Bearer ${token}` },
              })
              if (permRes.ok) {
                const permJson = (await permRes.json().catch(() => null)) as {
                  permissions?: Array<{ resource: string; action: string }>
                } | null
                if (permJson?.permissions?.length) {
                  permissionMap = permJson.permissions
                }
              }
            }
          }
          setUserPermissions(permissionMap)
        } catch (error) {
          console.warn('Failed to load user permissions:', error)
          setUserPermissions([])
        }
      }
    } catch {
      // Clear invalid session data on any error
      localStorage.removeItem('website-user-id')
      setUser(null)
      setUserPermissions([])
    } finally {
      setLoading(false)
      setInitialized(true)
    }
  }
  const signIn = async (email: string, password: string) => {
    try {
      const response = await fetch('/api/ssh/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      })

      const result = (await response.json().catch(() => null)) as {
        error?: string
        session?: { access_token: string; refresh_token: string }
        profile?: Profile
        permissions?: Array<{ resource: string; action: string }>
      } | null

      if (!response.ok || !result || result.error || !result.profile) {
        return { error: result?.error || 'Invalid email or password' }
      }

      if (result.session?.access_token && result.session?.refresh_token) {
        const { error: sessionError } = await supabase.auth.setSession({
          access_token: result.session.access_token,
          refresh_token: result.session.refresh_token,
        })
        if (sessionError) {
          console.error('[signIn] Failed to set Supabase session:', sessionError)
          return { error: 'Failed to establish authenticated session. Please try again.' }
        }
      }

      const userData = result.profile

      // Invalidate user profile cache to ensure fresh decrypted data
      queryCache.invalidatePattern(`users:profile:${userData.id}`)

      // Load full user profile with properly structured address
      const fullUserProfile = await getUserProfile(userData.id)
      if (!fullUserProfile) {
        return { error: 'Failed to load user profile. Please try again.' }
      }
      // Set user session
      setUser(fullUserProfile)
      localStorage.setItem('website-user-id', userData.id)
      sessionStorage.setItem('eyogi-active-session', 'true')

      // Load user permissions from database, falling back to server-resolved permissions
      try {
        const permissions = await getUserPermissions(userData.id)

        const permissionMap = permissions
          .map((perm) => ({
            resource: perm.permission?.resource || '',
            action: perm.permission?.action || '',
          }))
          .filter((perm) => perm.resource && perm.action)
        setUserPermissions(
          permissionMap.length > 0 ? permissionMap : result.permissions || [],
        )
      } catch (error) {
        console.error('Failed to load user permissions during sign in:', error)
        setUserPermissions(result.permissions || [])
      }
      return { error: null }
    } catch {
      return { error: 'Failed to sign in. Please try again.' }
    }
  }
  const signUp = async (userData: {
    email: string
    password: string
    full_name: string
    role: 'student' | 'teacher' | 'admin' | 'business_admin' | 'super_admin' | 'parent'
    phone?: string
    date_of_birth?: string
    age?: number
    country?: string
    state?: string
    city?: string
    emergency_contact?: {
      name?: string
      phone?: string
      email?: string
      relationship?: string
    }
  }) => {
    try {
      const response = await fetch('/api/ssh/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: userData.email.toLowerCase(),
          password: userData.password,
          full_name: userData.full_name,
          role: userData.role,
          phone: userData.phone || null,
          date_of_birth: userData.date_of_birth || null,
          age: userData.age ?? null,
          country: userData.country || null,
          state: userData.state || null,
          city: userData.city || null,
          emergency_contact: userData.emergency_contact || null,
        }),
      })

      const result = (await response.json().catch(() => null)) as {
        error?: string
        userId?: string
        full_name?: string
      } | null

      if (!response.ok || !result || result.error || !result.userId) {
        console.error('Profile creation failed:', result)
        return { error: result?.error || 'Failed to create account: Unknown error' }
      }

      const createdUserId = result.userId
      const displayFullName = result.full_name || userData.full_name

      console.log('Profile created successfully:', createdUserId)

      // Send welcome email to user (non-blocking)
      // Wait to ensure database transaction is fully committed before sending email
      setTimeout(async () => {
        try {
          const loginLink = `${window.location.origin}/ssh-app/`
          const apiBaseUrl = window.location.origin
          await fetch(`${apiBaseUrl}/api/auth/welcome`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              email: userData.email.toLowerCase(),
              fullName: displayFullName,
              loginLink: loginLink,
              role: userData.role,
            }),
          })
        } catch (emailError) {
          // Silent error - don't block user registration
        }
      }, 10000) // Wait 10 seconds to ensure DB transaction is committed

      // Send registration notification email to admin (non-blocking)
      // Wait a brief moment to ensure database transaction is committed
      setTimeout(async () => {
        try {
          const apiBaseUrl = window.location.origin
          const response = await fetch(`${apiBaseUrl}/api/auth/register`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              email: userData.email.toLowerCase(),
              fullName: userData.full_name,
              role: userData.role,
              status: 'pending_verification',
            }),
          })

          if (!response.ok) {
            console.warn('Failed to send registration email notification:', {
              status: response.status,
              statusText: response.statusText,
            })
          } else {
            console.log('Registration notification email sent successfully')
          }
        } catch (emailError) {
          console.warn('Error sending registration email:', emailError)
        }
      }, 2500) // Wait 2.5 seconds, slightly after welcome email

      return { error: null, userId: createdUserId }
    } catch (error) {
      return {
        error: `Failed to create account: ${error instanceof Error ? error.message : 'Unknown error'}`,
      }
    }
  }
  const signOut = async () => {
    // Clear inactivity timer
    if (inactivityTimerRef.current) {
      clearTimeout(inactivityTimerRef.current)
      inactivityTimerRef.current = null
    }

    // Clear Supabase Auth session if present
    await supabase.auth.signOut().catch(() => {})

    // Clear all session data
    setUser(null)
    setUserPermissions([])
    localStorage.removeItem('website-user-id')
    localStorage.removeItem('eyogi-ssh-local-session')
    sessionStorage.removeItem('eyogi-active-session')

    // Clear query cache
    queryCache.clear()
  }

  // Inactivity timeout tracking
  useEffect(() => {
    if (!user) {
      // Clear timer if not logged in
      if (inactivityTimerRef.current) {
        clearTimeout(inactivityTimerRef.current)
        inactivityTimerRef.current = null
      }
      return
    }

    const resetInactivityTimer = () => {
      lastActivityRef.current = Date.now()

      // Clear existing timer
      if (inactivityTimerRef.current) {
        clearTimeout(inactivityTimerRef.current)
      }

      // Set new timer
      inactivityTimerRef.current = setTimeout(async () => {
        console.log('Auto-logout due to inactivity (30 minutes)')
        await signOut()
        // Redirect to login page
        window.location.href = '/ssh-app/login'
      }, INACTIVITY_TIMEOUT)
    }

    const events = ['mousedown', 'keydown', 'scroll', 'touchstart', 'click', 'mousemove']

    const handleActivity = () => {
      resetInactivityTimer()
    }

    // Add event listeners
    events.forEach((event) => {
      document.addEventListener(event, handleActivity, { passive: true })
    })

    // Initialize timer
    resetInactivityTimer()

    // Cleanup
    return () => {
      events.forEach((event) => {
        document.removeEventListener(event, handleActivity)
      })
      if (inactivityTimerRef.current) {
        clearTimeout(inactivityTimerRef.current)
      }
    }
  }, [user])

  const canAccess = (resource: string, action: string): boolean => {
    if (!user) return false

    // Admins and Super Admins have unrestricted access to everything
    if (user.role === 'admin' || user.role === 'super_admin') {
      return true // Full access to all resources and actions
    }

    // All other roles (parent, student, teacher, business_admin) ONLY use database permissions
    // No hardcoded fallbacks - everything must be granted through admin interface
    const hasDbPermission = userPermissions.some(
      (perm) => perm.resource === resource && perm.action === action,
    )

    return hasDbPermission
  }
  const value: WebsiteAuthContextType = {
    user,
    loading,
    initialized,
    signIn,
    signUp,
    signOut,
    canAccess,
  }
  return <WebsiteAuthContext.Provider value={value}>{children}</WebsiteAuthContext.Provider>
}
export default WebsiteAuthProvider
