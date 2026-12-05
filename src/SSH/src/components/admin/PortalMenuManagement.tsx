import React, { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import {
  PlusIcon,
  TrashIcon,
  PencilIcon,
  ArrowPathIcon,
  EyeIcon,
  EyeSlashIcon,
  Squares2X2Icon,
} from '@heroicons/react/24/outline'
import {
  createMenuItemInDB,
  deleteMenuItemFromDB,
  getMenuItemsFromDB,
  updateMenuItemInDB,
  type MenuItemType,
} from '../../lib/api/menus'
import { supabaseAdmin } from '../../lib/supabase'

type PortalMenuKey =
  | 'portal_parent'
  | 'portal_teacher'
  | 'portal_student'
  | 'portal_teacher_admin'

interface PortalOption {
  key: PortalMenuKey
  label: string
  description: string
  defaults: Array<{ title: string; url: string; sortOrder: number }>
}

const PORTAL_OPTIONS: PortalOption[] = [
  {
    key: 'portal_parent',
    label: 'Parent Portal',
    description: 'Navigation tabs shown in /dashboard/parent',
    defaults: [
      { title: 'Dashboard', url: '/dashboard/parent', sortOrder: 1 },
      { title: 'My Children', url: '/dashboard/parent/children', sortOrder: 2 },
      { title: 'Enrollments', url: '/dashboard/parent/enrollments', sortOrder: 3 },
      { title: 'Progress Reports', url: '/dashboard/parent/progress', sortOrder: 4 },
      { title: 'Attendance', url: '/dashboard/parent/attendance', sortOrder: 5 },
      { title: 'Quizzes & Badges', url: '/dashboard/parent/quizzes', sortOrder: 6 },
      { title: 'Feedback', url: '/dashboard/parent/feedback', sortOrder: 7 },
      { title: 'Analytics', url: '/dashboard/parent/analytics', sortOrder: 8 },
      { title: 'Profile', url: '/dashboard/parent/profile', sortOrder: 9 },
    ],
  },
  {
    key: 'portal_teacher',
    label: 'Teacher Portal',
    description: 'Navigation tabs shown in /dashboard/teacher',
    defaults: [
      { title: 'Dashboard', url: '/dashboard/teacher', sortOrder: 1 },
      { title: 'My Courses', url: '/dashboard/teacher/courses', sortOrder: 2 },
      { title: 'Students', url: '/dashboard/teacher/students', sortOrder: 3 },
      { title: 'Certificates', url: '/dashboard/teacher/certificates', sortOrder: 4 },
      { title: 'Analytics', url: '/dashboard/teacher/analytics', sortOrder: 5 },
      { title: 'Batch Management', url: '/dashboard/teacher/batches', sortOrder: 6 },
      { title: 'Attendance', url: '/dashboard/teacher/attendance', sortOrder: 7 },
      { title: 'Quizzes', url: '/dashboard/teacher/quizzes', sortOrder: 8 },
      { title: 'Feedback', url: '/dashboard/teacher/feedback', sortOrder: 9 },
      { title: 'Profile', url: '/dashboard/teacher/settings', sortOrder: 10 },
    ],
  },
  {
    key: 'portal_student',
    label: 'Student Portal',
    description: 'Navigation tabs shown in /dashboard/student',
    defaults: [
      { title: 'Dashboard', url: '/dashboard/student', sortOrder: 1 },
      { title: 'My Courses', url: '/dashboard/student/courses', sortOrder: 2 },
      { title: 'Enrollments', url: '/dashboard/student/enrollments', sortOrder: 3 },
      { title: 'Certificates', url: '/dashboard/student/certificates', sortOrder: 4 },
      { title: 'Attendance', url: '/dashboard/student/attendance', sortOrder: 5 },
      { title: 'Profile', url: '/dashboard/student/profile', sortOrder: 6 },
    ],
  },
  {
    key: 'portal_teacher_admin',
    label: 'Teacher Admin Portal',
    description: 'Sidebar modules shown in /dashboard/teacher_admin',
    defaults: [
      { title: 'Dashboard', url: '/dashboard/teacher_admin', sortOrder: 1 },
      { title: 'Students', url: '/dashboard/teacher_admin/students', sortOrder: 2 },
      { title: 'Teachers', url: '/dashboard/teacher_admin/teachers', sortOrder: 3 },
      { title: 'Courses', url: '/dashboard/teacher_admin/courses', sortOrder: 4 },
      { title: 'Enrollments', url: '/dashboard/teacher_admin/enrollments', sortOrder: 5 },
      { title: 'Schedule', url: '/dashboard/teacher_admin/schedule', sortOrder: 6 },
      { title: 'Quizzes', url: '/dashboard/teacher_admin/quizzes', sortOrder: 7 },
      { title: 'Feedback', url: '/dashboard/teacher_admin/feedback', sortOrder: 8 },
    ],
  },
]

export default function PortalMenuManagement() {
  const [selectedPortal, setSelectedPortal] = useState<PortalMenuKey>('portal_parent')
  const [items, setItems] = useState<MenuItemType[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // Add / Edit form state
  const [editingId, setEditingId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [sortOrder, setSortOrder] = useState(1)

  const currentPortal = PORTAL_OPTIONS.find((p) => p.key === selectedPortal) || PORTAL_OPTIONS[0]

  const cleanupMisplacedPortalHeaderItems = useCallback(async () => {
    try {
      const headerItems = await getMenuItemsFromDB('header')
      const misplaced = headerItems.filter((i) => {
        const href = i.url || i.href || ''
        return (
          href.startsWith('/dashboard/parent') ||
          href.startsWith('/dashboard/teacher') ||
          href.startsWith('/dashboard/student') ||
          href.startsWith('/dashboard/teacher_admin')
        )
      })
      if (misplaced.length > 0) {
        await supabaseAdmin
          .from('menu_items')
          .delete()
          .in(
            'id',
            misplaced.map((m) => m.id),
          )
      }
    } catch {
      // best effort cleanup
    }
  }, [])

  const loadItems = useCallback(async () => {
    setLoading(true)
    try {
      await cleanupMisplacedPortalHeaderItems()
      const list = await getMenuItemsFromDB(selectedPortal)
      const sorted = [...list].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0))
      setItems(sorted)
      if (!editingId) {
        setSortOrder(sorted.length + 1)
      }
    } catch {
      toast.error('Failed to load portal menu items')
    } finally {
      setLoading(false)
    }
  }, [selectedPortal, editingId, cleanupMisplacedPortalHeaderItems])

  useEffect(() => {
    loadItems()
  }, [loadItems])

  const resetForm = () => {
    setEditingId(null)
    setTitle('')
    setUrl('')
    setSortOrder(items.length + 1)
  }

  const handleInitializeDefaults = async () => {
    setSaving(true)
    try {
      for (const def of currentPortal.defaults) {
        const exists = items.some((i) => (i.url || i.href) === def.url)
        if (!exists) {
          await createMenuItemInDB({
            menu: selectedPortal,
            title: def.title,
            label: def.title,
            type: 'custom',
            url: def.url,
            href: def.url,
            sortOrder: def.sortOrder,
            isActive: true,
            metadata: { menuType: selectedPortal },
          })
        }
      }
      toast.success(`Initialized ${currentPortal.label} menu items`)
      await loadItems()
    } catch {
      toast.error('Failed to initialize default portal menu items')
    } finally {
      setSaving(false)
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !url.trim()) {
      toast.error('Label and Route URL are required')
      return
    }
    setSaving(true)
    try {
      if (editingId) {
        await updateMenuItemInDB(editingId, {
          title: title.trim(),
          label: title.trim(),
          url: url.trim(),
          href: url.trim(),
          sortOrder: Number(sortOrder) || 1,
        })
        toast.success('Portal menu item updated')
      } else {
        await createMenuItemInDB({
          menu: selectedPortal,
          title: title.trim(),
          label: title.trim(),
          type: 'custom',
          url: url.trim(),
          href: url.trim(),
          sortOrder: Number(sortOrder) || items.length + 1,
          isActive: true,
          metadata: { menuType: selectedPortal },
        })
        toast.success('Portal menu item added')
      }
      resetForm()
      await loadItems()
    } catch {
      toast.error('Failed to save portal menu item')
    } finally {
      setSaving(false)
    }
  }

  const handleToggleActive = async (item: MenuItemType) => {
    try {
      await updateMenuItemInDB(item.id, { isActive: !item.isActive })
      toast.success(item.isActive ? 'Menu item hidden' : 'Menu item visible')
      await loadItems()
    } catch {
      toast.error('Failed to update visibility')
    }
  }

  const handleDelete = async (id: string) => {
    try {
      await deleteMenuItemFromDB(id)
      toast.success('Portal menu item deleted')
      await loadItems()
    } catch {
      toast.error('Failed to delete item')
    }
  }

  return (
    <div className="space-y-6">
      {/* Portal Selector */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <div>
            <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <Squares2X2Icon className="h-5 w-5 text-orange-600" />
              Portal Menu Management
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">{currentPortal.description}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleInitializeDefaults}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-orange-50 text-orange-700 border border-orange-200 hover:bg-orange-100 cursor-pointer disabled:opacity-50"
            >
              <ArrowPathIcon className="h-4 w-4" />
              Sync Default Tabs
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {PORTAL_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => {
                setSelectedPortal(opt.key)
                setEditingId(null)
                setTitle('')
                setUrl('')
              }}
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                selectedPortal === opt.key
                  ? 'bg-gradient-to-r from-orange-500 to-red-500 text-white shadow-sm'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Add / Edit Form */}
      <form
        onSubmit={handleSave}
        className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm space-y-4"
      >
        <h4 className="text-sm font-semibold text-gray-800">
          {editingId ? 'Edit Portal Menu Item' : `Add Item to ${currentPortal.label}`}
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input
            type="text"
            placeholder="Tab Label (e.g. Quizzes)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Route Path (e.g. /dashboard/parent/quizzes)"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="md:col-span-2 border border-gray-300 rounded-lg px-3 py-2 text-sm"
          />
          <input
            type="number"
            min={1}
            placeholder="Order"
            value={sortOrder}
            onChange={(e) => setSortOrder(Number(e.target.value))}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-700 cursor-pointer disabled:opacity-50"
          >
            <PlusIcon className="h-4 w-4" />
            {editingId ? 'Update Item' : 'Add Menu Item'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="px-3 py-2 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-100 cursor-pointer"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      {/* Menu Items List */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
        <h4 className="text-sm font-semibold text-gray-800 mb-3">
          Configured Menu Items ({items.length})
        </h4>
        {loading ? (
          <p className="text-sm text-gray-500">Loading portal menu...</p>
        ) : items.length === 0 ? (
          <div className="text-center py-8 text-sm text-gray-500">
            No custom menu items saved for {currentPortal.label} yet. Click{' '}
            <strong>Sync Default Tabs</strong> above to populate and customize them.
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {items.map((item) => (
              <div
                key={item.id}
                className="py-3 flex items-center justify-between gap-3 text-sm"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-gray-100 text-xs font-semibold text-gray-700">
                      {item.sortOrder || 0}
                    </span>
                    <span className="font-semibold text-gray-900 truncate">
                      {item.label || item.title}
                    </span>
                    {!item.isActive && (
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                        Hidden
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 ml-8 truncate">{item.url || item.href}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleToggleActive(item)}
                    title={item.isActive ? 'Hide item' : 'Show item'}
                    className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 cursor-pointer"
                  >
                    {item.isActive ? (
                      <EyeIcon className="h-4 w-4 text-green-600" />
                    ) : (
                      <EyeSlashIcon className="h-4 w-4 text-gray-400" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(item.id)
                      setTitle(item.label || item.title)
                      setUrl(item.url || item.href || '')
                      setSortOrder(item.sortOrder || 1)
                    }}
                    title="Edit item"
                    className="p-2 rounded-lg text-blue-600 hover:bg-blue-50 cursor-pointer"
                  >
                    <PencilIcon className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    title="Delete item"
                    className="p-2 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
