import React, { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  AcademicCapIcon,
  ArrowLeftIcon,
  CheckCircleIcon,
  XCircleIcon,
} from '@heroicons/react/24/outline'
import type { Quiz, QuizAnswerRecord, QuizAttempt } from '../types'
import { getQuizAttempts, getQuizById, saveQuizAttempt } from '../lib/api/quizzes'
import { getChildrenByParentId } from '../lib/api/children'
import { useWebsiteAuth } from '../contexts/WebsiteAuthContext'
import { useOptionalMultiRole } from '../contexts/MultiRoleContext'
import { Button } from '../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card'
import { Badge } from '../components/ui/Badge'

export default function QuizRunnerPage() {
  const { quizId } = useParams<{ quizId: string }>()
  const [searchParams] = useSearchParams()
  const queryStudentId = searchParams.get('studentId') || ''
  const navigate = useNavigate()
  const { user } = useWebsiteAuth()
  const multiRole = useOptionalMultiRole()

  const [quiz, setQuiz] = useState<Quiz | null>(null)
  const [children, setChildren] = useState<
    Array<{ id: string; full_name?: string | null; email?: string | null }>
  >([])
  const [targetStudentId, setTargetStudentId] = useState<string>('')
  const [attempt, setAttempt] = useState<QuizAttempt | null>(null)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const activeRole = multiRole?.activeRole || user?.role || 'student'
  const isParentContext = activeRole === 'parent'

  // Resolve target student (Parent deep link or Student portal)
  useEffect(() => {
    if (!user?.id) return
    let active = true
    if (isParentContext) {
      getChildrenByParentId(user.id)
        .then((kids) => {
          if (!active) return
          setChildren(kids)
          const preferred =
            (queryStudentId && kids.find((k) => k.id === queryStudentId)?.id) ||
            kids[0]?.id ||
            user.id
          setTargetStudentId(preferred)
        })
        .catch(() => {
          if (active) setTargetStudentId(queryStudentId || user.id)
        })
    } else {
      setChildren([])
      setTargetStudentId(user.id)
    }
    return () => {
      active = false
    }
  }, [user?.id, isParentContext, queryStudentId])

  useEffect(() => {
    if (!quizId || !targetStudentId) return
    let active = true
    setLoading(true)
    Promise.all([
      getQuizById(quizId),
      getQuizAttempts({ quiz_id: quizId, student_id: targetStudentId }),
    ])
      .then(([q, attList]) => {
        if (!active) return
        setQuiz(q)
        const existing = attList[0] || null
        setAttempt(existing)
        const map: Record<string, string> = {}
        if (existing?.answers) {
          existing.answers.forEach((a) => {
            map[a.question_id] = a.answer
          })
        }
        setAnswers(map)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [quizId, targetStudentId])

  const handleSave = async (submit: boolean) => {
    if (!quiz || !user?.id || !targetStudentId) return
    setSaving(true)
    const answerRecords: QuizAnswerRecord[] = (quiz.questions || []).map((q) => ({
      question_id: q.id,
      answer: answers[q.id] || '',
    }))
    const res = await saveQuizAttempt({
      quiz_id: quiz.id,
      student_id: targetStudentId,
      submitted_by_id: user.id,
      answers: answerRecords,
      submit,
    })
    setSaving(false)
    if (res.error) {
      toast.error(res.error)
      return
    }
    setAttempt(res.data || null)
    toast.success(
      submit
        ? 'Quiz submitted to your teacher for marking!'
        : 'Draft saved. You can complete and submit later.',
    )
  }

  if (loading) {
    return <div className="p-12 text-center text-gray-500">Loading quiz...</div>
  }

  if (!quiz) {
    return <div className="p-12 text-center text-gray-500">Quiz not found or not published yet.</div>
  }

  const isGraded = attempt?.status === 'Graded'
  const isSubmitted = attempt?.status === 'Submitted'
  const isReadOnly = isGraded || isSubmitted

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-red-50 py-10 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button variant="outline" size="sm" onClick={() => navigate('/dashboard')}>
            <ArrowLeftIcon className="h-4 w-4 mr-1" />
            Back to Dashboard
          </Button>
          {isParentContext && children.length > 0 && (
            <div className="flex items-center gap-2 text-sm">
              <span className="text-gray-600 font-medium">Student:</span>
              <select
                value={targetStudentId}
                onChange={(e) => setTargetStudentId(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-1.5 bg-white text-sm"
              >
                {children.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name || c.email}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <Card className="shadow-lg border-orange-100">
          <CardHeader>
            <div className="flex items-start justify-between gap-4">
              <div>
                <CardTitle className="text-xl flex items-center gap-2">
                  <AcademicCapIcon className="h-6 w-6 text-orange-600" />
                  {quiz.title}
                </CardTitle>
                <p className="text-xs text-gray-500 mt-1">
                  {quiz.course?.title || 'Standalone Assessment'} &bull; Passing Score:{' '}
                  {quiz.passing_score}%
                </p>
                {quiz.description && (
                  <p className="text-sm text-gray-600 mt-2">{quiz.description}</p>
                )}
              </div>
              {attempt && (
                <Badge variant={isGraded ? (attempt.passed ? 'success' : 'secondary') : 'outline'}>
                  {attempt.status}
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            {isSubmitted && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900">
                <strong>Answers Submitted!</strong> Your teacher is reviewing and marking your
                submission. Once marked, your score, feedback, and correct answers will appear here.
              </div>
            )}

            {isGraded && (
              <div
                className={`p-4 rounded-xl border text-sm ${
                  attempt?.passed
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-base font-bold">
                    Final Score: {attempt?.score}% &mdash;{' '}
                    {attempt?.passed ? 'Passed' : 'Needs Review'}
                  </div>
                  {(attempt?.score || 0) > 80 && (
                    <Badge variant="success">High Achiever Badge Awarded (&gt;80%)</Badge>
                  )}
                </div>
                {attempt?.teacher_feedback && (
                  <p className="mt-2">
                    <strong>Teacher Feedback:</strong> {attempt.teacher_feedback}
                  </p>
                )}
              </div>
            )}

            {(quiz.questions || []).map((q, idx) => {
              const gradedAns = attempt?.answers?.find((a) => a.question_id === q.id)
              const resolvedCorrect = gradedAns?.correct_answer || q.correct_answer || ''
              const showWrongHighlight = isGraded && gradedAns && gradedAns.isCorrect === false
              const showRightHighlight = isGraded && gradedAns && gradedAns.isCorrect === true

              return (
                <div
                  key={q.id}
                  className={`border rounded-xl p-4 space-y-2.5 ${
                    showRightHighlight
                      ? 'border-emerald-200 bg-emerald-50/30'
                      : showWrongHighlight
                        ? 'border-rose-200 bg-rose-50/30'
                        : 'border-gray-200 bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-gray-900 text-sm">
                      {idx + 1}. {q.question_text}
                    </p>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs text-gray-500">{q.points} pt(s)</span>
                      {showRightHighlight && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                          <CheckCircleIcon className="h-3.5 w-3.5" />
                          Correct
                        </span>
                      )}
                      {showWrongHighlight && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800">
                          <XCircleIcon className="h-3.5 w-3.5" />
                          Incorrect
                        </span>
                      )}
                    </div>
                  </div>

                  {q.question_type === 'mcq' && q.options?.length > 0 ? (
                    <div className="space-y-1.5">
                      {q.options.map((opt) => (
                        <label key={opt} className="flex items-center gap-2 text-sm cursor-pointer">
                          <input
                            type="radio"
                            name={`q-${q.id}`}
                            value={opt}
                            disabled={isReadOnly}
                            checked={answers[q.id] === opt}
                            onChange={(e) =>
                              setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                            }
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>
                  ) : (
                    <textarea
                      rows={2}
                      disabled={isReadOnly}
                      value={answers[q.id] || ''}
                      onChange={(e) =>
                        setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                      }
                      placeholder="Write your answer..."
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
                    />
                  )}

                  {showWrongHighlight && resolvedCorrect && (
                    <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                      <strong>Correct Answer:</strong> {resolvedCorrect}
                    </div>
                  )}

                  {isGraded && gradedAns?.teacher_comment && (
                    <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-900">
                      <strong>Teacher Note:</strong> {gradedAns.teacher_comment}
                    </div>
                  )}

                  {isGraded && q.explanation && (
                    <div className="text-xs text-gray-600 italic">Explanation: {q.explanation}</div>
                  )}
                </div>
              )
            })}

            {!isReadOnly && (
              <div className="flex flex-wrap justify-end gap-3 pt-2">
                <Button variant="outline" disabled={saving} onClick={() => handleSave(false)}>
                  Save Draft
                </Button>
                <Button disabled={saving} onClick={() => handleSave(true)}>
                  Submit Answers
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
