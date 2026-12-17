import React, { useRef, useState } from 'react'
import toast from 'react-hot-toast'
import {
  ShieldCheckIcon,
  DocumentTextIcon,
  CheckCircleIcon,
  XMarkIcon,
  ArrowDownTrayIcon,
} from '@heroicons/react/24/outline'
import { Button } from '../ui/Button'
import {
  signTeacherOnboardingDocument,
  uploadSignedTeacherDocumentCopy,
  type TeacherDocumentTask,
} from '../../lib/api/teacherOnboarding'
import { downloadBrandedDocumentPDF } from '../../lib/pdf/legalDocumentGenerator'
import SignaturePadInput from '../common/SignaturePadInput'

interface EmbeddedNDAModalProps {
  isOpen: boolean
  userId: string
  defaultLegalName?: string
  documents: TeacherDocumentTask[]
  allowClose?: boolean
  onClose?: () => void
  onSignedAll: () => void
}

export const EmbeddedNDAModal: React.FC<EmbeddedNDAModalProps> = ({
  isOpen,
  userId,
  defaultLegalName = '',
  documents,
  allowClose = false,
  onClose,
  onSignedAll,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0)
  const [legalName, setLegalName] = useState(defaultLegalName)
  const [hasScrolledToBottom, setHasScrolledToBottom] = useState(false)
  const [agreed, setAgreed] = useState(false)
  const [signatureDataUrl, setSignatureDataUrl] = useState('')
  const [signedCopyFile, setSignedCopyFile] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const scrollRef = useRef<HTMLDivElement | null>(null)

  if (!isOpen || documents.length === 0) return null

  const currentDoc = documents[Math.min(currentIndex, documents.length - 1)]

  const handleDownloadPdf = async () => {
    await downloadBrandedDocumentPDF({
      referenceNumber: currentDoc.reference_number || 'TEACHER-AGREEMENT',
      title: currentDoc.title,
      documentTypeLabel: currentDoc.title,
      jurisdiction: 'Ireland',
      effectiveDate: currentDoc.effective_date || new Date().toISOString().slice(0, 10),
      partyName: currentDoc.party_name || defaultLegalName || undefined,
      partyEmail: currentDoc.party_email || undefined,
      partyRole: currentDoc.party_role || 'teacher',
      bodyText: currentDoc.content || currentDoc.title,
      signedByName: currentDoc.signed_by_name || undefined,
      signedAt: currentDoc.signed_at || undefined,
      partySignatureUrl: currentDoc.party_signature_url || signatureDataUrl || undefined,
      orgSignatoryName: currentDoc.org_signatory_name || undefined,
      orgSignatoryTitle: currentDoc.org_signatory_role || 'President',
      orgSignatureUrl: currentDoc.org_signature_url || undefined,
      orgSignedAt: currentDoc.org_signed_at || undefined,
    })
  }

  const handleScroll = () => {
    const el = scrollRef.current
    if (!el) return
    if (el.scrollHeight - el.scrollTop - el.clientHeight <= 24) {
      setHasScrolledToBottom(true)
    }
  }

  const isShortDoc = !currentDoc.content || currentDoc.content.length < 400

  const handleSign = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!legalName.trim() || legalName.trim().length < 2) {
      toast.error('Please enter your full legal name')
      return
    }
    if (!agreed) {
      toast.error('Please confirm your electronic signature agreement')
      return
    }

    setSubmitting(true)
    try {
      if (signedCopyFile) {
        await uploadSignedTeacherDocumentCopy({
          userId,
          legalName: legalName.trim(),
          file: signedCopyFile,
          task: currentDoc,
          signatureDataUrl: signatureDataUrl || undefined,
        })
        toast.success(`Signed copy uploaded for "${currentDoc.title}"`)
      } else {
        await signTeacherOnboardingDocument({
          userId,
          legalName: legalName.trim(),
          documentTitle: currentDoc.title,
          documentId: currentDoc.document_id,
          generatedDocumentId: currentDoc.generated_document_id,
          assignmentId: currentDoc.assignment_id,
          pdfSignedUrl: currentDoc.file_url,
          signatureDataUrl: signatureDataUrl || undefined,
          task: currentDoc,
        })
        toast.success(`Signed "${currentDoc.title}"`)
      }

      if (currentIndex + 1 < documents.length) {
        setCurrentIndex((prev) => prev + 1)
        setAgreed(false)
        setSignatureDataUrl('')
        setSignedCopyFile(null)
        setHasScrolledToBottom(false)
        if (scrollRef.current) scrollRef.current.scrollTop = 0
      } else {
        onSignedAll()
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to submit signature')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[160] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-orange-100">
        <div className="bg-gradient-to-r from-orange-600 to-red-600 px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <ShieldCheckIcon className="h-6 w-6" />
            <div>
              <h2 className="text-lg font-bold">Mandatory Teacher Onboarding Agreement</h2>
              <p className="text-xs text-orange-100">
                Document {currentIndex + 1} of {documents.length} • Electronic Commerce Act 2000 (Ireland)
              </p>
            </div>
          </div>
          {allowClose && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg hover:bg-white/15 transition-colors"
              aria-label="Close modal"
            >
              <XMarkIcon className="h-5 w-5" />
            </button>
          )}
        </div>

        <form onSubmit={handleSign} className="flex-1 flex flex-col overflow-hidden">
          <div className="px-6 pt-4 pb-2 flex items-center justify-between border-b border-gray-100">
            <div className="flex items-center gap-2">
              <DocumentTextIcon className="h-5 w-5 text-orange-600" />
              <span className="font-semibold text-gray-900">{currentDoc.title}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="inline-flex items-center gap-1 text-xs font-semibold text-orange-600 hover:underline px-2 py-1 rounded bg-orange-50"
              >
                <ArrowDownTrayIcon className="h-3.5 w-3.5" />
                Download PDF
              </button>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-orange-50 text-orange-700 font-medium">
                {currentDoc.category}
              </span>
            </div>
          </div>

          <div
            ref={scrollRef}
            onScroll={handleScroll}
            className="flex-1 overflow-y-auto px-6 py-4 bg-gray-50 text-sm text-gray-800 whitespace-pre-wrap leading-relaxed font-sans border-b border-gray-200"
          >
            {currentDoc.file_url && (
              <div className="mb-3 p-3 bg-white border border-gray-200 rounded-lg flex items-center justify-between">
                <span className="text-xs text-gray-600">Attached Official PDF Reference</span>
                <a
                  href={currentDoc.file_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-orange-600 hover:underline"
                >
                  View PDF Document
                </a>
              </div>
            )}
            {currentDoc.content ||
              'Please review the attached agreement and confirm your electronic signature below.'}
          </div>

          <div className="p-6 bg-white space-y-4">
            {!hasScrolledToBottom && !isShortDoc && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
                Please scroll to the bottom of the agreement before signing.
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Full Legal Name (Electronic Signature) *
                </label>
                <input
                  type="text"
                  required
                  value={legalName}
                  onChange={(e) => setLegalName(e.target.value)}
                  placeholder="Enter your full legal name"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                />
              </div>
              <div className="flex items-end pb-1">
                <label className="inline-flex items-start gap-2.5 text-xs text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreed}
                    disabled={!hasScrolledToBottom && !isShortDoc}
                    onChange={(e) => setAgreed(e.target.checked)}
                    className="mt-0.5 rounded text-orange-600 focus:ring-orange-500"
                  />
                  <span>
                    I have read and agree to the terms above and consent to execute this document
                    electronically under Irish law.
                  </span>
                </label>
              </div>
            </div>

            <SignaturePadInput
              label="Draw or Upload Your Signature Image (Embedded on Signed PDF)"
              value={signatureDataUrl}
              onChange={setSignatureDataUrl}
              signerRoleLabel={legalName.trim() || 'Teacher'}
              compact
            />

            <div className="bg-gray-50 border border-dashed border-gray-300 rounded-lg p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-gray-600">
                Optional: Upload scanned / wet-signed copy (.pdf, .png, .jpg)
              </span>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={(e) => setSignedCopyFile(e.target.files?.[0] || null)}
                className="text-xs"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
              {allowClose && onClose && (
                <Button type="button" variant="outline" onClick={onClose}>
                  Sign Later
                </Button>
              )}
              <Button
                type="submit"
                disabled={submitting || !agreed || (!hasScrolledToBottom && !isShortDoc)}
                className="inline-flex items-center gap-2"
              >
                <CheckCircleIcon className="h-4 w-4" />
                {submitting
                  ? 'Recording Signature...'
                  : currentIndex + 1 < documents.length
                    ? 'Sign & Continue'
                    : 'Confirm Electronic Signature'}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}

export default EmbeddedNDAModal
