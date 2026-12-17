import React, { useEffect, useMemo, useState, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  CalendarDaysIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  PencilSquareIcon,
  PlusIcon,
  TrashIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline'
import toast from 'react-hot-toast'
import type { TeacherAvailabilitySlot, User } from '../../types'
import {
  createTeacherAvailability,
  deleteTeacherAvailability,
  getTeacherAvailability,
  updateTeacherAvailability,
} from '../../lib/api/schedules'
import { getAllTeachers } from '../../lib/api/users'
import { useSupabaseAuth } from '../../contexts/AuthContextTypes'
import { useOptionalMultiRole } from '../../contexts/MultiRoleContext'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/Card'
import { Badge } from '../ui/Badge'
import { Button } from '../ui/Button'

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const CRUD_ROLES = new Set(['super_admin', 'teacher_admin', 'business_admin', 'admin'])

export const TeacherAvailabilityManager: React.FC = () => {
  const [searchParams] = useSearchParams()
  const preselectedTeacherId = searchParams.get('teacherId') || ''
  const { user, profile } = useSupabaseAuth()
  const multiRole = useOptionalMultiRole()
  const [slots, setSlots] = useState<TeacherAvailabilitySlot[]>([])
  const [teachers, setTeachers] = useState<User[]>([])
  const [teacherFilter, setTeacherFilter] = useState(preselectedTeacherId || 'all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'available' | 'unavailable'>('all')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // Create form state
  const [formTeacherId, setFormTeacherId] = useState(preselectedTeacherId)
  const [isRecurring, setIsRecurring] = useState(true)
  const [dayOfWeek, setDayOfWeek] = useState(1)
  const [specificDate, setSpecificDate] = useState('')
  const [startTime, setStartTime] = useState('17:00')
  const [endTime, setEndTime] = useState('20:00')
  const [isAvailable, setIsAvailable] = useState(true)
  const [notes, setNotes] = useState('')

  // Edit modal state
  const [editingSlot, setEditingSlot] = useState<TeacherAvailabilitySlot | null>(null)
  const [editStartTime, setEditStartTime] = useState('')
  const [editEndTime, setEditEndTime] = useState('')
  const [editIsAvailable, setEditIsAvailable] = useState(true)
  const [editDayOfWeek, setEditDayOfWeek] = useState(1)
  const [editSpecificDate, setEditSpecificDate] = useState('')
  const [editNotes, setEditNotes] = useState('')

  const canManageCrud = useMemo(() => {
    if (user && !profile) return true // Admin console super_admin
    if (profile?.role && CRUD_ROLES.has(profile.role)) return true
    if (multiRole?.availableRoles.some((r) => CRUD_ROLES.has(r))) return true
    return false
  }, [user, profile, multiRole])

  const loadData = useCallback(async () => {
    setLoading(true)
    const [avail, teacherList] = await Promise.all([getTeacherAvailability(), getAllTeachers()])
    setSlots(avail)
    setTeachers(teacherList)
    setLoading(false)
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  useEffect(() => {
    if (preselectedTeacherId) {
      setTeacherFilter(preselectedTeacherId)
      setFormTeacherId(preselectedTeacherId)
    }
  }, [preselectedTeacherId])

  const teacherById = useMemo(() => {
    const map = new Map<string, User>()
    teachers.forEach((t) => map.set(t.id, t))
    return map
  }, [teachers])

  const getSlotTeacherDisplay = useCallback(
    (slot: TeacherAvailabilitySlot) => {
      const fromList = teacherById.get(slot.teacher_id)
      const name =
        slot.teacher?.full_name ||
        fromList?.full_name ||
        slot.teacher?.email ||
        fromList?.email ||
        'Assigned Teacher'
      const teacherIdCode = slot.teacher?.teacher_code || fromList?.teacher_code || ''
      return { name, teacherIdCode }
    },
    [teacherById],
  )

  const filteredSlots = useMemo(() => {
    return slots.filter((s) => {
      if (teacherFilter !== 'all' && s.teacher_id !== teacherFilter) return false
      if (statusFilter === 'available' && !s.is_available) return false
      if (statusFilter === 'unavailable' && s.is_available) return false
      return true
    })
  }, [slots, teacherFilter, statusFilter])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canManageCrud) {
      toast.error('Only Super Admin, Teacher Admin, or Business Admin can modify availability.')
      return
    }
    if (!formTeacherId) {
      toast.error('Please select a teacher.')
      return
    }
    if (!isRecurring && !specificDate) {
      toast.error('Please select a specific date.')
      return
    }
    setSaving(true)
    const res = await createTeacherAvailability({
      teacher_id: formTeacherId,
      is_recurring: isRecurring,
      day_of_week: isRecurring ? dayOfWeek : null,
      specific_date: isRecurring ? null : specificDate,
      start_time: startTime,
      end_time: endTime,
      is_available: isAvailable,
      notes: notes || null,
    })
    setSaving(false)
    if (res.error) {
      toast.error(res.error)
      return
    }
    if (res.conflictingSchedules && res.conflictingSchedules.length > 0) {
      toast(
        `Warning: ${res.conflictingSchedules.length} scheduled session(s) conflict with this unavailability.`,
      )
    }
    toast.success('Teacher availability slot created')
    setNotes('')
    await loadData()
  }

  const openEdit = (slot: TeacherAvailabilitySlot) => {
    setEditingSlot(slot)
    setEditStartTime(slot.start_time.slice(0, 5))
    setEditEndTime(slot.end_time.slice(0, 5))
    setEditIsAvailable(slot.is_available)
    setEditDayOfWeek(slot.day_of_week ?? 1)
    setEditSpecificDate(slot.specific_date || '')
    setEditNotes(slot.notes || '')
  }

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingSlot || !canManageCrud) return
    setSaving(true)
    const res = await updateTeacherAvailability(editingSlot.id, {
      start_time: editStartTime,
      end_time: editEndTime,
      is_available: editIsAvailable,
      day_of_week: editingSlot.is_recurring ? editDayOfWeek : null,
      specific_date: editingSlot.is_recurring ? null : editSpecificDate,
      notes: editNotes || null,
    })
    setSaving(false)
    if (res.error) {
      toast.error(res.error)
      return
    }
    toast.success('Teacher availability updated')
    setEditingSlot(null)
    await loadData()
  }

  const handleToggleAvailable = async (slot: TeacherAvailabilitySlot) => {
    if (!canManageCrud) return
    const res = await updateTeacherAvailability(slot.id, {
      is_available: !slot.is_available,
    })
    if (res.error) {
      toast.error(res.error)
      return
    }
    toast.success(`Marked slot as ${!slot.is_available ? 'Available' : 'Unavailable'}`)
    await loadData()
  }

  const handleDelete = async (id: string) => {
    if (!canManageCrud) return
    const res = await deleteTeacherAvailability(id)
    if (res.error) {
      toast.error(res.error)
      return
    }
    toast.success('Availability slot deleted')
    await loadData()
  }

  return (
    <div className="space-y-6">
      {canManageCrud && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PlusIcon className="h-5 w-5 text-orange-500" />
              Add Teacher Availability Slot
            </CardTitle>
            <CardDescription>
              Super Admin, Teacher Admin, and Business Admin can create, update, or remove teacher availability.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-4 lg:grid-cols-7 gap-3 items-end">
              <div className="lg:col-span-2">
                <label className="block text-xs font-medium text-gray-700 mb-1">Teacher</label>
                <select
                  value={formTeacherId}
                  onChange={(e) => setFormTeacherId(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
                  required
                >
                  <option value="">Select Teacher...</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.full_name || t.email}
                      {t.teacher_code ? ` (${t.teacher_code})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Pattern</label>
                <select
                  value={isRecurring ? 'recurring' : 'specific'}
                  onChange={(e) => setIsRecurring(e.target.value === 'recurring')}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
                >
                  <option value="recurring">Recurring Weekly</option>
                  <option value="specific">Specific Date</option>
                </select>
              </div>

              {isRecurring ? (
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Day</label>
                  <select
                    value={dayOfWeek}
                    onChange={(e) => setDayOfWeek(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
                  >
                    {DAY_NAMES.map((d, idx) => (
                      <option key={d} value={idx}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Date</label>
                  <input
                    type="date"
                    value={specificDate}
                    onChange={(e) => setSpecificDate(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                    required
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Time Window</label>
                <div className="flex items-center gap-1">
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full px-2 py-2 border border-gray-300 rounded-lg text-xs"
                    required
                  />
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full px-2 py-2 border border-gray-300 rounded-lg text-xs"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Status</label>
                <select
                  value={isAvailable ? 'available' : 'unavailable'}
                  onChange={(e) => setIsAvailable(e.target.value === 'available')}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
                >
                  <option value="available">Available</option>
                  <option value="unavailable">Unavailable</option>
                </select>
              </div>

              <Button type="submit" disabled={saving} className="flex items-center justify-center gap-1.5">
                <PlusIcon className="h-4 w-4" />
                {saving ? 'Saving...' : 'Add'}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarDaysIcon className="h-5 w-5 text-orange-500" />
            Teacher Availability Management
          </CardTitle>
          <CardDescription>
            Inspect and manage teacher recurring and specific-date availability before assigning batches or sessions.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <select
              aria-label="Filter by teacher"
              value={teacherFilter}
              onChange={(e) => setTeacherFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
            >
              <option value="all">All Teachers</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.full_name || t.email}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by availability status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'available' | 'unavailable')}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
            >
              <option value="all">All Availability Statuses</option>
              <option value="available">Available Slots Only</option>
              <option value="unavailable">Unavailable Overrides Only</option>
            </select>
          </div>

          {loading ? (
            <p className="text-sm text-gray-500 py-6 text-center">Loading teacher availability...</p>
          ) : filteredSlots.length === 0 ? (
            <p className="text-sm text-gray-500 py-6 text-center">
              No availability records match the selected filters.
            </p>
          ) : (
            <div className="space-y-2">
              {filteredSlots.map((slot) => {
                const { name, teacherIdCode } = getSlotTeacherDisplay(slot)
                return (
                <div
                  key={slot.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg border border-gray-200 bg-white"
                >
                  <div className="flex items-center gap-3">
                    {slot.is_available ? (
                      <CheckCircleIcon className="h-5 w-5 text-green-600 shrink-0" />
                    ) : (
                      <ExclamationTriangleIcon className="h-5 w-5 text-red-500 shrink-0" />
                    )}
                    <div>
                      <div className="text-sm font-semibold text-gray-900 flex flex-wrap items-center gap-2">
                        <span>{name}</span>
                        {teacherIdCode && (
                          <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200">
                            Teacher ID: {teacherIdCode}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-gray-600">
                        {slot.is_recurring && slot.day_of_week !== null && slot.day_of_week !== undefined
                          ? `Recurring: Every ${DAY_NAMES[slot.day_of_week]}`
                          : `Specific Date: ${slot.specific_date}`}
                        {' • '}
                        {slot.start_time.slice(0, 5)} – {slot.end_time.slice(0, 5)}
                        {slot.notes ? ` • ${slot.notes}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!canManageCrud}
                      onClick={() => handleToggleAvailable(slot)}
                      title={canManageCrud ? 'Click to toggle availability' : undefined}
                    >
                      <Badge variant={slot.is_available ? 'default' : 'secondary'}>
                        {slot.is_available ? 'Available' : 'Unavailable'}
                      </Badge>
                    </button>
                    {canManageCrud && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEdit(slot)}
                          aria-label="Edit availability slot"
                          className="p-1.5 text-gray-500 hover:text-blue-600 rounded hover:bg-blue-50"
                        >
                          <PencilSquareIcon className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(slot.id)}
                          aria-label="Delete availability slot"
                          className="p-1.5 text-gray-500 hover:text-red-600 rounded hover:bg-red-50"
                        >
                          <TrashIcon className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Modal */}
      {editingSlot && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleUpdate} className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-gray-900">Edit Teacher Availability</h3>
              <button type="button" onClick={() => setEditingSlot(null)} className="p-1 rounded hover:bg-gray-100">
                <XMarkIcon className="h-5 w-5 text-gray-500" />
              </button>
            </div>
            <div className="text-sm text-gray-600">
              Teacher:{' '}
              <strong>
                {(() => {
                  const { name, teacherIdCode } = getSlotTeacherDisplay(editingSlot)
                  return `${name}${teacherIdCode ? ` (${teacherIdCode})` : ''}`
                })()}
              </strong>
            </div>
            {editingSlot.is_recurring ? (
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Day of Week</label>
                <select
                  value={editDayOfWeek}
                  onChange={(e) => setEditDayOfWeek(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
                >
                  {DAY_NAMES.map((d, idx) => (
                    <option key={d} value={idx}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Specific Date</label>
                <input
                  type="date"
                  value={editSpecificDate}
                  onChange={(e) => setEditSpecificDate(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  required
                />
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Start Time</label>
                <input
                  type="time"
                  value={editStartTime}
                  onChange={(e) => setEditStartTime(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">End Time</label>
                <input
                  type="time"
                  value={editEndTime}
                  onChange={(e) => setEditEndTime(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  required
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Status</label>
              <select
                value={editIsAvailable ? 'available' : 'unavailable'}
                onChange={(e) => setEditIsAvailable(e.target.value === 'available')}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
              >
                <option value="available">Available</option>
                <option value="unavailable">Unavailable</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Notes</label>
              <input
                type="text"
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder="Optional notes"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setEditingSlot(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export default TeacherAvailabilityManager
