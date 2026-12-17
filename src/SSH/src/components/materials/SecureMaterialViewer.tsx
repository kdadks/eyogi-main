import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import * as pdfjsLib from 'pdfjs-dist'
import {
  ArrowLeftIcon,
  Bars3Icon,
  BookOpenIcon,
  CheckCircleIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  DocumentTextIcon,
  LockClosedIcon,
  ShieldCheckIcon,
  VideoCameraIcon,
} from '@heroicons/react/24/outline'
import { Button } from '../ui/Button'
import { Badge } from '../ui/Badge'
import {
  extractLmsMeta,
  getCourseMaterialById,
  getCourseMaterials,
  sanitizeVideoEmbedUrl,
  type CourseMaterialRecord,
  type MaterialPublishedBaseline,
  type MaterialVersionSnapshot,
} from '../../lib/api/courseMaterials'
import { computeWordDiff, stripHtmlForDiff } from '../../lib/materialDiff'
import { sanitizeHtml } from '../../utils/sanitize'

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`

interface SecureMaterialViewerProps {
  material?: CourseMaterialRecord | null
  playlist?: CourseMaterialRecord[]
  courseTitle?: string
  onSelectMaterial?: (material: CourseMaterialRecord) => void
  onClose?: () => void
}

const getLmsProgressKey = (courseId: string) => `ssh_lms_completed_${courseId}`

function loadCompletedSet(courseId?: string): Set<string> {
  if (!courseId || typeof window === 'undefined') return new Set()
  try {
    const raw = localStorage.getItem(getLmsProgressKey(courseId))
    if (!raw) return new Set()
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set()
  } catch {
    return new Set()
  }
}

export const SecureMaterialViewer: React.FC<SecureMaterialViewerProps> = ({
  material: propMaterial,
  playlist: propPlaylist,
  courseTitle,
  onSelectMaterial,
  onClose,
}) => {
  const { materialId } = useParams<{ materialId?: string }>()
  const navigate = useNavigate()
  const [material, setMaterial] = useState<CourseMaterialRecord | null>(propMaterial || null)
  const [siblingMaterials, setSiblingMaterials] = useState<CourseMaterialRecord[]>(propPlaylist || [])
  const [loading, setLoading] = useState(!propMaterial && Boolean(materialId))
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null)
  const [pageNum, setPageNum] = useState(1)
  const [numPages, setNumPages] = useState(0)
  const [pdfError, setPdfError] = useState<string | null>(null)
  const [showTrackedChanges, setShowTrackedChanges] = useState(true)
  const [selectedVersion, setSelectedVersion] = useState<'current' | number>('current')
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [completedIds, setCompletedIds] = useState<Set<string>>(() =>
    loadCompletedSet(propMaterial?.course_id),
  )
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    if (propMaterial) {
      setMaterial(propMaterial)
      setSelectedVersion('current')
      setLoading(false)
      setCompletedIds(loadCompletedSet(propMaterial.course_id))
      return
    }
    if (!materialId) return
    setLoading(true)
    getCourseMaterialById(materialId)
      .then((res) => {
        setMaterial(res)
        setSelectedVersion('current')
        if (res?.course_id) {
          setCompletedIds(loadCompletedSet(res.course_id))
        }
      })
      .finally(() => setLoading(false))
  }, [propMaterial, materialId])

  // Sync playlist or fetch course curriculum when opened standalone via /materials/:materialId
  useEffect(() => {
    if (propPlaylist && propPlaylist.length > 0) {
      setSiblingMaterials(propPlaylist)
      return
    }
    if (!material?.course_id) return
    getCourseMaterials({ courseId: material.course_id })
      .then((list) => {
        if (Array.isArray(list) && list.length > 0) {
          setSiblingMaterials(list)
        }
      })
      .catch(() => {})
  }, [propPlaylist, material?.course_id])

  // Suppress Ctrl/Cmd+S, Ctrl/Cmd+P, Ctrl/Cmd+U inside the DRM LMS viewer
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && ['s', 'p', 'u'].includes(e.key.toLowerCase())) {
        e.preventDefault()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  // Load PDF onto HTML5 Canvas (never exposing direct download <a> tags)
  useEffect(() => {
    if (!material || material.material_type !== 'file_upload' || !material.file_url) {
      setPdfDoc(null)
      setNumPages(0)
      return
    }
    const isPdf =
      material.file_format === 'pdf' || material.file_url.toLowerCase().endsWith('.pdf')
    if (!isPdf) {
      setPdfDoc(null)
      setNumPages(0)
      return
    }

    let cancelled = false
    setPdfError(null)
    pdfjsLib
      .getDocument({ url: material.file_url })
      .promise.then((doc) => {
        if (cancelled) return
        setPdfDoc(doc)
        setNumPages(doc.numPages)
        setPageNum(1)
      })
      .catch(() => {
        if (!cancelled) setPdfError('Unable to render PDF pages in DRM canvas.')
      })

    return () => {
      cancelled = true
    }
  }, [material])

  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return
    let cancelled = false
    pdfDoc.getPage(pageNum).then((page) => {
      if (cancelled || !canvasRef.current) return
      const viewport = page.getViewport({ scale: 1.35 })
      const canvas = canvasRef.current
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      canvas.height = viewport.height
      canvas.width = viewport.width
      page.render({ canvasContext: ctx, viewport, canvas }).promise.catch(() => {})
    })
    return () => {
      cancelled = true
    }
  }, [pdfDoc, pageNum])

  const orderedCurriculum = useMemo(() => {
    const base = siblingMaterials.length > 0 ? siblingMaterials : material ? [material] : []
    return [...base].sort((a, b) => {
      const ma = extractLmsMeta(a)
      const mb = extractLmsMeta(b)
      if (ma.module_name !== mb.module_name) {
        return ma.module_name.localeCompare(mb.module_name)
      }
      if (ma.lesson_order !== mb.lesson_order) {
        return ma.lesson_order - mb.lesson_order
      }
      return a.created_at.localeCompare(b.created_at)
    })
  }, [siblingMaterials, material])

  const groupedModules = useMemo(() => {
    const map = new Map<string, CourseMaterialRecord[]>()
    for (const item of orderedCurriculum) {
      const modName = extractLmsMeta(item).module_name
      const list = map.get(modName) || []
      list.push(item)
      map.set(modName, list)
    }
    return Array.from(map.entries())
  }, [orderedCurriculum])

  if (loading) {
    return (
      <div className="p-8 text-center text-gray-500">
        Loading LMS course material...
      </div>
    )
  }

  if (!material) {
    return (
      <div className="p-8 text-center space-y-3">
        <p className="text-gray-600">Material not found or access restricted.</p>
        <Button variant="outline" onClick={() => (onClose ? onClose() : navigate(-1))}>
          Go Back
        </Button>
      </div>
    )
  }

  const embedVideoUrl =
    material.material_type === 'external_video' && material.external_video_url
      ? sanitizeVideoEmbedUrl(material.external_video_url)
      : null

  const isPdf =
    material.material_type === 'file_upload' &&
    (material.file_format === 'pdf' || material.file_url?.toLowerCase().endsWith('.pdf'))

  const isImage =
    material.material_type === 'file_upload' &&
    ['png', 'jpg', 'jpeg', 'webp'].includes((material.file_format || '').toLowerCase())

  const lmsMeta = extractLmsMeta(material)
  const meta = ((material.content_data as Record<string, unknown> | null)?.__meta || {}) as {
    revision?: number
    version_history?: MaterialVersionSnapshot[]
    published_snapshot?: MaterialPublishedBaseline | null
  }
  const versionHistory = Array.isArray(meta.version_history) ? meta.version_history : []
  const isFinalPublished = material.status === 'Published' && selectedVersion === 'current'
  const viewedSnapshot =
    selectedVersion === 'current'
      ? null
      : versionHistory.find((v) => v.version === selectedVersion) || null

  const baselineForDiff: {
    title: string
    description?: string | null
    sections: Record<string, string>
    label: string
  } | null = !isFinalPublished
    ? meta.published_snapshot
      ? { ...meta.published_snapshot, label: `Published v${meta.published_snapshot.version}` }
      : versionHistory.length >= 2
        ? {
            ...versionHistory[versionHistory.length - 2],
            label: `v${versionHistory[versionHistory.length - 2].version}`,
          }
        : null
    : null

  const activeSections: Record<string, string> = viewedSnapshot
    ? viewedSnapshot.sections
    : (Object.fromEntries(
        Object.entries(material.content_data || {}).filter(
          ([k, v]) => !k.startsWith('__') && typeof v === 'string',
        ),
      ) as Record<string, string>)

  const activeTitle = viewedSnapshot ? viewedSnapshot.title : material.title
  const activeDescription = viewedSnapshot ? viewedSnapshot.description : material.description
  const allSectionKeys = Array.from(
    new Set([
      ...Object.keys(activeSections),
      ...(!isFinalPublished && showTrackedChanges && baselineForDiff
        ? Object.keys(baselineForDiff.sections || {})
        : []),
    ]),
  )

  const currentIndex = orderedCurriculum.findIndex((m) => m.id === material.id)
  const prevLesson = currentIndex > 0 ? orderedCurriculum[currentIndex - 1] : null
  const nextLesson =
    currentIndex >= 0 && currentIndex + 1 < orderedCurriculum.length
      ? orderedCurriculum[currentIndex + 1]
      : null

  const handleSelectLesson = (target: CourseMaterialRecord) => {
    setSelectedVersion('current')
    if (onSelectMaterial) {
      onSelectMaterial(target)
    } else {
      setMaterial(target)
    }
  }

  const toggleLessonComplete = (targetId: string) => {
    const next = new Set(completedIds)
    if (next.has(targetId)) {
      next.delete(targetId)
    } else {
      next.add(targetId)
    }
    setCompletedIds(next)
    if (typeof window !== 'undefined' && material.course_id) {
      try {
        localStorage.setItem(getLmsProgressKey(material.course_id), JSON.stringify(Array.from(next)))
      } catch {
        // ignore storage quota errors
      }
    }
  }

  const renderSectionBody = (oldVal: string, newVal: string) => {
    if (!isFinalPublished && showTrackedChanges && baselineForDiff) {
      const segments = computeWordDiff(stripHtmlForDiff(oldVal), stripHtmlForDiff(newVal))
      return (
        <div className="text-sm text-gray-800 whitespace-pre-wrap leading-relaxed">
          {segments.map((seg, idx) =>
            seg.type === 'added' ? (
              <mark
                key={idx}
                className="bg-emerald-100 text-emerald-950 px-0.5 rounded font-medium underline decoration-emerald-500"
              >
                {seg.text}
              </mark>
            ) : seg.type === 'removed' ? (
              <del key={idx} className="bg-rose-100 text-rose-800 px-0.5 rounded line-through">
                {seg.text}
              </del>
            ) : (
              <React.Fragment key={idx}>{seg.text}</React.Fragment>
            ),
          )}
        </div>
      )
    }

    const looksLikeHtml = /<[a-z][\s\S]*>/i.test(newVal || '')
    if (looksLikeHtml) {
      return (
        <div
          className="prose prose-sm sm:prose-base prose-slate max-w-none text-gray-800 leading-relaxed"
          dangerouslySetInnerHTML={{ __html: sanitizeHtml(newVal || '') }}
        />
      )
    }

    return <div className="text-sm sm:text-base text-gray-800 whitespace-pre-wrap leading-relaxed">{newVal}</div>
  }

  const renderTitleInline = (oldVal: string, newVal: string) => {
    if (isFinalPublished || !showTrackedChanges || !baselineForDiff) {
      return <>{newVal}</>
    }
    const segments = computeWordDiff(oldVal, newVal)
    return (
      <>
        {segments.map((seg, idx) =>
          seg.type === 'added' ? (
            <mark
              key={idx}
              className="bg-emerald-100 text-emerald-950 px-0.5 rounded font-medium underline decoration-emerald-500"
            >
              {seg.text}
            </mark>
          ) : seg.type === 'removed' ? (
            <del key={idx} className="bg-rose-100 text-rose-800 px-0.5 rounded line-through">
              {seg.text}
            </del>
          ) : (
            <React.Fragment key={idx}>{seg.text}</React.Fragment>
          ),
        )}
      </>
    )
  }

  const isCompleted = completedIds.has(material.id)
  const completedCount = orderedCurriculum.filter((m) => completedIds.has(m.id)).length
  const progressPercent =
    orderedCurriculum.length > 0 ? Math.round((completedCount / orderedCurriculum.length) * 100) : 0

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      className="select-none bg-slate-900 text-white rounded-2xl overflow-hidden shadow-2xl border border-slate-700 flex flex-col"
      data-testid="secure-drm-viewer"
    >
      {/* Top LMS Bar */}
      <div className="px-4 sm:px-5 py-3 bg-slate-800 border-b border-slate-700 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5 min-w-0">
          {orderedCurriculum.length > 1 && (
            <button
              type="button"
              onClick={() => setSidebarOpen((prev) => !prev)}
              className="p-1.5 rounded-lg bg-slate-700 text-slate-200 hover:bg-slate-600 cursor-pointer"
              title="Toggle course syllabus sidebar"
              aria-label="Toggle course syllabus sidebar"
            >
              <Bars3Icon className="h-4 w-4" />
            </button>
          )}
          <LockClosedIcon className="h-5 w-5 text-orange-400 shrink-0" />
          <div className="min-w-0">
            <h2 className="font-bold text-sm sm:text-base text-white truncate">
              {renderTitleInline(baselineForDiff?.title || activeTitle, activeTitle)}
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-300">
              {courseTitle && <span className="font-medium text-orange-300">{courseTitle}</span>}
              <span>• {lmsMeta.module_name}</span>
              <span>• Lesson {lmsMeta.lesson_order}</span>
              <span className="inline-flex items-center gap-1">
                <ClockIcon className="h-3 w-3" />
                {lmsMeta.duration_minutes}m
              </span>
              <span className="inline-flex items-center gap-1 text-emerald-300">
                <ShieldCheckIcon className="h-3.5 w-3.5" />
                Protected LMS Reader (v{meta.revision || 1})
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {versionHistory.length > 0 && (
            <select
              value={String(selectedVersion)}
              onChange={(e) =>
                setSelectedVersion(e.target.value === 'current' ? 'current' : Number(e.target.value))
              }
              className="bg-slate-700 text-white text-xs border border-slate-500 rounded-md px-2 py-1"
              aria-label="Select material version"
            >
              <option value="current">Current (v{meta.revision || 1})</option>
              {[...versionHistory].reverse().map((v) => (
                <option key={v.version} value={v.version}>
                  v{v.version} ({v.status})
                </option>
              ))}
            </select>
          )}
          {!isFinalPublished && baselineForDiff && (
            <button
              type="button"
              onClick={() => setShowTrackedChanges((prev) => !prev)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium border cursor-pointer ${
                showTrackedChanges
                  ? 'bg-emerald-600/20 text-emerald-200 border-emerald-400/50'
                  : 'bg-slate-700 text-slate-200 border-slate-500'
              }`}
            >
              {showTrackedChanges ? 'Tracked Edits: ON' : 'Tracked Edits: OFF'}
            </button>
          )}
          <Badge className="bg-orange-500/20 text-orange-200 border border-orange-400/30">
            {material.status}
          </Badge>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => (onClose ? onClose() : navigate(-1))}
            className="bg-slate-700 text-white border border-slate-500 hover:bg-slate-600 hover:text-white"
          >
            <ArrowLeftIcon className="h-4 w-4 mr-1" />
            Close
          </Button>
        </div>
      </div>

      {/* Review Diff Legend (Hidden once Published) */}
      {!isFinalPublished && showTrackedChanges && baselineForDiff && (
        <div className="bg-slate-800/70 border-b border-slate-700 px-5 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
          <span className="text-slate-200">
            Tracked Changes Review vs <strong>{baselineForDiff.label}</strong> (color highlights
            are automatically removed once Published):
          </span>
          <div className="flex items-center gap-2 text-[11px]">
            <span className="bg-emerald-100 text-emerald-900 px-1.5 py-0.5 rounded font-medium">
              Added / Edited
            </span>
            <span className="bg-rose-100 text-rose-800 px-1.5 py-0.5 rounded line-through">
              Removed
            </span>
          </div>
        </div>
      )}

      {/* Industry-Standard Split LMS Layout: Left Syllabus Sidebar + Right Reading Canvas */}
      <div className="flex flex-col lg:flex-row min-h-[480px] max-h-[75vh]">
        {sidebarOpen && orderedCurriculum.length > 1 && (
          <aside className="w-full lg:w-72 shrink-0 bg-slate-800/95 border-b lg:border-b-0 lg:border-r border-slate-700 overflow-y-auto">
            <div className="p-3.5 border-b border-slate-700 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-200">
                <span>Course Curriculum</span>
                <span className="text-orange-300">{progressPercent}%</span>
              </div>
              <div className="w-full bg-slate-700 rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-gradient-to-r from-orange-400 to-emerald-400 h-1.5 transition-all"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <div className="text-[11px] text-slate-400">
                {completedCount} of {orderedCurriculum.length} lessons completed
              </div>
            </div>

            <div className="divide-y divide-slate-700/60">
              {groupedModules.map(([modName, items]) => (
                <div key={modName} className="py-2">
                  <div className="px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    {modName}
                  </div>
                  <div className="space-y-0.5">
                    {items.map((item) => {
                      const active = item.id === material.id
                      const done = completedIds.has(item.id)
                      const metaItem = extractLmsMeta(item)
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectLesson(item)}
                          className={`w-full text-left px-3.5 py-2.5 flex items-start gap-2.5 text-xs transition-colors cursor-pointer ${
                            active
                              ? 'bg-orange-500/20 text-white border-l-4 border-orange-400'
                              : 'text-slate-300 hover:bg-slate-700/60 hover:text-white'
                          }`}
                        >
                          <div className="mt-0.5 shrink-0">
                            {done ? (
                              <CheckCircleIcon className="h-4 w-4 text-emerald-400" />
                            ) : item.material_type === 'external_video' ? (
                              <VideoCameraIcon className="h-4 w-4 text-purple-300" />
                            ) : item.material_type === 'template_authored' ? (
                              <BookOpenIcon className="h-4 w-4 text-orange-300" />
                            ) : (
                              <DocumentTextIcon className="h-4 w-4 text-blue-300" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="font-medium truncate">
                              {metaItem.lesson_order}. {item.title}
                            </div>
                            <div className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-2">
                              <span>{metaItem.duration_minutes} min</span>
                              {item.status !== 'Published' && (
                                <span className="text-amber-300">• {item.status}</span>
                              )}
                            </div>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          </aside>
        )}

        {/* Main Lesson Reader Pane */}
        <div className="flex-1 overflow-y-auto bg-slate-100 p-4 sm:p-6 lg:p-8 flex flex-col items-center gap-5">
          {(material.material_type === 'template_authored' || allSectionKeys.length > 0) && (
            <article className="w-full max-w-3xl bg-white text-gray-900 rounded-xl shadow-sm border border-slate-200 p-6 sm:p-8 space-y-6">
              <header className="border-b border-slate-200 pb-4 space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 font-semibold">
                    {lmsMeta.module_name}
                  </span>
                  <span>Lesson {lmsMeta.lesson_order}</span>
                  <span>• {lmsMeta.duration_minutes} min read</span>
                  <span>• {lmsMeta.difficulty_level}</span>
                </div>
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                  {renderTitleInline(baselineForDiff?.title || activeTitle, activeTitle)}
                </h1>
                {(activeDescription || (!isFinalPublished && baselineForDiff?.description)) && (
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed whitespace-pre-wrap">
                    {renderTitleInline(baselineForDiff?.description || '', activeDescription || '')}
                  </p>
                )}
              </header>

              <div className="space-y-6">
                {allSectionKeys.map((section, idx) => {
                  const currVal = activeSections[section] || ''
                  const prevVal = baselineForDiff?.sections?.[section] || ''
                  return (
                    <section key={section} className="space-y-2">
                      <h3 className="text-sm sm:text-base font-bold text-orange-700 uppercase tracking-wide flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-orange-100 text-orange-700 text-xs flex items-center justify-center font-bold">
                          {idx + 1}
                        </span>
                        {section}
                      </h3>
                      <div className="pl-0 sm:pl-8">{renderSectionBody(prevVal, currVal)}</div>
                    </section>
                  )
                })}
              </div>
            </article>
          )}

          {material.material_type === 'external_video' && embedVideoUrl ? (
            <div className="w-full max-w-4xl aspect-video rounded-xl overflow-hidden bg-black border border-slate-300 shadow-lg">
              <iframe
                src={embedVideoUrl}
                title={material.title}
                className="w-full h-full"
                allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
                sandbox="allow-scripts allow-same-origin allow-presentation"
                referrerPolicy="strict-origin-when-cross-origin"
              />
            </div>
          ) : material.material_type === 'template_authored' ? null : isPdf ? (
            <div className="space-y-3 w-full flex flex-col items-center">
              {pdfError ? (
                <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 px-3 py-2 rounded">
                  {pdfError}
                </p>
              ) : (
                <>
                  <canvas
                    ref={canvasRef}
                    onContextMenu={(e) => e.preventDefault()}
                    className="max-w-full rounded-lg shadow-lg bg-white pointer-events-none"
                  />
                  {numPages > 1 && (
                    <div className="flex items-center gap-3 pt-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={pageNum <= 1}
                        onClick={() => setPageNum((p) => Math.max(1, p - 1))}
                        className="bg-slate-700 text-white border border-slate-500 hover:bg-slate-600"
                      >
                        <ChevronLeftIcon className="h-4 w-4" />
                      </Button>
                      <span className="text-xs text-slate-700 font-medium">
                        Page {pageNum} of {numPages}
                      </span>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={pageNum >= numPages}
                        onClick={() => setPageNum((p) => Math.min(numPages, p + 1))}
                        className="bg-slate-700 text-white border border-slate-500 hover:bg-slate-600"
                      >
                        <ChevronRightIcon className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </>
              )}
            </div>
          ) : isImage && material.file_url ? (
            <img
              src={material.file_url}
              alt={material.title}
              draggable={false}
              onContextMenu={(e) => e.preventDefault()}
              className="max-h-[70vh] rounded-lg shadow-lg pointer-events-none"
            />
          ) : material.file_url ? (
            <div className="w-full max-w-xl bg-white border border-slate-200 rounded-xl p-6 text-center space-y-4 text-slate-800 shadow-sm">
              <div className="mx-auto w-12 h-12 rounded-full bg-amber-100 border border-amber-200 flex items-center justify-center">
                <LockClosedIcon className="h-6 w-6 text-amber-700" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-slate-900">{material.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  External Office viewers and raw file downloads for{' '}
                  <strong>{material.file_format?.toUpperCase() || 'PRESENTATION'}</strong> files
                  are restricted under eYogi Course Materials DRM to protect intellectual property.
                </p>
              </div>
              <p className="text-[11px] text-amber-800">
                Use the in-portal lesson sections above or export slides as PDF for multi-page
                protected canvas viewing.
              </p>
            </div>
          ) : (
            <p className="text-sm text-slate-500">No preview body available for this lesson yet.</p>
          )}
        </div>
      </div>

      {/* Bottom LMS Lesson Navigation Footer */}
      <div className="px-4 sm:px-6 py-3 bg-slate-800 border-t border-slate-700 flex flex-wrap items-center justify-between gap-3">
        <Button
          size="sm"
          variant="ghost"
          disabled={!prevLesson}
          onClick={() => prevLesson && handleSelectLesson(prevLesson)}
          className="bg-slate-700 text-white border border-slate-500 hover:bg-slate-600 disabled:opacity-40"
        >
          <ChevronLeftIcon className="h-4 w-4 mr-1" />
          Previous Lesson
        </Button>

        <button
          type="button"
          onClick={() => toggleLessonComplete(material.id)}
          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
            isCompleted
              ? 'bg-emerald-600 text-white border-emerald-500 hover:bg-emerald-700'
              : 'bg-slate-700 text-slate-200 border-slate-500 hover:bg-slate-600'
          }`}
        >
          <CheckCircleIcon className="h-4 w-4" />
          {isCompleted ? 'Completed' : 'Mark Lesson Complete'}
        </button>

        <Button
          size="sm"
          variant="ghost"
          disabled={!nextLesson}
          onClick={() => nextLesson && handleSelectLesson(nextLesson)}
          className="bg-orange-600 text-white border border-orange-500 hover:bg-orange-700 disabled:opacity-40"
        >
          Next Lesson
          <ChevronRightIcon className="h-4 w-4 ml-1" />
        </Button>
      </div>
    </div>
  )
}

export default SecureMaterialViewer
