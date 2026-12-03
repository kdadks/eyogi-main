import React, { useEffect, useState, useCallback } from 'react'
import {
  CalendarDaysIcon,
  PlusIcon,
  TrashIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
} from '@heroicons/react/24/outline'
import toast from 'react-hot-toast'
import type { CourseSchedule, TeacherAvailabilitySlot } from '../../types'
import {
  createTeacherAvailability,
  deleteTeacherAvailability,
  getCourseSchedules,
  getTeacherAvailability,
} from '../../lib/api/schedules'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/Card'
import { Button } from '../ui/Button'
import { Badge } from '../ui/Badge'
import MasterCalendarView from '../schedule/MasterCalendarView'

interface TeacherAvailabilityCalendarProps {
  teacherId: string
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export const TeacherAvailabilityCalendar: React.FC<TeacherAvailabilityCalendarProps> = ({
  teacherId,
}) => {
  const [slots, setSlots] = useState<TeacherAvailabilitySlot[]>([])
  const [assignedSchedules, setAssignedSchedules] = useState<CourseSchedule[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [conflictAlert, setConflictAlert] = useState<string | null>(null)

  const [isRecurring, setIsRecurring] = useState(true)
  const [isAvailable, setIsAvailable] = useState(true)
  const [dayOfWeek, setDayOfWeek] = useState<number>(1)
  const [specificDate, setSpecificDate] = useState<string>('')
  const [startTime, setStartTime] = useState('17:00')
  const [endTime, setEndTime] = useState('20:00')
  const [notes, setNotes] = useState('')

  const loadData = useCallback(async () => {
    if (!teacherId) return
    setLoading(true)
    const [availData, schedData] = await Promise.all([
      getTeacherAvailability({ teacher_id: teacherId }),
      getCourseSchedules({ teacher_id: teacherId }),
    ])
    setSlots(availData)
    setAssignedSchedules(schedData)
    setLoading(false)
  }, [teacherId])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleAddSlot = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isRecurring && !specificDate) {
      toast.error('Please select a specific date.')
      return
    }
    setSaving(true)
    setConflictAlert(null)

    const result = await createTeacherAvailability({
      teacher_id: teacherId,
      is_recurring: isRecurring,
      day_of_week: isRecurring ? dayOfWeek : null,
      specific_date: isRecurring ? null : specificDate,
      start_time: startTime,
      end_time: endTime,
      is_available: isAvailable,
      notes: notes || null,
    })

    setSaving(false)
    if (result.error) {
      toast.error(result.error)
      return
    }

    if (result.conflictingSchedules && result.conflictingSchedules.length > 0) {
      setConflictAlert(
        `Heads up: You have ${result.conflictingSchedules.length} existing scheduled session(s) on ${specificDate} that conflict with this unavailability. Admins have been alerted.`,
      )
    }

    toast.success(isAvailable ? 'Availability slot added' : 'Unavailability recorded')
    setNotes('')
    await loadData()
  }

  const handleDeleteSlot = async (id: string) => {
    const res = await deleteTeacherAvailability(id)
    if (res.error) {
      toast.error(res.error)
      return
    }
    toast.success('Availability slot removed')
    await loadData()
  }

  return (
    <div className="space-y-6">
      {conflictAlert && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
          <ExclamationTriangleIcon className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <p className="text-sm">{conflictAlert}</p>
        </div>
      )}

      {/* Add Availability / Unavailability Form */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarDaysIcon className="h-5 w-5 text-orange-500" />
            My Teaching Availability
          </CardTitle>
          <CardDescription>
            Configure recurring weekly teaching slots, specific dates, or mark dates unavailable.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAddSlot} className="grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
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
                <label className="block text-xs font-medium text-gray-700 mb-1">Day of Week</label>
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
              <label className="block text-xs font-medium text-gray-700 mb-1">Start</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">End</label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                required
              />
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
              {saving ? 'Saving...' : 'Add Slot'}
            </Button>
          </form>

          {/* Configured Slots */}
          <div className="mt-6 space-y-2">
            {loading ? (
              <p className="text-sm text-gray-500">Loading availability slots...</p>
            ) : slots.length === 0 ? (
              <p className="text-sm text-gray-500">No availability slots configured yet.</p>
            ) : (
              slots.map((slot) => (
                <div
                  key={slot.id}
                  className="flex items-center justify-between p-3 rounded-lg border border-gray-200 bg-gray-50"
                >
                  <div className="flex items-center gap-3">
                    {slot.is_available ? (
                      <CheckCircleIcon className="h-5 w-5 text-green-600" />
                    ) : (
                      <ExclamationTriangleIcon className="h-5 w-5 text-red-500" />
                    )}
                    <div>
                      <div className="text-sm font-medium text-gray-900">
                        {slot.is_recurring && slot.day_of_week !== null && slot.day_of_week !== undefined
                          ? `Every ${DAY_NAMES[slot.day_of_week]}`
                          : slot.specific_date}
                        {' • '}
                        {slot.start_time.slice(0, 5)} – {slot.end_time.slice(0, 5)}
                      </div>
                      {slot.notes && <div className="text-xs text-gray-500">{slot.notes}</div>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={slot.is_available ? 'default' : 'secondary'}>
                      {slot.is_available ? 'Available' : 'Unavailable'}
                    </Badge>
                    <button
                      type="button"
                      onClick={() => handleDeleteSlot(slot.id)}
                      aria-label="Delete availability slot"
                      className="p-1.5 text-gray-400 hover:text-red-600 rounded"
                    >
                      <TrashIcon className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* Assigned Course Schedule Calendar */}
      <Card>
        <CardHeader>
          <CardTitle>My Assigned Course Schedule</CardTitle>
          <CardDescription>
            Automatically generated and assigned sessions across Day, Week, Month, and Year views.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <MasterCalendarView schedules={assignedSchedules} showTeacherFilter={false} />
        </CardContent>
      </Card>
    </div>
  )
}

export default TeacherAvailabilityCalendar
