import { supabaseAdmin } from '../supabase'
import { decryptProfileFields } from '../encryption'
import { sendEmailViaAPI } from '../email-service'
import { escapeHtml } from '../../utils/sanitize'
import type {
  Quiz,
  QuizAnswerRecord,
  QuizAttempt,
  QuizQuestion,
  StudentBadge,
} from '../../types'

export interface QuizQuestionInput {
  id?: string
  question_text: string
  question_type: 'mcq' | 'short_answer'
  options?: string[]
  correct_answer?: string
  explanation?: string
  points?: number
}

function getQuizBaseUrl(explicitBaseUrl?: string): string {
  if (explicitBaseUrl) return explicitBaseUrl.replace(/\/+$/, '')
  if (typeof window !== 'undefined') {
    const prefix = window.location.pathname.startsWith('/ssh-app') ? '/ssh-app' : ''
    return `${window.location.origin}${prefix}`
  }
  return 'https://www.eyogigurukul.com/ssh-app'
}

function sortQuizQuestions(quiz: Quiz): Quiz {
  if (!Array.isArray(quiz.questions)) return quiz
  return {
    ...quiz,
    questions: [...quiz.questions].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
  }
}

export async function getQuizzes(filters?: {
  teacher_id?: string
  batch_id?: string
  status?: string
}): Promise<Quiz[]> {
  let query = supabaseAdmin
    .from('quizzes')
    .select(
      `
      *,
      course:courses(id, title),
      batch:batches(id, name, status, is_active),
      questions:quiz_questions(*)
    `,
    )
    .order('created_at', { ascending: false })

  if (filters?.teacher_id) query = query.eq('teacher_id', filters.teacher_id)
  if (filters?.batch_id) query = query.eq('batch_id', filters.batch_id)
  if (filters?.status) query = query.eq('status', filters.status)

  const { data, error } = await query
  if (error) {
    console.error('Error fetching quizzes:', error)
    return []
  }
  return ((data || []) as Quiz[]).map(sortQuizQuestions)
}

export async function getQuizById(quizId: string): Promise<Quiz | null> {
  const { data, error } = await supabaseAdmin
    .from('quizzes')
    .select(
      `
      *,
      course:courses(id, title),
      batch:batches(id, name, status, is_active),
      questions:quiz_questions(*)
    `,
    )
    .eq('id', quizId)
    .maybeSingle()

  if (error) {
    console.error('Error fetching quiz by id:', error)
    return null
  }
  return data ? sortQuizQuestions(data as Quiz) : null
}

export async function getPublishedQuizzesForStudents(params: {
  studentIds: string[]
  allowedCourseIds: Set<string>
  allowedBatchIds?: Set<string>
}): Promise<Quiz[]> {
  const { studentIds, allowedCourseIds, allowedBatchIds = new Set() } = params
  const allPublished = await getQuizzes({ status: 'Published' })
  return allPublished.filter((q) => {
    const scope =
      q.target_audience ||
      (q.is_standalone || !q.course_id
        ? q.target_student_ids && q.target_student_ids.length > 0
          ? 'selected_students'
          : 'all_students'
        : q.batch_id
          ? 'batch'
          : 'course')

    if (scope === 'all_students') return true
    if (scope === 'selected_students') {
      return (
        Array.isArray(q.target_student_ids) &&
        studentIds.some((sid) => q.target_student_ids!.includes(sid))
      )
    }
    if (q.batch_id && allowedBatchIds.has(q.batch_id)) return true
    if (q.course_id && allowedCourseIds.has(q.course_id)) return true
    return false
  })
}

export async function createQuizWithQuestions(payload: {
  course_id?: string | null
  batch_id?: string | null
  teacher_id: string
  title: string
  description?: string
  passing_score?: number
  due_date?: string | null
  is_standalone?: boolean
  target_audience?: 'batch' | 'course' | 'all_students' | 'selected_students'
  target_student_ids?: string[]
  questions: QuizQuestionInput[]
}): Promise<{ data?: Quiz; error?: string }> {
  const isStandalone = Boolean(payload.is_standalone || !payload.course_id)
  const insertRow: Record<string, unknown> = {
    course_id: payload.course_id || null,
    batch_id: payload.batch_id || null,
    teacher_id: payload.teacher_id,
    title: payload.title.trim(),
    description: payload.description?.trim() || null,
    status: 'Draft',
    passing_score: payload.passing_score ?? 70,
    due_date: payload.due_date || null,
    is_standalone: isStandalone,
    target_audience: payload.target_audience || (isStandalone ? 'all_students' : 'batch'),
    target_student_ids: payload.target_student_ids || [],
  }

  let res = await supabaseAdmin.from('quizzes').insert(insertRow).select('*').single()

  // Graceful fallback if optional migration columns aren't added yet
  if (res.error && /column .* does not exist/i.test(res.error.message)) {
    const legacyRow = {
      course_id: payload.course_id || null,
      batch_id: payload.batch_id || null,
      teacher_id: payload.teacher_id,
      title: payload.title.trim(),
      description: payload.description?.trim() || null,
      status: 'Draft',
      passing_score: payload.passing_score ?? 70,
      due_date: payload.due_date || null,
    }
    res = await supabaseAdmin.from('quizzes').insert(legacyRow).select('*').single()
  }

  if (res.error && /null value in column "course_id"|23502/i.test(res.error.message)) {
    return {
      error:
        'Database requires migration 20261217_quizzes_standalone_and_grading.sql before saving non-course standalone quizzes.',
    }
  }

  if (res.error || !res.data) {
    return { error: res.error?.message || 'Failed to create quiz' }
  }

  const quiz = res.data as Quiz
  if (payload.questions.length > 0) {
    const rows = payload.questions.map((q, idx) => ({
      quiz_id: quiz.id,
      question_text: q.question_text.trim(),
      question_type: q.question_type,
      options: q.options || [],
      correct_answer: q.correct_answer?.trim() || null,
      explanation: q.explanation?.trim() || null,
      points: Math.max(1, Number(q.points) || 1),
      sort_order: idx,
    }))
    let qRes = await supabaseAdmin.from('quiz_questions').insert(rows)
    if (qRes.error && /explanation.*does not exist/i.test(qRes.error.message)) {
      const legacyQuestions = rows.map((r) => ({
        quiz_id: r.quiz_id,
        question_text: r.question_text,
        question_type: r.question_type,
        options: r.options,
        correct_answer: r.correct_answer,
        points: r.points,
        sort_order: r.sort_order,
      }))
      qRes = await supabaseAdmin.from('quiz_questions').insert(legacyQuestions)
    }
    if (qRes.error) {
      return { error: qRes.error.message }
    }
  }

  return { data: quiz }
}

export async function updateQuizWithQuestions(
  quizId: string,
  payload: {
    course_id?: string | null
    batch_id?: string | null
    title: string
    description?: string
    passing_score?: number
    due_date?: string | null
    is_standalone?: boolean
    target_audience?: 'batch' | 'course' | 'all_students' | 'selected_students'
    target_student_ids?: string[]
    questions: QuizQuestionInput[]
  },
): Promise<{ data?: Quiz; error?: string }> {
  const isStandalone = Boolean(payload.is_standalone || !payload.course_id)
  const updateRow: Record<string, unknown> = {
    course_id: payload.course_id || null,
    batch_id: payload.batch_id || null,
    title: payload.title.trim(),
    description: payload.description?.trim() || null,
    passing_score: payload.passing_score ?? 70,
    due_date: payload.due_date || null,
    is_standalone: isStandalone,
    target_audience: payload.target_audience || (isStandalone ? 'all_students' : 'batch'),
    target_student_ids: payload.target_student_ids || [],
    updated_at: new Date().toISOString(),
  }

  let res = await supabaseAdmin.from('quizzes').update(updateRow).eq('id', quizId).select('*').single()
  if (res.error && /column .* does not exist/i.test(res.error.message)) {
    const legacyUpdate = {
      course_id: payload.course_id || null,
      batch_id: payload.batch_id || null,
      title: payload.title.trim(),
      description: payload.description?.trim() || null,
      passing_score: payload.passing_score ?? 70,
      due_date: payload.due_date || null,
      updated_at: new Date().toISOString(),
    }
    res = await supabaseAdmin.from('quizzes').update(legacyUpdate).eq('id', quizId).select('*').single()
  }
  if (res.error || !res.data) {
    return { error: res.error?.message || 'Failed to update quiz' }
  }

  // Replace questions cleanly if not submitted yet or keep IDs when updating
  const { error: delErr } = await supabaseAdmin.from('quiz_questions').delete().eq('quiz_id', quizId)
  if (delErr) return { error: delErr.message }

  if (payload.questions.length > 0) {
    const rows = payload.questions.map((q, idx) => ({
      quiz_id: quizId,
      question_text: q.question_text.trim(),
      question_type: q.question_type,
      options: q.options || [],
      correct_answer: q.correct_answer?.trim() || null,
      explanation: q.explanation?.trim() || null,
      points: Math.max(1, Number(q.points) || 1),
      sort_order: idx,
    }))
    let qRes = await supabaseAdmin.from('quiz_questions').insert(rows)
    if (qRes.error && /explanation.*does not exist/i.test(qRes.error.message)) {
      const legacyQuestions = rows.map((r) => ({
        quiz_id: r.quiz_id,
        question_text: r.question_text,
        question_type: r.question_type,
        options: r.options,
        correct_answer: r.correct_answer,
        points: r.points,
        sort_order: r.sort_order,
      }))
      qRes = await supabaseAdmin.from('quiz_questions').insert(legacyQuestions)
    }
    if (qRes.error) return { error: qRes.error.message }
  }

  return { data: res.data as Quiz }
}

export async function deleteQuiz(quizId: string): Promise<{ error?: string }> {
  const { error } = await supabaseAdmin.from('quizzes').delete().eq('id', quizId)
  return error ? { error: error.message } : {}
}

export interface StudentRecipientContact {
  studentId: string
  studentName: string
  parentName?: string
  emails: string[]
}

async function resolveStudentParentContacts(
  studentIds: string[],
): Promise<StudentRecipientContact[]> {
  if (studentIds.length === 0) return []
  const uniqueIds = Array.from(new Set(studentIds))

  const [{ data: studentRows }, { data: relRows }] = await Promise.all([
    supabaseAdmin
      .from('profiles')
      .select('id, full_name, email, parent_id, parent_guardian_email, parent_guardian_name')
      .in('id', uniqueIds),
    supabaseAdmin
      .from('parent_child_relationships')
      .select('student_id, parent_id')
      .in('student_id', uniqueIds),
  ])

  const students = (studentRows || []).map((row) =>
    decryptProfileFields(row as Record<string, unknown>),
  ) as Array<{
    id: string
    full_name?: string | null
    email?: string | null
    parent_id?: string | null
    parent_guardian_email?: string | null
    parent_guardian_name?: string | null
  }>

  const parentIds = new Set<string>()
  students.forEach((s) => {
    if (s.parent_id) parentIds.add(s.parent_id)
  })
  const relParentByStudent = new Map<string, string[]>()
  ;(relRows || []).forEach((r: { student_id?: string | null; parent_id?: string | null }) => {
    if (r.student_id && r.parent_id) {
      parentIds.add(r.parent_id)
      const list = relParentByStudent.get(r.student_id) || []
      list.push(r.parent_id)
      relParentByStudent.set(r.student_id, list)
    }
  })

  const parentMap = new Map<string, { full_name?: string | null; email?: string | null }>()
  if (parentIds.size > 0) {
    const { data: parentRows } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name, email')
      .in('id', Array.from(parentIds))
    ;(parentRows || []).forEach((p) => {
      const dec = decryptProfileFields(p as Record<string, unknown>) as {
        id: string
        full_name?: string | null
        email?: string | null
      }
      parentMap.set(dec.id, dec)
    })
  }

  return students.map((student) => {
    const emails = new Set<string>()
    let parentName = student.parent_guardian_name || undefined
    if (student.parent_guardian_email && student.parent_guardian_email.includes('@')) {
      emails.add(student.parent_guardian_email.trim())
    }
    if (student.parent_id) {
      const p = parentMap.get(student.parent_id)
      if (p?.email && p.email.includes('@')) emails.add(p.email.trim())
      if (p?.full_name) parentName = parentName || p.full_name
    }
    ;(relParentByStudent.get(student.id) || []).forEach((pid) => {
      const p = parentMap.get(pid)
      if (p?.email && p.email.includes('@')) emails.add(p.email.trim())
      if (p?.full_name) parentName = parentName || p.full_name
    })
    // Fall back to student email only when no registered parent email is present
    if (emails.size === 0 && student.email && student.email.includes('@')) {
      emails.add(student.email.trim())
    }
    return {
      studentId: student.id,
      studentName: student.full_name || 'Student',
      parentName,
      emails: Array.from(emails),
    }
  })
}

async function resolveTargetStudentIdsForQuiz(params: {
  targetAudience: 'batch' | 'course' | 'all_students' | 'selected_students'
  batchId?: string | null
  courseId?: string | null
  selectedStudentIds?: string[]
}): Promise<string[]> {
  const { targetAudience, batchId, courseId, selectedStudentIds } = params
  if (targetAudience === 'selected_students') {
    return Array.from(new Set(selectedStudentIds || []))
  }
  if (targetAudience === 'batch' && batchId) {
    const { data } = await supabaseAdmin
      .from('batch_students')
      .select('student_id')
      .eq('batch_id', batchId)
    return Array.from(
      new Set(
        (data || [])
          .map((r: { student_id?: string | null }) => r.student_id)
          .filter((id): id is string => Boolean(id)),
      ),
    )
  }
  if (targetAudience === 'course' && courseId) {
    const { data } = await supabaseAdmin
      .from('enrollments')
      .select('student_id, status')
      .eq('course_id', courseId)
      .in('status', ['approved', 'completed'])
    return Array.from(
      new Set(
        (data || [])
          .map((r: { student_id?: string | null }) => r.student_id)
          .filter((id): id is string => Boolean(id)),
      ),
    )
  }
  if (targetAudience === 'all_students') {
    const { data } = await supabaseAdmin
      .from('profiles')
      .select('id')
      .eq('role', 'student')
      .eq('status', 'active')
    return (data || []).map((r: { id: string }) => r.id)
  }
  return []
}

export async function publishQuizToBatch(
  quizId: string,
  batchId: string,
): Promise<{ data?: Quiz; error?: string }> {
  const { data: batch, error: batchError } = await supabaseAdmin
    .from('batches')
    .select('id, is_active, status')
    .eq('id', batchId)
    .maybeSingle()

  if (batchError || !batch) {
    return { error: 'Quizzes can only be sent to active batches' }
  }

  const isActiveBatch =
    batch.is_active === true && (batch.status === 'active' || batch.status === 'in_progress')
  if (!isActiveBatch) {
    return { error: 'Quizzes can only be sent to active batches' }
  }

  const { data, error } = await supabaseAdmin
    .from('quizzes')
    .update({
      batch_id: batchId,
      status: 'Published',
      updated_at: new Date().toISOString(),
    })
    .eq('id', quizId)
    .select('*')
    .single()

  if (error) return { error: error.message }
  return { data: data as Quiz }
}

export async function publishQuizWithNotifications(payload: {
  quizId: string
  targetAudience: 'batch' | 'course' | 'all_students' | 'selected_students'
  batchId?: string | null
  targetStudentIds?: string[]
  notifyParents?: boolean
  baseUrl?: string
}): Promise<{
  data?: Quiz
  sentCount: number
  failedCount: number
  recipientCount: number
  quizUrl: string
  error?: string
}> {
  const quiz = await getQuizById(payload.quizId)
  if (!quiz) {
    return { sentCount: 0, failedCount: 0, recipientCount: 0, quizUrl: '', error: 'Quiz not found' }
  }

  if (payload.targetAudience === 'batch') {
    if (!payload.batchId) {
      return {
        sentCount: 0,
        failedCount: 0,
        recipientCount: 0,
        quizUrl: '',
        error: 'Please select an active batch before publishing to a batch.',
      }
    }
    const batchRes = await publishQuizToBatch(payload.quizId, payload.batchId)
    if (batchRes.error) {
      return {
        sentCount: 0,
        failedCount: 0,
        recipientCount: 0,
        quizUrl: '',
        error: batchRes.error,
      }
    }
  }

  const nowIso = new Date().toISOString()
  const updateFields: Record<string, unknown> = {
    status: 'Published',
    batch_id: payload.targetAudience === 'batch' ? payload.batchId || null : null,
    target_audience: payload.targetAudience,
    target_student_ids: payload.targetStudentIds || [],
    published_at: nowIso,
    updated_at: nowIso,
  }

  let updatedRes = await supabaseAdmin
    .from('quizzes')
    .update(updateFields)
    .eq('id', payload.quizId)
    .select('*')
    .single()

  if (updatedRes.error && /column .* does not exist/i.test(updatedRes.error.message)) {
    updatedRes = await supabaseAdmin
      .from('quizzes')
      .update({
        status: 'Published',
        batch_id: payload.targetAudience === 'batch' ? payload.batchId || null : null,
        updated_at: nowIso,
      })
      .eq('id', payload.quizId)
      .select('*')
      .single()
  }

  if (updatedRes.error) {
    return {
      sentCount: 0,
      failedCount: 0,
      recipientCount: 0,
      quizUrl: '',
      error: updatedRes.error.message,
    }
  }

  const quizUrl = `${getQuizBaseUrl(payload.baseUrl)}/quizzes/${payload.quizId}`
  if (payload.notifyParents === false) {
    return {
      data: updatedRes.data as Quiz,
      sentCount: 0,
      failedCount: 0,
      recipientCount: 0,
      quizUrl,
    }
  }

  const studentIds = await resolveTargetStudentIdsForQuiz({
    targetAudience: payload.targetAudience,
    batchId: payload.batchId,
    courseId: quiz.course_id,
    selectedStudentIds: payload.targetStudentIds,
  })
  const contacts = await resolveStudentParentContacts(studentIds)

  let sentCount = 0
  let failedCount = 0
  const dueText = quiz.due_date
    ? new Date(quiz.due_date).toLocaleDateString('en-IE', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : null

  for (const contact of contacts) {
    const deepLink = `${quizUrl}?studentId=${encodeURIComponent(contact.studentId)}`
    for (const recipientEmail of contact.emails) {
      const ok = await sendEmailViaAPI({
        to: recipientEmail,
        subject: `New Quiz Available for ${contact.studentName}: ${quiz.title}`,
        htmlBody: `
          <div style="font-family: Arial, sans-serif; color: #1f2937; max-width: 600px; margin: 0 auto; border: 1px solid #fed7aa; border-radius: 12px; overflow: hidden;">
            <div style="background: linear-gradient(135deg, #f97316, #dc2626); color: #ffffff; padding: 20px 24px;">
              <h2 style="margin: 0; font-size: 20px;">eYogi Gurukul Quiz Assignment</h2>
            </div>
            <div style="padding: 24px;">
              <p>Namaste ${escapeHtml(contact.parentName || 'Parent / Guardian')},</p>
              <p>A new quiz has been published for <strong>${escapeHtml(contact.studentName)}</strong>:</p>
              <div style="background: #fff7ed; border: 1px solid #fed7aa; border-radius: 8px; padding: 14px; margin: 16px 0;">
                <p style="margin: 0 0 6px;"><strong>Quiz:</strong> ${escapeHtml(quiz.title)}</p>
                <p style="margin: 0 0 6px;"><strong>Course:</strong> ${escapeHtml(quiz.course?.title || 'General Gurukul Assessment')}</p>
                <p style="margin: 0 0 6px;"><strong>Questions:</strong> ${quiz.questions?.length || 0} &bull; <strong>Passing Score:</strong> ${quiz.passing_score}%</p>
                ${dueText ? `<p style="margin: 0;"><strong>Due Date:</strong> ${escapeHtml(dueText)}</p>` : ''}
              </div>
              <p style="margin: 20px 0;">
                <a href="${escapeHtml(deepLink)}" style="display: inline-block; background: #ea580c; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold;">
                  Open &amp; Answer Quiz
                </a>
              </p>
              <p style="font-size: 12px; color: #6b7280;">
                You can also access this quiz anytime inside the Student Portal or Parent Portal under Quizzes &amp; Badges.
              </p>
            </div>
          </div>
        `,
      }).catch(() => false)
      if (ok) sentCount++
      else failedCount++
    }
  }

  return {
    data: updatedRes.data as Quiz,
    sentCount,
    failedCount,
    recipientCount: contacts.length,
    quizUrl,
  }
}

export async function cloneQuiz(
  quizId: string,
  teacherId: string,
): Promise<{ data?: Quiz; error?: string }> {
  const source = await getQuizById(quizId)
  if (!source) return { error: 'Source quiz not found' }

  return createQuizWithQuestions({
    course_id: source.course_id || null,
    batch_id: null,
    teacher_id: teacherId,
    title: `${source.title} (Copy)`,
    description: source.description || undefined,
    passing_score: source.passing_score,
    due_date: source.due_date || null,
    is_standalone: Boolean(source.is_standalone || !source.course_id),
    target_audience: source.target_audience,
    questions: (source.questions || []).map((q: QuizQuestion) => ({
      question_text: q.question_text,
      question_type: q.question_type,
      options: q.options || [],
      correct_answer: q.correct_answer || undefined,
      explanation: q.explanation || undefined,
      points: q.points,
    })),
  })
}

export async function getQuizAttempts(filters?: {
  quiz_id?: string
  student_id?: string
  student_ids?: string[]
}): Promise<QuizAttempt[]> {
  let query = supabaseAdmin
    .from('quiz_attempts')
    .select(
      `
      *,
      quiz:quizzes(id, title, passing_score, course_id, batch_id, is_standalone, course:courses(id, title), questions:quiz_questions(*)),
      student:profiles!quiz_attempts_student_id_fkey(id, full_name, email)
    `,
    )
    .order('updated_at', { ascending: false })

  if (filters?.quiz_id) query = query.eq('quiz_id', filters.quiz_id)
  if (filters?.student_id) query = query.eq('student_id', filters.student_id)
  if (filters?.student_ids?.length) query = query.in('student_id', filters.student_ids)

  const { data, error } = await query
  if (error) {
    console.error('Error fetching quiz attempts:', error)
    return []
  }
  return ((data || []) as QuizAttempt[]).map((row) => ({
    ...row,
    quiz: row.quiz ? sortQuizQuestions(row.quiz) : row.quiz,
    student: row.student
      ? (decryptProfileFields(row.student as Record<string, unknown>) as QuizAttempt['student'])
      : row.student,
  }))
}

export async function saveQuizAttempt(payload: {
  quiz_id: string
  student_id: string
  submitted_by_id?: string
  answers: QuizAnswerRecord[]
  submit: boolean
}): Promise<{ data?: QuizAttempt; error?: string }> {
  const { data: existing } = await supabaseAdmin
    .from('quiz_attempts')
    .select('id')
    .eq('quiz_id', payload.quiz_id)
    .eq('student_id', payload.student_id)
    .maybeSingle()

  const now = new Date().toISOString()
  const record = {
    quiz_id: payload.quiz_id,
    student_id: payload.student_id,
    submitted_by_id: payload.submitted_by_id || payload.student_id,
    answers: payload.answers,
    status: payload.submit ? 'Submitted' : 'Draft',
    ...(payload.submit ? { submitted_at: now } : {}),
    updated_at: now,
  }

  const query = existing?.id
    ? supabaseAdmin.from('quiz_attempts').update(record).eq('id', existing.id)
    : supabaseAdmin.from('quiz_attempts').insert(record)

  const { data, error } = await query.select('*').single()
  if (error) return { error: error.message }
  return { data: data as QuizAttempt }
}

export function calculateQuizPercentage(
  gradedAnswers: QuizAnswerRecord[],
  questions?: QuizQuestion[],
): number {
  if (gradedAnswers.length === 0) return 0
  if (questions && questions.length > 0) {
    const qMap = new Map(questions.map((q) => [q.id, q]))
    let maxPoints = 0
    let earnedPoints = 0
    for (const ans of gradedAnswers) {
      const q = qMap.get(ans.question_id)
      const qPoints = Math.max(1, Number(q?.points) || 1)
      maxPoints += qPoints
      if (typeof ans.points_earned === 'number' && !Number.isNaN(ans.points_earned)) {
        earnedPoints += Math.max(0, Math.min(qPoints, ans.points_earned))
      } else if (ans.isCorrect) {
        earnedPoints += qPoints
      }
    }
    if (maxPoints > 0) return Math.round((earnedPoints / maxPoints) * 100)
  }
  const correctCount = gradedAnswers.filter((a) => a.isCorrect).length
  return Math.round((correctCount / gradedAnswers.length) * 100)
}

export async function gradeQuizAttempt(payload: {
  attemptId: string
  gradedAnswers: QuizAnswerRecord[]
  questions?: QuizQuestion[]
  passingScore?: number
  teacherFeedback?: string
  notifyRecipient?: boolean
  quizTitle?: string
  baseUrl?: string
}): Promise<{ percentage: number; badgeAwarded: boolean; error?: string }> {
  const percentage = calculateQuizPercentage(payload.gradedAnswers, payload.questions)
  const passing = payload.passingScore ?? 70

  const { data: attempt, error } = await supabaseAdmin
    .from('quiz_attempts')
    .update({
      score: percentage,
      passed: percentage >= passing,
      answers: payload.gradedAnswers,
      teacher_feedback: payload.teacherFeedback?.trim() || null,
      status: 'Graded',
      graded_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', payload.attemptId)
    .select('student_id, quiz_id')
    .single()

  if (error || !attempt) {
    return { percentage: 0, badgeAwarded: false, error: error?.message || 'Failed to grade attempt' }
  }

  let badgeAwarded = false
  if (percentage > 80) {
    const { error: badgeErr } = await supabaseAdmin.from('student_badges').insert({
      student_id: attempt.student_id,
      badge_code: 'EXCELLENCE_80_PLUS',
      title: 'High Achiever Badge',
      description: `Scored ${percentage}% in Quiz Assessment`,
      icon_url: '/badges/gold-scholar.svg',
      quiz_id: attempt.quiz_id,
    })
    if (!badgeErr) badgeAwarded = true
  }

  if (payload.notifyRecipient && attempt.student_id) {
    const contacts = await resolveStudentParentContacts([attempt.student_id]).catch(() => [])
    const contact = contacts[0]
    if (contact && contact.emails.length > 0) {
      const deepLink = `${getQuizBaseUrl(payload.baseUrl)}/quizzes/${attempt.quiz_id}?studentId=${encodeURIComponent(attempt.student_id)}`
      const quizTitle = payload.quizTitle || 'Quiz Assessment'
      for (const email of contact.emails) {
        await sendEmailViaAPI({
          to: email,
          subject: `Quiz Marked for ${contact.studentName}: ${quizTitle} (${percentage}%)`,
          htmlBody: `
            <div style="font-family: Arial, sans-serif; color: #1f2937; max-width: 600px; margin: 0 auto; border: 1px solid #fed7aa; border-radius: 12px; overflow: hidden;">
              <div style="background: linear-gradient(135deg, #f97316, #dc2626); color: #ffffff; padding: 20px 24px;">
                <h2 style="margin: 0; font-size: 20px;">Quiz Results &amp; Teacher Review Ready</h2>
              </div>
              <div style="padding: 24px;">
                <p>Namaste ${escapeHtml(contact.parentName || contact.studentName)},</p>
                <p>Your submission for <strong>${escapeHtml(quizTitle)}</strong> has been marked.</p>
                <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 14px; margin: 16px 0;">
                  <p style="margin: 0 0 6px;"><strong>Student:</strong> ${escapeHtml(contact.studentName)}</p>
                  <p style="margin: 0 0 6px;"><strong>Score:</strong> ${percentage}% (${percentage >= passing ? 'Passed' : 'Needs Review'})</p>
                  ${payload.teacherFeedback ? `<p style="margin: 0;"><strong>Teacher Feedback:</strong> ${escapeHtml(payload.teacherFeedback)}</p>` : ''}
                </div>
                <p style="margin: 20px 0;">
                  <a href="${escapeHtml(deepLink)}" style="display: inline-block; background: #ea580c; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold;">
                    View Marking &amp; Correct Answers
                  </a>
                </p>
              </div>
            </div>
          `,
        }).catch(() => false)
      }
    }
  }

  return { percentage, badgeAwarded }
}

export async function getStudentBadges(studentIds: string[]): Promise<StudentBadge[]> {
  if (studentIds.length === 0) return []
  const { data, error } = await supabaseAdmin
    .from('student_badges')
    .select('*')
    .in('student_id', studentIds)
    .order('awarded_at', { ascending: false })

  if (error) {
    console.error('Error fetching student badges:', error)
    return []
  }
  return (data || []) as StudentBadge[]
}
