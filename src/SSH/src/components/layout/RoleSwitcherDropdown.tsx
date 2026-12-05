import React, { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowPathRoundedSquareIcon, CheckIcon, ChevronDownIcon } from '@heroicons/react/24/outline'
import { useOptionalMultiRole } from '../../contexts/MultiRoleContext'
import { getDashboardPathForRole, getRoleLabel } from '../../lib/api/userRoles'
import type { UserRole } from '../../types'

interface RoleSwitcherDropdownProps {
  variant?: 'header' | 'sidebar'
  onRoleSwitched?: () => void
}

const RoleSwitcherDropdown: React.FC<RoleSwitcherDropdownProps> = ({
  variant = 'header',
  onRoleSwitched,
}) => {
  const multiRole = useOptionalMultiRole()
  const navigate = useNavigate()
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  if (!multiRole || !multiRole.hasMultipleRoles || !multiRole.activeRole) {
    return null
  }

  const { availableRoles, activeRole, switchRole } = multiRole

  const handleSelectRole = (role: UserRole) => {
    setIsOpen(false)
    if (role !== activeRole) {
      switchRole(role)
    }
    onRoleSwitched?.()
    navigate(getDashboardPathForRole(role))
  }

  const isSidebar = variant === 'sidebar'

  return (
    <div ref={containerRef} className={`relative ${isSidebar ? 'w-full' : ''}`}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label="Switch active role"
        className={
          isSidebar
            ? 'w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-orange-200 bg-orange-50/70 text-xs font-medium text-orange-900 hover:bg-orange-100/80 transition-colors cursor-pointer'
            : 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs xl:text-sm font-medium text-gray-700 hover:text-orange-700 hover:bg-orange-50 transition-all duration-200 cursor-pointer'
        }
      >
        <span className="inline-flex items-center gap-1.5 min-w-0">
          <ArrowPathRoundedSquareIcon className="h-3.5 w-3.5 text-orange-600 flex-shrink-0" />
          <span className="truncate">{getRoleLabel(activeRole)}</span>
        </span>
        <ChevronDownIcon
          className={`h-3.5 w-3.5 text-gray-500 transition-transform duration-150 flex-shrink-0 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-label="Available roles"
          className={`absolute z-[120] mt-2 w-52 rounded-2xl bg-white/95 backdrop-blur-xl border border-orange-200/80 shadow-xl py-1.5 ${
            isSidebar ? 'left-0 bottom-full mb-1.5 mt-0' : 'right-0'
          }`}
        >
          <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
            Switch Role Context
          </div>
          {availableRoles.map((role) => {
            const isSelected = role === activeRole
            return (
              <button
                key={role}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => handleSelectRole(role)}
                className={`w-full flex items-center justify-between px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-orange-50 text-orange-700 font-semibold'
                    : 'text-gray-700 hover:bg-gray-50'
                }`}
              >
                <span>{getRoleLabel(role)}</span>
                {isSelected && <CheckIcon className="h-4 w-4 text-orange-600 flex-shrink-0" />}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default RoleSwitcherDropdown
