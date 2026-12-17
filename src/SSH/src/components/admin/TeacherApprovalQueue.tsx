import React, { useCallback, useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import {
  CheckCircleIcon,
  XCircleIcon,
  ShieldCheckIcon,
  ClockIcon,
  DocumentTextIcon,
  MagnifyingGlassIcon,
  ClipboardDocumentCheckIcon,
} from '@heroicons/react/24/outline'
import { Button } from '../ui/Button'
import { Badge } from '../ui/Badge'
import { useSupabaseAuth } from '../../contexts/AuthContextTypes'
import { useWebsiteAuth } from '../../contexts/WebsiteAuthContext'
import {
  approveTeacherAccount,
  getTeacherOnboardingQueue,
  rejectTeacherAccount,
  type TeacherOnboardingRecord,
  type TeacherOnboardingStage,
} from '../../lib/api/teacherOnboarding'
import {
  getComplianceSubmissions,
  reviewComplianceSubmission,
} from '../../lib/api/compliance'
import type { ComplianceSubmission } from '../../types/compliance'

const STAGE_BADGE: Record<TeacherOnboardingStage, { label: string; className: string }> = {
  registered: { label: 'Registered', className: 'bg-gray-100 text-gray-800' },
  nda_pending: { label: 'NDA Pending', className: 'bg-amber-100 text-amber-800' },
  nda_signed: { label: 'Pending Admin Approval', className: 'bg-blue-100 text-blue-800' },
  admin_review: { label: 'Under Review', className: 'bg-indigo-100 text-indigo-800' },
  approved: { label: 'Approved & Active', className: 'bg-emerald-100 text-emerald-800' },
  rejected: { label: 'Rejected', className: 'bg-red-100 text-red-800' },
}

const COMPLIANCE_BADGE: Record<string, string> = {
  submitted: 'bg-amber-100 text-amber-800 border-amber-200',
  approved: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  rejected: 'bg-red-100 text-red-800 border-red-200',
}

type QueueFilter =
  | 'action_required'
  | 'awaiting_approval'
  | 'nda_pending'
  | 'compliance_pending'
  | 'approved'
  | 'all'

export const TeacherApprovalQueue: React.FC<{ onChanged?: () => void }> = ({ onChanged }) => {
  const { user: authUser } = useSupabaseAuth()
  const { user: websiteUser } = useWebsiteAuth()
  const adminUserId = authUser?.id || websiteUser?.id || ''

  const [records, setRecords] = useState<TeacherOnboardingRecord[]>([])
  const [complianceSubs, setComplianceSubs] = useState<ComplianceSubmission[]>([])
  const [loading, setLoading] = useState(true)
  const [stageFilter, setStageFilter] = useState<QueueFilter>('action_required')
  const [search, setSearch] = useState('')
  const [processingId, setProcessingId] = useState<string | null>(null)
  const [rejectTarget, setRejectTarget] = useState<TeacherOnboardingRecord | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [rejectComplianceTarget, setRejectComplianceTarget] =
    useState<ComplianceSubmission | null>(null)
  const [complianceRejectReason, setComplianceRejectReason] = useState('')

  const loadQueue = async () => {
    setLoading(true)
    try {
      const [data, subs] = await Promise.all([
        getTeacherOnboardingQueue(),
        getComplianceSubmissions({}).catch(() => [] as ComplianceSubmission[]),
      ])
      const teacherIds = new Set(data.map((t) => t.id))
      setRecords(data)
      setComplianceSubs(subs.filter((s) => teacherIds.has(s.user_id)))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load teacher approval hub')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadQueue()
  }, [])

  const complianceMap = useMemo(() => {
    const map = new Map<string, ComplianceSubmission[]>()
    for (const sub of complianceSubs) {
      const list = map.get(sub.user_id) || []
      list.push(sub)
      map.set(sub.user_id, list)
    }
    return map
  }, [complianceSubs])

  const hasPendingNdaOrTask = useCallback(
    (r: TeacherOnboardingRecord) =>
      ['registered', 'nda_pending'].includes(r.onboarding_stage) ||
      r.pendingAssignments.some((a) => a.status === 'pending'),
    [],
  )

  const hasPendingCompliance = useCallback(
    (r: TeacherOnboardingRecord) =>
      (complianceMap.get(r.id) || []).some((s) => s.status === 'submitted'),
    [complianceMap],
  )

  const needsAnyAction = useCallback(
    (r: TeacherOnboardingRecord) =>
      ['nda_signed', 'admin_review', 'registered', 'nda_pending'].includes(r.onboarding_stage) ||
      r.pendingAssignments.some((a) => a.status === 'pending') ||
      hasPendingCompliance(r),
    [hasPendingCompliance],
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return records.filter((r) => {
      if (stageFilter === 'action_required' && !needsAnyAction(r)) {
        return false
      }
      if (
        stageFilter === 'awaiting_approval' &&
        !['nda_signed', 'admin_review'].includes(r.onboarding_stage)
      ) {
        return false
      }
      if (stageFilter === 'nda_pending' && !hasPendingNdaOrTask(r)) {
        return false
      }
      if (stageFilter === 'compliance_pending' && !hasPendingCompliance(r)) {
        return false
      }
      if (stageFilter === 'approved' && r.onboarding_stage !== 'approved') {
        return false
      }
      if (!q) return true
      return (
        r.full_name.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        (r.teacher_code || '').toLowerCase().includes(q)
      )
    })
  }, [records, stageFilter, search, hasPendingCompliance, hasPendingNdaOrTask, needsAnyAction])

  const counts = useMemo(() => {
    return {
      awaiting: records.filter((r) =>
        ['nda_signed', 'admin_review'].includes(r.onboarding_stage),
      ).length,
      ndaPending: records.filter((r) => hasPendingNdaOrTask(r)).length,
      compliancePending: records.filter((r) => hasPendingCompliance(r)).length,
      approved: records.filter((r) => r.onboarding_stage === 'approved').length,
    }
  }, [records, hasPendingCompliance, hasPendingNdaOrTask])

  const handleApprove = async (teacher: TeacherOnboardingRecord) => {
    if (!adminUserId) {
      toast.error('Admin session required to approve teachers')
      return
    }
    setProcessingId(teacher.id)
    try {
      const res = await approveTeacherAccount(teacher.id, adminUserId)
      toast.success(
        `Approved ${teacher.full_name} (${res.teacher_code})${res.emailSent ? ' — welcome email dispatched' : ''}`,
      )
      await loadQueue()
      onChanged?.()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Approval failed')
    } finally {
      setProcessingId(null)
    }
  }

  const handleRejectConfirm = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!rejectTarget || !adminUserId) return
    setProcessingId(rejectTarget.id)
    try {
      await rejectTeacherAccount(rejectTarget.id, adminUserId, rejectReason)
      toast.success(`Teacher application rejected for ${rejectTarget.full_name}`)
      setRejectTarget(null)
      setRejectReason('')
      await loadQueue()
      onChanged?.()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Rejection failed')
    } finally {
      setProcessingId(null)
    }
  }

  const handleApproveCompliance = async (sub: ComplianceSubmission) => {
    setProcessingId(sub.id)
    try {
      await reviewComplianceSubmission(sub.id, adminUserId || null, {
        submission_id: sub.id,
        action: 'approve',
      })
      toast.success(
        `Approved compliance item "${sub.compliance_item?.title || 'Submission'}"`,
      )
      await loadQueue()
      onChanged?.()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to approve compliance submission')
    } finally {
      setProcessingId(null)
    }
  }

  const handleRejectComplianceConfirm = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!rejectComplianceTarget || !complianceRejectReason.trim()) return
    setProcessingId(rejectComplianceTarget.id)
    try {
      await reviewComplianceSubmission(rejectComplianceTarget.id, adminUserId || null, {
        submission_id: rejectComplianceTarget.id,
        action: 'reject',
        rejection_reason: complianceRejectReason.trim(),
      })
      toast.success(
        `Returned compliance item "${rejectComplianceTarget.compliance_item?.title || 'Submission'}"`,
      )
      setRejectComplianceTarget(null)
      setComplianceRejectReason('')
      await loadQueue()
      onChanged?.()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to reject compliance submission')
    } finally {
      setProcessingId(null)
    }
  }

  return (
    <div className="space-y-4">
      <div className="bg-orange-50/70 border border-orange-200 rounded-xl px-4 py-3 text-xs text-orange-900 flex flex-wrap items-center justify-between gap-2">
        <span>
          <strong>Unified Teacher Approval Hub:</strong> Review account verification, signed NDAs &amp;
          assigned legal agreements, and teacher compliance submissions together per teacher.
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setStageFilter('awaiting_approval')}
          className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
            stageFilter === 'awaiting_approval'
              ? 'bg-blue-50 border-blue-400 shadow-sm'
              : 'bg-white border-gray-200 hover:bg-gray-50'
          }`}
        >
          <div className="text-xs font-semibold text-blue-700 uppercase">Awaiting Account Approval</div>
          <div className="text-2xl font-bold text-gray-900 mt-1">{counts.awaiting}</div>
          <div className="text-xs text-gray-500">NDA electronically signed</div>
        </button>
        <button
          type="button"
          onClick={() => setStageFilter('nda_pending')}
          className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
            stageFilter === 'nda_pending'
              ? 'bg-amber-50 border-amber-400 shadow-sm'
              : 'bg-white border-gray-200 hover:bg-gray-50'
          }`}
        >
          <div className="text-xs font-semibold text-amber-700 uppercase">NDA &amp; Docs Pending</div>
          <div className="text-2xl font-bold text-gray-900 mt-1">{counts.ndaPending}</div>
          <div className="text-xs text-gray-500">Awaiting teacher signature</div>
        </button>
        <button
          type="button"
          onClick={() => setStageFilter('compliance_pending')}
          className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
            stageFilter === 'compliance_pending'
              ? 'bg-purple-50 border-purple-400 shadow-sm'
              : 'bg-white border-gray-200 hover:bg-gray-50'
          }`}
        >
          <div className="text-xs font-semibold text-purple-700 uppercase">
            Compliance Review
          </div>
          <div className="text-2xl font-bold text-gray-900 mt-1">{counts.compliancePending}</div>
          <div className="text-xs text-gray-500">Teachers with submitted items</div>
        </button>
        <button
          type="button"
          onClick={() => setStageFilter('approved')}
          className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
            stageFilter === 'approved'
              ? 'bg-emerald-50 border-emerald-400 shadow-sm'
              : 'bg-white border-gray-200 hover:bg-gray-50'
          }`}
        >
          <div className="text-xs font-semibold text-emerald-700 uppercase">Approved &amp; Active</div>
          <div className="text-2xl font-bold text-gray-900 mt-1">{counts.approved}</div>
          <div className="text-xs text-gray-500">Eligible for course assignment</div>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-white p-3 rounded-xl border border-gray-200">
        <div className="relative w-full sm:w-80">
          <MagnifyingGlassIcon className="h-4 w-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search teacher name, email, code..."
            className="w-full pl-9 pr-3 py-1.5 text-sm border border-gray-300 rounded-lg"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              'action_required',
              'awaiting_approval',
              'nda_pending',
              'compliance_pending',
              'approved',
              'all',
            ] as const
          ).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStageFilter(tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                stageFilter === tab
                  ? 'bg-orange-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {tab === 'action_required'
                ? 'All Pending Actions'
                : tab === 'awaiting_approval'
                  ? 'Ready to Approve'
                  : tab === 'nda_pending'
                    ? 'NDA Pending'
                    : tab === 'compliance_pending'
                      ? 'Compliance Pending'
                      : tab === 'approved'
                        ? 'Approved'
                        : 'All Teachers'}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="p-8 text-center text-sm text-gray-500 bg-white rounded-xl border">
          Loading unified teacher approval hub...
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-8 text-center text-sm text-gray-500 bg-white rounded-xl border">
          No teachers match the selected approval filter.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((teacher) => {
            const badge = STAGE_BADGE[teacher.onboarding_stage] || STAGE_BADGE.nda_pending
            const latestSig = teacher.signatures[0]
            const teacherCompliance = complianceMap.get(teacher.id) || []
            const submittedComplianceCount = teacherCompliance.filter(
              (c) => c.status === 'submitted',
            ).length

            return (
              <div
                key={teacher.id}
                className="bg-white rounded-xl border border-gray-200 p-4 space-y-3"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-semibold text-gray-900">{teacher.full_name}</h3>
                      <Badge className={badge.className}>{badge.label}</Badge>
                      {teacher.teacher_code && (
                        <span className="text-xs font-mono bg-gray-100 text-gray-700 px-2 py-0.5 rounded">
                          {teacher.teacher_code}
                        </span>
                      )}
                      {submittedComplianceCount > 0 && (
                        <Badge className="bg-purple-100 text-purple-800">
                          {submittedComplianceCount} Compliance to Review
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-gray-600">{teacher.email}</p>

                    {latestSig ? (
                      <div className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5 w-fit">
                        <ShieldCheckIcon className="h-4 w-4 shrink-0" />
                        <span>
                          Signed "{latestSig.document_title}" as{' '}
                          <strong>{latestSig.legal_name}</strong> on{' '}
                          {new Date(latestSig.signed_at).toLocaleString()}
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 text-xs text-amber-700">
                        <ClockIcon className="h-4 w-4" />
                        <span>Mandatory NDA electronic signature not yet received</span>
                      </div>
                    )}

                    {teacher.pendingAssignments.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {teacher.pendingAssignments.map((a, idx) => (
                          <span
                            key={a.assignment_id || a.generated_document_id || idx}
                            className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded ${
                              a.status === 'pending'
                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                : 'bg-gray-100 text-gray-700'
                            }`}
                          >
                            <DocumentTextIcon className="h-3 w-3" />
                            {a.title} ({a.status})
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {teacher.onboarding_stage !== 'approved' && (
                      <Button
                        size="sm"
                        disabled={processingId === teacher.id}
                        onClick={() => handleApprove(teacher)}
                        className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                      >
                        <CheckCircleIcon className="h-4 w-4" />
                        {processingId === teacher.id ? 'Approving...' : 'Approve Teacher Account'}
                      </Button>
                    )}
                    {teacher.onboarding_stage !== 'rejected' &&
                      teacher.onboarding_stage !== 'approved' && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={processingId === teacher.id}
                          onClick={() => {
                            setRejectTarget(teacher)
                            setRejectReason('')
                          }}
                          className="inline-flex items-center gap-1 text-red-600 border-red-200 hover:bg-red-50"
                        >
                          <XCircleIcon className="h-4 w-4" />
                          Reject Account
                        </Button>
                      )}
                  </div>
                </div>

                {teacherCompliance.length > 0 && (
                  <div className="pt-2 border-t border-gray-100 space-y-1.5">
                    <div className="text-xs font-semibold text-gray-700 flex items-center gap-1.5">
                      <ClipboardDocumentCheckIcon className="h-4 w-4 text-purple-600" />
                      Teacher Compliance Checklist Submissions ({teacherCompliance.length})
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {teacherCompliance.map((sub) => (
                        <div
                          key={sub.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-gray-200 bg-gray-50/70 px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-gray-900 truncate">
                              {sub.compliance_item?.title || 'Compliance Item'}
                            </div>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span
                                className={`px-1.5 py-0.5 text-[10px] font-semibold rounded border ${
                                  COMPLIANCE_BADGE[sub.status] || 'bg-gray-100 text-gray-700'
                                }`}
                              >
                                {sub.status}
                              </span>
                              {sub.submitted_at && (
                                <span className="text-[11px] text-gray-500">
                                  {new Date(sub.submitted_at).toLocaleDateString()}
                                </span>
                              )}
                            </div>
                          </div>

                          {sub.status === 'submitted' && (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <Button
                                size="sm"
                                disabled={processingId === sub.id}
                                onClick={() => handleApproveCompliance(sub)}
                                className="h-7 px-2.5 text-[11px] bg-emerald-600 hover:bg-emerald-700 text-white"
                              >
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={processingId === sub.id}
                                onClick={() => {
                                  setRejectComplianceTarget(sub)
                                  setComplianceRejectReason('')
                                }}
                                className="h-7 px-2.5 text-[11px] text-red-600 border-red-200 hover:bg-red-50"
                              >
                                Reject
                              </Button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {rejectTarget && (
        <div className="fixed inset-0 z-[160] bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleRejectConfirm}
            className="bg-white rounded-xl max-w-md w-full p-5 space-y-4 shadow-xl"
          >
            <h3 className="font-bold text-gray-900">Reject Teacher Onboarding</h3>
            <p className="text-xs text-gray-600">
              Provide a reason for rejecting <strong>{rejectTarget.full_name}</strong>:
            </p>
            <textarea
              required
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g., Incomplete credentials or unsigned safeguarding disclosure"
              className="w-full border border-gray-300 rounded-lg p-2.5 text-sm"
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setRejectTarget(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={processingId === rejectTarget.id}
                className="bg-red-600 hover:bg-red-700 text-white"
              >
                Confirm Rejection
              </Button>
            </div>
          </form>
        </div>
      )}

      {rejectComplianceTarget && (
        <div className="fixed inset-0 z-[160] bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleRejectComplianceConfirm}
            className="bg-white rounded-xl max-w-md w-full p-5 space-y-4 shadow-xl"
          >
            <h3 className="font-bold text-gray-900">Reject Compliance Submission</h3>
            <p className="text-xs text-gray-600">
              Provide feedback for{' '}
              <strong>{rejectComplianceTarget.compliance_item?.title || 'Submission'}</strong>:
            </p>
            <textarea
              required
              rows={3}
              value={complianceRejectReason}
              onChange={(e) => setComplianceRejectReason(e.target.value)}
              placeholder="Explain what needs to be updated or resubmitted"
              className="w-full border border-gray-300 rounded-lg p-2.5 text-sm"
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setRejectComplianceTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={processingId === rejectComplianceTarget.id}
                className="bg-red-600 hover:bg-red-700 text-white"
              >
                Reject Submission
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export default TeacherApprovalQueue
