import React, { useEffect, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'

export interface PortalPillNavItem {
  id: string
  name: string
  icon: React.ComponentType<{ className?: string }>
  badge?: number | string | null
}

interface PortalPillNavProps {
  items: PortalPillNavItem[]
  activeId: string
  onSelect: (id: string) => void
  maxSlots?: number
  compactMaxSlots?: number
  ariaLabel?: string
  className?: string
}

/**
 * Shared portal tab navigation matching the GlossyHeader pill nav bar pattern,
 * capping visible items and placing overflow items into a "More" dropdown.
 */
export function PortalPillNav({
  items,
  activeId,
  onSelect,
  maxSlots = 7,
  compactMaxSlots,
  ariaLabel = 'Portal navigation',
  className = '',
}: PortalPillNavProps) {
  const [moreMenuOpen, setMoreMenuOpen] = useState(false)
  const [menuAlign, setMenuAlign] = useState<'left' | 'right'>('left')
  const [menuShiftPx, setMenuShiftPx] = useState<number>(0)
  const [viewportWidth, setViewportWidth] = useState<number>(
    typeof window !== 'undefined' ? window.innerWidth : 1440,
  )
  const moreMenuRef = useRef<HTMLDivElement>(null)

  const recomputeMenuPlacement = () => {
    if (typeof window === 'undefined' || !moreMenuRef.current) return
    const rect = moreMenuRef.current.getBoundingClientRect()
    // Fallback for test environments (jsdom reports all-zero rects)
    if (rect.width === 0 && rect.left === 0 && rect.right === 0) {
      setMenuAlign('left')
      setMenuShiftPx(0)
      return
    }
    const menuWidth = Math.min(232, Math.max(180, window.innerWidth - 24))
    const pad = 12
    const canOpenRightEdgeLeftward = rect.right - menuWidth >= pad
    const canOpenLeftEdgeRightward = rect.left + menuWidth <= window.innerWidth - pad

    if (canOpenRightEdgeLeftward) {
      setMenuAlign('right')
      setMenuShiftPx(0)
    } else if (canOpenLeftEdgeRightward) {
      setMenuAlign('left')
      setMenuShiftPx(0)
    } else {
      // Viewport-clamped left anchor so neither left nor right edge ever clips
      const clampedViewportLeft = Math.max(
        pad,
        Math.min(rect.left, window.innerWidth - menuWidth - pad),
      )
      setMenuAlign('left')
      setMenuShiftPx(Math.round(clampedViewportLeft - rect.left))
    }
  }

  useEffect(() => {
    if (typeof window === 'undefined') return
    const handleResize = () => {
      setViewportWidth(window.innerWidth)
      if (moreMenuOpen) recomputeMenuPlacement()
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [moreMenuOpen])

  const responsiveCap =
    viewportWidth < 640
      ? 4
      : viewportWidth < 1024
        ? Math.min(maxSlots, 5)
        : compactMaxSlots && viewportWidth < 1440
          ? Math.min(maxSlots, compactMaxSlots)
          : maxSlots
  const hasOverflow = items.length > responsiveCap
  const visibleItems = hasOverflow ? items.slice(0, responsiveCap - 1) : items
  const overflowItems = hasOverflow ? items.slice(responsiveCap - 1) : []
  const isOverflowActive = overflowItems.some((item) => item.id === activeId)

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(event.target as Node)) {
        setMoreMenuOpen(false)
      }
    }
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMoreMenuOpen(false)
      }
    }
    if (moreMenuOpen) {
      document.addEventListener('mousedown', handleOutsideClick)
      document.addEventListener('keydown', handleEscape)
    }
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [moreMenuOpen])

  const handleSelect = (id: string) => {
    setMoreMenuOpen(false)
    onSelect(id)
  }

  return (
    <nav aria-label={ariaLabel} className={`w-full relative z-30 ${className}`}>
      <div className="inline-flex flex-wrap sm:flex-nowrap items-center gap-0.5 lg:gap-1 max-w-full rounded-2xl sm:rounded-full bg-white/80 backdrop-blur-md border border-orange-200/70 px-1.5 py-1 shadow-sm">
        {visibleItems.map((item) => {
          const isActive = activeId === item.id
          const IconComponent = item.icon

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              title={item.name}
              aria-current={isActive ? 'page' : undefined}
              className={`px-2 lg:px-2.5 2xl:px-3 py-1.5 rounded-full text-xs 2xl:text-sm font-medium transition-all duration-200 flex items-center gap-1 lg:gap-1.5 whitespace-nowrap flex-shrink-0 relative cursor-pointer ${
                isActive
                  ? 'text-white bg-gradient-to-r from-orange-500 to-red-500 shadow-sm'
                  : 'text-gray-700 hover:text-orange-700 hover:bg-orange-50'
              }`}
            >
              <IconComponent className="w-4 h-4 flex-shrink-0" />
              <span className="hidden sm:inline">{item.name}</span>
              {item.badge !== null && item.badge !== undefined && (
                <span
                  className={`px-1.5 py-0.5 text-[10px] leading-none font-bold rounded-full ${
                    isActive ? 'bg-white/25 text-white' : 'bg-orange-100 text-orange-700'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          )
        })}

        {overflowItems.length > 0 && (
          <div ref={moreMenuRef} className="relative flex-shrink-0">
            <button
              type="button"
              onClick={() => {
                setMoreMenuOpen((prev) => {
                  const next = !prev
                  if (next) recomputeMenuPlacement()
                  return next
                })
              }}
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
                style={menuShiftPx !== 0 ? { transform: `translateX(${menuShiftPx}px)` } : undefined}
                className={`absolute top-full mt-2 min-w-[210px] max-w-[calc(100vw-24px)] rounded-2xl bg-white/95 backdrop-blur-xl border border-orange-200/80 shadow-xl py-1.5 z-[120] ${
                  menuAlign === 'right' ? 'right-0 left-auto' : 'left-0 right-auto'
                }`}
              >
                {overflowItems.map((item) => {
                  const isActive = activeId === item.id
                  const IconComponent = item.icon

                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="menuitem"
                      onClick={() => handleSelect(item.id)}
                      className={`w-full flex items-center justify-between gap-2 px-4 py-2 text-xs xl:text-sm font-medium transition-colors cursor-pointer ${
                        isActive
                          ? 'text-orange-700 bg-orange-50 font-semibold'
                          : 'text-gray-700 hover:text-orange-700 hover:bg-orange-50'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <IconComponent className="w-4 h-4 flex-shrink-0" />
                        <span>{item.name}</span>
                      </span>
                      {item.badge !== null && item.badge !== undefined && (
                        <span className="px-1.5 py-0.5 text-[10px] leading-none font-bold rounded-full bg-orange-100 text-orange-700">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </nav>
  )
}
