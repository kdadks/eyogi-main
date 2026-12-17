import React, { useRef, useState } from 'react'
import toast from 'react-hot-toast'
import {
  DocumentTextIcon,
  ArrowDownTrayIcon,
  PencilSquareIcon,
  ArrowUpTrayIcon,
  EyeIcon,
  CheckBadgeIcon,
  ClockIcon,
} from '@heroicons/react/24/outline'
import { Button } from '../ui/Button'
import { Badge } from '../ui/Badge'
import {
  uploadSignedTeacherDocumentCopy,
  type TeacherDocumentTask,
} from '../../lib/api/teacherOnboarding'
import { getReceiptTemplates } from '../../lib/api/receipts'
import { downloadBrandedDocumentPDF } from '../../lib/pdf/legalDocumentGenerator'

interface TeacherDocumentsPanelProps {
  userId: string
  teacherName: string
  documents: TeacherDocumentTask[]
  onOpenSignModal: (doc: TeacherDocumentTask) => void
  onRefresh: () => Promise<void> | void
}

export const TeacherDocumentsPanel: React.FC<TeacherDocumentsPanelProps> = ({
  userId,
  teacherName,
  documents,
  onOpenSignModal,
  onRefresh,
}) => {
  const [reviewDoc, setReviewDoc] = useState<TeacherDocumentTask | null>(null)
  const [uploadingId, setUploadingId] = useState<string | null>(null)
  const [uploadTargetDoc, setUploadTargetDoc] = useState<TeacherDocumentTask | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const handleDownloadPdf = async (doc: TeacherDocumentTask) => {
    if (doc.pdf_signed_url) {
      window.open(doc.pdf_signed_url, '_blank', 'noopener,noreferrer')
      return
    }
    const templates = await getReceiptTemplates().catch(() => [])
    const matchedTemplate =
      (doc.branding_template_id && templates.find((t) => t.id === doc.branding_template_id)) ||
      templates.find((t) => t.is_active) ||
      templates[0] ||
      null

    await downloadBrandedDocumentPDF(
      {
        referenceNumber: doc.reference_number || 'TEACHER-AGREEMENT',
        title: doc.title,
        documentTypeLabel: doc.title,
        jurisdiction: 'Ireland',
        effectiveDate: doc.effective_date || new Date().toISOString().slice(0, 10),
        partyName: doc.party_name || teacherName,
        partyEmail: doc.party_email || undefined,
        partyRole: doc.party_role || 'teacher',
        bodyText: doc.content || doc.title,
        signedByName: doc.signed_by_name || undefined,
        signedAt: doc.signed_at || undefined,
        partySignatureUrl: doc.party_signature_url || undefined,
        orgSignatoryName: doc.org_signatory_name || undefined,
        orgSignatoryTitle: doc.org_signatory_role || 'President',
        orgSignatureUrl: doc.org_signature_url || undefined,
        orgSignedAt: doc.org_signed_at || undefined,
      },
      matchedTemplate,
    )
  }

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    const target = uploadTargetDoc
    e.target.value = ''
    if (!file || !target) return

    const key = target.generated_document_id || target.document_id || target.title
    setUploadingId(key)
    try {
      await uploadSignedTeacherDocumentCopy({
        userId,
        legalName: teacherName || target.party_name || 'Teacher',
        file,
        task: target,
      })
      toast.success(`Signed copy uploaded for "${target.title}"`)
      await onRefresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to upload signed copy')
    } finally {
      setUploadingId(null)
      setUploadTargetDoc(null)
    }
  }

  return (
    <div className="space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.png,.jpg,.jpeg"
        onChange={handleFileSelected}
        className="hidden"
      />

      <div className="bg-white rounded-xl border border-gray-200 p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900">
            My Agreements, NDAs &amp; Legal Documents
          </h2>
          <p className="text-xs sm:text-sm text-gray-600 mt-0.5">
            Review agreements issued by Administration, download official PDFs, sign electronically,
            or upload a signed copy.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <Badge className="bg-amber-100 text-amber-800">
            Pending: {documents.filter((d) => d.status !== 'signed').length}
          </Badge>
          <Badge className="bg-emerald-100 text-emerald-800">
            Signed: {documents.filter((d) => d.status === 'signed').length}
          </Badge>
        </div>
      </div>

      {documents.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-10 text-center text-sm text-gray-500">
          No NDAs or legal agreements have been assigned to your account yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {documents.map((doc, idx) => {
            const key = doc.generated_document_id || doc.document_id || `${doc.title}-${idx}`
            const isSigned = doc.status === 'signed'
            const isUploading = uploadingId === (doc.generated_document_id || doc.document_id || doc.title)
            return (
              <div
                key={key}
                className="bg-white rounded-xl border border-gray-200 p-5 flex flex-col justify-between gap-4 shadow-sm"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <DocumentTextIcon className="h-5 w-5 text-orange-600 shrink-0" />
                      <div>
                        <h3 className="font-semibold text-gray-900 text-sm">{doc.title}</h3>
                        {doc.reference_number && (
                          <div className="text-[11px] font-mono text-gray-500">
                            Ref: {doc.reference_number}
                          </div>
                        )}
                      </div>
                    </div>
                    <Badge
                      className={
                        isSigned
                          ? 'bg-emerald-100 text-emerald-800 inline-flex items-center gap-1'
                          : 'bg-amber-100 text-amber-800 inline-flex items-center gap-1'
                      }
                    >
                      {isSigned ? (
                        <CheckBadgeIcon className="h-3.5 w-3.5" />
                      ) : (
                        <ClockIcon className="h-3.5 w-3.5" />
                      )}
                      {isSigned ? 'Signed' : 'Pending Signature'}
                    </Badge>
                  </div>

                  {doc.content && (
                    <p className="text-xs text-gray-600 line-clamp-3 whitespace-pre-line">
                      {doc.content}
                    </p>
                  )}

                  {isSigned && (doc.signed_by_name || doc.signed_at) && (
                    <div className="text-[11px] bg-emerald-50 border border-emerald-200 rounded p-2 text-emerald-800">
                      Signed by <strong>{doc.signed_by_name || teacherName}</strong>
                      {doc.signed_at ? ` on ${new Date(doc.signed_at).toLocaleString()}` : ''}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-gray-100">
                  <Button size="sm" variant="outline" onClick={() => setReviewDoc(doc)}>
                    <EyeIcon className="h-3.5 w-3.5 mr-1" />
                    Review
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handleDownloadPdf(doc)}>
                    <ArrowDownTrayIcon className="h-3.5 w-3.5 mr-1" />
                    Download PDF
                  </Button>
                  {!isSigned && (
                    <Button
                      size="sm"
                      onClick={() => onOpenSignModal(doc)}
                      className="bg-orange-600 hover:bg-orange-700 text-white"
                    >
                      <PencilSquareIcon className="h-3.5 w-3.5 mr-1" />
                      Sign Electronically
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isUploading}
                    onClick={() => {
                      setUploadTargetDoc(doc)
                      fileInputRef.current?.click()
                    }}
                  >
                    <ArrowUpTrayIcon className="h-3.5 w-3.5 mr-1" />
                    {isUploading ? 'Uploading...' : isSigned ? 'Upload Updated Signed Copy' : 'Upload Signed Copy'}
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Full Agreement Review Modal */}
      {reviewDoc && (
        <div className="fixed inset-0 z-[150] bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-6 py-4 bg-gradient-to-r from-orange-600 to-red-600 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold">{reviewDoc.title}</h3>
                {reviewDoc.reference_number && (
                  <p className="text-xs text-orange-100">Ref: {reviewDoc.reference_number}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setReviewDoc(null)}
                className="text-xs bg-white/15 px-3 py-1 rounded-lg hover:bg-white/25"
              >
                Close
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4">
              <div className="whitespace-pre-wrap text-xs text-gray-800 leading-relaxed border rounded-lg p-4 bg-gray-50">
                {reviewDoc.content || 'Review the downloadable PDF attached to this agreement.'}
              </div>
              <div className="flex flex-wrap justify-end gap-2 pt-2 border-t">
                <Button size="sm" variant="outline" onClick={() => handleDownloadPdf(reviewDoc)}>
                  <ArrowDownTrayIcon className="h-3.5 w-3.5 mr-1" />
                  Download PDF
                </Button>
                {reviewDoc.status !== 'signed' && (
                  <Button
                    size="sm"
                    onClick={() => {
                      const target = reviewDoc
                      setReviewDoc(null)
                      onOpenSignModal(target)
                    }}
                    className="bg-orange-600 hover:bg-orange-700 text-white"
                  >
                    <PencilSquareIcon className="h-3.5 w-3.5 mr-1" />
                    Sign Electronically
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default TeacherDocumentsPanel
