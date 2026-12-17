import React, { useState, useEffect, useRef } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeftIcon,
  EnvelopeIcon,
  PhoneIcon,
  CalendarIcon,
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
  AcademicCapIcon,
  DocumentCheckIcon,
  TrashIcon,
} from '@heroicons/react/24/outline'
import { getUserProfile, updateUserProfile } from '../../lib/api/users'
import { getComplianceStats, getUserComplianceStatus } from '../../lib/api/compliance'
import { getTeacherCourseAssignments } from '../../lib/api/courseAssignments'
import {
  getTeacherSignedDocumentsForAdmin,
  type SignedTeacherDocumentDetail,
} from '../../lib/api/teacherOnboarding'
import { downloadBrandedDocumentPDF } from '../../lib/pdf/legalDocumentGenerator'
import { uploadFilesToUploadThing, deleteFromUploadThing } from '../../lib/storage-client'
import { deleteMediaFile } from '../../lib/api/media'
import type { Database } from '../../types/database'
import { sanitizeHtml } from '../../utils/sanitize'
import type { Course, CourseAssignment } from '../../types'
import type { ComplianceStats, ComplianceChecklistItem } from '../../types/compliance'
import { Card, CardContent, CardHeader } from '../ui/Card'
import { Badge } from '../ui/Badge'
import MediaSelector from '../MediaSelector'
import type { MediaFile } from '../../lib/api/media'
import toast from 'react-hot-toast'

type Profile = Database['public']['Tables']['profiles']['Row']

export default function TeacherDetailView() {
  const { teacherId } = useParams<{ teacherId: string }>()
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [teacher, setTeacher] = useState<Partial<Profile> | null>(null)
  const [complianceStats, setComplianceStats] = useState<ComplianceStats | null>(null)
  const [complianceItems, setComplianceItems] = useState<ComplianceChecklistItem[]>([])
  const [assignedCourses, setAssignedCourses] = useState<Course[]>([])
  const [signedDocuments, setSignedDocuments] = useState<SignedTeacherDocumentDetail[]>([])
  const [previewSignedDoc, setPreviewSignedDoc] = useState<SignedTeacherDocumentDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [showMediaSelector, setShowMediaSelector] = useState(false)

  useEffect(() => {
    if (teacherId) {
      loadTeacherDetails()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teacherId])

  const loadTeacherDetails = async () => {
    if (!teacherId) return

    try {
      setLoading(true)

      // Get teacher data and their assignments using profile id
      const teacherData = await getUserProfile(teacherId)

      // Then fetch other data in parallel
      const [stats, items, assignments, signedDocs] = await Promise.all([
        getComplianceStats(teacherId, 'teacher'),
        getUserComplianceStatus(teacherId, 'teacher'),
        getTeacherCourseAssignments(teacherId), // teacherId is profiles.id (UUID)
        getTeacherSignedDocumentsForAdmin(teacherId).catch(() => []),
      ])

      // Extract courses from assignments
      const courses = assignments
        .map((assignment) => (assignment as CourseAssignment & { courses?: Course }).courses)
        .filter(Boolean) as Course[]

      setTeacher(teacherData)
      setComplianceStats(stats)
      setComplianceItems(items)
      setAssignedCourses(courses)
      setSignedDocuments(signedDocs)
    } catch (error) {
      console.error('Error loading teacher details:', error)
      toast.error('Failed to load teacher details')
    } finally {
      setLoading(false)
    }
  }

  const handleAvatarClick = () => {
    console.log('Avatar clicked, opening media selector')
    setShowMediaSelector(true)
  }

  const handleMediaSelect = async (selectedMedia: any[]) => {
    console.log('Media selected:', selectedMedia)

    // Close modal immediately to prevent flickering
    setShowMediaSelector(false)

    if (!selectedMedia || selectedMedia.length === 0) {
      console.log('No media selected, ignoring')
      return
    }

    if (!teacherId) {
      console.log('No teacher ID')
      return
    }

    try {
      setUploadingPhoto(true)
      const publicUrl = selectedMedia[0].file_url

      if (!publicUrl) {
        throw new Error('No URL found in selected media')
      }

      console.log('Updating teacher avatar to:', publicUrl)

      // Update profile with new avatar URL
      await updateUserProfile(teacherId, { avatar_url: publicUrl })

      // Update local state
      setTeacher((prev) => (prev ? { ...prev, avatar_url: publicUrl } : null))

      toast.success('Photo updated successfully!')
    } catch (error) {
      console.error('Error updating photo:', error)
      toast.error(error instanceof Error ? error.message : 'Failed to update photo')
    } finally {
      setUploadingPhoto(false)
    }
  }

  const handlePhotoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file || !teacherId) return

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file')
      return
    }

    // Validate file size (max 2MB)
    const maxSize = 2 * 1024 * 1024 // 2MB in bytes
    if (file.size > maxSize) {
      toast.error('Image size must be less than 2MB')
      return
    }

    try {
      setUploadingPhoto(true)

      // Upload to Supabase storage using the same method as Media Management
      const uploadResults = await uploadFilesToUploadThing([file])

      if (!uploadResults || uploadResults.length === 0) {
        throw new Error('Upload failed - no results returned')
      }

      const uploadResult = uploadResults[0]

      // Get the file URL
      const publicUrl = uploadResult.url

      if (!publicUrl) {
        throw new Error('Upload failed - no URL returned')
      }

      // Update profile with new avatar URL
      await updateUserProfile(teacherId, { avatar_url: publicUrl })

      // Update local state
      setTeacher((prev) => (prev ? { ...prev, avatar_url: publicUrl } : null))

      toast.success('Photo uploaded successfully!')

      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    } catch (error) {
      console.error('Error uploading photo:', error)
      toast.error(error instanceof Error ? error.message : 'Failed to upload photo')
    } finally {
      setUploadingPhoto(false)
    }
  }

  const handleRemovePhoto = async () => {
    if (!teacherId || !teacher?.avatar_url) return

    try {
      setUploadingPhoto(true)

      const avatarUrl = teacher.avatar_url

      // First, find the media file record by URL
      const { data: mediaFiles } = await import('../../lib/supabase').then((mod) =>
        mod.supabaseAdmin.from('media_files').select('id').eq('file_url', avatarUrl).single(),
      )

      // Delete from media_files table if found
      if (mediaFiles?.id) {
        await deleteMediaFile(mediaFiles.id)
      } else {
        // If not in media_files table, just delete from Supabase storage
        await deleteFromUploadThing(avatarUrl)
      }

      // Remove avatar URL from profile
      await updateUserProfile(teacherId, { avatar_url: null })

      // Update local state
      setTeacher((prev) => (prev ? { ...prev, avatar_url: null } : null))

      toast.success('Photo removed successfully!')
    } catch (error) {
      console.error('Error removing photo:', error)
      toast.error('Failed to remove photo')
    } finally {
      setUploadingPhoto(false)
    }
  }

  const getComplianceStatus = (stats: ComplianceStats) => {
    if (stats.total_items === 0) {
      return { label: 'Not Started', color: 'bg-gray-100 text-gray-800', icon: ClockIcon }
    }
    const percentage = (stats.completed_items / stats.total_items) * 100
    if (percentage === 100) {
      return { label: 'Done', color: 'bg-green-100 text-green-800', icon: CheckCircleIcon }
    }
    if (percentage > 0) {
      return {
        label: `${Math.round(percentage)}% Complete`,
        color: 'bg-yellow-100 text-yellow-800',
        icon: ClockIcon,
      }
    }
    return { label: 'Pending', color: 'bg-red-100 text-red-800', icon: XCircleIcon }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500"></div>
      </div>
    )
  }

  if (!teacher) {
    return (
      <div className="text-center py-12">
        <h3 className="mt-2 text-sm font-medium text-gray-900">Teacher not found</h3>
        <div className="mt-6">
          <Link to="/admin/teachers" className="text-orange-600 hover:text-orange-900">
            ← Back to Teachers
          </Link>
        </div>
      </div>
    )
  }

  const complianceStatus = complianceStats ? getComplianceStatus(complianceStats) : null
  const StatusIcon = complianceStatus?.icon

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate('/admin/teachers')}
          className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          Back to Teachers
        </button>
      </div>

      {/* Teacher Profile Card */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-start gap-6">
            <div className="relative group">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
              />
              <button
                onClick={handleAvatarClick}
                disabled={uploadingPhoto}
                className={`h-24 w-24 rounded-full overflow-hidden relative cursor-pointer border-2 border-gray-200 hover:border-gray-300 transition-colors flex items-center justify-center ${
                  !teacher.avatar_url ? 'bg-gradient-to-r from-orange-400 to-red-400' : 'bg-white'
                }`}
                title="Click to select photo from media library"
              >
                {teacher.avatar_url ? (
                  <img
                    src={teacher.avatar_url}
                    alt={teacher.full_name || 'Teacher'}
                    className="w-full h-full object-cover"
                    crossOrigin="anonymous"
                    onError={(e) => {
                      console.error('Image failed to load:', teacher.avatar_url, e)
                    }}
                  />
                ) : (
                  <span className="text-white text-3xl font-semibold">
                    {teacher.full_name?.[0]?.toUpperCase() || 'T'}
                  </span>
                )}
              </button>
              {teacher.avatar_url && !uploadingPhoto && (
                <button
                  onClick={handleRemovePhoto}
                  className="absolute -bottom-1 -right-1 bg-red-500 hover:bg-red-600 text-white rounded-full p-1.5 shadow-lg transition-colors"
                  title="Remove photo"
                >
                  <TrashIcon className="h-3 w-3" />
                </button>
              )}
            </div>
            <div className="flex-1">
              <div className="flex items-start justify-between">
                <div>
                  <h1 className="text-2xl font-bold text-gray-900">{teacher.full_name}</h1>
                </div>
                {complianceStatus && StatusIcon && (
                  <Badge className={complianceStatus.color}>
                    <StatusIcon className="h-4 w-4 mr-1 inline" />
                    {complianceStatus.label}
                  </Badge>
                )}
              </div>

              {/* Contact & Basic Info */}
              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="flex items-center gap-2 text-gray-600">
                  <EnvelopeIcon className="h-4 w-4 flex-shrink-0" />
                  <span className="text-sm">{teacher.email}</span>
                </div>
                {teacher.phone && (
                  <div className="flex items-center gap-2 text-gray-600">
                    <PhoneIcon className="h-4 w-4 flex-shrink-0" />
                    <span className="text-sm">{teacher.phone}</span>
                  </div>
                )}
                <div className="flex items-center gap-2 text-gray-600">
                  <CalendarIcon className="h-4 w-4 flex-shrink-0" />
                  <span className="text-sm">
                    Joined{' '}
                    {teacher.created_at
                      ? new Date(teacher.created_at).toLocaleDateString('en-US', {
                          month: '2-digit',
                          day: '2-digit',
                          year: 'numeric',
                        })
                      : 'N/A'}
                  </span>
                </div>
              </div>

              {/* Additional Personal Details */}
              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {teacher.teacher_code && (
                  <div>
                    <label className="text-xs font-medium text-gray-500">Teacher Code</label>
                    <p className="mt-1 text-sm font-mono text-gray-900">{teacher.teacher_code}</p>
                  </div>
                )}
                {teacher.date_of_birth && (
                  <div>
                    <label className="text-xs font-medium text-gray-500">Date of Birth</label>
                    <p className="mt-1 text-sm text-gray-900">
                      {new Date(teacher.date_of_birth).toLocaleDateString('en-US', {
                        month: '2-digit',
                        day: '2-digit',
                        year: 'numeric',
                      })}
                    </p>
                  </div>
                )}
                {teacher.student_id && (
                  <div>
                    <label className="text-xs font-medium text-gray-500">ID</label>
                    <p className="mt-1 text-sm text-gray-900">{teacher.student_id}</p>
                  </div>
                )}
                <div>
                  <label className="text-xs font-medium text-gray-500">Last Updated</label>
                  <p className="mt-1 text-sm text-gray-900">
                    {teacher.updated_at
                      ? new Date(teacher.updated_at).toLocaleDateString('en-US', {
                          month: '2-digit',
                          day: '2-digit',
                          year: 'numeric',
                        })
                      : 'Not available'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Compliance Checklist */}
        <Card>
          <CardHeader>
            <h2 className="text-xl font-semibold flex items-center gap-2">
              <DocumentCheckIcon className="h-6 w-6" />
              Compliance Checklist
            </h2>
          </CardHeader>
          <CardContent>
            {complianceStats && (
              <div className="mb-4 space-y-3">
                {/* Progress Bar */}
                <div className="p-4 bg-gray-50 rounded-lg">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-medium text-gray-700">Completion Status</span>
                    <span className="text-sm font-semibold text-gray-900">
                      {complianceStats.completed_items} of {complianceStats.total_items} approved
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-green-500 h-2 rounded-full transition-all"
                      style={{
                        width: `${complianceStats.completion_percentage}%`,
                      }}
                    ></div>
                  </div>
                </div>

                {/* Status Breakdown */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex items-center justify-between p-2 bg-green-50 rounded">
                    <span className="text-xs text-gray-600">Approved</span>
                    <span className="text-sm font-semibold text-green-700">
                      {complianceStats.completed_items}
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-2 bg-yellow-50 rounded">
                    <span className="text-xs text-gray-600">Pending/In Review</span>
                    <span className="text-sm font-semibold text-yellow-700">
                      {complianceStats.pending_items}
                    </span>
                  </div>
                  {complianceStats.overdue_items > 0 && (
                    <div className="flex items-center justify-between p-2 bg-red-50 rounded col-span-2">
                      <span className="text-xs text-gray-600">Overdue</span>
                      <span className="text-sm font-semibold text-red-700">
                        {complianceStats.overdue_items}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {complianceItems.length === 0 ? (
              <p className="text-gray-500 text-center py-8">No compliance items assigned</p>
            ) : (
              <div className="space-y-3">
                {complianceItems.map((item) => {
                  const isOverdue =
                    item.due_date &&
                    new Date(item.due_date) < new Date() &&
                    item.status !== 'approved'
                  const getStatusBadge = () => {
                    switch (item.status) {
                      case 'approved':
                        return <Badge className="bg-green-100 text-green-800">Approved</Badge>
                      case 'submitted':
                        return <Badge className="bg-blue-100 text-blue-800">In Review</Badge>
                      case 'rejected':
                        return <Badge className="bg-red-100 text-red-800">Rejected</Badge>
                      default:
                        return <Badge className="bg-gray-100 text-gray-800">Not Started</Badge>
                    }
                  }

                  return (
                    <div
                      key={item.id}
                      className={`flex items-center justify-between p-3 border rounded-lg ${
                        isOverdue ? 'border-red-300 bg-red-50' : 'border-gray-200'
                      }`}
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <h4 className="font-medium text-gray-900">{item.title}</h4>
                          {item.is_mandatory && (
                            <Badge className="bg-orange-100 text-orange-800 text-xs">
                              Required
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-gray-600 mt-1">{item.description}</p>
                        {item.due_date && (
                          <p
                            className={`text-xs mt-1 ${
                              isOverdue ? 'text-red-600 font-medium' : 'text-gray-500'
                            }`}
                          >
                            Due:{' '}
                            {new Date(item.due_date).toLocaleDateString('en-US', {
                              month: '2-digit',
                              day: '2-digit',
                              year: 'numeric',
                            })}
                            {isOverdue && ' (Overdue)'}
                          </p>
                        )}
                        {item.rejection_reason && (
                          <p className="text-xs text-red-600 mt-1">
                            Reason: {item.rejection_reason}
                          </p>
                        )}
                      </div>
                      <div className="ml-4">{getStatusBadge()}</div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Assigned Courses */}
        <Card>
          <CardHeader>
            <h2 className="text-base font-semibold flex items-center gap-2">
              <AcademicCapIcon className="h-5 w-5" />
              Assigned Courses ({assignedCourses.length})
            </h2>
          </CardHeader>
          <CardContent>
            {assignedCourses.length === 0 ? (
              <p className="text-gray-500 text-center py-4 text-sm">No courses assigned yet</p>
            ) : (
              <div className="space-y-3">
                {assignedCourses.map((course) => (
                  <div
                    key={course.id}
                    className="p-4 border border-gray-200 rounded-lg hover:border-orange-300 transition-colors"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h4 className="font-medium text-gray-900 text-sm">{course.title}</h4>
                        <div
                          className="text-sm text-gray-600 mt-1 line-clamp-2 prose prose-sm max-w-none"
                          dangerouslySetInnerHTML={{ __html: sanitizeHtml(course.description || '') }}
                        />
                        <div className="flex items-center gap-4 mt-2">
                          <Badge className="bg-blue-100 text-blue-800 text-xs">
                            {course.level}
                          </Badge>
                          <span className="text-xs text-gray-500">
                            {course.duration_weeks} weeks
                          </span>
                          <span className="text-xs text-gray-500">{course.course_number}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Signed Documents & Signature Verification */}
      <div id="signed-documents">
        <Card>
        <CardHeader>
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <DocumentCheckIcon className="h-6 w-6 text-emerald-600" />
            Signed Documents &amp; Signature Verification ({signedDocuments.length})
          </h2>
        </CardHeader>
        <CardContent>
          {signedDocuments.length === 0 ? (
            <p className="text-gray-500 text-center py-6 text-sm">
              No signed documents recorded for this teacher yet.
            </p>
          ) : (
            <div className="space-y-3">
              {signedDocuments.map((doc) => (
                <div
                  key={doc.id}
                  className="p-4 border border-gray-200 rounded-xl bg-gray-50/50 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-semibold text-gray-900 text-sm">{doc.title}</h4>
                      <Badge className="bg-emerald-100 text-emerald-800 text-xs">Signed</Badge>
                      {doc.reference_number && (
                        <span className="text-xs font-mono text-gray-600 bg-white border border-gray-200 px-2 py-0.5 rounded">
                          {doc.reference_number}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-600">
                      Signed by <strong>{doc.legal_name}</strong> on{' '}
                      {new Date(doc.signed_at).toLocaleString()}
                      {doc.org_signatory_name
                        ? ` • Org Signatory: ${doc.org_signatory_name} (${doc.org_signatory_role || 'President'})`
                        : ''}
                    </p>
                    {doc.party_signature_url && (
                      <div className="inline-flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 mt-1">
                        <span className="text-[11px] font-medium text-gray-500">
                          Teacher Signature:
                        </span>
                        <img
                          src={doc.party_signature_url}
                          alt={`${doc.legal_name} signature`}
                          className="h-8 max-w-[140px] object-contain"
                        />
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPreviewSignedDoc(doc)}
                      className="px-3 py-1.5 rounded-lg border border-gray-300 bg-white text-xs font-semibold text-gray-800 hover:bg-gray-50 cursor-pointer"
                    >
                      Verify / Preview Document
                    </button>
                    {doc.pdf_url ? (
                      <a
                        href={doc.pdf_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-orange-600 text-white text-xs font-semibold hover:bg-orange-700"
                      >
                        Open Signed PDF
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          downloadBrandedDocumentPDF({
                            referenceNumber: doc.reference_number || 'SIGNED-DOC',
                            title: doc.title,
                            documentTypeLabel: doc.title,
                            jurisdiction: 'Ireland',
                            effectiveDate: doc.signed_at.slice(0, 10),
                            partyName: doc.legal_name,
                            partyRole: 'teacher',
                            bodyText: doc.content || doc.title,
                            signedByName: doc.legal_name,
                            signedAt: doc.signed_at,
                            partySignatureUrl: doc.party_signature_url || undefined,
                            orgSignatoryName: doc.org_signatory_name || undefined,
                            orgSignatoryTitle: doc.org_signatory_role || 'President',
                            orgSignatureUrl: doc.org_signature_url || undefined,
                            orgSignedAt: doc.org_signed_at || undefined,
                          })
                        }
                        className="px-3 py-1.5 rounded-lg bg-orange-600 text-white text-xs font-semibold hover:bg-orange-700 cursor-pointer"
                      >
                        Download Verified PDF
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
      </div>

      {previewSignedDoc && (
        <div className="fixed inset-0 z-[160] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="bg-gradient-to-r from-emerald-700 to-teal-700 px-6 py-4 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base">{previewSignedDoc.title}</h3>
                <p className="text-xs text-emerald-100">
                  Signed by {previewSignedDoc.legal_name} on{' '}
                  {new Date(previewSignedDoc.signed_at).toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewSignedDoc(null)}
                className="text-xs bg-white/15 px-3 py-1 rounded-lg hover:bg-white/25 cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4">
              {previewSignedDoc.content && (
                <div className="whitespace-pre-wrap text-xs text-gray-800 leading-relaxed border rounded-lg p-4 bg-gray-50 max-h-72 overflow-y-auto">
                  {previewSignedDoc.content}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-gray-200">
                <div className="border rounded-lg p-3 bg-white space-y-1.5">
                  <div className="text-xs font-semibold text-gray-700">Teacher Signature</div>
                  {previewSignedDoc.party_signature_url ? (
                    <img
                      src={previewSignedDoc.party_signature_url}
                      alt="Teacher Signature"
                      className="h-14 object-contain border border-gray-100 rounded p-1 bg-white"
                    />
                  ) : (
                    <div className="text-xs italic text-gray-500">
                      Executed via typed electronic signature
                    </div>
                  )}
                  <div className="text-xs font-medium text-gray-900">
                    {previewSignedDoc.legal_name}
                  </div>
                  <div className="text-[11px] text-gray-500">
                    Signed: {new Date(previewSignedDoc.signed_at).toLocaleString()}
                  </div>
                </div>
                <div className="border rounded-lg p-3 bg-white space-y-1.5">
                  <div className="text-xs font-semibold text-gray-700">
                    Organization Signatory ({previewSignedDoc.org_signatory_role || 'President'})
                  </div>
                  {previewSignedDoc.org_signature_url ? (
                    <img
                      src={previewSignedDoc.org_signature_url}
                      alt="Organization Signature"
                      className="h-14 object-contain border border-gray-100 rounded p-1 bg-white"
                    />
                  ) : (
                    <div className="text-xs italic text-gray-500">
                      No countersignature image uploaded yet
                    </div>
                  )}
                  <div className="text-xs font-medium text-gray-900">
                    {previewSignedDoc.org_signatory_name ||
                      previewSignedDoc.org_signatory_role ||
                      'President'}
                  </div>
                  {previewSignedDoc.org_signed_at && (
                    <div className="text-[11px] text-gray-500">
                      Signed: {new Date(previewSignedDoc.org_signed_at).toLocaleString()}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Media Selector Modal */}
      {showMediaSelector && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-4xl w-full max-h-[80vh] flex flex-col">
            <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
              <h3 className="text-lg font-semibold">Select Teacher Photo</h3>
              <button
                onClick={() => setShowMediaSelector(false)}
                className="text-gray-500 hover:text-gray-700 font-bold text-2xl"
              >
                ×
              </button>
            </div>
            <div className="px-4 py-3 overflow-y-auto flex-1">
              <MediaSelector
                accept={['image/*']}
                maxSelection={1}
                showUpload={true}
                onSelect={handleMediaSelect}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
