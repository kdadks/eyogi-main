import React, { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import {
  AcademicCapIcon,
  CheckCircleIcon,
  DocumentDuplicateIcon,
  PaperAirplaneIcon,
  PlusIcon,
} from '@heroicons/react/24/outline'
import type { Batch, Course, Quiz, QuizAnswerRecord, QuizAttempt } from '../../types'
import {
  cloneQuiz,
  createQuizWithQuestions,
  getQuizAttempts,
  getQuizzes,
  gradeQuizAttempt,
  publishQuizToBatch,
} from '../../lib/api/quizzes'
import { getBatches } from '../../lib/api/batches'
import { getCourses, getTeacherCourses } from '../../lib/api/courses'
import { useSupabaseAuth } from '../../hooks/useSupabaseAuth'
import { useWebsiteAuth } from '../../contexts/WebsiteAuthContext'
import { Button } from '../ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card'
import { Badge } from '../ui/Badge'

interface QuizManagerProps {
  mode?: 'admin' | 'teacher'
}

export default function QuizManager({ mode = 'admin' }: QuizManagerProps) {
  const { profile: adminProfile } = useSupabaseAuth()
  const { user: websiteUser } = useWebsiteAuth()
  const teacherId = adminProfile?.id || websiteUser?.id || ''

  const [quizzes, setQuizzes] = useState<Quiz[]>([])
  const [attempts, setAttempts] = useState<QuizAttempt[]>([])
  const [batches, setBatches] = useState<Batch[]>([])
  const [courses, setCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)

  // Authoring state
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [courseId, setCourseId] = useState('')
  const [questionText, setQuestionText] = useState('')
  const [questionType, setQuestionType] = useState<'mcq' | 'short_answer'>('mcq')
  const [optionsText, setOptionsText] = useState('Option A, Option B, Option C, Option D')
  const [correctAnswer, setCorrectAnswer] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Publish target batch per quiz
  const [publishBatchMap, setPublishBatchMap] = useState<Record<string, string>>({})

  // Grading modal
  const [gradingAttempt, setGradingAttempt] = useState<QuizAttempt | null>(null)
  const [gradedAnswers, setGradedAnswers] = useState<QuizAnswerRecord[]>([])
  const [teacherFeedback, setTeacherFeedback] = useState('')

  const loadAll = useCallback(async () => {
    setLoading(true)
    if (mode === 'teacher') {
      if (!teacherId) {
        setQuizzes([])
        setAttempts([])
        setBatches([])
        setCourses([])
        setLoading(false)
        return
      }
      const [assignedCourses, allBatches, teacherQuizzes, attemptList] = await Promise.all([
        getTeacherCourses(teacherId),
        getBatches(),
        getQuizzes({ teacher_id: teacherId }),
        getQuizAttempts(),
      ])
      const assignedCourseIds = new Set(assignedCourses.map((c) => c.id))
      const scopedBatches = allBatches.filter(
        (b) => b.teacher_id === teacherId || assignedCourseIds.has(b.course_id),
      )
      const scopedQuizzes = teacherQuizzes.filter((q) => assignedCourseIds.has(q.course_id))
      const scopedQuizIds = new Set(scopedQuizzes.map((q) => q.id))
      setCourses(assignedCourses)
      setBatches(scopedBatches)
      setQuizzes(scopedQuizzes)
      setAttempts(attemptList.filter((a) => scopedQuizIds.has(a.quiz_id)))
      setLoading(false)
      return
    }

    const [quizList, attemptList, batchList, courseRes] = await Promise.all([
      getQuizzes(),
      getQuizAttempts(),
      getBatches(),
      getCourses(),
    ])
    setQuizzes(quizList)
    setAttempts(attemptList)
    setBatches(batchList)
    setCourses(courseRes.courses || [])
    setLoading(false)
  }, [mode, teacherId])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  const handleCreateQuiz = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!courseId || !title.trim() || !questionText.trim()) {
      toast.error('Course, quiz title, and at least one question are required.')
      return
    }
    if (mode === 'teacher' && !courses.some((c) => c.id === courseId)) {
      toast.error('You can only create quizzes for courses assigned to you.')
      return
    }
    setSubmitting(true)
    const res = await createQuizWithQuestions({
      course_id: courseId,
      teacher_id: teacherId,
      title,
      description,
      questions: [
        {
          question_text: questionText,
          question_type: questionType,
          options:
            questionType === 'mcq'
              ? optionsText
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean)
              : [],
          correct_answer: correctAnswer,
        },
      ],
    })
    setSubmitting(false)
    if (res.error) {
      toast.error(res.error)
      return
    }
    toast.success('Quiz saved as Draft')
    setTitle('')
    setDescription('')
    setQuestionText('')
    setCorrectAnswer('')
    await loadAll()
  }

  const handlePublish = async (quizId: string) => {
    const targetBatchId = publishBatchMap[quizId]
    if (!targetBatchId) {
      toast.error('Select a batch before publishing.')
      return
    }
    const res = await publishQuizToBatch(quizId, targetBatchId)
    if (res.error) {
      toast.error(res.error)
      return
    }
    toast.success('Quiz published to active batch')
    await loadAll()
  }

  const handleClone = async (quizId: string) => {
    const res = await cloneQuiz(quizId, teacherId)
    if (res.error) {
      toast.error(res.error)
      return
    }
    toast.success('Quiz cloned as Draft')
    await loadAll()
  }

  const openGrading = (attempt: QuizAttempt) => {
    setGradingAttempt(attempt)
    setGradedAnswers(
      (attempt.answers || []).map((a) => ({ ...a, isCorrect: Boolean(a.isCorrect) })),
    )
    setTeacherFeedback(attempt.teacher_feedback || '')
  }

  const handleGradeSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!gradingAttempt) return
    setSubmitting(true)
    const res = await gradeQuizAttempt({
      attemptId: gradingAttempt.id,
      gradedAnswers,
      passingScore: gradingAttempt.quiz?.passing_score ?? 70,
      teacherFeedback,
    })
    setSubmitting(false)
    if (res.error) {
      toast.error(res.error)
      return
    }
    toast.success(
      res.badgeAwarded
        ? `Graded: ${res.percentage}% — High Achiever Badge (>80%) awarded!`
        : `Graded: ${res.percentage}%`,
    )
    setGradingAttempt(null)
    await loadAll()
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <AcademicCapIcon className="h-7 w-7 text-orange-600" />
          Quiz Management &amp; Grading
        </h2>
        <p className="text-sm text-gray-600">
          Author quizzes, publish to active batches, clone drafts, and grade submissions (scores
          &gt; 80% automatically award a High Achiever Badge).
        </p>
      </div>

      {/* Create Quiz Form */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Create Quiz (Draft)</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateQuiz} className="space-y-3 text-sm">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <select
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="border border-gray-300 rounded-md px-3 py-1.5"
              >
                <option value="">Select Course...</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Quiz Title *"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="border border-gray-300 rounded-md px-3 py-1.5"
              />
            </div>
            <input
              type="text"
              placeholder="Description (optional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-1.5"
            />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                type="text"
                placeholder="Question 1 *"
                value={questionText}
                onChange={(e) => setQuestionText(e.target.value)}
                className="md:col-span-2 border border-gray-300 rounded-md px-3 py-1.5"
              />
              <select
                value={questionType}
                onChange={(e) => setQuestionType(e.target.value as 'mcq' | 'short_answer')}
                className="border border-gray-300 rounded-md px-3 py-1.5"
              >
                <option value="mcq">Multiple Choice</option>
                <option value="short_answer">Short Answer</option>
              </select>
            </div>
            {questionType === 'mcq' && (
              <input
                type="text"
                placeholder="Options (comma-separated)"
                value={optionsText}
                onChange={(e) => setOptionsText(e.target.value)}
                className="w-full border border-gray-300 rounded-md px-3 py-1.5"
              />
            )}
            <input
              type="text"
              placeholder="Expected / Correct Answer (optional)"
              value={correctAnswer}
              onChange={(e) => setCorrectAnswer(e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-1.5"
            />
            <Button type="submit" size="sm" disabled={submitting}>
              <PlusIcon className="h-4 w-4 mr-1" />
              {submitting ? 'Saving...' : 'Save Draft Quiz'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Quizzes List */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Quizzes ({quizzes.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-gray-500">Loading quizzes...</p>
          ) : quizzes.length === 0 ? (
            <p className="text-sm text-gray-500">No quizzes created yet.</p>
          ) : (
            <div className="space-y-3">
              {quizzes.map((q) => (
                <div
                  key={q.id}
                  className="border border-gray-200 rounded-lg p-3 flex flex-col md:flex-row md:items-center justify-between gap-3 text-sm"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-gray-900">{q.title}</span>
                      <Badge variant={q.status === 'Published' ? 'success' : 'secondary'}>
                        {q.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-gray-500">
                      Course: {q.course?.title || q.course_id} • Questions:{' '}
                      {q.questions?.length || 0}
                      {q.batch?.name ? ` • Batch: ${q.batch.name}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={publishBatchMap[q.id] || q.batch_id || ''}
                      onChange={(e) =>
                        setPublishBatchMap((prev) => ({ ...prev, [q.id]: e.target.value }))
                      }
                      className="border border-gray-300 rounded-md px-2 py-1 text-xs"
                    >
                      <option value="">Select Batch...</option>
                      {batches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} ({b.status})
                        </option>
                      ))}
                    </select>
                    <Button size="sm" onClick={() => handlePublish(q.id)}>
                      <PaperAirplaneIcon className="h-3.5 w-3.5 mr-1" />
                      Publish
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => handleClone(q.id)}>
                      <DocumentDuplicateIcon className="h-3.5 w-3.5 mr-1" />
                      Clone
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Submitted Attempts for Grading */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Student Quiz Submissions ({attempts.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {attempts.length === 0 ? (
            <p className="text-sm text-gray-500">No quiz submissions yet.</p>
          ) : (
            <div className="space-y-2">
              {attempts.map((att) => (
                <div
                  key={att.id}
                  className="border border-gray-200 rounded-lg p-3 flex items-center justify-between text-sm"
                >
                  <div>
                    <div className="font-semibold text-gray-900">
                      {att.quiz?.title || 'Quiz'} — {att.student?.full_name || att.student_id}
                    </div>
                    <div className="text-xs text-gray-500">
                      Status: {att.status}
                      {att.score !== null && att.score !== undefined ? ` • Score: ${att.score}%` : ''}
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => openGrading(att)}>
                    <CheckCircleIcon className="h-4 w-4 mr-1" />
                    {att.status === 'Graded' ? 'Review Grade' : 'Grade'}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Grading Modal */}
      {gradingAttempt && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 shadow-xl space-y-4">
            <h3 className="text-lg font-bold text-gray-900">
              Grade Submission — {gradingAttempt.quiz?.title}
            </h3>
            <form onSubmit={handleGradeSubmit} className="space-y-3 text-sm">
              {gradedAnswers.map((ans, idx) => (
                <div
                  key={ans.question_id || idx}
                  className="border border-gray-200 rounded-lg p-3 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-xs text-gray-500">Question {idx + 1}</div>
                    <div className="font-medium text-gray-900">{ans.answer || '(No answer)'}</div>
                  </div>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(ans.isCorrect)}
                      onChange={(e) =>
                        setGradedAnswers((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, isCorrect: e.target.checked } : item,
                          ),
                        )
                      }
                    />
                    <span className="text-xs font-medium">Correct</span>
                  </label>
                </div>
              ))}
              <textarea
                rows={2}
                placeholder="Teacher feedback (optional)"
                value={teacherFeedback}
                onChange={(e) => setTeacherFeedback(e.target.value)}
                className="w-full border border-gray-300 rounded-md px-3 py-1.5"
              />
              <div className="flex justify-end gap-2 pt-2 border-t">
                <Button type="button" variant="outline" onClick={() => setGradingAttempt(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? 'Grading...' : 'Save & Submit'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
