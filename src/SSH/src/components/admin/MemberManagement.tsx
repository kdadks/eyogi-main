import React, { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import {
  UserPlusIcon,
  MagnifyingGlassIcon,
  PencilSquareIcon,
  TrashIcon,
  XMarkIcon,
  IdentificationIcon,
  BanknotesIcon,
} from '@heroicons/react/24/outline'
import { Button } from '../ui/Button'
import { Badge } from '../ui/Badge'
import {
  createMember,
  deleteMember,
  generateNextMemberNumber,
  getMembers,
  updateMember,
  type MemberInput,
} from '../../lib/api/members'
import type { Member, MemberStatus, PaymentFrequency } from '../../types/finance'

const EMPTY_FORM: MemberInput = {
  full_name: '',
  email: '',
  phone: '',
  address: '',
  membership_start_date: new Date().toISOString().slice(0, 10),
  payment_amount: 25,
  payment_frequency: 'Monthly',
  status: 'Active',
  notes: '',
}

const MemberManagement: React.FC = () => {
  const [members, setMembers] = useState<Member[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [frequencyFilter, setFrequencyFilter] = useState<'all' | PaymentFrequency>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | MemberStatus>('all')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingMember, setEditingMember] = useState<Member | null>(null)
  const [form, setForm] = useState<MemberInput>(EMPTY_FORM)
  const [previewMemberNumber, setPreviewMemberNumber] = useState('')
  const [saving, setSaving] = useState(false)

  const loadMembers = async () => {
    setLoading(true)
    try {
      const data = await getMembers()
      setMembers(data)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load members')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadMembers()
  }, [])

  useEffect(() => {
    if (!modalOpen || editingMember) return
    let active = true
    generateNextMemberNumber(form.membership_start_date)
      .then((num) => {
        if (active) setPreviewMemberNumber(num)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [modalOpen, editingMember, form.membership_start_date])

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase()
    return members.filter((m) => {
      if (frequencyFilter !== 'all' && m.payment_frequency !== frequencyFilter) return false
      if (statusFilter !== 'all' && m.status !== statusFilter) return false
      if (!q) return true
      return (
        m.member_number.toLowerCase().includes(q) ||
        m.full_name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        (m.phone || '').toLowerCase().includes(q)
      )
    })
  }, [members, search, frequencyFilter, statusFilter])

  const kpis = useMemo(() => {
    const active = members.filter((m) => m.status === 'Active')
    const monthlyTotal = active
      .filter((m) => m.payment_frequency === 'Monthly')
      .reduce((sum, m) => sum + m.payment_amount, 0)
    const annualTotal = active
      .filter((m) => m.payment_frequency === 'Annually')
      .reduce((sum, m) => sum + m.payment_amount, 0)
    return {
      total: members.length,
      activeCount: active.length,
      monthlyRecurring: monthlyTotal,
      annualizedValue: monthlyTotal * 12 + annualTotal,
    }
  }, [members])

  const openCreateModal = () => {
    setEditingMember(null)
    setForm({
      ...EMPTY_FORM,
      membership_start_date: new Date().toISOString().slice(0, 10),
    })
    setModalOpen(true)
  }

  const openEditModal = (member: Member) => {
    setEditingMember(member)
    setForm({
      member_number: member.member_number,
      full_name: member.full_name,
      email: member.email,
      phone: member.phone || '',
      address: member.address || '',
      membership_start_date: member.membership_start_date,
      payment_amount: member.payment_amount,
      payment_frequency: member.payment_frequency,
      status: member.status,
      notes: member.notes || '',
    })
    setModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.full_name.trim() || !form.email.trim()) {
      toast.error('Full Name and Email are required')
      return
    }
    setSaving(true)
    try {
      if (editingMember) {
        await updateMember(editingMember.id, form)
        toast.success('Member updated successfully')
      } else {
        await createMember({ ...form, member_number: previewMemberNumber || undefined })
        toast.success('Member registered successfully')
      }
      setModalOpen(false)
      await loadMembers()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save member')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (member: Member) => {
    if (!window.confirm(`Delete member ${member.full_name} (${member.member_number})?`)) return
    try {
      await deleteMember(member.id)
      toast.success('Member deleted')
      await loadMembers()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete member')
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Member Management</h1>
          <p className="text-sm text-gray-600">
            Register and manage eYogi members with automated{' '}
            <code className="text-xs bg-orange-50 text-orange-700 px-1.5 py-0.5 rounded">
              EYGI/MEM/YYYY/MM/[Increment]
            </code>{' '}
            identifiers.
          </p>
        </div>
        <Button onClick={openCreateModal} className="inline-flex items-center gap-2">
          <UserPlusIcon className="h-4 w-4" />
          <span>Register Member</span>
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <p className="text-xs font-medium text-gray-500 uppercase">Total Members</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">{kpis.total}</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <p className="text-xs font-medium text-gray-500 uppercase">Active Members</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">{kpis.activeCount}</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <p className="text-xs font-medium text-gray-500 uppercase">Monthly Dues Run-Rate</p>
          <p className="text-2xl font-bold text-orange-600 mt-1">
            EUR {kpis.monthlyRecurring.toFixed(2)}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <p className="text-xs font-medium text-gray-500 uppercase">Annualized Membership Value</p>
          <p className="text-2xl font-bold text-indigo-600 mt-1">
            EUR {kpis.annualizedValue.toFixed(2)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="md:col-span-2 relative">
          <MagnifyingGlassIcon className="h-4 w-4 text-gray-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Member ID, name, email, or phone..."
            className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
        </div>
        <select
          aria-label="Filter by payment frequency"
          value={frequencyFilter}
          onChange={(e) => setFrequencyFilter(e.target.value as 'all' | PaymentFrequency)}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
        >
          <option value="all">All Frequencies</option>
          <option value="Monthly">Monthly</option>
          <option value="Annually">Annually</option>
        </select>
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | MemberStatus)}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
        >
          <option value="all">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Paused">Paused</option>
          <option value="Cancelled">Cancelled</option>
        </select>
      </div>

      {/* Directory Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-gray-500">Loading member directory...</div>
        ) : filteredMembers.length === 0 ? (
          <div className="p-10 text-center text-sm text-gray-500">
            No members found. Click &ldquo;Register Member&rdquo; to add the first member.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold text-gray-600">Member ID</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-600">Full Name</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-600">Contact Details</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-600">Start Date</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-600">Contribution</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-600">Status</th>
                  <th className="px-4 py-3 text-right font-semibold text-gray-600">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredMembers.map((member) => (
                  <tr key={member.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-orange-700">
                      {member.member_number}
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-900">{member.full_name}</td>
                    <td className="px-4 py-3 text-xs text-gray-600 space-y-0.5">
                      <div>{member.email}</div>
                      {member.phone && <div>{member.phone}</div>}
                      {member.address && <div className="text-gray-400 truncate max-w-xs">{member.address}</div>}
                    </td>
                    <td className="px-4 py-3 text-gray-700">{member.membership_start_date}</td>
                    <td className="px-4 py-3 text-gray-900 font-medium">
                      EUR {member.payment_amount.toFixed(2)}{' '}
                      <span className="text-xs text-gray-500 font-normal">
                        / {member.payment_frequency}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          member.status === 'Active'
                            ? 'default'
                            : member.status === 'Paused'
                              ? 'secondary'
                              : 'outline'
                        }
                        className={
                          member.status === 'Active'
                            ? 'bg-emerald-100 text-emerald-800'
                            : member.status === 'Paused'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-gray-100 text-gray-600'
                        }
                      >
                        {member.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(member)}
                        className="p-1.5 text-gray-500 hover:text-orange-600 rounded"
                        title="Edit member"
                      >
                        <PencilSquareIcon className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(member)}
                        className="p-1.5 text-gray-500 hover:text-red-600 rounded"
                        title="Delete member"
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b">
              <div className="flex items-center gap-2">
                <IdentificationIcon className="h-5 w-5 text-orange-600" />
                <h2 className="text-lg font-bold text-gray-900">
                  {editingMember ? 'Edit Member' : 'Register New Member'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-gray-400 hover:text-gray-600"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div className="bg-orange-50 border border-orange-200 rounded-lg p-3 flex items-center justify-between">
                <span className="text-xs font-medium text-orange-900">Unique Member Identifier</span>
                <span className="font-mono text-sm font-bold text-orange-700">
                  {editingMember ? editingMember.member_number : previewMemberNumber || 'Generating...'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Email *</label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Phone</label>
                  <input
                    type="text"
                    value={form.phone || ''}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-gray-700 mb-1">Address</label>
                  <input
                    type="text"
                    value={form.address || ''}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Membership Start Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.membership_start_date}
                    onChange={(e) => setForm({ ...form, membership_start_date: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as MemberStatus })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
                  >
                    <option value="Active">Active</option>
                    <option value="Paused">Paused</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Payment Amount (EUR) *
                  </label>
                  <div className="relative">
                    <BanknotesIcon className="h-4 w-4 text-gray-400 absolute left-3 top-2.5" />
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      value={form.payment_amount}
                      onChange={(e) =>
                        setForm({ ...form, payment_amount: parseFloat(e.target.value) || 0 })
                      }
                      className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Payment Frequency *
                  </label>
                  <select
                    value={form.payment_frequency}
                    onChange={(e) =>
                      setForm({ ...form, payment_frequency: e.target.value as PaymentFrequency })
                    }
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
                  >
                    <option value="Monthly">Monthly</option>
                    <option value="Annually">Annually</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-gray-700 mb-1">Notes</label>
                  <textarea
                    rows={2}
                    value={form.notes || ''}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t">
                <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Saving...' : editingMember ? 'Save Changes' : 'Register Member'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default MemberManagement
