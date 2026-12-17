import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AcademicCapIcon, TrophyIcon } from '@heroicons/react/24/outline'
import type { Quiz, QuizAttempt, StudentBadge } from '../../types'
import {
  getPublishedQuizzesForStudents,
  getQuizAttempts,
  getStudentBadges,
} from '../../lib/api/quizzes'
import { supabaseAdmin } from '../../lib/supabase'
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card'
import { Badge } from '../ui/Badge'

interface StudentQuizzesAndBadgesProps {
  studentIds: string[]
  enrolledCourseIds?: string[]
}

export default function StudentQuizzesAndBadges({
  studentIds,
  enrolledCourseIds,
}: StudentQuizzesAndBadgesProps) {
  const [quizzes, setQuizzes] = useState<Quiz[]>([])
  const [attempts, setAttempts] = useState<QuizAttempt[]>([])
  const [badges, setBadges] = useState<StudentBadge[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    const loadScopedQuizzes = async () => {
      if (studentIds.length === 0) {
        setQuizzes([])
        setAttempts([])
        setBadges([])
        setLoading(false)
        return
      }

      const allowedCourseIds = new Set<string>(enrolledCourseIds || [])
      const allowedBatchIds = new Set<string>()
      const [{ data: enrollmentRows }, { data: batchRows }] = await Promise.all([
        supabaseAdmin
          .from('enrollments')
          .select('course_id, status')
          .in('student_id', studentIds)
          .not('status', 'in', '(rejected,cancelled)'),
        supabaseAdmin
          .from('batch_students')
          .select('batch_id, batches(course_id)')
          .in('student_id', studentIds),
      ])

      ;(enrollmentRows || []).forEach((row: { course_id?: string | null }) => {
        if (row.course_id) allowedCourseIds.add(row.course_id)
      })
      ;(batchRows || []).forEach(
        (row: {
          batch_id?: string | null
          batches?: { course_id?: string | null } | Array<{ course_id?: string | null }> | null
        }) => {
          if (row.batch_id) allowedBatchIds.add(row.batch_id)
          const b = Array.isArray(row.batches) ? row.batches[0] : row.batches
          if (b?.course_id) allowedCourseIds.add(b.course_id)
        },
      )

      const [scopedQuizzes, aList, bList] = await Promise.all([
        getPublishedQuizzesForStudents({
          studentIds,
          allowedCourseIds,
          allowedBatchIds,
        }),
        getQuizAttempts({ student_ids: studentIds }),
        getStudentBadges(studentIds),
      ])

      if (!active) return
      const scopedQuizIds = new Set(scopedQuizzes.map((q) => q.id))
      setQuizzes(scopedQuizzes)
      setAttempts(aList.filter((a) => scopedQuizIds.has(a.quiz_id)))
      setBadges(bList)
    }

    loadScopedQuizzes().finally(() => {
      if (active) setLoading(false)
    })
    return () => {
      active = false
    }
  }, [studentIds, enrolledCourseIds])

  const studentQuerySuffix =
    studentIds.length === 1 ? `?studentId=${encodeURIComponent(studentIds[0])}` : ''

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
            <p className="text-sm text-gray-500">
              {studentIds.length === 0
                ? 'Add a child and enroll them in a course to see published quizzes.'
                : 'No published quizzes are available yet.'}
            </p>
          ) : (
            <div className="space-y-2.5">
              {quizzes.map((q) => {
                const attempt = attempts.find((a) => a.quiz_id === q.id)
                const ctaLabel =
                  attempt?.status === 'Graded'
                    ? 'View Marking & Answers'
                    : attempt?.status === 'Submitted'
                      ? 'View Submitted'
                      : attempt?.status === 'Draft'
                        ? 'Resume Quiz'
                        : 'Answer Quiz'

                return (
                  <div
                    key={q.id}
                    className="border border-gray-200 rounded-lg p-3 flex items-center justify-between gap-3 text-sm"
                  >
                    <div>
                      <div className="font-semibold text-gray-900">{q.title}</div>
                      <div className="text-xs text-gray-500">
                        {q.course?.title || 'General Assessment'}
                        {attempt ? ` • ${attempt.status}` : ' • Not Started'}
                        {attempt?.score !== null && attempt?.score !== undefined
                          ? ` (${attempt.score}% — ${attempt.passed ? 'Passed' : 'Needs Review'})`
                          : ''}
                      </div>
                    </div>
                    <Link
                      to={`/quizzes/${q.id}${studentQuerySuffix}`}
                      className="px-3 py-1.5 rounded-md bg-orange-600 text-white text-xs font-medium hover:bg-orange-700 whitespace-nowrap"
                    >
                      {ctaLabel}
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
