import React, { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { AcademicCapIcon, ArrowLeftIcon } from '@heroicons/react/24/outline'
import type { Quiz, QuizAnswerRecord, QuizAttempt } from '../types'
import { getQuizAttempts, getQuizById, saveQuizAttempt } from '../lib/api/quizzes'
import { useWebsiteAuth } from '../contexts/WebsiteAuthContext'
import { Button } from '../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card'
import { Badge } from '../components/ui/Badge'

export default function QuizRunnerPage() {
  const { quizId } = useParams<{ quizId: string }>()
  const navigate = useNavigate()
  const { user } = useWebsiteAuth()

  const [quiz, setQuiz] = useState<Quiz | null>(null)
  const [attempt, setAttempt] = useState<QuizAttempt | null>(null)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!quizId || !user?.id) return
    let active = true
    Promise.all([
      getQuizById(quizId),
      getQuizAttempts({ quiz_id: quizId, student_id: user.id }),
    ])
      .then(([q, attList]) => {
        if (!active) return
        setQuiz(q)
        const existing = attList[0] || null
        setAttempt(existing)
        if (existing?.answers) {
          const map: Record<string, string> = {}
          existing.answers.forEach((a) => {
            map[a.question_id] = a.answer
          })
          setAnswers(map)
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [quizId, user?.id])

  const handleSave = async (submit: boolean) => {
    if (!quiz || !user?.id) return
    setSaving(true)
    const answerRecords: QuizAnswerRecord[] = (quiz.questions || []).map((q) => ({
      question_id: q.id,
      answer: answers[q.id] || '',
    }))
    const res = await saveQuizAttempt({
      quiz_id: quiz.id,
      student_id: user.id,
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
      submit ? 'Quiz submitted to your teacher!' : 'Draft saved. You can submit later.',
    )
  }

  if (loading) {
    return <div className="p-12 text-center text-gray-500">Loading quiz...</div>
  }

  if (!quiz) {
    return <div className="p-12 text-center text-gray-500">Quiz not found.</div>
  }

  const isGraded = attempt?.status === 'Graded'

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        <Button variant="outline" size="sm" onClick={() => navigate('/dashboard')}>
          <ArrowLeftIcon className="h-4 w-4 mr-1" />
          Back to Dashboard
        </Button>

        <Card>
          <CardHeader>
            <div className="flex items-start justify-between gap-4">
              <div>
                <CardTitle className="text-xl flex items-center gap-2">
                  <AcademicCapIcon className="h-6 w-6 text-orange-600" />
                  {quiz.title}
                </CardTitle>
                {quiz.description && (
                  <p className="text-sm text-gray-600 mt-1">{quiz.description}</p>
                )}
              </div>
              {attempt && <Badge variant="secondary">{attempt.status}</Badge>}
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            {isGraded && (
              <div className="p-4 rounded-lg bg-green-50 border border-green-200 text-sm text-green-900">
                <strong>Score: {attempt?.score}%</strong>{' '}
                {attempt?.passed ? '(Passed)' : '(Needs Review)'}
                {attempt?.teacher_feedback && (
                  <p className="mt-1 text-green-800">Feedback: {attempt.teacher_feedback}</p>
                )}
              </div>
            )}

            {(quiz.questions || []).map((q, idx) => (
              <div key={q.id} className="border border-gray-200 rounded-lg p-4 space-y-2">
                <p className="font-medium text-gray-900 text-sm">
                  {idx + 1}. {q.question_text}
                </p>
                {q.question_type === 'mcq' && q.options?.length > 0 ? (
                  <div className="space-y-1.5">
                    {q.options.map((opt) => (
                      <label key={opt} className="flex items-center gap-2 text-sm cursor-pointer">
                        <input
                          type="radio"
                          name={`q-${q.id}`}
                          value={opt}
                          disabled={isGraded}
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
                    disabled={isGraded}
                    value={answers[q.id] || ''}
                    onChange={(e) =>
                      setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                    }
                    placeholder="Write your answer..."
                    className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
                  />
                )}
              </div>
            ))}

            {!isGraded && (
              <div className="flex flex-wrap justify-end gap-3 pt-2">
                <Button variant="outline" disabled={saving} onClick={() => handleSave(false)}>
                  Save and submit later
                </Button>
                <Button disabled={saving} onClick={() => handleSave(true)}>
                  Save &amp; Submit
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
