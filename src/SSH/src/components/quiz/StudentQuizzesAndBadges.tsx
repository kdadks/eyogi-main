import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AcademicCapIcon, TrophyIcon } from '@heroicons/react/24/outline'
import type { Quiz, QuizAttempt, StudentBadge } from '../../types'
import { getQuizAttempts, getQuizzes, getStudentBadges } from '../../lib/api/quizzes'
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card'
import { Badge } from '../ui/Badge'

interface StudentQuizzesAndBadgesProps {
  studentIds: string[]
}

export default function StudentQuizzesAndBadges({ studentIds }: StudentQuizzesAndBadgesProps) {
  const [quizzes, setQuizzes] = useState<Quiz[]>([])
  const [attempts, setAttempts] = useState<QuizAttempt[]>([])
  const [badges, setBadges] = useState<StudentBadge[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    Promise.all([
      getQuizzes({ status: 'Published' }),
      studentIds.length > 0 ? getQuizAttempts({ student_ids: studentIds }) : Promise.resolve([]),
      getStudentBadges(studentIds),
    ])
      .then(([qList, aList, bList]) => {
        if (!active) return
        setQuizzes(qList)
        setAttempts(aList)
        setBadges(bList)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [studentIds])

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <AcademicCapIcon className="h-5 w-5 text-orange-600" />
            Published Quizzes
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-gray-500">Loading quizzes...</p>
          ) : quizzes.length === 0 ? (
            <p className="text-sm text-gray-500">No published quizzes available yet.</p>
          ) : (
            <div className="space-y-2.5">
              {quizzes.map((q) => {
                const attempt = attempts.find((a) => a.quiz_id === q.id)
                return (
                  <div
                    key={q.id}
                    className="border border-gray-200 rounded-lg p-3 flex items-center justify-between gap-3 text-sm"
                  >
                    <div>
                      <div className="font-semibold text-gray-900">{q.title}</div>
                      <div className="text-xs text-gray-500">
                        {q.course?.title || 'Course'}
                        {attempt ? ` • ${attempt.status}` : ''}
                        {attempt?.score !== null && attempt?.score !== undefined
                          ? ` (${attempt.score}%)`
                          : ''}
                      </div>
                    </div>
                    <Link
                      to={`/quizzes/${q.id}`}
                      className="px-3 py-1.5 rounded-md bg-orange-600 text-white text-xs font-medium hover:bg-orange-700"
                    >
                      {attempt?.status === 'Graded' ? 'View Result' : 'Open Quiz'}
                    </Link>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <TrophyIcon className="h-5 w-5 text-amber-500" />
            Earned Achievement Badges
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-gray-500">Loading badges...</p>
          ) : badges.length === 0 ? (
            <p className="text-sm text-gray-500">
              Score above 80% on graded quizzes to earn motivational badges!
            </p>
          ) : (
            <div className="space-y-2.5">
              {badges.map((b) => (
                <div
                  key={b.id}
                  className="border border-amber-200 bg-amber-50/50 rounded-lg p-3 flex items-center justify-between text-sm"
                >
                  <div>
                    <div className="font-semibold text-amber-900">{b.title}</div>
                    <div className="text-xs text-amber-800">{b.description}</div>
                  </div>
                  <Badge variant="secondary">{b.badge_code}</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
