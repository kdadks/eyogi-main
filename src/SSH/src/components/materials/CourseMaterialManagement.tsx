import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  ArrowDownIcon,
  ArrowUpIcon,
  BookOpenIcon,
  CheckCircleIcon,
  ClockIcon,
  DocumentDuplicateIcon,
  DocumentTextIcon,
  EyeIcon,
  MagnifyingGlassIcon,
  PaperAirplaneIcon,
  PencilSquareIcon,
  PlusIcon,
  TrashIcon,
  VideoCameraIcon,
  XCircleIcon,
} from '@heroicons/react/24/outline'
import { Button } from '../ui/Button'
import { Badge } from '../ui/Badge'
import { SafeReactQuill } from '../ui/SafeReactQuill'
import { useSupabaseAuth } from '../../contexts/AuthContextTypes'
import { useWebsiteAuth } from '../../contexts/WebsiteAuthContext'
import { usePermissions } from '../../hooks/usePermissions'
import { getCourses, getTeacherCourses } from '../../lib/api/courses'
import { getAllUsers } from '../../lib/api/users'
import type { Course } from '../../types'
import {
  deleteCourseMaterial,
  deleteCourseMaterialTemplate,
  duplicateCourseMaterial,
  extractLmsMeta,
  getCourseMaterials,
  getCourseMaterialTemplates,
  reviewCourseMaterial,
  saveCourseMaterial,
  saveCourseMaterialTemplate,
  submitCourseMaterialForReview,
  type CourseMaterialRecord,
  type CourseMaterialTemplateRecord,
  type MaterialLmsMeta,
  type MaterialReviewHistoryEntry,
  type MaterialStatus,
  type MaterialTemplateField,
  type MaterialType,
  type MaterialVersionSnapshot,
} from '../../lib/api/courseMaterials'
import SecureMaterialViewer from './SecureMaterialViewer'

interface CourseMaterialManagementProps {
  mode: 'admin' | 'teacher_admin' | 'teacher' | 'student'
  allowedCourseIds?: string[]
  initialCourseId?: string
  compactHeader?: boolean
  onClose?: () => void
}

const DEFAULT_SECTIONS: MaterialTemplateField[] = [
  { id: 'objectives', label: 'Learning Objectives', type: 'richtext', required: true },
  { id: 'lesson_content', label: 'Core Lesson Content', type: 'richtext', required: true },
  { id: 'reflection', label: 'Practice & Reflection', type: 'text', required: false },
]

const PRESET_TEMPLATES: Array<{
  title: string
  description: string
  fields: MaterialTemplateField[]
}> = [
  {
    title: 'Standard Gurukul Lesson',
    description: 'Core objectives, rich instructional content, and practice reflection',
    fields: DEFAULT_SECTIONS,
  },
  {
    title: 'Guided Reading & Scriptural Study',
    description: 'Context overview, primary passage commentary, glossary & key takeaways',
    fields: [
      { id: 'context', label: 'Historical & Scriptural Context', type: 'richtext', required: true },
      { id: 'reading', label: 'Primary Reading & Commentary', type: 'richtext', required: true },
      { id: 'glossary', label: 'Key Terms & Takeaways', type: 'bullets', required: false },
    ],
  },
  {
    title: 'Interactive Workshop / Lab',
    description: 'Hands-on demonstration steps, student activity & assessment checklist',
    fields: [
      { id: 'prep', label: 'Preparation & Materials Needed', type: 'bullets', required: true },
      { id: 'walkthrough', label: 'Step-by-Step Activity Guide', type: 'richtext', required: true },
      { id: 'rubric', label: 'Self-Check & Rubric', type: 'text', required: false },
    ],
  },
]

const QUILL_MODULES = {
  toolbar: [
    [{ header: [2, 3, false] }],
    ['bold', 'italic', 'underline', 'blockquote'],
    [{ list: 'ordered' }, { list: 'bullet' }],
    ['link', 'clean'],
  ],
}

export const CourseMaterialManagement: React.FC<CourseMaterialManagementProps> = ({
  mode,
  allowedCourseIds,
  initialCourseId,
  compactHeader = false,
  onClose,
}) => {
  const navigate = useNavigate()
  const { user: authUser } = useSupabaseAuth()
  const { user: websiteUser } = useWebsiteAuth()
  const { getUserRole } = usePermissions()
  const currentUserId = authUser?.id || websiteUser?.id || ''
  const activeRole = getUserRole()
  const isTeacherAdminReviewer = mode === 'teacher_admin' || activeRole === 'teacher_admin'
  const canCollaborateAsReviewer = isTeacherAdminReviewer || mode === 'admin'

  const [courses, setCourses] = useState<Course[]>([])
  const [teachers, setTeachers] = useState<Array<{ id: string; full_name: string; email: string }>>([])
  const [templates, setTemplates] = useState<CourseMaterialTemplateRecord[]>([])
  const [materials, setMaterials] = useState<CourseMaterialRecord[]>([])
  const [loading, setLoading] = useState(true)

  const [selectedCourseId, setSelectedCourseId] = useState<string>(initialCourseId || 'all')
  const [statusFilter, setStatusFilter] = useState<'all' | MaterialStatus>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [groupByModule, setGroupByModule] = useState(true)
  const [viewingMaterial, setViewingMaterial] = useState<CourseMaterialRecord | null>(null)
  const [showAuthorModal, setShowAuthorModal] = useState(false)
  const [showTemplateModal, setShowTemplateModal] = useState(false)
  const [rejectTarget, setRejectTarget] = useState<CourseMaterialRecord | null>(null)
  const [rejectFeedback, setRejectFeedback] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<CourseMaterialRecord | null>(null)
  const [saving, setSaving] = useState(false)

  // Material authoring state (includes full LMS curriculum metadata)
  const [matForm, setMatForm] = useState<{
    id?: string
    course_id: string
    template_id: string
    author_id: string
    title: string
    description: string
    material_type: MaterialType
    external_video_url: string
    content_data: Record<string, string>
    review_note: string
    module_name: string
    lesson_order: number
    duration_minutes: number
    difficulty_level: NonNullable<MaterialLmsMeta['difficulty_level']>
    file: File | null
  }>({
    course_id: '',
    template_id: '',
    author_id: '',
    title: '',
    description: '',
    material_type: 'template_authored',
    external_video_url: '',
    content_data: {},
    review_note: '',
    module_name: 'Module 1: Core Curriculum',
    lesson_order: 1,
    duration_minutes: 20,
    difficulty_level: 'Beginner',
    file: null,
  })

  // Admin / Teacher-Admin full Template CRUD builder state
  const [tplId, setTplId] = useState<string | undefined>(undefined)
  const [tplTitle, setTplTitle] = useState('Standard Gurukul Lesson Material Template')
  const [tplDescription, setTplDescription] = useState('')
  const [tplIsActive, setTplIsActive] = useState(true)
  const [tplSections, setTplSections] = useState<MaterialTemplateField[]>(DEFAULT_SECTIONS)

  useEffect(() => {
    if (initialCourseId) {
      setSelectedCourseId(initialCourseId)
      setMatForm((prev) => ({ ...prev, course_id: initialCourseId }))
    }
  }, [initialCourseId])

  const loadAll = useCallback(async () => {
    setLoading(true)
    try {
      const [courseList, tplList, matList, usersList] = await Promise.all([
        mode === 'teacher' && currentUserId
          ? getTeacherCourses(currentUserId).catch(() => [])
          : getCourses({}).then((r) => r.courses).catch(() => []),
        getCourseMaterialTemplates(),
        getCourseMaterials(),
        mode === 'admin' || mode === 'teacher_admin'
          ? getAllUsers().catch(() => [])
          : Promise.resolve([]),
      ])
      setCourses(courseList)
      setTemplates(tplList)
      setMaterials(matList)
      const teacherList = (usersList || [])
        .filter((u) => (u.role || '').toLowerCase() === 'teacher')
        .map((u) => ({
          id: u.id,
          full_name: u.full_name || u.email,
          email: u.email,
        }))
      setTeachers(teacherList)
      setMatForm((prev) => ({
        ...prev,
        course_id: initialCourseId || prev.course_id || courseList[0]?.id || '',
        template_id: prev.template_id || tplList[0]?.id || '',
        author_id: prev.author_id || teacherList[0]?.id || '',
      }))
    } finally {
      setLoading(false)
    }
  }, [mode, currentUserId, initialCourseId])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  const courseNameMap = useMemo(
    () => new Map(courses.map((c) => [c.id, c.title])),
    [courses],
  )

  const visibleMaterials = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return materials
      .filter((m) => {
        if (selectedCourseId !== 'all' && m.course_id !== selectedCourseId) return false
        if (mode === 'student') {
          if (m.status !== 'Published') return false
          if (allowedCourseIds && !allowedCourseIds.includes(m.course_id)) return false
        } else if (mode === 'teacher') {
          const teacherCourseIds = new Set(courses.map((c) => c.id))
          if (!teacherCourseIds.has(m.course_id) && m.author_id !== currentUserId) return false
        }
        if (mode !== 'student' && statusFilter !== 'all' && m.status !== statusFilter) return false
        if (q) {
          const modName = extractLmsMeta(m).module_name.toLowerCase()
          const matches =
            m.title.toLowerCase().includes(q) ||
            (m.description || '').toLowerCase().includes(q) ||
            modName.includes(q) ||
            (courseNameMap.get(m.course_id) || '').toLowerCase().includes(q)
          if (!matches) return false
        }
        return true
      })
      .sort((a, b) => {
        const ma = extractLmsMeta(a)
        const mb = extractLmsMeta(b)
        if (ma.module_name !== mb.module_name) return ma.module_name.localeCompare(mb.module_name)
        if (ma.lesson_order !== mb.lesson_order) return ma.lesson_order - mb.lesson_order
        return a.created_at.localeCompare(b.created_at)
      })
  }, [
    materials,
    selectedCourseId,
    mode,
    allowedCourseIds,
    courses,
    currentUserId,
    statusFilter,
    searchQuery,
    courseNameMap,
  ])

  const groupedByModule = useMemo(() => {
    const groups = new Map<string, CourseMaterialRecord[]>()
    for (const mat of visibleMaterials) {
      const mod = extractLmsMeta(mat).module_name
      const list = groups.get(mod) || []
      list.push(mat)
      groups.set(mod, list)
    }
    return Array.from(groups.entries())
  }, [visibleMaterials])

  const activeTemplates = useMemo(
    () => templates.filter((t) => t.is_active),
    [templates],
  )

  const activeTemplateFields = useMemo(() => {
    const tpl = templates.find((t) => t.id === matForm.template_id)
    return tpl?.structure_schema?.length ? tpl.structure_schema : DEFAULT_SECTIONS
  }, [templates, matForm.template_id])

  const getCoursePlaylist = (courseId: string) =>
    visibleMaterials.filter((m) => m.course_id === courseId)

  const openNewMaterialModal = () => {
    const targetCourseId = initialCourseId || (selectedCourseId !== 'all' ? selectedCourseId : courses[0]?.id || '')
    const nextOrder =
      materials.filter((m) => m.course_id === targetCourseId).length + 1
    setMatForm({
      course_id: targetCourseId,
      template_id: activeTemplates[0]?.id || templates[0]?.id || '',
      author_id: teachers[0]?.id || currentUserId || '',
      title: '',
      description: '',
      material_type: 'template_authored',
      external_video_url: '',
      content_data: {},
      review_note: '',
      module_name: 'Module 1: Core Curriculum',
      lesson_order: nextOrder,
      duration_minutes: 20,
      difficulty_level: 'Beginner',
      file: null,
    })
    setShowAuthorModal(true)
  }

  const openEditMaterialModal = (mat: CourseMaterialRecord) => {
    const cleanContent: Record<string, string> = {}
    for (const [k, v] of Object.entries(mat.content_data || {})) {
      if (!k.startsWith('__') && typeof v === 'string') cleanContent[k] = v
    }
    const lms = extractLmsMeta(mat)
    setMatForm({
      id: mat.id,
      course_id: mat.course_id,
      template_id: mat.template_id || activeTemplates[0]?.id || templates[0]?.id || '',
      author_id: mat.author_id || teachers[0]?.id || '',
      title: mat.title,
      description: mat.description || '',
      material_type: mat.material_type,
      external_video_url: mat.external_video_url || '',
      content_data: {
        ...cleanContent,
        ...(mat.content_data?.__meta
          ? { __meta: mat.content_data.__meta as unknown as string }
          : {}),
      },
      review_note: mat.review_feedback || '',
      module_name: lms.module_name,
      lesson_order: lms.lesson_order,
      duration_minutes: lms.duration_minutes,
      difficulty_level: lms.difficulty_level,
      file: null,
    })
    setShowAuthorModal(true)
  }

  const handleSaveMaterial = async (
    action: 'draft' | 'submit_to_admin' | 'send_to_teacher' | 'publish',
  ) => {
    if (!matForm.course_id || !matForm.title.trim()) {
      toast.error('Course and title are required')
      return
    }
    if (action === 'send_to_teacher' && !matForm.author_id) {
      toast.error('Select a collaborating teacher to send this material for edits')
      return
    }
    setSaving(true)
    try {
      const resolvedAuthorId = canCollaborateAsReviewer
        ? matForm.author_id || currentUserId || null
        : currentUserId || null
      const nextStatus: CourseMaterialRecord['status'] =
        action === 'publish'
          ? 'Published'
          : action === 'send_to_teacher'
            ? 'Changes Requested'
            : 'Draft'

      const actionLabel =
        action === 'publish'
          ? 'Published'
          : action === 'send_to_teacher'
            ? 'Changes Requested'
            : action === 'draft' && canCollaborateAsReviewer
              ? 'Draft Saved'
              : undefined

      const saved = await saveCourseMaterial({
        id: matForm.id,
        course_id: matForm.course_id,
        template_id: matForm.template_id || null,
        title: matForm.title,
        description: matForm.description,
        material_type: matForm.material_type,
        file: matForm.file,
        external_video_url: matForm.external_video_url,
        content_data: matForm.content_data,
        status: nextStatus,
        author_id: resolvedAuthorId,
        review_feedback:
          action === 'send_to_teacher'
            ? matForm.review_note.trim() || 'Shared by Teacher Admin for teacher collaboration & edits'
            : action === 'publish'
              ? null
              : matForm.review_note.trim() || undefined,
        actor_id: currentUserId || null,
        action_label: actionLabel,
        lms_meta: {
          module_name: matForm.module_name,
          lesson_order: Number(matForm.lesson_order) || 1,
          duration_minutes: Number(matForm.duration_minutes) || 15,
          difficulty_level: matForm.difficulty_level,
        },
      })

      if (action === 'submit_to_admin') {
        await submitCourseMaterialForReview(saved)
        toast.success('Material submitted to Teacher Admin for review ("Pending Approval")')
      } else if (action === 'send_to_teacher') {
        toast.success('Material assigned & sent to teacher for edits ("Changes Requested")')
      } else if (action === 'publish') {
        toast.success('Course material approved & published')
      } else {
        toast.success('Course material saved as Draft')
      }
      setShowAuthorModal(false)
      await loadAll()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save material')
    } finally {
      setSaving(false)
    }
  }

  const resetTemplateBuilder = () => {
    setTplId(undefined)
    setTplTitle('Standard Gurukul Lesson Material Template')
    setTplDescription('')
    setTplIsActive(true)
    setTplSections(DEFAULT_SECTIONS)
  }

  const loadTemplateForEdit = (tpl: CourseMaterialTemplateRecord) => {
    setTplId(tpl.id)
    setTplTitle(tpl.title)
    setTplDescription(tpl.description || '')
    setTplIsActive(tpl.is_active)
    setTplSections(
      tpl.structure_schema?.length
        ? tpl.structure_schema.map((s) => ({ ...s }))
        : DEFAULT_SECTIONS,
    )
  }

  const moveTemplateSection = (idx: number, direction: -1 | 1) => {
    const nextIdx = idx + direction
    if (nextIdx < 0 || nextIdx >= tplSections.length) return
    const next = [...tplSections]
    const [moved] = next.splice(idx, 1)
    next.splice(nextIdx, 0, moved)
    setTplSections(next)
  }

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!tplTitle.trim() || tplSections.length === 0) {
      toast.error('Template title and at least one section are required')
      return
    }
    setSaving(true)
    try {
      await saveCourseMaterialTemplate({
        id: tplId,
        title: tplTitle,
        description: tplDescription,
        structure_schema: tplSections.map((s) => ({
          ...s,
          label: s.label.trim() || 'Untitled Section',
        })),
        is_active: tplIsActive,
        created_by: currentUserId || null,
      })
      toast.success(tplId ? 'Course material template updated' : 'Course material template created')
      resetTemplateBuilder()
      await loadAll()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save template')
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteTemplate = async (id: string, title: string) => {
    setSaving(true)
    try {
      await deleteCourseMaterialTemplate(id)
      toast.success(`Deleted template "${title}"`)
      if (tplId === id) resetTemplateBuilder()
      await loadAll()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete template')
    } finally {
      setSaving(false)
    }
  }

  const handleDuplicateMaterial = async (mat: CourseMaterialRecord) => {
    try {
      await duplicateCourseMaterial(mat, currentUserId || null)
      toast.success(`Duplicated "${mat.title}" as Draft`)
      await loadAll()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to duplicate material')
    }
  }

  const handleConfirmDeleteMaterial = async () => {
    if (!deleteTarget) return
    setSaving(true)
    try {
      await deleteCourseMaterial(deleteTarget.id)
      toast.success(`Deleted "${deleteTarget.title}"`)
      setDeleteTarget(null)
      await loadAll()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete material')
    } finally {
      setSaving(false)
    }
  }

  const renderMaterialCard = (mat: CourseMaterialRecord) => {
    const meta = ((mat.content_data as Record<string, unknown> | null)?.__meta || {}) as {
      revision?: number
      review_history?: MaterialReviewHistoryEntry[]
    }
    const revisionCount = Number(meta.revision || 1)
    const history = Array.isArray(meta.review_history) ? meta.review_history : []
    const lms = extractLmsMeta(mat)
    const canTeacherEdit =
      mode === 'teacher' && (mat.author_id === currentUserId || !mat.author_id)
    const canDeleteMaterial =
      canCollaborateAsReviewer ||
      (canTeacherEdit && (mat.status === 'Draft' || mat.status === 'Changes Requested'))

    return (
      <div
        key={mat.id}
        className="bg-white rounded-xl border border-gray-200 hover:border-orange-300 transition-colors p-4 flex flex-col justify-between gap-3 shadow-sm"
      >
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2 min-w-0">
              {mat.material_type === 'external_video' ? (
                <VideoCameraIcon className="h-5 w-5 text-purple-600 shrink-0 mt-0.5" />
              ) : mat.material_type === 'template_authored' ? (
                <BookOpenIcon className="h-5 w-5 text-orange-600 shrink-0 mt-0.5" />
              ) : (
                <DocumentTextIcon className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-orange-700">
                  Lesson {lms.lesson_order} • {lms.duration_minutes} min • {lms.difficulty_level}
                </div>
                <h3 className="font-semibold text-gray-900 text-sm leading-snug">{mat.title}</h3>
              </div>
            </div>
            {mode !== 'student' && (
              <Badge
                className={
                  mat.status === 'Published'
                    ? 'bg-emerald-100 text-emerald-800 shrink-0'
                    : mat.status === 'Pending Approval'
                      ? 'bg-blue-100 text-blue-800 shrink-0'
                      : mat.status === 'Changes Requested'
                        ? 'bg-red-100 text-red-800 shrink-0'
                        : 'bg-gray-100 text-gray-800 shrink-0'
                }
              >
                {mat.status}
              </Badge>
            )}
          </div>

          {mat.description && (
            <p className="text-xs text-gray-600 line-clamp-2">{mat.description}</p>
          )}

          <div className="text-xs text-gray-500 flex items-center justify-between gap-2">
            <span className="truncate">
              {courseNameMap.get(mat.course_id) || 'Course Material'} •{' '}
              {mat.material_type.replace('_', ' ')}
            </span>
            {mode !== 'student' && (
              <span className="font-mono text-[11px] text-gray-400 shrink-0">
                v{revisionCount}
              </span>
            )}
          </div>

          {mode !== 'student' && mat.review_feedback && (
            <div className="text-xs bg-red-50 border border-red-200 text-red-800 rounded p-2">
              <strong>Review Note:</strong> {mat.review_feedback}
            </div>
          )}

          {mode !== 'student' && history.length > 0 && (
            <div className="text-[11px] text-gray-500 flex items-center gap-1">
              <ClockIcon className="h-3.5 w-3.5 shrink-0" />
              <span>
                {history.length} workflow event{history.length > 1 ? 's' : ''} (Latest:{' '}
                {history[history.length - 1].action})
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-gray-100">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={mode === 'student' ? 'primary' : 'outline'}
              onClick={() => setViewingMaterial(mat)}
              className={
                mode === 'student'
                  ? 'bg-orange-600 hover:bg-orange-700 text-white inline-flex items-center gap-1'
                  : 'inline-flex items-center gap-1'
              }
            >
              <EyeIcon className="h-3.5 w-3.5" />
              {mode === 'student' ? 'Open Lesson' : 'LMS Reader / Preview'}
            </Button>
            <button
              type="button"
              onClick={() => navigate(`/materials/${mat.id}`)}
              className="text-xs text-orange-600 hover:underline cursor-pointer"
            >
              Full Page
            </button>
          </div>

          {(canTeacherEdit || canCollaborateAsReviewer) && (
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                size="sm"
                variant="outline"
                onClick={() => openEditMaterialModal(mat)}
                className="inline-flex items-center gap-1"
              >
                <PencilSquareIcon className="h-3.5 w-3.5" />
                Edit
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleDuplicateMaterial(mat)}
                title="Duplicate lesson as Draft"
                className="px-2"
              >
                <DocumentDuplicateIcon className="h-3.5 w-3.5" />
              </Button>
              {canDeleteMaterial && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setDeleteTarget(mat)}
                  title="Delete material"
                  className="px-2 text-red-600 border-red-200 hover:bg-red-50"
                >
                  <TrashIcon className="h-3.5 w-3.5" />
                </Button>
              )}
              {canTeacherEdit && (mat.status === 'Draft' || mat.status === 'Changes Requested') && (
                <Button
                  size="sm"
                  onClick={async () => {
                    await submitCourseMaterialForReview(mat)
                    toast.success('Submitted to Teacher Admin for approval')
                    await loadAll()
                  }}
                  className="bg-blue-600 hover:bg-blue-700 text-white inline-flex items-center gap-1"
                >
                  <PaperAirplaneIcon className="h-3.5 w-3.5" />
                  Submit to Teacher Admin
                </Button>
              )}
            </div>
          )}

          {isTeacherAdminReviewer && mat.status === 'Pending Approval' && (
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                onClick={async () => {
                  await reviewCourseMaterial(mat.id, currentUserId, 'Published')
                  toast.success('Course material approved & published')
                  await loadAll()
                }}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <CheckCircleIcon className="h-3.5 w-3.5 mr-1" />
                Approve &amp; Publish
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setRejectTarget(mat)
                  setRejectFeedback('')
                }}
                className="text-red-600 border-red-200"
              >
                <XCircleIcon className="h-3.5 w-3.5 mr-1" />
                Push Back
              </Button>
            </div>
          )}

          {canCollaborateAsReviewer && mat.status !== 'Pending Approval' && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setRejectTarget(mat)
                setRejectFeedback(mat.review_feedback || '')
              }}
              className="text-amber-700 border-amber-200 hover:bg-amber-50"
            >
              <PaperAirplaneIcon className="h-3.5 w-3.5 mr-1" />
              Send for Teacher Edit
            </Button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1
            className={
              compactHeader ? 'text-lg font-bold text-gray-900' : 'text-2xl font-bold text-gray-900'
            }
          >
            {mode === 'student'
              ? 'Course Curriculum & Learning Materials'
              : initialCourseId
                ? `Course Materials (LMS) — ${courseNameMap.get(initialCourseId) || 'Selected Course'}`
                : 'LMS Course Materials & Curriculum Builder'}
          </h1>
          <p className="text-sm text-gray-600 mt-0.5">
            {mode === 'student'
              ? 'Structured module lessons, rich study guides, video lectures, and DRM-protected reading view.'
              : 'Industry-standard template CRUD, rich WYSIWYG lesson authoring, tracked multi-edit review, and LMS reader.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {visibleMaterials.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setViewingMaterial(visibleMaterials[0])}
              className="inline-flex items-center gap-1.5 border-orange-300 text-orange-700 hover:bg-orange-50"
            >
              <BookOpenIcon className="h-4 w-4" />
              Launch LMS Reader
            </Button>
          )}
          {(mode === 'admin' || mode === 'teacher_admin') && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                resetTemplateBuilder()
                setShowTemplateModal(true)
              }}
            >
              Manage Templates ({templates.length})
            </Button>
          )}
          {mode !== 'student' && (
            <Button
              size="sm"
              onClick={openNewMaterialModal}
              className="bg-orange-600 hover:bg-orange-700 text-white"
            >
              <PlusIcon className="h-4 w-4 mr-1" />
              Add Lesson / Material
            </Button>
          )}
          {onClose && (
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Close
            </Button>
          )}
        </div>
      </div>

      {/* Filter & Syllabus Search Toolbar */}
      <div className="bg-white p-3.5 rounded-xl border border-gray-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {!initialCourseId && (
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-gray-600">Course:</label>
              <select
                value={selectedCourseId}
                onChange={(e) => setSelectedCourseId(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm bg-white"
              >
                <option value="all">All Accessible Courses</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="relative">
            <MagnifyingGlassIcon className="h-4 w-4 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search lessons or modules..."
              className="pl-8 pr-3 py-1.5 text-sm border border-gray-300 rounded-lg w-52 sm:w-64"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode !== 'student' &&
            (['all', 'Published', 'Pending Approval', 'Changes Requested', 'Draft'] as const).map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                    statusFilter === st
                      ? 'bg-orange-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {st === 'all' ? 'All' : st}
                </button>
              ),
            )}
          <button
            type="button"
            onClick={() => setGroupByModule((prev) => !prev)}
            className="px-2.5 py-1 rounded-lg text-xs font-medium border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 cursor-pointer"
          >
            {groupByModule ? 'View: Syllabus Modules' : 'View: Flat Grid'}
          </button>
        </div>
      </div>

      {/* Industry-Standard LMS Reader Modal */}
      {viewingMaterial && (
        <div className="fixed inset-0 z-[170] bg-black/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="w-full max-w-6xl my-auto">
            <SecureMaterialViewer
              material={viewingMaterial}
              playlist={getCoursePlaylist(viewingMaterial.course_id)}
              courseTitle={courseNameMap.get(viewingMaterial.course_id)}
              onSelectMaterial={(next) => setViewingMaterial(next)}
              onClose={() => setViewingMaterial(null)}
            />
          </div>
        </div>
      )}

      {/* Material Syllabus / Cards Display */}
      {loading ? (
        <div className="p-8 text-center text-sm text-gray-500 bg-white rounded-xl border">
          Loading course curriculum...
        </div>
      ) : visibleMaterials.length === 0 ? (
        <div className="p-8 text-center text-sm text-gray-500 bg-white rounded-xl border">
          No course materials available for the selected course yet.
        </div>
      ) : groupByModule ? (
        <div className="space-y-6">
          {groupedByModule.map(([modName, items]) => (
            <div key={modName} className="space-y-3">
              <div className="flex items-center justify-between border-b border-gray-200 pb-2">
                <h2 className="text-sm sm:text-base font-bold text-gray-900 flex items-center gap-2">
                  <BookOpenIcon className="h-4 w-4 text-orange-600" />
                  {modName}
                </h2>
                <span className="text-xs text-gray-500">
                  {items.length} lesson{items.length > 1 ? 's' : ''}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {items.map(renderMaterialCard)}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleMaterials.map(renderMaterialCard)}
        </div>
      )}

      {/* Material Authoring / In-Portal Rich Editor Modal */}
      {showAuthorModal && (
        <div className="fixed inset-0 z-[170] bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b flex items-center justify-between">
              <h3 className="font-bold text-gray-900">
                {matForm.id ? 'Edit Course Material (In-Portal LMS)' : 'Author New Course Material'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAuthorModal(false)}
                className="text-xs text-gray-500 hover:text-gray-800 cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Course *</label>
                  <select
                    value={matForm.course_id}
                    onChange={(e) => setMatForm({ ...matForm, course_id: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Material Source Type
                  </label>
                  <select
                    value={matForm.material_type}
                    onChange={(e) =>
                      setMatForm({ ...matForm, material_type: e.target.value as MaterialType })
                    }
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
                  >
                    <option value="template_authored">Draft Using Admin Template (Rich LMS)</option>
                    <option value="file_upload">Upload File (PDF / PPT / Image) + Notes</option>
                    <option value="external_video">External Video Link (YouTube / OneDrive)</option>
                  </select>
                </div>
              </div>

              {/* LMS Syllabus Structure Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-orange-50/60 border border-orange-100 rounded-xl p-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Module / Unit Name
                  </label>
                  <input
                    type="text"
                    value={matForm.module_name}
                    onChange={(e) => setMatForm({ ...matForm, module_name: e.target.value })}
                    placeholder="Module 1: Core Curriculum"
                    className="w-full border border-gray-300 rounded-lg px-3 py-1.5 text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Lesson Order #
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={matForm.lesson_order}
                    onChange={(e) =>
                      setMatForm({ ...matForm, lesson_order: Number(e.target.value) || 1 })
                    }
                    className="w-full border border-gray-300 rounded-lg px-3 py-1.5 text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Est. Duration (min)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={matForm.duration_minutes}
                    onChange={(e) =>
                      setMatForm({ ...matForm, duration_minutes: Number(e.target.value) || 15 })
                    }
                    className="w-full border border-gray-300 rounded-lg px-3 py-1.5 text-sm bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Lesson Title *
                  </label>
                  <input
                    type="text"
                    value={matForm.title}
                    onChange={(e) => setMatForm({ ...matForm, title: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Difficulty Level
                  </label>
                  <select
                    value={matForm.difficulty_level}
                    onChange={(e) =>
                      setMatForm({
                        ...matForm,
                        difficulty_level: e.target.value as NonNullable<
                          MaterialLmsMeta['difficulty_level']
                        >,
                      })
                    }
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Summary / Overview Notes
                </label>
                <textarea
                  rows={2}
                  value={matForm.description}
                  onChange={(e) => setMatForm({ ...matForm, description: e.target.value })}
                  placeholder="Brief lesson summary visible to students & reviewers"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>

              {matForm.material_type === 'external_video' ? (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    External Video URL (YouTube / OneDrive / Vimeo) *
                  </label>
                  <input
                    type="url"
                    value={matForm.external_video_url}
                    onChange={(e) =>
                      setMatForm({ ...matForm, external_video_url: e.target.value })
                    }
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
              ) : (
                <div className="space-y-4">
                  {matForm.material_type === 'file_upload' && (
                    <div className="rounded-lg border border-dashed border-gray-300 bg-gray-50 p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="block text-xs font-semibold text-gray-700">
                          Attached File (PDF / PPT / Image — Optional on Edit)
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setMatForm({ ...matForm, material_type: 'template_authored' })
                          }
                          className="text-xs font-semibold text-orange-600 hover:underline cursor-pointer"
                        >
                          Switch to In-Portal Template Only
                        </button>
                      </div>
                      <input
                        type="file"
                        accept=".pdf,.ppt,.pptx,.png,.jpg,.jpeg,.webp"
                        onChange={(e) =>
                          setMatForm({ ...matForm, file: e.target.files?.[0] || null })
                        }
                        className="w-full text-xs"
                      />
                      <p className="text-[11px] text-gray-500">
                        Edit the structured rich-text document sections below directly inside the
                        portal. Changes are versioned and highlighted for Teacher Admin review.
                      </p>
                    </div>
                  )}

                  {templates.length > 0 && (
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Template Structure
                      </label>
                      <select
                        value={matForm.template_id}
                        onChange={(e) => setMatForm({ ...matForm, template_id: e.target.value })}
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
                      >
                        {(activeTemplates.length > 0 ? activeTemplates : templates).map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {activeTemplateFields.map((field) => (
                    <div key={field.id} className="space-y-1">
                      <label className="block text-xs font-semibold text-gray-700">
                        {field.label}
                        {field.required && <span className="text-red-500 ml-0.5">*</span>}
                        <span className="ml-2 text-[10px] font-normal text-gray-400 uppercase">
                          ({field.type})
                        </span>
                      </label>
                      {field.type === 'richtext' ? (
                        <div className="border border-gray-300 rounded-lg overflow-hidden bg-white">
                          <SafeReactQuill
                            value={matForm.content_data[field.label] || ''}
                            onChange={(val) =>
                              setMatForm((prev) => ({
                                ...prev,
                                content_data: {
                                  ...prev.content_data,
                                  [field.label]: val,
                                },
                              }))
                            }
                            modules={QUILL_MODULES}
                            placeholder={`Write ${field.label} with rich formatting...`}
                          />
                        </div>
                      ) : (
                        <textarea
                          rows={field.type === 'bullets' ? 4 : 3}
                          value={matForm.content_data[field.label] || ''}
                          onChange={(e) =>
                            setMatForm({
                              ...matForm,
                              content_data: {
                                ...matForm.content_data,
                                [field.label]: e.target.value,
                              },
                            })
                          }
                          placeholder={
                            field.type === 'bullets'
                              ? 'Enter key points (one bullet per line)...'
                              : `Edit ${field.label} directly inside the portal...`
                          }
                          className="w-full border border-gray-300 rounded-lg p-2.5 text-sm"
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}

              {(() => {
                const meta = (matForm.content_data as Record<string, unknown>).__meta as
                  | { version_history?: MaterialVersionSnapshot[] }
                  | undefined
                const versions = Array.isArray(meta?.version_history) ? meta.version_history : []
                if (versions.length === 0) return null
                return (
                  <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 space-y-2">
                    <div className="text-xs font-semibold text-gray-700">
                      Version Control History ({versions.length} saved revision
                      {versions.length > 1 ? 's' : ''})
                    </div>
                    <div className="max-h-32 overflow-y-auto space-y-1.5">
                      {[...versions].reverse().map((v) => (
                        <div
                          key={v.version}
                          className="flex items-center justify-between gap-2 bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-mono font-semibold text-gray-900">
                              v{v.version}
                            </span>{' '}
                            <span className="text-gray-600">({v.status})</span>{' '}
                            <span className="text-[11px] text-gray-400">
                              • {new Date(v.created_at).toLocaleString()}
                            </span>
                            {v.note && (
                              <span className="block text-[11px] text-gray-600 truncate">
                                Note: {v.note}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setMatForm((prev) => ({
                                ...prev,
                                title: v.title,
                                description: v.description || '',
                                content_data: {
                                  ...v.sections,
                                  __meta: prev.content_data.__meta,
                                },
                              }))
                            }
                            className="text-[11px] font-semibold text-orange-600 hover:underline shrink-0 cursor-pointer"
                          >
                            Restore v{v.version}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })()}

              {canCollaborateAsReviewer && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-gray-100">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Collaborating Teacher (Owner for Multi-Edit Loop)
                    </label>
                    <select
                      value={matForm.author_id}
                      onChange={(e) => setMatForm({ ...matForm, author_id: e.target.value })}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
                    >
                      <option value="">-- Select Teacher Owner --</option>
                      {teachers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.full_name} ({t.email})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Revision / Collaboration Note (sent to teacher)
                    </label>
                    <input
                      type="text"
                      value={matForm.review_note}
                      onChange={(e) => setMatForm({ ...matForm, review_note: e.target.value })}
                      placeholder="e.g., Add examples for Module 2 & resubmit"
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-2 pt-3 border-t">
                <Button variant="outline" onClick={() => setShowAuthorModal(false)}>
                  Cancel
                </Button>
                <Button
                  variant="outline"
                  disabled={saving}
                  onClick={() => handleSaveMaterial('draft')}
                >
                  Save Draft
                </Button>
                {canCollaborateAsReviewer ? (
                  <>
                    <Button
                      variant="outline"
                      disabled={saving}
                      onClick={() => handleSaveMaterial('send_to_teacher')}
                      className="border-amber-300 text-amber-800 hover:bg-amber-50"
                    >
                      Send to Teacher for Edits
                    </Button>
                    {isTeacherAdminReviewer && (
                      <Button
                        disabled={saving}
                        onClick={() => handleSaveMaterial('publish')}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white"
                      >
                        Approve &amp; Publish
                      </Button>
                    )}
                  </>
                ) : (
                  <Button
                    disabled={saving}
                    onClick={() => handleSaveMaterial('submit_to_admin')}
                    className="bg-orange-600 hover:bg-orange-700 text-white"
                  >
                    {matForm.id ? 'Save & Re-Submit to Teacher Admin' : 'Submit to Teacher Admin'}
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full Industry-Standard Material Template CRUD Manager Modal */}
      {showTemplateModal && (
        <div className="fixed inset-0 z-[170] bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b flex items-center justify-between bg-slate-900 text-white">
              <div>
                <h3 className="font-bold text-base">Course Material Templates (Full CRUD)</h3>
                <p className="text-xs text-slate-300">
                  Create, edit, duplicate, activate, or remove standardized LMS lesson templates
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTemplateModal(false)}
                className="text-xs bg-white/15 px-3 py-1 rounded-lg hover:bg-white/25 cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="p-6 overflow-y-auto grid grid-cols-1 lg:grid-cols-5 gap-6">
              {/* Left: Existing Templates List + Quick Presets */}
              <div className="lg:col-span-2 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wide text-gray-600">
                    Saved Templates ({templates.length})
                  </h4>
                  <button
                    type="button"
                    onClick={resetTemplateBuilder}
                    className="text-xs font-semibold text-orange-600 hover:underline cursor-pointer"
                  >
                    + New Blank
                  </button>
                </div>

                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {templates.map((t) => (
                    <div
                      key={t.id}
                      className={`p-3 rounded-xl border text-xs space-y-1.5 ${
                        tplId === t.id
                          ? 'border-orange-400 bg-orange-50/70'
                          : 'border-gray-200 bg-gray-50/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-gray-900 truncate">{t.title}</span>
                        <Badge
                          className={
                            t.is_active
                              ? 'bg-emerald-100 text-emerald-800 text-[10px]'
                              : 'bg-gray-200 text-gray-700 text-[10px]'
                          }
                        >
                          {t.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </div>
                      <div className="text-[11px] text-gray-500">
                        {t.structure_schema?.length || 0} sections
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => loadTemplateForEdit(t)}
                          className="text-xs font-medium text-blue-600 hover:underline cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTemplate(t.id, t.title)}
                          className="text-xs font-medium text-red-600 hover:underline cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                  {templates.length === 0 && (
                    <p className="text-xs text-gray-500 italic">No saved templates yet.</p>
                  )}
                </div>

                <div className="pt-3 border-t border-gray-200 space-y-1.5">
                  <div className="text-[11px] font-bold uppercase text-gray-500">
                    Quick LMS Presets
                  </div>
                  {PRESET_TEMPLATES.map((preset) => (
                    <button
                      key={preset.title}
                      type="button"
                      onClick={() => {
                        setTplId(undefined)
                        setTplTitle(preset.title)
                        setTplDescription(preset.description)
                        setTplIsActive(true)
                        setTplSections(preset.fields.map((f) => ({ ...f })))
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg border border-gray-200 hover:border-orange-300 hover:bg-orange-50/40 text-xs transition-colors cursor-pointer"
                    >
                      <div className="font-semibold text-gray-800">{preset.title}</div>
                      <div className="text-[11px] text-gray-500 truncate">{preset.description}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Right: Template Form & Section Builder */}
              <form onSubmit={handleSaveTemplate} className="lg:col-span-3 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-gray-900">
                    {tplId ? 'Edit Template' : 'Create Template'}
                  </h4>
                  <label className="inline-flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={tplIsActive}
                      onChange={(e) => setTplIsActive(e.target.checked)}
                    />
                    Active in Authoring Dropdown
                  </label>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Template Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={tplTitle}
                    onChange={(e) => setTplTitle(e.target.value)}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Description
                  </label>
                  <input
                    type="text"
                    value={tplDescription}
                    onChange={(e) => setTplDescription(e.target.value)}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-gray-700">
                      Template Sections ({tplSections.length})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setTplSections([
                          ...tplSections,
                          {
                            id: `sec-${Date.now()}`,
                            label: 'New Section',
                            type: 'richtext',
                            required: false,
                          },
                        ])
                      }
                      className="text-xs font-semibold text-orange-600 hover:underline cursor-pointer"
                    >
                      + Add Section
                    </button>
                  </div>

                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {tplSections.map((sec, idx) => (
                      <div
                        key={sec.id}
                        className="flex flex-wrap items-center gap-2 p-2.5 rounded-lg border border-gray-200 bg-gray-50"
                      >
                        <input
                          type="text"
                          value={sec.label}
                          onChange={(e) => {
                            const next = [...tplSections]
                            next[idx] = { ...sec, label: e.target.value }
                            setTplSections(next)
                          }}
                          placeholder="Section heading"
                          className="flex-1 min-w-[140px] border border-gray-300 rounded-lg px-2.5 py-1.5 text-xs bg-white"
                        />
                        <select
                          value={sec.type}
                          onChange={(e) => {
                            const next = [...tplSections]
                            next[idx] = {
                              ...sec,
                              type: e.target.value as MaterialTemplateField['type'],
                            }
                            setTplSections(next)
                          }}
                          className="border border-gray-300 rounded-lg px-2 py-1.5 text-xs bg-white"
                        >
                          <option value="richtext">Rich Text (WYSIWYG)</option>
                          <option value="text">Plain Text</option>
                          <option value="bullets">Bullet Points</option>
                        </select>
                        <label className="inline-flex items-center gap-1 text-[11px] text-gray-600">
                          <input
                            type="checkbox"
                            checked={Boolean(sec.required)}
                            onChange={(e) => {
                              const next = [...tplSections]
                              next[idx] = { ...sec, required: e.target.checked }
                              setTplSections(next)
                            }}
                          />
                          Req
                        </label>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveTemplateSection(idx, -1)}
                            className="p-1 text-gray-500 hover:text-gray-800 disabled:opacity-30 cursor-pointer"
                            title="Move up"
                          >
                            <ArrowUpIcon className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === tplSections.length - 1}
                            onClick={() => moveTemplateSection(idx, 1)}
                            className="p-1 text-gray-500 hover:text-gray-800 disabled:opacity-30 cursor-pointer"
                            title="Move down"
                          >
                            <ArrowDownIcon className="h-3.5 w-3.5" />
                          </button>
                          {tplSections.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setTplSections(tplSections.filter((_, i) => i !== idx))
                              }
                              className="p-1 text-red-600 hover:text-red-800 cursor-pointer"
                              title="Remove section"
                            >
                              <TrashIcon className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t">
                  <Button type="button" variant="outline" onClick={() => setShowTemplateModal(false)}>
                    Close
                  </Button>
                  <Button
                    type="submit"
                    disabled={saving}
                    className="bg-orange-600 hover:bg-orange-700 text-white"
                  >
                    {tplId ? 'Update Template' : 'Save New Template'}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Mandatory Feedback Modal on Rejection */}
      {rejectTarget && (
        <div className="fixed inset-0 z-[170] bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              try {
                await reviewCourseMaterial(
                  rejectTarget.id,
                  currentUserId,
                  'Changes Requested',
                  rejectFeedback,
                )
                toast.success('Material returned with mandatory review feedback')
                setRejectTarget(null)
                await loadAll()
              } catch (err) {
                toast.error(err instanceof Error ? err.message : 'Rejection failed')
              }
            }}
            className="bg-white rounded-xl max-w-md w-full p-5 space-y-4 shadow-xl"
          >
            <h3 className="font-bold text-gray-900">Request Changes / Send for Edits</h3>
            <p className="text-xs text-gray-600">
              Provide collaboration feedback for <strong>{rejectTarget.title}</strong>:
            </p>
            <textarea
              required
              rows={3}
              value={rejectFeedback}
              onChange={(e) => setRejectFeedback(e.target.value)}
              className="w-full border border-gray-300 rounded-lg p-2.5 text-sm"
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setRejectTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" className="bg-red-600 hover:bg-red-700 text-white">
                Send Feedback
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Material Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[170] bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-5 space-y-4 shadow-xl">
            <h3 className="font-bold text-gray-900">Delete Course Material</h3>
            <p className="text-xs text-gray-600">
              Are you sure you want to permanently delete <strong>{deleteTarget.title}</strong>?
              This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button
                type="button"
                disabled={saving}
                onClick={handleConfirmDeleteMaterial}
                className="bg-red-600 hover:bg-red-700 text-white"
              >
                Delete Material
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default CourseMaterialManagement
