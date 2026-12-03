import React, { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { ChatBubbleLeftRightIcon, StarIcon } from '@heroicons/react/24/outline'
import type { Batch, Course, ParentCourseFeedback, StudentCourseFeedback } from '../../types'
import {
  getParentCourseFeedbackList,
  getStudentCourseFeedbackList,
  submitParentCourseFeedback,
  submitStudentCourseFeedback,
} from '../../lib/api/feedback'
import { getBatches } from '../../lib/api/batches'
import { getCourses } from '../../lib/api/courses'
import { getAllUsers } from '../../lib/api/users'
import { useSupabaseAuth } from '../../hooks/useSupabaseAuth'
import { useWebsiteAuth } from '../../contexts/WebsiteAuthContext'
import { Button } from '../ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card'
import { Badge } from '../ui/Badge'

interface FeedbackHubProps {
  mode?: 'admin' | 'teacher' | 'student' | 'parent'
  childIds?: string[]
}

export default function FeedbackHub({ mode = 'admin', childIds }: FeedbackHubProps) {
  const { profile: adminProfile } = useSupabaseAuth()
  const { user: websiteUser } = useWebsiteAuth()
  const currentUserId = adminProfile?.id || websiteUser?.id || ''

  const [studentFeedback, setStudentFeedback] = useState<StudentCourseFeedback[]>([])
  const [parentFeedback, setParentFeedback] = useState<ParentCourseFeedback[]>([])
  const [batches, setBatches] = useState<Batch[]>([])
  const [courses, setCourses] = useState<Course[]>([])
  const [students, setStudents] = useState<Array<{ id: string; full_name?: string | null; email: string }>>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  // Teacher-to-Student form
  const [batchId, setBatchId] = useState('')
  const [courseId, setCourseId] = useState('')
  const [studentId, setStudentId] = useState('')
  const [rating, setRating] = useState(5)
  const [strengths, setStrengths] = useState('')
  const [areasForGrowth, setAreasForGrowth] = useState('')
  const [comments, setComments] = useState('')

  // Parent-to-Course form
  const [overallRating, setOverallRating] = useState(5)
  const [teacherEffectiveness, setTeacherEffectiveness] = useState(5)
  const [curriculumQuality, setCurriculumQuality] = useState(5)
  const [parentText, setParentText] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    const [sfList, pfList, batchList, courseRes] = await Promise.all([
      mode === 'student'
        ? getStudentCourseFeedbackList({ student_id: currentUserId })
        : mode === 'parent'
          ? getStudentCourseFeedbackList(childIds?.length ? { student_ids: childIds } : {})
          : mode === 'teacher'
            ? getStudentCourseFeedbackList({ teacher_id: currentUserId })
            : getStudentCourseFeedbackList(),
      mode === 'parent'
        ? getParentCourseFeedbackList({ parent_id: currentUserId })
        : mode === 'student'
          ? Promise.resolve([])
          : getParentCourseFeedbackList(),
      getBatches(),
      getCourses(),
    ])
    setStudentFeedback(sfList)
    setParentFeedback(pfList)
    setBatches(batchList)
    setCourses(courseRes.courses || [])

    if (mode === 'admin' || mode === 'teacher') {
      const users = await getAllUsers()
      setStudents(users.filter((u) => u.role === 'student'))
    }
    setLoading(false)
  }, [mode, currentUserId, childIds])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleTeacherSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!batchId || !courseId || !studentId || !comments.trim()) {
      toast.error('Please select batch, course, student, and enter comments.')
      return
    }
    setSubmitting(true)
    const res = await submitStudentCourseFeedback({
      batch_id: batchId,
      course_id: courseId,
      student_id: studentId,
      teacher_id: currentUserId,
      performance_rating: rating,
      strengths,
      areas_for_growth: areasForGrowth,
      general_comments: comments,
    })
    setSubmitting(false)
    if (res.error) {
      toast.error(res.error)
      return
    }
    toast.success('Student feedback saved')
    setStrengths('')
    setAreasForGrowth('')
    setComments('')
    await loadData()
  }

  const handleParentSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!batchId || !courseId || !parentText.trim()) {
      toast.error('Please select batch, course, and enter your feedback.')
      return
    }
    setSubmitting(true)
    const res = await submitParentCourseFeedback({
      batch_id: batchId,
      course_id: courseId,
      parent_id: currentUserId,
      overall_rating: overallRating,
      teacher_effectiveness: teacherEffectiveness,
      curriculum_quality: curriculumQuality,
      feedback_text: parentText,
    })
    setSubmitting(false)
    if (res.error) {
      toast.error(res.error)
      return
    }
    toast.success('Thank you! Course feedback submitted.')
    setParentText('')
    await loadData()
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <ChatBubbleLeftRightIcon className="h-7 w-7 text-orange-600" />
          Bidirectional Course Feedback
        </h2>
        <p className="text-sm text-gray-600">
          Teacher-to-Student evaluations and Parent-to-Course quality feedback.
        </p>
      </div>

      {/* Teacher / Admin: Author Teacher-to-Student Feedback */}
      {(mode === 'teacher' || mode === 'admin') && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Author Teacher-to-Student Feedback</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleTeacherSubmit} className="space-y-3 text-sm">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <select
                  value={batchId}
                  onChange={(e) => setBatchId(e.target.value)}
                  className="border border-gray-300 rounded-md px-3 py-1.5"
                >
                  <option value="">Select Batch...</option>
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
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
                <select
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  className="border border-gray-300 rounded-md px-3 py-1.5"
                >
                  <option value="">Select Student...</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name || s.email}
                    </option>
                  ))}
                </select>
                <select
                  value={rating}
                  onChange={(e) => setRating(Number(e.target.value))}
                  className="border border-gray-300 rounded-md px-3 py-1.5"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      Rating: {n} / 5
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Strengths (optional)"
                  value={strengths}
                  onChange={(e) => setStrengths(e.target.value)}
                  className="border border-gray-300 rounded-md px-3 py-1.5"
                />
                <input
                  type="text"
                  placeholder="Areas for growth (optional)"
                  value={areasForGrowth}
                  onChange={(e) => setAreasForGrowth(e.target.value)}
                  className="border border-gray-300 rounded-md px-3 py-1.5"
                />
              </div>
              <textarea
                rows={3}
                placeholder="Evaluative comments *"
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                className="w-full border border-gray-300 rounded-md px-3 py-1.5"
              />
              <Button type="submit" size="sm" disabled={submitting}>
                {submitting ? 'Submitting...' : 'Submit Student Feedback'}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Parent: Submit Parent-to-Course Feedback */}
      {mode === 'parent' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Submit Course &amp; Teacher Feedback</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleParentSubmit} className="space-y-3 text-sm">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <select
                  value={batchId}
                  onChange={(e) => setBatchId(e.target.value)}
                  className="border border-gray-300 rounded-md px-3 py-1.5"
                >
                  <option value="">Select Batch...</option>
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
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
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <label className="block">
                  <span className="text-xs text-gray-600">Overall Rating (1–5)</span>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={overallRating}
                    onChange={(e) => setOverallRating(Number(e.target.value))}
                    className="w-full border border-gray-300 rounded-md px-3 py-1.5 mt-1"
                  />
                </label>
                <label className="block">
                  <span className="text-xs text-gray-600">Teacher Effectiveness (1–5)</span>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={teacherEffectiveness}
                    onChange={(e) => setTeacherEffectiveness(Number(e.target.value))}
                    className="w-full border border-gray-300 rounded-md px-3 py-1.5 mt-1"
                  />
                </label>
                <label className="block">
                  <span className="text-xs text-gray-600">Curriculum Quality (1–5)</span>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={curriculumQuality}
                    onChange={(e) => setCurriculumQuality(Number(e.target.value))}
                    className="w-full border border-gray-300 rounded-md px-3 py-1.5 mt-1"
                  />
                </label>
              </div>
              <textarea
                rows={3}
                placeholder="Share your feedback on course, syllabus, and teacher effectiveness *"
                value={parentText}
                onChange={(e) => setParentText(e.target.value)}
                className="w-full border border-gray-300 rounded-md px-3 py-1.5"
              />
              <Button type="submit" size="sm" disabled={submitting}>
                {submitting ? 'Submitting...' : 'Submit Course Feedback'}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Teacher-to-Student Feedback Feed */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Teacher-to-Student Feedback</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-gray-500">Loading feedback...</p>
          ) : studentFeedback.length === 0 ? (
            <p className="text-sm text-gray-500">No student feedback entries yet.</p>
          ) : (
            <div className="space-y-3">
              {studentFeedback.map((fb) => (
                <div key={fb.id} className="border border-gray-200 rounded-lg p-3 text-sm space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-gray-900">
                      {fb.course?.title || 'Course'} — {fb.student?.full_name || 'Student'}
                    </span>
                    <Badge variant="secondary" className="inline-flex items-center gap-1">
                      <StarIcon className="h-3.5 w-3.5 text-amber-500" />
                      {fb.performance_rating}/5
                    </Badge>
                  </div>
                  <p className="text-gray-700">{fb.general_comments}</p>
                  {fb.strengths && (
                    <p className="text-xs text-green-700">
                      <strong>Strengths:</strong> {fb.strengths}
                    </p>
                  )}
                  {fb.areas_for_growth && (
                    <p className="text-xs text-amber-700">
                      <strong>Areas for growth:</strong> {fb.areas_for_growth}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Parent-to-Course Feedback Feed */}
      {mode !== 'student' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Parent-to-Course Feedback</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-sm text-gray-500">Loading course feedback...</p>
            ) : parentFeedback.length === 0 ? (
              <p className="text-sm text-gray-500">No parent course feedback entries yet.</p>
            ) : (
              <div className="space-y-3">
                {parentFeedback.map((pf) => (
                  <div key={pf.id} className="border border-gray-200 rounded-lg p-3 text-sm space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-gray-900">
                        {pf.course?.title || 'Course'} ({pf.batch?.name || 'Batch'})
                      </span>
                      <Badge variant="secondary">
                        Overall {pf.overall_rating}/5 • Teacher {pf.teacher_effectiveness}/5 •
                        Curriculum {pf.curriculum_quality}/5
                      </Badge>
                    </div>
                    <p className="text-gray-700">{pf.feedback_text}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
