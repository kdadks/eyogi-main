import React, { useCallback, useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import {
  AcademicCapIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  CheckCircleIcon,
  ClipboardDocumentIcon,
  DocumentDuplicateIcon,
  EyeIcon,
  PaperAirplaneIcon,
  PencilSquareIcon,
  PlusIcon,
  TrashIcon,
  XCircleIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline'
import type { Batch, Course, Quiz, QuizAnswerRecord, QuizAttempt } from '../../types'
import {
  cloneQuiz,
  createQuizWithQuestions,
  deleteQuiz,
  getQuizAttempts,
  getQuizzes,
  gradeQuizAttempt,
  publishQuizWithNotifications,
  updateQuizWithQuestions,
  type QuizQuestionInput,
} from '../../lib/api/quizzes'
import { getBatches } from '../../lib/api/batches'
import { getCourses, getTeacherCourses } from '../../lib/api/courses'
import { getAllStudents } from '../../lib/api/users'
import { useSupabaseAuth } from '../../hooks/useSupabaseAuth'
import { useWebsiteAuth } from '../../contexts/WebsiteAuthContext'
import { Button } from '../ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card'
import { Badge } from '../ui/Badge'

interface QuizManagerProps {
  mode?: 'admin' | 'teacher'
}

interface QuestionDraft {
  key: string
  id?: string
  question_text: string
  question_type: 'mcq' | 'short_answer'
  options: string[]
  correct_answer: string
  explanation: string
  points: number
}

const createEmptyQuestion = (): QuestionDraft => ({
  key: `q-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  question_text: '',
  question_type: 'mcq',
  options: ['Option A', 'Option B', 'Option C', 'Option D'],
  correct_answer: '',
  explanation: '',
  points: 1,
})

function buildQuizDeepLink(quizId: string): string {
  if (typeof window === 'undefined') return `/quizzes/${quizId}`
  const prefix = window.location.pathname.startsWith('/ssh-app') ? '/ssh-app' : ''
  return `${window.location.origin}${prefix}/quizzes/${quizId}`
}

export default function QuizManager({ mode = 'admin' }: QuizManagerProps) {
  const { profile: adminProfile } = useSupabaseAuth()
  const { user: websiteUser } = useWebsiteAuth()
  const actorId = websiteUser?.id || adminProfile?.id || ''

  const [quizzes, setQuizzes] = useState<Quiz[]>([])
  const [attempts, setAttempts] = useState<QuizAttempt[]>([])
  const [batches, setBatches] = useState<Batch[]>([])
  const [courses, setCourses] = useState<Course[]>([])
  const [students, setStudents] = useState<Array<{ id: string; full_name?: string | null; email?: string | null; student_id?: string | null }>>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  // Active workspace tab
  const [activeTab, setActiveTab] = useState<'quizzes' | 'submissions'>('quizzes')
  const [quizFilter, setQuizFilter] = useState<'all' | 'Draft' | 'Published'>('all')
  const [submissionFilter, setSubmissionFilter] = useState<'all' | 'Submitted' | 'Graded'>('all')
  const [searchQuery, setSearchQuery] = useState('')

  // Authoring / Editing Modal
  const [showBuilder, setShowBuilder] = useState(false)
  const [editingQuizId, setEditingQuizId] = useState<string | null>(null)
  const [quizScopeType, setQuizScopeType] = useState<'course' | 'standalone'>('course')
  const [courseId, setCourseId] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [passingScore, setPassingScore] = useState<number>(70)
  const [dueDate, setDueDate] = useState('')
  const [questions, setQuestions] = useState<QuestionDraft[]>([createEmptyQuestion()])

  // Preview Modal
  const [previewQuiz, setPreviewQuiz] = useState<Quiz | null>(null)

  // Publish & Parent Email Modal
  const [publishQuizTarget, setPublishQuizTarget] = useState<Quiz | null>(null)
  const [publishAudience, setPublishAudience] = useState<
    'batch' | 'course' | 'all_students' | 'selected_students'
  >('batch')
  const [publishBatchId, setPublishBatchId] = useState('')
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([])
  const [notifyParentsOnPublish, setNotifyParentsOnPublish] = useState(true)
  const [studentPickerQuery, setStudentPickerQuery] = useState('')

  // Grading Modal
  const [gradingAttempt, setGradingAttempt] = useState<QuizAttempt | null>(null)
  const [gradedAnswers, setGradedAnswers] = useState<QuizAnswerRecord[]>([])
  const [teacherFeedback, setTeacherFeedback] = useState('')
  const [notifyOnGrade, setNotifyOnGrade] = useState(true)

  const loadAll = useCallback(async () => {
    setLoading(true)
    try {
      if (mode === 'teacher') {
        if (!actorId) {
          setQuizzes([])
          setAttempts([])
          setBatches([])
          setCourses([])
          setStudents([])
          setLoading(false)
          return
        }
        const [assignedCourses, allBatches, teacherQuizzes, attemptList, studentList] =
          await Promise.all([
            getTeacherCourses(actorId),
            getBatches(),
            getQuizzes({ teacher_id: actorId }),
            getQuizAttempts(),
            getAllStudents(),
          ])
        const assignedCourseIds = new Set(assignedCourses.map((c) => c.id))
        const scopedBatches = allBatches.filter(
          (b) =>
            b.teacher_id === actorId ||
            Boolean(b.course_id && assignedCourseIds.has(b.course_id)),
        )
        // Teachers see quizzes they authored (both course-tied and standalone) plus quizzes on their courses
        const scopedQuizzes = teacherQuizzes.filter(
          (q) =>
            q.teacher_id === actorId ||
            Boolean(q.course_id && assignedCourseIds.has(q.course_id)),
        )
        const scopedQuizIds = new Set(scopedQuizzes.map((q) => q.id))
        setCourses(assignedCourses)
        setBatches(scopedBatches)
        setQuizzes(scopedQuizzes)
        setAttempts(attemptList.filter((a) => scopedQuizIds.has(a.quiz_id)))
        setStudents(studentList || [])
        setLoading(false)
        return
      }

      const [quizList, attemptList, batchList, courseRes, studentList] = await Promise.all([
        getQuizzes(),
        getQuizAttempts(),
        getBatches(),
        getCourses(),
        getAllStudents(),
      ])
      setQuizzes(quizList)
      setAttempts(attemptList)
      setBatches(batchList)
      setCourses(courseRes.courses || [])
      setStudents(studentList || [])
    } finally {
      setLoading(false)
    }
  }, [mode, actorId])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  const openCreateModal = () => {
    setEditingQuizId(null)
    setQuizScopeType('course')
    setCourseId(courses[0]?.id || '')
    setTitle('')
    setDescription('')
    setPassingScore(70)
    setDueDate('')
    setQuestions([createEmptyQuestion()])
    setShowBuilder(true)
  }

  const openEditModal = (quiz: Quiz) => {
    setEditingQuizId(quiz.id)
    const isStandalone = Boolean(quiz.is_standalone || !quiz.course_id)
    setQuizScopeType(isStandalone ? 'standalone' : 'course')
    setCourseId(quiz.course_id || '')
    setTitle(quiz.title)
    setDescription(quiz.description || '')
    setPassingScore(quiz.passing_score || 70)
    setDueDate(quiz.due_date ? quiz.due_date.slice(0, 10) : '')
    setQuestions(
      quiz.questions && quiz.questions.length > 0
        ? quiz.questions.map((q, idx) => ({
            key: q.id || `q-${idx}`,
            id: q.id,
            question_text: q.question_text,
            question_type: q.question_type,
            options: q.options && q.options.length > 0 ? q.options : ['Option A', 'Option B'],
            correct_answer: q.correct_answer || '',
            explanation: q.explanation || '',
            points: q.points || 1,
          }))
        : [createEmptyQuestion()],
    )
    setShowBuilder(true)
  }

  const handleSaveQuiz = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) {
      toast.error('Please enter a quiz title.')
      return
    }
    if (quizScopeType === 'course') {
      if (!courseId) {
        toast.error('Please select a course or switch to Standalone / General Quiz.')
        return
      }
      if (mode === 'teacher' && !courses.some((c) => c.id === courseId)) {
        toast.error('You can only link course quizzes to courses assigned to you.')
        return
      }
    }
    const validQuestions: QuizQuestionInput[] = questions
      .filter((q) => q.question_text.trim().length > 0)
      .map((q) => ({
        id: q.id,
        question_text: q.question_text.trim(),
        question_type: q.question_type,
        options:
          q.question_type === 'mcq'
            ? q.options.map((o) => o.trim()).filter(Boolean)
            : [],
        correct_answer: q.correct_answer.trim(),
        explanation: q.explanation.trim(),
        points: Math.max(1, Number(q.points) || 1),
      }))

    if (validQuestions.length === 0) {
      toast.error('Please add at least one question with text.')
      return
    }

    setSubmitting(true)
    const payload = {
      course_id: quizScopeType === 'course' ? courseId : null,
      is_standalone: quizScopeType === 'standalone',
      title: title.trim(),
      description: description.trim(),
      passing_score: Math.min(100, Math.max(1, Number(passingScore) || 70)),
      due_date: dueDate ? new Date(`${dueDate}T23:59:59Z`).toISOString() : null,
      questions: validQuestions,
    }

    const res = editingQuizId
      ? await updateQuizWithQuestions(editingQuizId, payload)
      : await createQuizWithQuestions({ ...payload, teacher_id: actorId })

    setSubmitting(false)
    if (res.error) {
      toast.error(res.error)
      return
    }
    toast.success(editingQuizId ? 'Quiz updated' : 'Quiz created as Draft')
    setShowBuilder(false)
    await loadAll()
  }

  const openPublishModal = (quiz: Quiz) => {
    setPublishQuizTarget(quiz)
    const isStandalone = Boolean(quiz.is_standalone || !quiz.course_id)
    if (isStandalone) {
      setPublishAudience(
        quiz.target_student_ids && quiz.target_student_ids.length > 0
          ? 'selected_students'
          : 'all_students',
      )
    } else if (quiz.batch_id) {
      setPublishAudience('batch')
      setPublishBatchId(quiz.batch_id)
    } else {
      const courseBatches = batches.filter((b) => b.course_id === quiz.course_id)
      setPublishAudience(courseBatches.length > 0 ? 'batch' : 'course')
      setPublishBatchId(courseBatches[0]?.id || '')
    }
    setSelectedStudentIds(quiz.target_student_ids || [])
    setNotifyParentsOnPublish(true)
    setStudentPickerQuery('')
  }

  const handleConfirmPublish = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!publishQuizTarget) return
    if (publishAudience === 'batch' && !publishBatchId) {
      toast.error('Please select an active batch.')
      return
    }
    if (publishAudience === 'selected_students' && selectedStudentIds.length === 0) {
      toast.error('Select at least one student to assign this quiz to.')
      return
    }

    setSubmitting(true)
    const res = await publishQuizWithNotifications({
      quizId: publishQuizTarget.id,
      targetAudience: publishAudience,
      batchId: publishAudience === 'batch' ? publishBatchId : null,
      targetStudentIds: publishAudience === 'selected_students' ? selectedStudentIds : [],
      notifyParents: notifyParentsOnPublish,
    })
    setSubmitting(false)

    if (res.error) {
      toast.error(res.error)
      return
    }

    if (notifyParentsOnPublish) {
      if (res.sentCount > 0) {
        toast.success(
          `Quiz published! Sent ${res.sentCount} quiz deep-link email(s) to registered parent/student email(s).`,
        )
      } else if (res.recipientCount === 0) {
        toast.success('Quiz published! (No enrolled/selected parent emails matched yet.)')
      } else {
        toast.success('Quiz published! Deep link copied/ready to share.')
      }
    } else {
      toast.success('Quiz published')
    }
    setPublishQuizTarget(null)
    await loadAll()
  }

  const handleClone = async (quizId: string) => {
    const res = await cloneQuiz(quizId, actorId)
    if (res.error) {
      toast.error(res.error)
      return
    }
    toast.success('Quiz cloned as Draft')
    await loadAll()
  }

  const handleDeleteQuiz = async (quiz: Quiz) => {
    if (!window.confirm(`Delete "${quiz.title}"? Existing submissions for this quiz will also be removed.`)) {
      return
    }
    const res = await deleteQuiz(quiz.id)
    if (res.error) {
      toast.error(res.error)
      return
    }
    toast.success('Quiz deleted')
    await loadAll()
  }

  const handleCopyDeepLink = async (quizId: string) => {
    const url = buildQuizDeepLink(quizId)
    try {
      await navigator.clipboard.writeText(url)
      toast.success('Quiz deep link copied to clipboard')
    } catch {
      toast.success(`Quiz link: ${url}`)
    }
  }

  const buildPreviewFromDraft = (): Quiz => ({
    id: editingQuizId || 'preview',
    course_id: quizScopeType === 'course' ? courseId : null,
    teacher_id: actorId,
    title: title.trim() || 'Untitled Quiz',
    description: description.trim() || null,
    status: 'Draft',
    passing_score: passingScore,
    due_date: dueDate || null,
    is_standalone: quizScopeType === 'standalone',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    course: courses.find((c) => c.id === courseId) || null,
    questions: questions
      .filter((q) => q.question_text.trim())
      .map((q, idx) => ({
        id: q.id || `prev-${idx}`,
        quiz_id: editingQuizId || 'preview',
        question_text: q.question_text,
        question_type: q.question_type,
        options: q.question_type === 'mcq' ? q.options.filter((o) => o.trim()) : [],
        correct_answer: q.correct_answer || null,
        explanation: q.explanation || null,
        points: q.points || 1,
        sort_order: idx,
      })),
  })

  const openGrading = (attempt: QuizAttempt) => {
    const quizQuestions = attempt.quiz?.questions || []
    const qMap = new Map(quizQuestions.map((q) => [q.id, q]))
    const orderedIds =
      quizQuestions.length > 0
        ? quizQuestions.map((q) => q.id)
        : (attempt.answers || []).map((a) => a.question_id)

    const initialGraded: QuizAnswerRecord[] = orderedIds.map((qId) => {
      const existing = (attempt.answers || []).find((a) => a.question_id === qId)
      const q = qMap.get(qId)
      const studentAns = (existing?.answer || '').trim()
      const expected = (q?.correct_answer || '').trim()
      const autoCorrect =
        typeof existing?.isCorrect === 'boolean'
          ? existing.isCorrect
          : expected.length > 0 && studentAns.toLowerCase() === expected.toLowerCase()

      return {
        question_id: qId,
        answer: existing?.answer || '',
        isCorrect: autoCorrect,
        correct_answer: existing?.correct_answer ?? q?.correct_answer ?? '',
        teacher_comment: existing?.teacher_comment || '',
        points_earned:
          typeof existing?.points_earned === 'number'
            ? existing.points_earned
            : autoCorrect
              ? q?.points || 1
              : 0,
      }
    })

    setGradingAttempt(attempt)
    setGradedAnswers(initialGraded)
    setTeacherFeedback(attempt.teacher_feedback || '')
    setNotifyOnGrade(true)
  }

  const handleGradeSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!gradingAttempt) return

    const wrongMissingAnswer = gradedAnswers.find(
      (a) => !a.isCorrect && !(a.correct_answer || '').trim(),
    )
    if (wrongMissingAnswer) {
      toast.error('Please provide the correct answer for every question marked Wrong.')
      return
    }

    setSubmitting(true)
    const res = await gradeQuizAttempt({
      attemptId: gradingAttempt.id,
      gradedAnswers,
      questions: gradingAttempt.quiz?.questions || [],
      passingScore: gradingAttempt.quiz?.passing_score ?? 70,
      teacherFeedback,
      notifyRecipient: notifyOnGrade,
      quizTitle: gradingAttempt.quiz?.title,
    })
    setSubmitting(false)
    if (res.error) {
      toast.error(res.error)
      return
    }
    toast.success(
      res.badgeAwarded
        ? `Marked: ${res.percentage}% — High Achiever Badge (>80%) awarded!`
        : `Marked: ${res.percentage}% (${notifyOnGrade ? 'result email sent' : 'saved'})`,
    )
    setGradingAttempt(null)
    await loadAll()
  }

  const filteredQuizzes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return quizzes.filter((item) => {
      if (quizFilter !== 'all' && item.status !== quizFilter) return false
      if (!q) return true
      return (
        item.title.toLowerCase().includes(q) ||
        (item.course?.title || 'general standalone').toLowerCase().includes(q)
      )
    })
  }, [quizzes, quizFilter, searchQuery])

  const filteredAttempts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return attempts.filter((att) => {
      if (submissionFilter !== 'all' && att.status !== submissionFilter) return false
      if (!q) return true
      return (
        (att.quiz?.title || '').toLowerCase().includes(q) ||
        (att.student?.full_name || att.student?.email || '').toLowerCase().includes(q)
      )
    })
  }, [attempts, submissionFilter, searchQuery])

  const pendingMarkingCount = attempts.filter((a) => a.status === 'Submitted').length

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <AcademicCapIcon className="h-7 w-7 text-orange-600" />
            Quiz Management &amp; Marking
          </h2>
          <p className="text-sm text-gray-600">
            Create course-linked or general quizzes, preview before publishing, email deep links to
            parents, and mark student answers with correct-answer feedback.
          </p>
        </div>
        <Button onClick={openCreateModal} className="inline-flex items-center gap-1.5 shrink-0">
          <PlusIcon className="h-4 w-4" />
          Create Quiz
        </Button>
      </div>

      {/* Sub-navigation & Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-200 pb-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('quizzes')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === 'quizzes'
                ? 'bg-orange-600 text-white shadow-sm'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            Quizzes ({quizzes.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('submissions')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors inline-flex items-center gap-2 cursor-pointer ${
              activeTab === 'submissions'
                ? 'bg-orange-600 text-white shadow-sm'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            <span>Student Submissions ({attempts.length})</span>
            {pendingMarkingCount > 0 && (
              <span className="px-2 py-0.5 text-xs rounded-full bg-amber-100 text-amber-800 font-bold">
                {pendingMarkingCount} Pending
              </span>
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search quizzes or students..."
            className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm bg-white"
          />
          {activeTab === 'quizzes' ? (
            <select
              value={quizFilter}
              onChange={(e) => setQuizFilter(e.target.value as 'all' | 'Draft' | 'Published')}
              className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm bg-white"
            >
              <option value="all">All Statuses</option>
              <option value="Draft">Draft</option>
              <option value="Published">Published</option>
            </select>
          ) : (
            <select
              value={submissionFilter}
              onChange={(e) =>
                setSubmissionFilter(e.target.value as 'all' | 'Submitted' | 'Graded')
              }
              className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm bg-white"
            >
              <option value="all">All Submissions</option>
              <option value="Submitted">Needs Marking</option>
              <option value="Graded">Marked / Graded</option>
            </select>
          )}
        </div>
      </div>

      {/* Quizzes List Tab */}
      {activeTab === 'quizzes' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Configured Quizzes ({filteredQuizzes.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-sm text-gray-500 py-6 text-center">Loading quizzes...</p>
            ) : filteredQuizzes.length === 0 ? (
              <div className="text-center py-10 space-y-3">
                <AcademicCapIcon className="h-12 w-12 text-gray-300 mx-auto" />
                <p className="text-sm text-gray-500">
                  No quizzes found. Click <strong>Create Quiz</strong> to author a course or
                  standalone assessment.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredQuizzes.map((q) => {
                  const isStandalone = Boolean(q.is_standalone || !q.course_id)
                  const subCount = attempts.filter((a) => a.quiz_id === q.id).length
                  return (
                    <div
                      key={q.id}
                      className="border border-gray-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white hover:border-orange-200 transition-colors"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-gray-900">{q.title}</span>
                          <Badge variant={q.status === 'Published' ? 'success' : 'secondary'}>
                            {q.status}
                          </Badge>
                          <Badge variant="outline">
                            {isStandalone ? 'Standalone / General' : q.course?.title || 'Course'}
                          </Badge>
                        </div>
                        <p className="text-xs text-gray-500">
                          Questions: {q.questions?.length || 0} &bull; Passing: {q.passing_score}%
                          {q.batch?.name ? ` • Batch: ${q.batch.name}` : ''}
                          {q.target_audience === 'all_students' ? ' • Audience: All Students' : ''}
                          {q.target_audience === 'selected_students' && q.target_student_ids?.length
                            ? ` • Assigned: ${q.target_student_ids.length} Student(s)`
                            : ''}
                          {subCount > 0 ? ` • ${subCount} Submission(s)` : ''}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" size="sm" onClick={() => setPreviewQuiz(q)}>
                          <EyeIcon className="h-3.5 w-3.5 mr-1" />
                          Preview
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => openEditModal(q)}>
                          <PencilSquareIcon className="h-3.5 w-3.5 mr-1" />
                          Edit
                        </Button>
                        <Button size="sm" onClick={() => openPublishModal(q)}>
                          <PaperAirplaneIcon className="h-3.5 w-3.5 mr-1" />
                          {q.status === 'Published' ? 'Republish / Email' : 'Publish'}
                        </Button>
                        {q.status === 'Published' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleCopyDeepLink(q.id)}
                          >
                            <ClipboardDocumentIcon className="h-3.5 w-3.5 mr-1" />
                            Copy Link
                          </Button>
                        )}
                        <Button variant="outline" size="sm" onClick={() => handleClone(q.id)}>
                          <DocumentDuplicateIcon className="h-3.5 w-3.5 mr-1" />
                          Clone
                        </Button>
                        <button
                          type="button"
                          onClick={() => handleDeleteQuiz(q)}
                          aria-label={`Delete ${q.title}`}
                          className="p-1.5 text-gray-400 hover:text-red-600 rounded hover:bg-red-50 cursor-pointer"
                        >
                          <TrashIcon className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Submissions & Grading Queue Tab */}
      {activeTab === 'submissions' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Student Quiz Submissions ({filteredAttempts.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {filteredAttempts.length === 0 ? (
              <p className="text-sm text-gray-500 py-8 text-center">
                No student quiz submissions match the filter yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {filteredAttempts.map((att) => (
                  <div
                    key={att.id}
                    className="border border-gray-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm bg-white"
                  >
                    <div>
                      <div className="font-semibold text-gray-900 flex flex-wrap items-center gap-2">
                        <span>{att.quiz?.title || 'Quiz'}</span>
                        <span className="text-gray-400">&mdash;</span>
                        <span>
                          {att.student?.full_name || att.student?.email || 'Enrolled Student'}
                        </span>
                        <Badge
                          variant={
                            att.status === 'Graded'
                              ? att.passed
                                ? 'success'
                                : 'secondary'
                              : 'outline'
                          }
                        >
                          {att.status === 'Submitted' ? 'Needs Marking' : att.status}
                        </Badge>
                      </div>
                      <div className="text-xs text-gray-500 mt-0.5">
                        {att.quiz?.course?.title || 'Standalone Assessment'}
                        {att.submitted_at
                          ? ` • Submitted ${new Date(att.submitted_at).toLocaleString()}`
                          : ''}
                        {att.score !== null && att.score !== undefined
                          ? ` • Score: ${att.score}% (${att.passed ? 'Passed' : 'Needs Review'})`
                          : ''}
                      </div>
                    </div>
                    <Button
                      variant={att.status === 'Submitted' ? 'primary' : 'outline'}
                      size="sm"
                      onClick={() => openGrading(att)}
                    >
                      <CheckCircleIcon className="h-4 w-4 mr-1" />
                      {att.status === 'Graded' ? 'Review / Edit Marks' : 'Mark Answers'}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Create / Edit Quiz Builder Modal */}
      {showBuilder && (
        <div
          className="fixed inset-0 z-[170] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between z-10">
              <div>
                <h3 className="text-lg font-bold text-gray-900">
                  {editingQuizId ? 'Edit Quiz' : 'Create Quiz'}
                </h3>
                <p className="text-xs text-gray-500">
                  Configure course association, passing score, and multi-question assessments.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBuilder(false)}
                className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 cursor-pointer"
                aria-label="Close quiz builder"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveQuiz} className="p-6 space-y-5 text-sm">
              {/* Association Mode */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3.5 rounded-xl bg-orange-50/70 border border-orange-200">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="radio"
                    name="quizScopeType"
                    checked={quizScopeType === 'course'}
                    onChange={() => setQuizScopeType('course')}
                    className="mt-1"
                  />
                  <div>
                    <div className="font-semibold text-gray-900">Course-Linked Quiz</div>
                    <div className="text-xs text-gray-600">
                      Tied to an academic course and publishable to active batches or enrolled students.
                    </div>
                  </div>
                </label>
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="radio"
                    name="quizScopeType"
                    checked={quizScopeType === 'standalone'}
                    onChange={() => {
                      setQuizScopeType('standalone')
                      setCourseId('')
                    }}
                    className="mt-1"
                  />
                  <div>
                    <div className="font-semibold text-gray-900">
                      Standalone / General Quiz (Not Tied to Course)
                    </div>
                    <div className="text-xs text-gray-600">
                      Independent quiz assignable to selected students or all students across eYogi.
                    </div>
                  </div>
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {quizScopeType === 'course' && (
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Course *
                    </label>
                    <select
                      value={courseId}
                      onChange={(e) => setCourseId(e.target.value)}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 bg-white"
                      required
                    >
                      <option value="">Select Course...</option>
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className={quizScopeType === 'standalone' ? 'md:col-span-2' : ''}>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Quiz Title *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Bhagavad Gita Chapter 2 Assessment"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-1">
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Passing Score (%)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={passingScore}
                    onChange={(e) => setPassingScore(Number(e.target.value))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2"
                  />
                </div>
                <div className="md:col-span-1">
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Due Date (optional)
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2"
                  />
                </div>
                <div className="md:col-span-1">
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Instructions / Description
                  </label>
                  <input
                    type="text"
                    placeholder="Optional student instructions"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2"
                  />
                </div>
              </div>

              {/* Multi-Question Builder */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-gray-900">
                    Questions ({questions.length})
                  </h4>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setQuestions((prev) => [...prev, createEmptyQuestion()])}
                  >
                    <PlusIcon className="h-3.5 w-3.5 mr-1" />
                    Add Question
                  </Button>
                </div>

                {questions.map((q, qIdx) => (
                  <div
                    key={q.key}
                    className="border border-gray-200 rounded-xl p-4 space-y-3 bg-gray-50/70"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wide text-orange-700">
                        Question {qIdx + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={qIdx === 0}
                          onClick={() =>
                            setQuestions((prev) => {
                              const copy = [...prev]
                              const [item] = copy.splice(qIdx, 1)
                              copy.splice(qIdx - 1, 0, item)
                              return copy
                            })
                          }
                          className="p-1 text-gray-500 hover:text-gray-800 disabled:opacity-30 cursor-pointer"
                          title="Move up"
                        >
                          <ArrowUpIcon className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={qIdx === questions.length - 1}
                          onClick={() =>
                            setQuestions((prev) => {
                              const copy = [...prev]
                              const [item] = copy.splice(qIdx, 1)
                              copy.splice(qIdx + 1, 0, item)
                              return copy
                            })
                          }
                          className="p-1 text-gray-500 hover:text-gray-800 disabled:opacity-30 cursor-pointer"
                          title="Move down"
                        >
                          <ArrowDownIcon className="h-4 w-4" />
                        </button>
                        {questions.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setQuestions((prev) => prev.filter((_, i) => i !== qIdx))
                            }
                            className="p-1 text-red-500 hover:text-red-700 cursor-pointer"
                            title="Remove question"
                          >
                            <TrashIcon className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
                      <input
                        type="text"
                        placeholder="Enter question prompt *"
                        value={q.question_text}
                        onChange={(e) =>
                          setQuestions((prev) =>
                            prev.map((item, i) =>
                              i === qIdx ? { ...item, question_text: e.target.value } : item,
                            ),
                          )
                        }
                        className="md:col-span-3 border border-gray-300 rounded-lg px-3 py-2 bg-white"
                      />
                      <select
                        value={q.question_type}
                        onChange={(e) =>
                          setQuestions((prev) =>
                            prev.map((item, i) =>
                              i === qIdx
                                ? {
                                    ...item,
                                    question_type: e.target.value as 'mcq' | 'short_answer',
                                  }
                                : item,
                            ),
                          )
                        }
                        className="md:col-span-2 border border-gray-300 rounded-lg px-3 py-2 bg-white"
                      >
                        <option value="mcq">Multiple Choice</option>
                        <option value="short_answer">Short Answer / Written</option>
                      </select>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        title="Points"
                        value={q.points}
                        onChange={(e) =>
                          setQuestions((prev) =>
                            prev.map((item, i) =>
                              i === qIdx ? { ...item, points: Number(e.target.value) || 1 } : item,
                            ),
                          )
                        }
                        className="md:col-span-1 border border-gray-300 rounded-lg px-3 py-2 bg-white"
                        placeholder="Pts"
                      />
                    </div>

                    {q.question_type === 'mcq' ? (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-gray-600">
                            Options (select the radio beside the correct answer)
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setQuestions((prev) =>
                                prev.map((item, i) =>
                                  i === qIdx
                                    ? {
                                        ...item,
                                        options: [
                                          ...item.options,
                                          `Option ${String.fromCharCode(65 + item.options.length)}`,
                                        ],
                                      }
                                    : item,
                                ),
                              )
                            }
                            className="text-xs text-orange-600 hover:underline font-medium cursor-pointer"
                          >
                            + Add Option
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {q.options.map((opt, optIdx) => (
                            <div key={optIdx} className="flex items-center gap-2">
                              <input
                                type="radio"
                                name={`correct-${q.key}`}
                                checked={opt.trim().length > 0 && q.correct_answer === opt}
                                onChange={() =>
                                  setQuestions((prev) =>
                                    prev.map((item, i) =>
                                      i === qIdx ? { ...item, correct_answer: opt } : item,
                                    ),
                                  )
                                }
                                title="Mark as correct option"
                              />
                              <input
                                type="text"
                                value={opt}
                                onChange={(e) => {
                                  const nextVal = e.target.value
                                  setQuestions((prev) =>
                                    prev.map((item, i) => {
                                      if (i !== qIdx) return item
                                      const wasCorrect = item.correct_answer === opt
                                      const nextOpts = item.options.map((o, oi) =>
                                        oi === optIdx ? nextVal : o,
                                      )
                                      return {
                                        ...item,
                                        options: nextOpts,
                                        correct_answer: wasCorrect
                                          ? nextVal
                                          : item.correct_answer,
                                      }
                                    }),
                                  )
                                }}
                                className="flex-1 border border-gray-300 rounded-md px-2.5 py-1.5 text-xs bg-white"
                              />
                              {q.options.length > 2 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setQuestions((prev) =>
                                      prev.map((item, i) =>
                                        i === qIdx
                                          ? {
                                              ...item,
                                              options: item.options.filter((_, oi) => oi !== optIdx),
                                              correct_answer:
                                                item.correct_answer === opt
                                                  ? ''
                                                  : item.correct_answer,
                                            }
                                          : item,
                                      ),
                                    )
                                  }
                                  className="text-gray-400 hover:text-red-500 cursor-pointer"
                                >
                                  <XMarkIcon className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">
                          Model / Expected Correct Answer (used for grading &amp; feedback)
                        </label>
                        <input
                          type="text"
                          value={q.correct_answer}
                          onChange={(e) =>
                            setQuestions((prev) =>
                              prev.map((item, i) =>
                                i === qIdx ? { ...item, correct_answer: e.target.value } : item,
                              ),
                            )
                          }
                          placeholder="Expected answer key..."
                          className="w-full border border-gray-300 rounded-lg px-3 py-1.5 bg-white text-xs"
                        />
                      </div>
                    )}

                    <input
                      type="text"
                      value={q.explanation}
                      onChange={(e) =>
                        setQuestions((prev) =>
                          prev.map((item, i) =>
                            i === qIdx ? { ...item, explanation: e.target.value } : item,
                          ),
                        )
                      }
                      placeholder="Optional explanation / reference note shown after grading"
                      className="w-full border border-gray-300 rounded-lg px-3 py-1.5 bg-white text-xs"
                    />
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap justify-between items-center gap-3 pt-4 border-t border-gray-200">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setPreviewQuiz(buildPreviewFromDraft())}
                >
                  <EyeIcon className="h-4 w-4 mr-1" />
                  Preview Quiz
                </Button>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={() => setShowBuilder(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting
                      ? 'Saving...'
                      : editingQuizId
                        ? 'Save Changes'
                        : 'Save Draft Quiz'}
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Preview Quiz Modal */}
      {previewQuiz && (
        <div
          className="fixed inset-0 z-[180] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[88vh] overflow-y-auto shadow-2xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-gray-200 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">Student Preview</Badge>
                  <Badge variant="secondary">
                    {previewQuiz.course?.title || 'Standalone Assessment'}
                  </Badge>
                </div>
                <h3 className="text-xl font-bold text-gray-900 mt-2">{previewQuiz.title}</h3>
                {previewQuiz.description && (
                  <p className="text-sm text-gray-600 mt-1">{previewQuiz.description}</p>
                )}
                <p className="text-xs text-gray-500 mt-1">
                  Passing Score: {previewQuiz.passing_score}% &bull; Questions:{' '}
                  {previewQuiz.questions?.length || 0}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewQuiz(null)}
                className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 cursor-pointer"
                aria-label="Close preview"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4">
              {(previewQuiz.questions || []).map((q, idx) => (
                <div key={q.id || idx} className="border border-gray-200 rounded-xl p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium text-gray-900 text-sm">
                      {idx + 1}. {q.question_text}
                    </p>
                    <span className="text-xs text-gray-500 shrink-0">{q.points} pt(s)</span>
                  </div>
                  {q.question_type === 'mcq' && q.options?.length > 0 ? (
                    <div className="space-y-1.5 pt-1">
                      {q.options.map((opt, oi) => (
                        <div
                          key={oi}
                          className="flex items-center gap-2 text-sm text-gray-700 px-2 py-1 rounded bg-gray-50"
                        >
                          <span className="h-3.5 w-3.5 rounded-full border border-gray-400 inline-block" />
                          <span>{opt}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="border border-dashed border-gray-300 rounded-lg p-3 text-xs text-gray-400">
                      Student written response field
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="flex justify-end pt-3 border-t border-gray-200">
              <Button variant="outline" onClick={() => setPreviewQuiz(null)}>
                Close Preview
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Publish & Parent Email Modal */}
      {publishQuizTarget && (
        <div
          className="fixed inset-0 z-[175] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-gray-200 pb-3">
              <div>
                <h3 className="text-lg font-bold text-gray-900">Publish Quiz &amp; Notify Parents</h3>
                <p className="text-xs text-gray-500">{publishQuizTarget.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setPublishQuizTarget(null)}
                className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 cursor-pointer"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmPublish} className="space-y-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Target Audience
                </label>
                <select
                  value={publishAudience}
                  onChange={(e) =>
                    setPublishAudience(
                      e.target.value as
                        | 'batch'
                        | 'course'
                        | 'all_students'
                        | 'selected_students',
                    )
                  }
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 bg-white"
                >
                  {publishQuizTarget.course_id && (
                    <>
                      <option value="batch">Active Batch Students</option>
                      <option value="course">All Students Enrolled in Course</option>
                    </>
                  )}
                  <option value="all_students">All Active Students (Portal-Wide)</option>
                  <option value="selected_students">Specific Selected Students</option>
                </select>
              </div>

              {publishAudience === 'batch' && (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Active Batch *
                  </label>
                  <select
                    value={publishBatchId}
                    onChange={(e) => setPublishBatchId(e.target.value)}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 bg-white"
                    required
                  >
                    <option value="">Select Batch...</option>
                    {batches
                      .filter(
                        (b) =>
                          !publishQuizTarget.course_id ||
                          b.course_id === publishQuizTarget.course_id,
                      )
                      .map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} ({b.status})
                        </option>
                      ))}
                  </select>
                </div>
              )}

              {publishAudience === 'selected_students' && (
                <div className="space-y-2">
                  <input
                    type="search"
                    placeholder="Filter students..."
                    value={studentPickerQuery}
                    onChange={(e) => setStudentPickerQuery(e.target.value)}
                    className="w-full border border-gray-300 rounded-lg px-3 py-1.5 text-xs"
                  />
                  <div className="max-h-44 overflow-y-auto border border-gray-200 rounded-lg divide-y">
                    {students
                      .filter((s) => {
                        const term = studentPickerQuery.trim().toLowerCase()
                        if (!term) return true
                        return (
                          (s.full_name || '').toLowerCase().includes(term) ||
                          (s.email || '').toLowerCase().includes(term) ||
                          (s.student_id || '').toLowerCase().includes(term)
                        )
                      })
                      .map((s) => {
                        const checked = selectedStudentIds.includes(s.id)
                        return (
                          <label
                            key={s.id}
                            className="flex items-center gap-2.5 px-3 py-2 text-xs hover:bg-gray-50 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                setSelectedStudentIds((prev) =>
                                  e.target.checked
                                    ? [...prev, s.id]
                                    : prev.filter((id) => id !== s.id),
                                )
                              }}
                            />
                            <span className="font-medium text-gray-900">
                              {s.full_name || s.email}
                            </span>
                            {s.student_id && (
                              <span className="text-gray-500">({s.student_id})</span>
                            )}
                          </label>
                        )
                      })}
                  </div>
                </div>
              )}

              <label className="flex items-start gap-2.5 p-3 rounded-lg bg-blue-50 border border-blue-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyParentsOnPublish}
                  onChange={(e) => setNotifyParentsOnPublish(e.target.checked)}
                  className="mt-0.5"
                />
                <div>
                  <div className="font-semibold text-blue-950 text-xs">
                    Send Quiz Deep Link to Registered Parent Email(s)
                  </div>
                  <div className="text-xs text-blue-800">
                    Dispatches a direct clickable quiz link to each target student&apos;s
                    registered parent/guardian email alongside Student &amp; Parent Portal visibility.
                  </div>
                </div>
              </label>

              <div className="p-3 rounded-lg bg-gray-50 border border-gray-200 text-xs space-y-1">
                <div className="font-medium text-gray-700">Direct Quiz Deep Link</div>
                <div className="flex items-center justify-between gap-2">
                  <code className="text-[11px] text-gray-600 break-all">
                    {buildQuizDeepLink(publishQuizTarget.id)}
                  </code>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleCopyDeepLink(publishQuizTarget.id)}
                  >
                    Copy
                  </Button>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-200">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setPublishQuizTarget(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  <PaperAirplaneIcon className="h-4 w-4 mr-1" />
                  {submitting ? 'Publishing...' : 'Publish & Notify'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Per-Question Marking & Correct Answer Modal */}
      {gradingAttempt && (
        <div
          className="fixed inset-0 z-[175] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-gray-200 pb-3">
              <div>
                <h3 className="text-lg font-bold text-gray-900">
                  Mark Submission &mdash; {gradingAttempt.quiz?.title}
                </h3>
                <p className="text-xs text-gray-600">
                  Student: {gradingAttempt.student?.full_name || gradingAttempt.student?.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGradingAttempt(null)}
                className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 cursor-pointer"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleGradeSubmit} className="space-y-4 text-sm">
              {gradedAnswers.map((ans, idx) => {
                const question = (gradingAttempt.quiz?.questions || []).find(
                  (q) => q.id === ans.question_id,
                )
                const maxPts = Math.max(1, Number(question?.points) || 1)
                return (
                  <div
                    key={ans.question_id || idx}
                    className={`border rounded-xl p-4 space-y-3 ${
                      ans.isCorrect
                        ? 'border-emerald-200 bg-emerald-50/40'
                        : 'border-rose-200 bg-rose-50/40'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-gray-500">
                          Question {idx + 1} ({maxPts} pt{maxPts > 1 ? 's' : ''})
                        </div>
                        <div className="font-semibold text-gray-900">
                          {question?.question_text || `Question ${idx + 1}`}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setGradedAnswers((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, isCorrect: true, points_earned: maxPts }
                                  : item,
                              ),
                            )
                          }
                          className={`px-2.5 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                            ans.isCorrect
                              ? 'bg-emerald-600 text-white'
                              : 'bg-white border border-gray-300 text-gray-700'
                          }`}
                        >
                          <CheckCircleIcon className="h-3.5 w-3.5" />
                          Correct
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setGradedAnswers((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? {
                                      ...item,
                                      isCorrect: false,
                                      points_earned: 0,
                                      correct_answer:
                                        item.correct_answer || question?.correct_answer || '',
                                    }
                                  : item,
                              ),
                            )
                          }
                          className={`px-2.5 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                            !ans.isCorrect
                              ? 'bg-rose-600 text-white'
                              : 'bg-white border border-gray-300 text-gray-700'
                          }`}
                        >
                          <XCircleIcon className="h-3.5 w-3.5" />
                          Wrong
                        </button>
                      </div>
                    </div>

                    <div className="bg-white border border-gray-200 rounded-lg p-2.5 text-xs">
                      <span className="font-semibold text-gray-600">Student&apos;s Answer: </span>
                      <span className="text-gray-900">{ans.answer || '(No answer provided)'}</span>
                    </div>

                    {!ans.isCorrect && (
                      <div className="space-y-1">
                        <label className="block text-xs font-semibold text-rose-800">
                          Correct Answer to Show Student / Parent *
                        </label>
                        {question?.question_type === 'mcq' && question.options?.length > 0 ? (
                          <select
                            value={ans.correct_answer || ''}
                            onChange={(e) =>
                              setGradedAnswers((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, correct_answer: e.target.value } : item,
                                ),
                              )
                            }
                            className="w-full border border-rose-300 rounded-lg px-3 py-1.5 bg-white text-xs"
                            required
                          >
                            <option value="">Select correct option...</option>
                            {question.options.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            value={ans.correct_answer || ''}
                            onChange={(e) =>
                              setGradedAnswers((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, correct_answer: e.target.value } : item,
                                ),
                              )
                            }
                            placeholder="Provide the correct answer for the student..."
                            className="w-full border border-rose-300 rounded-lg px-3 py-1.5 bg-white text-xs"
                            required
                          />
                        )}
                      </div>
                    )}

                    <input
                      type="text"
                      value={ans.teacher_comment || ''}
                      onChange={(e) =>
                        setGradedAnswers((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, teacher_comment: e.target.value } : item,
                          ),
                        )
                      }
                      placeholder="Optional note for this question..."
                      className="w-full border border-gray-300 rounded-lg px-3 py-1.5 bg-white text-xs"
                    />
                  </div>
                )
              })}

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Overall Teacher Feedback
                </label>
                <textarea
                  rows={2}
                  placeholder="Encouragement, summary feedback, or study tips..."
                  value={teacherFeedback}
                  onChange={(e) => setTeacherFeedback(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyOnGrade}
                  onChange={(e) => setNotifyOnGrade(e.target.checked)}
                />
                <span>
                  Send result notification email (with marking &amp; correct answer link) to
                  registered Parent / Student email
                </span>
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-200">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setGradingAttempt(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? 'Saving Marks...' : 'Save Marking & Publish Result'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
