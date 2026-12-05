'use client'
import React, { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Menu, X, LogOut, User, Home, ChevronDown } from 'lucide-react'
import * as LucideIcons from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useWebsiteAuth } from '../../contexts/WebsiteAuthContext'
import { usePermissions } from '../../contexts/PermissionContext'
import RoleSwitcherDropdown from './RoleSwitcherDropdown'
import RollingText from '../ui/RollingText'
import logoImage from '/Images/SSH_Logo.png'
import fallbackLogo from '/Images/Logo.png'
import { getMenuItemsFromDB } from '../../lib/api/menus'
import { supabaseAdmin } from '../../lib/supabase'

interface NavLink {
  name: string
  href: string
  icon?: string
  external?: boolean
}

interface GlossyHeaderProps {
  onOpenAuthModal?: (mode?: 'signin' | 'signup') => void
}
export function GlossyHeader({ onOpenAuthModal }: GlossyHeaderProps) {
  const [isScrolled, setIsScrolled] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [navLinks, setNavLinks] = useState<NavLink[]>([])
  const [headerActions, setHeaderActions] = useState<{
    showMainSite: boolean
    mainSiteLabel: string
    showSignIn: boolean
    signInLabel: string
    showSignUp: boolean
    signUpLabel: string
  }>({
    showMainSite: true,
    mainSiteLabel: '← eYogi Gurukul',
    showSignIn: true,
    signInLabel: 'Sign In',
    showSignUp: true,
    signUpLabel: 'Register Now',
  })
  const [loading, setLoading] = useState(true)
  const [moreMenuOpen, setMoreMenuOpen] = useState(false)
  const navContainerRef = useRef<HTMLElement>(null)
  const moreMenuRef = useRef<HTMLDivElement>(null)
  const location = useLocation()
  const navigate = useNavigate()
  // Get website auth & permission contexts
  const { user: websiteUser, signOut: websiteSignOut } = useWebsiteAuth()
  const { isMenuVisible, featureFlagsLoaded } = usePermissions()

  // Handle logout with navigation to home page
  const handleSignOut = async () => {
    await websiteSignOut()
    navigate('/', { replace: true })
  }

  // Load header menu items from database
  useEffect(() => {
    setMoreMenuOpen(false)
  }, [location.pathname])

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(event.target as Node)) {
        setMoreMenuOpen(false)
      }
    }
    if (moreMenuOpen) {
      document.addEventListener('mousedown', handleOutsideClick)
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [moreMenuOpen])

  useEffect(() => {
    const loadHeaderMenu = async () => {
      try {
        // Evaluate public header feature visibility consistently across all portals
        const [{ data: publicRolePerms, error: publicPermsError }, { data: allRegisteredPerms }] =
          await Promise.all([
            supabaseAdmin
              .from('role_permissions')
              .select('is_enabled, menu_visible, visible_from, permissions(feature_key)')
              .eq('role', 'public'),
            supabaseAdmin.from('permissions').select('feature_key').eq('is_active', true),
          ])

        const registeredKeys = new Set<string>(
          (allRegisteredPerms || [])
            .map((p: { feature_key?: string | null }) => p.feature_key)
            .filter((k): k is string => Boolean(k)),
        )
        const publicFlagMap = new Map<
          string,
          { is_enabled?: boolean; menu_visible?: boolean; visible_from?: string | null }
        >()
        ;(publicRolePerms || []).forEach(
          (row: {
            is_enabled?: boolean
            menu_visible?: boolean
            visible_from?: string | null
            permissions?:
              | { feature_key?: string | null }
              | Array<{ feature_key?: string | null }>
              | null
          }) => {
            const perm = Array.isArray(row.permissions) ? row.permissions[0] : row.permissions
            if (perm?.feature_key) {
              publicFlagMap.set(perm.feature_key, {
                is_enabled: row.is_enabled ?? true,
                menu_visible: row.menu_visible ?? true,
                visible_from: row.visible_from ?? null,
              })
            }
          },
        )

        const isPublicHeaderFeatureVisible = (featureKey: string): boolean => {
          const flag = publicFlagMap.get(featureKey)
          if (!flag) {
            if (publicPermsError || !publicRolePerms) return false
            return registeredKeys.size > 0 && !registeredKeys.has(featureKey)
          }
          const visibleFromReached =
            !flag.visible_from || new Date(flag.visible_from).getTime() <= Date.now()
          return flag.is_enabled !== false && flag.menu_visible !== false && visibleFromReached
        }

        // Fetch parent header items
        const parentItems = await getMenuItemsFromDB('header')

        // Extract CMS-controlled built-in action items (#signin, #signup, #main-site)
        // Note: '/' is SSH-app Home and must remain in navLinks!
        const mainSiteItem = parentItems.find(
          (i) => i.metadata?.builtInKey === 'main-site' || (i.url || i.href) === '#main-site',
        )
        const signInItem = parentItems.find(
          (i) => i.metadata?.builtInKey === 'auth-signin' || (i.url || i.href) === '#signin',
        )
        const signUpItem = parentItems.find(
          (i) => i.metadata?.builtInKey === 'auth-signup' || (i.url || i.href) === '#signup',
        )
        setHeaderActions({
          showMainSite: mainSiteItem ? mainSiteItem.isActive !== false : true,
          mainSiteLabel: mainSiteItem?.label || mainSiteItem?.title || '← eYogi Gurukul',
          showSignIn: signInItem ? signInItem.isActive !== false : true,
          signInLabel: signInItem?.label || signInItem?.title || 'Sign In',
          showSignUp: signUpItem ? signUpItem.isActive !== false : true,
          signUpLabel: signUpItem?.label || signUpItem?.title || 'Register Now',
        })

        const normalizeNavPath = (raw?: string | null) =>
          (raw || '').trim().replace(/^\/ssh-app/, '').replace(/\/+$/, '') || '/'

        const hasScheduleRow = parentItems.some((i) => {
          const path = normalizeNavPath(i.url || i.href)
          return (
            path === '/schedule' ||
            path.startsWith('/schedule/') ||
            i.metadata?.builtInKey === 'live-schedule'
          )
        })
        const hasGurusRow = parentItems.some((i) => {
          const path = normalizeNavPath(i.url || i.href)
          const label = (i.label || i.title || '').trim().toLowerCase()
          return (
            path === '/gurus' ||
            path === '/guru' ||
            path === '/teachers' ||
            i.metadata?.builtInKey === 'gurus' ||
            label === 'gurus' ||
            label === 'guru'
          )
        })

        // For now, only use parent items in the header navigation
        const menuItems: NavLink[] = parentItems
          .filter((item) => {
            const href = item.url || item.href || ''
            if (
              href === '#signin' ||
              href === '#signup' ||
              href === '#main-site' ||
              href.startsWith('/dashboard/') ||
              item.metadata?.builtInKey === 'main-site' ||
              item.metadata?.builtInKey === 'auth-signin' ||
              item.metadata?.builtInKey === 'auth-signup'
            ) {
              return false
            }
            return item.isActive !== false
          })
          .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0))
          .map((item) => ({
            name: item.label || item.title,
            href: item.url || item.href || '/',
            icon: item.icon,
            external: item.openInNewTab,
          }))
          .filter((item) => {
            const path = normalizeNavPath(item.href)
            if (path === '/schedule' || path.startsWith('/schedule/')) {
              return isPublicHeaderFeatureVisible('live_course_schedule')
            }
            if (
              path === '/gurus' ||
              path === '/guru' ||
              path === '/teachers' ||
              item.name.trim().toLowerCase() === 'gurus' ||
              item.name.trim().toLowerCase() === 'guru'
            ) {
              return isPublicHeaderFeatureVisible('public_guru_directory')
            }
            return true
          })

        // Surface Live Schedule link if enabled and not explicitly managed/disabled in dynamic_menus
        if (isPublicHeaderFeatureVisible('live_course_schedule') && !hasScheduleRow) {
          menuItems.push({
            name: 'Live Schedule',
            href: '/schedule',
          })
        }

        // Surface Public Guru Directory link if enabled and not explicitly managed/disabled in dynamic_menus
        if (isPublicHeaderFeatureVisible('public_guru_directory') && !hasGurusRow) {
          menuItems.push({
            name: 'Gurus',
            href: '/gurus',
          })
        }

        setNavLinks(menuItems)
      } catch (error) {
        console.error('Failed to load header menu:', error)
      } finally {
        setLoading(false)
      }
    }

    loadHeaderMenu()
  }, [isMenuVisible, featureFlagsLoaded])

  useEffect(() => {
    setMoreMenuOpen(false)
  }, [location.pathname])

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(event.target as Node)) {
        setMoreMenuOpen(false)
      }
    }
    if (moreMenuOpen) {
      document.addEventListener('mousedown', handleOutsideClick)
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [moreMenuOpen])

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20)
    }
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  // Close mobile menu when clicking outside
  useEffect(() => {
    setMoreMenuOpen(false)
  }, [location.pathname])

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(event.target as Node)) {
        setMoreMenuOpen(false)
      }
    }
    if (moreMenuOpen) {
      document.addEventListener('mousedown', handleOutsideClick)
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [moreMenuOpen])

  useEffect(() => {
    const handleClickOutside = (event: Event) => {
      const target = event.target as HTMLElement
      const mobileMenu = document.getElementById('mobile-menu-container')
      const menuButton = document.getElementById('mobile-menu-button')

      if (
        isMobileMenuOpen &&
        mobileMenu &&
        menuButton &&
        !mobileMenu.contains(target) &&
        !menuButton.contains(target)
      ) {
        setIsMobileMenuOpen(false)
      }
    }

    if (isMobileMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      document.addEventListener('touchstart', handleClickOutside)
      // Prevent body scroll when menu is open
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = 'unset'
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('touchstart', handleClickOutside)
      document.body.style.overflow = 'unset'
    }
  }, [isMobileMenuOpen])
  const headerVariants = {
    top: {
      background: 'rgba(255, 255, 255, 0.05)',
      backdropFilter: 'blur(0px)',
      boxShadow: '0 0 0 rgba(0, 0, 0, 0)',
    },
    scrolled: {
      background: 'rgba(255, 255, 255, 0.1)',
      backdropFilter: 'blur(20px)',
      boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1)',
    },
  }
  const logoVariants = {
    initial: { scale: 1, filter: 'drop-shadow(0 0 0px rgba(255, 165, 0, 0))' },
    hover: {
      scale: 1.05,
      filter: 'drop-shadow(0 0 20px rgba(255, 165, 0, 0.6))',
      transition: { duration: 0.3 },
    },
  }
  const mobileMenuVariants = {
    closed: {
      opacity: 0,
      height: 0,
      transition: {
        duration: 0.3,
        when: 'afterChildren',
      },
    },
    open: {
      opacity: 1,
      height: 'auto',
      transition: {
        duration: 0.3,
        when: 'beforeChildren',
        staggerChildren: 0.1,
      },
    },
  }
  const mobileItemVariants = {
    closed: { opacity: 0, x: -20 },
    open: { opacity: 1, x: 0 },
  }
  return (
    <motion.header
      className="fixed top-0 left-0 right-0 z-[100] border-b border-white/10"
      variants={headerVariants}
      animate={isScrolled ? 'scrolled' : 'top'}
      transition={{ duration: 0.3 }}
      style={{
        background: isScrolled ? 'rgba(255, 255, 255, 0.1)' : 'rgba(255, 255, 255, 0.05)',
        backdropFilter: isScrolled ? 'blur(20px)' : 'blur(0px)',
        boxShadow: isScrolled ? '0 8px 32px rgba(0, 0, 0, 0.1)' : '0 0 0 rgba(0, 0, 0, 0)',
      }}
    >
      <div className="max-w-[1536px] mx-auto px-4 sm:px-6 lg:px-8 relative z-50">
        <div className="flex items-center justify-between gap-2 xl:gap-4 h-16 lg:h-20">
          {/* Logo */}
          <motion.div
            variants={logoVariants}
            initial="initial"
            whileHover="hover"
            className="flex items-center gap-2 sm:gap-3 flex-shrink-0 min-w-0"
          >
            <Link to="/" className="flex items-center gap-2 sm:gap-3 min-w-0">
              <div className="relative flex-shrink-0">
                <img
                  src={logoImage}
                  alt="eYogi Gurukul"
                  className="h-11 w-11 sm:h-11 sm:w-11 lg:h-12 lg:w-12 object-contain"
                  onError={(e) => {
                    // Fallback to Logo.png if eyogiTextLess.png fails
                    const target = e.target as HTMLImageElement
                    target.src = fallbackLogo
                  }}
                />
              </div>
              <div className="min-w-0">
                <div className="flex flex-col">
                  <span className="text-[11px] sm:text-base lg:text-lg font-bold bg-gradient-to-r from-orange-400 to-red-500 bg-clip-text text-transparent whitespace-nowrap leading-tight">
                    SSH University
                  </span>
                  <span className="text-[9px] sm:text-xs font-medium text-gray-600 whitespace-nowrap leading-tight">
                    eYogi Gurukul
                  </span>
                </div>
              </div>
            </Link>
          </motion.div>
          {/* Desktop Pill Navigation */}
          <nav
            ref={navContainerRef}
            aria-label="Primary navigation"
            className="hidden lg:flex items-center flex-1 justify-center min-w-0 px-2 relative z-50"
          >
            {(() => {
              const totalPillSlots = 7
              const maxNavSlots = headerActions.showMainSite ? totalPillSlots - 1 : totalPillSlots
              const hasOverflow = navLinks.length > maxNavSlots
              const visibleNavLinks = hasOverflow ? navLinks.slice(0, maxNavSlots - 1) : navLinks
              const overflowNavLinks = hasOverflow ? navLinks.slice(maxNavSlots - 1) : []
              const isOverflowActive = overflowNavLinks.some(
                (link) =>
                  location.pathname === link.href ||
                  (link.href !== '/' && location.pathname.startsWith(`${link.href}/`)),
              )

              return (
                <div className="inline-flex items-center gap-1 max-w-full rounded-full bg-white/80 backdrop-blur-md border border-orange-200/70 px-1.5 py-1 shadow-sm">
                  {!loading &&
                    visibleNavLinks.map((link) => {
                      const isActive =
                        location.pathname === link.href ||
                        (link.href !== '/' && location.pathname.startsWith(`${link.href}/`))
                      const IconComponent = link.icon
                        ? (LucideIcons[
                            link.icon as keyof typeof LucideIcons
                          ] as React.ComponentType<{ className?: string }>)
                        : null

                      return link.external ? (
                        <a
                          key={link.name}
                          href={link.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 xl:px-3 py-1.5 rounded-full text-xs xl:text-sm font-medium transition-all duration-200 flex items-center gap-1.5 whitespace-nowrap flex-shrink-0 text-gray-700 hover:text-orange-700 hover:bg-orange-50"
                        >
                          {IconComponent && <IconComponent className="w-3.5 h-3.5" />}
                          <span>{link.name}</span>
                        </a>
                      ) : (
                        <Link
                          key={link.name}
                          to={link.href}
                          className={`px-2.5 xl:px-3 py-1.5 rounded-full text-xs xl:text-sm font-medium transition-all duration-200 flex items-center gap-1.5 whitespace-nowrap flex-shrink-0 relative ${
                            isActive
                              ? 'text-white bg-gradient-to-r from-orange-500 to-red-500 shadow-sm'
                              : 'text-gray-700 hover:text-orange-700 hover:bg-orange-50'
                          }`}
                        >
                          {IconComponent && <IconComponent className="w-3.5 h-3.5" />}
                          <span>{link.name}</span>
                        </Link>
                      )
                    })}

                  {!loading && overflowNavLinks.length > 0 && (
                    <div ref={moreMenuRef} className="relative flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => setMoreMenuOpen((prev) => !prev)}
                        aria-expanded={moreMenuOpen}
                        aria-haspopup="menu"
                        className={`px-2.5 xl:px-3 py-1.5 rounded-full text-xs xl:text-sm font-medium transition-all duration-200 flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                          isOverflowActive || moreMenuOpen
                            ? 'text-white bg-gradient-to-r from-orange-500 to-red-500 shadow-sm'
                            : 'text-gray-700 hover:text-orange-700 hover:bg-orange-50'
                        }`}
                      >
                        <span>More</span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform duration-200 ${
                            moreMenuOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      {moreMenuOpen && (
                        <div
                          role="menu"
                          className="absolute right-0 top-full mt-2 min-w-[200px] rounded-2xl bg-white/95 backdrop-blur-xl border border-orange-200/80 shadow-xl py-1.5 z-[120]"
                        >
                          {overflowNavLinks.map((link) => {
                            const isActive =
                              location.pathname === link.href ||
                              (link.href !== '/' &&
                                location.pathname.startsWith(`${link.href}/`))
                            const IconComponent = link.icon
                              ? (LucideIcons[
                                  link.icon as keyof typeof LucideIcons
                                ] as React.ComponentType<{ className?: string }>)
                              : null

                            return link.external ? (
                              <a
                                key={link.name}
                                href={link.href}
                                target="_blank"
                                rel="noopener noreferrer"
                                role="menuitem"
                                onClick={() => setMoreMenuOpen(false)}
                                className="flex items-center gap-2 px-4 py-2 text-xs xl:text-sm font-medium text-gray-700 hover:text-orange-700 hover:bg-orange-50 transition-colors"
                              >
                                {IconComponent && <IconComponent className="w-4 h-4" />}
                                <span>{link.name}</span>
                              </a>
                            ) : (
                              <Link
                                key={link.name}
                                to={link.href}
                                role="menuitem"
                                onClick={() => setMoreMenuOpen(false)}
                                className={`flex items-center gap-2 px-4 py-2 text-xs xl:text-sm font-medium transition-colors ${
                                  isActive
                                    ? 'text-orange-700 bg-orange-50 font-semibold'
                                    : 'text-gray-700 hover:text-orange-700 hover:bg-orange-50'
                                }`}
                              >
                                {IconComponent && <IconComponent className="w-4 h-4" />}
                                <span>{link.name}</span>
                              </Link>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Main Site Pill Link */}
                  {headerActions.showMainSite && (
                    <a
                      href="/"
                      onClick={() => (window.location.href = '/')}
                      className="ml-0.5 px-3 py-1.5 rounded-full text-xs xl:text-sm font-medium transition-all duration-200 flex items-center whitespace-nowrap flex-shrink-0 text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200/70"
                    >
                      <span>{headerActions.mainSiteLabel}</span>
                    </a>
                  )}
                </div>
              )
            })()}
          </nav>
          {/* Right side - Auth & CTA */}
          <div className="flex items-center gap-3 flex-shrink-0">
            <div className="hidden lg:flex items-center justify-end flex-shrink-0">
              {websiteUser ? (
                <div className="inline-flex items-center gap-1 rounded-full bg-white/80 backdrop-blur-md border border-orange-200/70 px-1.5 py-1 shadow-sm">
                  <RoleSwitcherDropdown variant="header" />
                  <Link
                    to="/dashboard"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs xl:text-sm font-medium text-white bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 shadow-sm transition-all duration-200 max-w-[170px] xl:max-w-[200px]"
                    title={`${websiteUser.full_name || websiteUser.email || 'User'} — Dashboard`}
                  >
                    <User className="w-3.5 h-3.5 flex-shrink-0" />
                    <span className="truncate">
                      {websiteUser.full_name?.split(' ')[0] || 'Dashboard'}
                    </span>
                    <span className="text-[10px] opacity-90 hidden xl:inline">• Dashboard</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs xl:text-sm font-medium text-gray-700 hover:text-red-600 hover:bg-red-50 transition-all duration-200 whitespace-nowrap cursor-pointer"
                    title="Sign Out"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span className="hidden xl:inline">Sign Out</span>
                  </button>
                </div>
              ) : (
                (headerActions.showSignIn || headerActions.showSignUp) && (
                  <div className="inline-flex items-center gap-1 rounded-full bg-white/80 backdrop-blur-md border border-orange-200/70 px-1.5 py-1 shadow-sm">
                    {headerActions.showSignIn && (
                      <button
                        type="button"
                        onClick={() => onOpenAuthModal?.('signin')}
                        className="px-3 py-1.5 rounded-full text-xs xl:text-sm font-medium text-gray-700 hover:text-orange-700 hover:bg-orange-50 transition-all duration-200 whitespace-nowrap cursor-pointer"
                      >
                        {headerActions.signInLabel}
                      </button>
                    )}
                    {headerActions.showSignUp && (
                      <button
                        type="button"
                        onClick={() => onOpenAuthModal?.('signup')}
                        className="px-3.5 py-1.5 rounded-full text-xs xl:text-sm font-medium text-white bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 shadow-sm transition-all duration-200 whitespace-nowrap cursor-pointer"
                      >
                        {headerActions.signUpLabel}
                      </button>
                    )}
                  </div>
                )
              )}
            </div>
            {/* Mobile menu button */}
            <motion.button
              id="mobile-menu-button"
              className="lg:hidden p-3 rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200 transition-colors touch-manipulation"
              onClick={(e) => {
                e.stopPropagation()
                setIsMobileMenuOpen(!isMobileMenuOpen)
              }}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              aria-label="Toggle mobile menu"
              aria-expanded={isMobileMenuOpen}
              style={{ minWidth: '44px', minHeight: '44px' }}
            >
              <AnimatePresence mode="wait">
                {isMobileMenuOpen ? (
                  <motion.div
                    key="close"
                    initial={{ rotate: -90, opacity: 0 }}
                    animate={{ rotate: 0, opacity: 1 }}
                    exit={{ rotate: 90, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <X className="w-6 h-6" />
                  </motion.div>
                ) : (
                  <motion.div
                    key="menu"
                    initial={{ rotate: 90, opacity: 0 }}
                    animate={{ rotate: 0, opacity: 1 }}
                    exit={{ rotate: -90, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <Menu className="w-6 h-6" />
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.button>
          </div>
        </div>
        {/* Mobile Navigation */}
        <AnimatePresence>
          {isMobileMenuOpen && (
            <>
              {/* Backdrop overlay */}
              <motion.div
                className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 lg:hidden"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsMobileMenuOpen(false)}
                style={{ top: '64px' }}
              />
              <motion.div
                id="mobile-menu-container"
                className="lg:hidden border-t border-gray-200 bg-white/95 backdrop-blur-md shadow-xl relative z-50"
                variants={mobileMenuVariants}
                initial="closed"
                animate="open"
                exit="closed"
              >
                <div className="px-4 pt-4 pb-6 space-y-3 max-h-[calc(100vh-64px)] overflow-y-auto">
                  {navLinks.map((link) => (
                    <motion.div key={link.name} variants={mobileItemVariants}>
                      {link.external ? (
                        <a
                          href={link.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => {
                            setIsMobileMenuOpen(false)
                            window.scrollTo({ top: 0, behavior: 'smooth' })
                          }}
                          className="flex items-center space-x-3 px-4 py-3 rounded-lg text-base font-medium transition-all duration-200 text-gray-700 hover:text-gray-900 hover:bg-gray-100 active:bg-gray-200 touch-manipulation"
                          style={{ minHeight: '44px' }}
                        >
                          {link.icon &&
                            (() => {
                              const IconComponent = LucideIcons[
                                link.icon as keyof typeof LucideIcons
                              ] as React.ComponentType<{ className?: string }>
                              return IconComponent ? <IconComponent className="w-5 h-5" /> : null
                            })()}
                          <span>{link.name}</span>
                        </a>
                      ) : (
                        <Link
                          to={link.href}
                          onClick={() => {
                            setIsMobileMenuOpen(false)
                            window.scrollTo({ top: 0, behavior: 'smooth' })
                          }}
                          className={`flex items-center space-x-3 px-4 py-3 rounded-lg text-base font-medium transition-all duration-200 touch-manipulation ${
                            location.pathname === link.href
                              ? 'text-gray-900 bg-orange-100 shadow-lg'
                              : 'text-gray-700 hover:text-gray-900 hover:bg-gray-100 active:bg-gray-200'
                          }`}
                          style={{ minHeight: '44px' }}
                        >
                          {link.icon &&
                            (() => {
                              const IconComponent = LucideIcons[
                                link.icon as keyof typeof LucideIcons
                              ] as React.ComponentType<{ className?: string }>
                              return IconComponent ? <IconComponent className="w-5 h-5" /> : null
                            })()}
                          <span>{link.name}</span>
                        </Link>
                      )}
                    </motion.div>
                  ))}
                  {/* Main Site Link for Mobile */}
                  <motion.div
                    variants={mobileItemVariants}
                    className="pt-2 border-t border-gray-200"
                  >
                    <a
                      href="/"
                      onClick={() => {
                        setIsMobileMenuOpen(false)
                        window.location.href = '/'
                      }}
                      className="flex items-center space-x-3 px-4 py-3 rounded-lg text-base font-medium transition-all duration-200 text-blue-600 hover:text-blue-800 hover:bg-blue-50 active:bg-blue-100 touch-manipulation"
                      style={{ minHeight: '44px' }}
                    >
                      <span>← eYogi Gurukul</span>
                    </a>
                  </motion.div>
                  {/* Mobile Auth Section */}
                  <motion.div
                    className="pt-4 border-t border-gray-200 space-y-3"
                    variants={mobileItemVariants}
                  >
                    {websiteUser ? (
                      <>
                        <div className="flex items-center space-x-3 px-3 py-2 text-gray-800">
                          <User className="w-4 h-4" />
                          <span>{websiteUser.full_name || websiteUser.email || 'User'}</span>
                        </div>
                        <div className="px-3 py-1">
                          <RoleSwitcherDropdown
                            variant="header"
                            onRoleSwitched={() => setIsMobileMenuOpen(false)}
                          />
                        </div>
                        <Link
                          to="/dashboard"
                          onClick={() => {
                            setIsMobileMenuOpen(false)
                            window.scrollTo({ top: 0, behavior: 'smooth' })
                          }}
                          className="flex items-center space-x-3 px-4 py-3 w-full text-blue-600 hover:text-blue-800 hover:bg-blue-50 active:bg-blue-100 rounded-lg transition-all duration-200 touch-manipulation"
                          style={{ minHeight: '44px' }}
                        >
                          <Home className="w-5 h-5" />
                          <span>View Dashboard</span>
                        </Link>
                        <button
                          onClick={() => {
                            handleSignOut()
                            setIsMobileMenuOpen(false)
                          }}
                          className="flex items-center space-x-3 px-4 py-3 w-full text-gray-700 hover:text-gray-900 hover:bg-gray-100 active:bg-gray-200 rounded-lg transition-all duration-200 touch-manipulation"
                          style={{ minHeight: '44px' }}
                        >
                          <LogOut className="w-5 h-5" />
                          <span>Sign Out</span>
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() => {
                            onOpenAuthModal?.('signin')
                            setIsMobileMenuOpen(false)
                          }}
                          className="block w-full px-4 py-3 bg-white/20 backdrop-blur-md border border-white/30 text-gray-800 hover:bg-white/30 hover:border-white/40 active:bg-white/40 rounded-lg font-medium shadow-lg transition-all duration-200 relative overflow-hidden touch-manipulation"
                          style={{ minHeight: '44px' }}
                        >
                          <span className="relative z-10">Sign In</span>
                          <div className="absolute inset-0 bg-gradient-to-r from-white/10 via-white/5 to-transparent opacity-0 hover:opacity-100 transition-opacity duration-300"></div>
                        </button>
                        <button
                          onClick={() => {
                            onOpenAuthModal?.('signup')
                            setIsMobileMenuOpen(false)
                          }}
                          className="block w-full px-4 py-3 bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 active:from-orange-700 active:to-red-700 text-white rounded-lg font-medium shadow-lg hover:shadow-xl transition-all duration-200 touch-manipulation"
                          style={{ minHeight: '44px' }}
                        >
                          Register Now
                        </button>
                      </>
                    )}
                  </motion.div>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>

      {/* Ticker - appears below header on all pages when signed out */}
      {!websiteUser && (
        <div className="fixed top-16 lg:top-20 left-0 right-0 z-10">
          <RollingText text="🕉️ University - Spirituality and Science of Hinduism - Discover Ancient Wisdom Through Modern Learning 🕉️" />
        </div>
      )}
    </motion.header>
  )
}
