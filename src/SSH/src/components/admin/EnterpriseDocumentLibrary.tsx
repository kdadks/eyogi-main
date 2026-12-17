import React, { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  DocumentPlusIcon,
  DocumentTextIcon,
  EnvelopeIcon,
  MagnifyingGlassIcon,
  NoSymbolIcon,
  PlusIcon,
  TrashIcon,
  ArrowTopRightOnSquareIcon,
  PhotoIcon,
  ShieldCheckIcon,
  PencilSquareIcon,
  EyeIcon,
  ArrowDownTrayIcon,
} from '@heroicons/react/24/outline'
import { Button } from '../ui/Button'
import { Badge } from '../ui/Badge'
import { useSupabaseAuth } from '../../contexts/AuthContextTypes'
import { useWebsiteAuth } from '../../contexts/WebsiteAuthContext'
import { getMediaFiles, type MediaFile } from '../../lib/api/media'
import { getReceiptTemplates } from '../../lib/api/receipts'
import type { ReceiptTemplate } from '../../types/finance'
import {
  countersignGeneratedDocument,
  deleteDocumentLibraryItem,
  getDocumentLibrary,
  getDocumentTemplates,
  getGeneratedDocuments,
  getSignedDocumentUrl,
  linkMediaFileToDocumentLibrary,
  sendGeneratedDocumentEmail,
  uploadAndRegisterDocument,
  voidGeneratedDocument,
  type DocumentLibraryRecord,
  type DocumentTemplateRecord,
  type GeneratedDocumentRecord,
} from '../../lib/api/documents'
import { downloadBrandedDocumentPDF } from '../../lib/pdf/legalDocumentGenerator'
import SignaturePadInput from '../common/SignaturePadInput'
import LegalDocumentBuilder from './LegalDocumentBuilder'

export const EnterpriseDocumentLibrary: React.FC = () => {
  const location = useLocation()
  const navigate = useNavigate()
  const { user: authUser } = useSupabaseAuth()
  const { user: websiteUser } = useWebsiteAuth()
  const currentUserId = authUser?.id || websiteUser?.id || null

  const isCreateRoute = location.pathname.endsWith('/documents/create')
  const isTemplatesRoute = location.pathname.endsWith('/documents/templates')

  const [activeTab, setActiveTab] = useState<'library' | 'authored' | 'templates' | 'create'>(
    isCreateRoute ? 'create' : isTemplatesRoute ? 'templates' : 'library',
  )

  const [libraryDocs, setLibraryDocs] = useState<DocumentLibraryRecord[]>([])
  const [generatedDocs, setGeneratedDocs] = useState<GeneratedDocumentRecord[]>([])
  const [legalTemplates, setLegalTemplates] = useState<DocumentTemplateRecord[]>([])
  const [brandingTemplates, setBrandingTemplates] = useState<ReceiptTemplate[]>([])
  const [mediaDocuments, setMediaDocuments] = useState<MediaFile[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')

  const [showUploadModal, setShowUploadModal] = useState(false)
  const [showImportMediaModal, setShowImportMediaModal] = useState(false)
  const [signTargetDoc, setSignTargetDoc] = useState<GeneratedDocumentRecord | null>(null)
  const [signRole, setSignRole] = useState<'President' | 'Secretary'>('President')
  const [signName, setSignName] = useState('')
  const [signSignatureUrl, setSignSignatureUrl] = useState('')
  const [signingDoc, setSigningDoc] = useState(false)
  const [previewDoc, setPreviewDoc] = useState<GeneratedDocumentRecord | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [uploadForm, setUploadForm] = useState({
    title: '',
    description: '',
    category: 'Legal/NDA',
    version: '1.0',
    tags: '',
    target_role: 'teacher',
    is_default_mandatory: false,
    confidential: false,
  })

  useEffect(() => {
    if (isCreateRoute) setActiveTab('create')
    else if (isTemplatesRoute) setActiveTab('templates')
  }, [isCreateRoute, isTemplatesRoute])

  const loadAll = async () => {
    setLoading(true)
    try {
      const [lib, gen, tpls, bTpls, mediaRes] = await Promise.all([
        getDocumentLibrary(),
        getGeneratedDocuments(),
        getDocumentTemplates(),
        getReceiptTemplates().catch(() => [] as ReceiptTemplate[]),
        getMediaFiles({ category: 'document', limit: 50 }).catch(() => ({ media: [] })),
      ])
      setLibraryDocs(lib)
      setGeneratedDocs(gen)
      setLegalTemplates(tpls)
      setBrandingTemplates(bTpls)
      setMediaDocuments(mediaRes.media || [])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAll()
  }, [])

  const filteredLibrary = useMemo(() => {
    const q = search.trim().toLowerCase()
    return libraryDocs.filter((doc) => {
      if (categoryFilter !== 'all' && doc.category !== categoryFilter) return false
      if (!q) return true
      return (
        doc.title.toLowerCase().includes(q) ||
        doc.category.toLowerCase().includes(q) ||
        (doc.tags || []).some((t) => t.toLowerCase().includes(q))
      )
    })
  }, [libraryDocs, search, categoryFilter])

  const filteredGenerated = useMemo(() => {
    const q = search.trim().toLowerCase()
    return generatedDocs.filter((d) => {
      if (!q) return true
      return (
        d.title.toLowerCase().includes(q) ||
        d.reference_number.toLowerCase().includes(q) ||
        d.party_name.toLowerCase().includes(q) ||
        d.party_email.toLowerCase().includes(q)
      )
    })
  }, [generatedDocs, search])

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!uploadFile || !uploadForm.title.trim()) {
      toast.error('Please select a file and enter a title')
      return
    }
    setUploading(true)
    try {
      await uploadAndRegisterDocument(uploadFile, {
        title: uploadForm.title,
        description: uploadForm.description,
        category: uploadForm.category,
        version: uploadForm.version,
        tags: uploadForm.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        target_role: uploadForm.target_role || null,
        is_default_mandatory: uploadForm.is_default_mandatory,
        confidential: uploadForm.confidential,
        created_by: currentUserId,
      })
      toast.success('Document uploaded & registered in interconnected Document Library + Media')
      setShowUploadModal(false)
      setUploadFile(null)
      await loadAll()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  const handleImportMedia = async (media: MediaFile) => {
    try {
      await linkMediaFileToDocumentLibrary(media, {
        category: 'Operations',
        created_by: currentUserId,
      })
      toast.success(`Linked "${media.original_name}" from /admin/media`)
      setShowImportMediaModal(false)
      await loadAll()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to link media file')
    }
  }

  const handleOpenDocument = async (doc: DocumentLibraryRecord) => {
    const url = await getSignedDocumentUrl(doc)
    if (!url) {
      toast.error('Document file URL unavailable')
      return
    }
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Enterprise Document Library &amp; Irish-Law Authoring
          </h1>
          <p className="text-sm text-gray-600 mt-0.5">
            Unified repository interconnected with{' '}
            <button
              type="button"
              onClick={() => navigate('/admin/media')}
              className="text-orange-600 hover:underline font-medium"
            >
              /ssh-app/admin/media
            </button>{' '}
            document storage, Teacher Onboarding, and{' '}
            <button
              type="button"
              onClick={() => navigate('/admin/donations/templates')}
              className="text-orange-600 hover:underline font-medium"
            >
              PDF Header/Footer Templates
            </button>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowImportMediaModal(true)}
            className="inline-flex items-center gap-1.5 h-9 whitespace-nowrap"
          >
            <PhotoIcon className="h-4 w-4" />
            Link from /admin/media
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowUploadModal(true)}
            className="inline-flex items-center gap-1.5 h-9 whitespace-nowrap"
          >
            <PlusIcon className="h-4 w-4" />
            Upload Document
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setActiveTab('create')
              navigate('/admin/documents/create')
            }}
            className="inline-flex items-center gap-1.5 h-9 whitespace-nowrap bg-orange-600 hover:bg-orange-700 text-white"
          >
            <DocumentPlusIcon className="h-4 w-4" />
            Create Legal Document
          </Button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-3">
        {[
          { id: 'library', label: `Document Library (${libraryDocs.length})`, path: '/admin/documents' },
          {
            id: 'authored',
            label: `Issued Legal Docs (${generatedDocs.length})`,
            path: '/admin/documents',
          },
          {
            id: 'templates',
            label: `Irish-Law Templates (${legalTemplates.length})`,
            path: '/admin/documents/templates',
          },
          { id: 'create', label: 'Create & Preview Document', path: '/admin/documents/create' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setActiveTab(tab.id as typeof activeTab)
              if (tab.path !== location.pathname) navigate(tab.path)
            }}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
              activeTab === tab.id
                ? 'bg-orange-600 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'create' ? (
        <LegalDocumentBuilder
          onCancel={() => {
            setActiveTab('authored')
            navigate('/admin/documents')
          }}
          onSuccess={async () => {
            await loadAll()
            setActiveTab('authored')
            navigate('/admin/documents')
          }}
        />
      ) : (
        <>
          <div className="flex flex-col sm:flex-row gap-3 bg-white p-3 rounded-xl border border-gray-200">
            <div className="relative flex-1">
              <MagnifyingGlassIcon className="h-4 w-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, reference number, party, or tags..."
                className="w-full pl-9 pr-3 py-1.5 text-sm border border-gray-300 rounded-lg"
              />
            </div>
            {activeTab === 'library' && (
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm bg-white"
              >
                <option value="all">All Categories</option>
                <option value="Legal/NDA">Legal / NDA</option>
                <option value="Contracts">Contracts</option>
                <option value="Policies">Policies</option>
                <option value="SOPs">SOPs</option>
                <option value="Safeguarding">Safeguarding</option>
                <option value="Curriculum">Curriculum</option>
                <option value="Operations">Operations</option>
              </select>
            )}
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-gray-500 bg-white rounded-xl border">
              Loading document library...
            </div>
          ) : activeTab === 'library' ? (
            filteredLibrary.length === 0 ? (
              <div className="p-8 text-center text-sm text-gray-500 bg-white rounded-xl border">
                No documents found. Upload a document, link one from /admin/media, or author a new
                Irish-law document.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredLibrary.map((doc) => (
                  <div
                    key={doc.id}
                    className="bg-white rounded-xl border border-gray-200 p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <DocumentTextIcon className="h-5 w-5 text-orange-600 shrink-0" />
                          <h3 className="font-semibold text-gray-900 text-sm">{doc.title}</h3>
                        </div>
                        <Badge className="bg-gray-100 text-gray-700 text-[11px] uppercase">
                          {doc.file_format}
                        </Badge>
                      </div>
                      <div className="flex flex-wrap gap-1.5 text-[11px]">
                        <span className="px-2 py-0.5 rounded bg-orange-50 text-orange-700 font-medium">
                          {doc.category}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-600">
                          v{doc.version}
                        </span>
                        {doc.media_file_id && (
                          <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700">
                            Media Linked
                          </span>
                        )}
                        {doc.is_default_mandatory && (
                          <span className="px-2 py-0.5 rounded bg-red-50 text-red-700 font-semibold">
                            Mandatory Onboarding
                          </span>
                        )}
                      </div>
                      {doc.description && (
                        <p className="text-xs text-gray-600 line-clamp-2">{doc.description}</p>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                      <button
                        type="button"
                        onClick={() => handleOpenDocument(doc)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-orange-600 hover:underline"
                      >
                        <ArrowTopRightOnSquareIcon className="h-3.5 w-3.5" />
                        Open / View
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteDocumentLibraryItem(doc.id)
                          toast.success('Removed from document library')
                          await loadAll()
                        }}
                        className="text-xs text-red-600 hover:text-red-700 p-1"
                        title="Delete"
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : activeTab === 'authored' ? (
            <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead className="bg-gray-50 text-xs text-gray-600 uppercase">
                  <tr>
                    <th className="px-4 py-3 text-left">Ref #</th>
                    <th className="px-4 py-3 text-left">Document</th>
                    <th className="px-4 py-3 text-left">Party &amp; Signatory</th>
                    <th className="px-4 py-3 text-left">Channel</th>
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredGenerated.map((doc) => {
                    const tpl = doc.branding_template_id
                      ? brandingTemplates.find((b) => b.id === doc.branding_template_id) || null
                      : null
                    const mv = doc.merge_values || {}
                    const orgRole = (mv.org_signed_by_role || mv.org_signatory_role || 'President') as
                      | 'President'
                      | 'Secretary'
                    const orgSignedBy = mv.org_signed_by_name
                    return (
                      <tr key={doc.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-gray-800 whitespace-nowrap">
                          {doc.reference_number}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-gray-900">{doc.title}</div>
                          <div className="text-xs text-gray-500">
                            {doc.document_type.replace(/_/g, ' ')}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <div className="font-medium text-gray-800">{doc.party_name}</div>
                          <div className="text-gray-500">{doc.party_email}</div>
                          <div className="text-[11px] text-gray-500 mt-0.5">
                            Signatory: <span className="font-medium">{orgRole}</span>
                            {orgSignedBy ? (
                              <span className="text-emerald-700 font-semibold">
                                {' '}
                                • Signed ({orgSignedBy})
                              </span>
                            ) : (
                              <span className="text-amber-600"> • Pending Sign-off</span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-gray-600">
                          {doc.delivery_channel === 'both'
                            ? 'Email + Teacher'
                            : doc.delivery_channel === 'module3_teacher_workflow'
                              ? 'Assigned to Teacher'
                              : 'Email'}
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            className={
                              doc.status === 'Signed'
                                ? 'bg-emerald-100 text-emerald-800'
                                : doc.status === 'Voided'
                                  ? 'bg-red-100 text-red-800'
                                  : 'bg-blue-100 text-blue-800'
                            }
                          >
                            {doc.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() => setPreviewDoc(doc)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-gray-200 bg-white text-xs font-medium text-gray-700 hover:bg-gray-50"
                            >
                              <EyeIcon className="h-3.5 w-3.5" />
                              Preview
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                downloadBrandedDocumentPDF(
                                  {
                                    referenceNumber: doc.reference_number,
                                    title: doc.title,
                                    documentTypeLabel: doc.title,
                                    jurisdiction: 'Ireland',
                                    effectiveDate: mv.effective_date || doc.created_at.slice(0, 10),
                                    partyName: doc.party_name,
                                    partyEmail: doc.party_email,
                                    partyRole: doc.party_role || undefined,
                                    bodyText: doc.resolved_content,
                                    signedByName: mv.party_signed_by_name || undefined,
                                    signedAt: mv.party_signed_at || undefined,
                                    signatureHash: mv.party_signature_hash || undefined,
                                    orgSignatoryName:
                                      mv.org_signed_by_name || mv.org_signatory_name || orgRole,
                                    orgSignatoryTitle: orgRole,
                                    orgSignedAt: mv.org_signed_at || undefined,
                                    orgSignatureHash: mv.org_signature_hash || undefined,
                                  },
                                  tpl,
                                )
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-orange-200 bg-orange-50 text-xs font-medium text-orange-700 hover:bg-orange-100"
                            >
                              <ArrowDownTrayIcon className="h-3.5 w-3.5" />
                              PDF
                            </button>
                            {doc.status !== 'Voided' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSignTargetDoc(doc)
                                  setSignRole(
                                    orgRole === 'Secretary' ? 'Secretary' : 'President',
                                  )
                                  setSignName(
                                    mv.org_signed_by_name ||
                                      mv.org_signatory_name ||
                                      websiteUser?.full_name ||
                                      String(authUser?.user_metadata?.full_name || ''),
                                  )
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-emerald-200 bg-emerald-50 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                              >
                                <PencilSquareIcon className="h-3.5 w-3.5" />
                                {orgSignedBy ? 'Re-Sign' : 'Sign'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={async () => {
                                const ok = await sendGeneratedDocumentEmail(doc, tpl)
                                if (ok) toast.success(`Email resent to ${doc.party_email}`)
                                else toast.error('Email delivery failed')
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-blue-200 bg-blue-50 text-xs font-medium text-blue-700 hover:bg-blue-100"
                            >
                              <EnvelopeIcon className="h-3.5 w-3.5" />
                              Resend
                            </button>
                            {doc.status !== 'Voided' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await voidGeneratedDocument(doc.id)
                                  toast.success('Document voided')
                                  await loadAll()
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-red-200 bg-red-50 text-xs font-medium text-red-700 hover:bg-red-100"
                              >
                                <NoSymbolIcon className="h-3.5 w-3.5" />
                                Void
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                  {filteredGenerated.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-gray-500 text-xs">
                        No Irish-law documents issued yet. Click "Create Irish-Law Document" above.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {legalTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="bg-white rounded-xl border border-gray-200 p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ShieldCheckIcon className="h-5 w-5 text-orange-600 shrink-0" />
                      <h3 className="font-semibold text-gray-900 text-sm">{tpl.title}</h3>
                    </div>
                    <Badge className="bg-emerald-50 text-emerald-700 text-[11px]">
                      {tpl.jurisdiction}
                    </Badge>
                  </div>
                  <p className="text-xs text-gray-600 line-clamp-2">{tpl.governing_law_clause}</p>
                  <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                    <span className="text-[11px] text-gray-500">
                      Type: {tpl.document_type} • v{tpl.version}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setActiveTab('create')
                        navigate('/admin/documents/create')
                      }}
                    >
                      Use Template
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Upload Document Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleUploadSubmit}
            className="bg-white rounded-xl max-w-lg w-full p-6 space-y-4 shadow-xl"
          >
            <h3 className="text-lg font-bold text-gray-900">
              Upload Document (Synced with /admin/media)
            </h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Title *</label>
                <input
                  type="text"
                  required
                  value={uploadForm.title}
                  onChange={(e) => setUploadForm({ ...uploadForm, title: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Category</label>
                  <select
                    value={uploadForm.category}
                    onChange={(e) => setUploadForm({ ...uploadForm, category: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
                  >
                    <option value="Legal/NDA">Legal / NDA</option>
                    <option value="Contracts">Contracts</option>
                    <option value="Policies">Policies</option>
                    <option value="SOPs">SOPs</option>
                    <option value="Safeguarding">Safeguarding</option>
                    <option value="Curriculum">Curriculum</option>
                    <option value="Operations">Operations</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Target Role
                  </label>
                  <select
                    value={uploadForm.target_role}
                    onChange={(e) => setUploadForm({ ...uploadForm, target_role: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
                  >
                    <option value="teacher">Teacher</option>
                    <option value="student">Student</option>
                    <option value="parent">Parent</option>
                    <option value="all">All Roles</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  File (PDF, DOCX, PPTX, PNG, JPG) *
                </label>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg"
                  required
                  onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                  className="w-full text-xs"
                />
              </div>
              <div className="flex flex-col gap-2 text-xs text-gray-700">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={uploadForm.is_default_mandatory}
                    onChange={(e) =>
                      setUploadForm({ ...uploadForm, is_default_mandatory: e.target.checked })
                    }
                  />
                  Mandatory for Teacher Onboarding
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={uploadForm.confidential}
                    onChange={(e) =>
                      setUploadForm({ ...uploadForm, confidential: e.target.checked })
                    }
                  />
                  Store in private `documents-secure` bucket (signed URL access only)
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t">
              <Button type="button" variant="outline" onClick={() => setShowUploadModal(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={uploading}>
                {uploading ? 'Uploading...' : 'Upload & Register'}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Link existing /admin/media document modal */}
      {showImportMediaModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[80vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b flex items-center justify-between">
              <h3 className="font-bold text-gray-900">
                Link Existing Document from /ssh-app/admin/media
              </h3>
              <button
                type="button"
                onClick={() => setShowImportMediaModal(false)}
                className="text-sm text-gray-500 hover:text-gray-800"
              >
                Close
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-2">
              {mediaDocuments.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-6">
                  No documents found in /ssh-app/admin/media yet.
                </p>
              ) : (
                mediaDocuments.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50"
                  >
                    <div>
                      <div className="text-sm font-medium text-gray-900">
                        {m.title || m.original_name}
                      </div>
                      <div className="text-xs text-gray-500">{m.original_name}</div>
                    </div>
                    <Button size="sm" onClick={() => handleImportMedia(m)}>
                      Link to Library
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Preview Issued Document Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-6 py-4 bg-gradient-to-r from-orange-600 to-red-600 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold">{previewDoc.title}</h3>
                <p className="text-xs text-orange-100">
                  Ref: {previewDoc.reference_number} • Party: {previewDoc.party_name} (
                  {previewDoc.party_email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="text-xs bg-white/15 px-3 py-1 rounded-lg hover:bg-white/25"
              >
                Close
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-gray-50 p-3 rounded-lg border text-xs">
                <div>
                  <span className="font-semibold text-gray-700">Organization Signatory:</span>{' '}
                  {previewDoc.merge_values?.org_signed_by_name ||
                    previewDoc.merge_values?.org_signatory_name ||
                    previewDoc.merge_values?.org_signatory_role ||
                    'President'}{' '}
                  ({previewDoc.merge_values?.org_signed_by_role || previewDoc.merge_values?.org_signatory_role || 'President'})
                </div>
                <div>
                  <span className="font-semibold text-gray-700">Party Status:</span>{' '}
                  {previewDoc.status}
                  {previewDoc.merge_values?.party_signed_by_name
                    ? ` (Signed by ${previewDoc.merge_values.party_signed_by_name})`
                    : ''}
                </div>
              </div>
              <div className="whitespace-pre-wrap text-xs leading-relaxed text-gray-800 border rounded-lg p-4 bg-white">
                {previewDoc.resolved_content}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* President / Secretary Sign-Off Modal */}
      {signTargetDoc && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              setSigningDoc(true)
              try {
                const tpl = signTargetDoc.branding_template_id
                  ? brandingTemplates.find((b) => b.id === signTargetDoc.branding_template_id) || null
                  : null
                await countersignGeneratedDocument({
                  doc: signTargetDoc,
                  signerRole: signRole,
                  signerName: signName,
                  signatureUrl: signSignatureUrl || undefined,
                  signerUserId: currentUserId,
                  brandingTemplate: tpl,
                })
                toast.success(`Signed as ${signRole} (${signName.trim()})`)
                setSignTargetDoc(null)
                setSignSignatureUrl('')
                await loadAll()
              } catch (err) {
                toast.error(err instanceof Error ? err.message : 'Failed to sign document')
              } finally {
                setSigningDoc(false)
              }
            }}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <h3 className="text-lg font-bold text-gray-900">
              Official Organization Sign-Off
            </h3>
            <p className="text-xs text-gray-600">
              Electronically sign <strong>{signTargetDoc.title}</strong> ({signTargetDoc.reference_number}) on behalf of the organization.
            </p>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Signatory Role *
              </label>
              <select
                value={signRole}
                onChange={(e) => setSignRole(e.target.value as 'President' | 'Secretary')}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
              >
                <option value="President">President</option>
                <option value="Secretary">Secretary</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Full Legal Name *
              </label>
              <input
                type="text"
                required
                value={signName}
                onChange={(e) => setSignName(e.target.value)}
                placeholder={`Enter ${signRole} full legal name`}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <SignaturePadInput
              label="Signature Image (Draw or Upload) *"
              value={signSignatureUrl}
              onChange={setSignSignatureUrl}
              signerRoleLabel={signRole}
              compact
            />
            <div className="flex justify-end gap-2 pt-2 border-t">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSignTargetDoc(null)
                  setSignSignatureUrl('')
                }}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={signingDoc}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {signingDoc ? 'Signing & Updating PDF...' : `Sign as ${signRole}`}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export default EnterpriseDocumentLibrary
