import { supabaseAdmin } from '../supabase'
import { decryptProfileFields } from '../encryption'
import type {
  Quiz,
  QuizAnswerRecord,
  QuizAttempt,
  QuizQuestion,
  StudentBadge,
} from '../../types'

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
  return (data || []) as Quiz[]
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
  return (data as Quiz) || null
}

export async function createQuizWithQuestions(payload: {
  course_id: string
  batch_id?: string | null
  teacher_id: string
  title: string
  description?: string
  passing_score?: number
  questions: Array<{
    question_text: string
    question_type: 'mcq' | 'short_answer'
    options?: string[]
    correct_answer?: string
    points?: number
  }>
}): Promise<{ data?: Quiz; error?: string }> {
  const { data: quiz, error: quizError } = await supabaseAdmin
    .from('quizzes')
    .insert({
      course_id: payload.course_id,
      batch_id: payload.batch_id || null,
      teacher_id: payload.teacher_id,
      title: payload.title.trim(),
      description: payload.description?.trim() || null,
      status: 'Draft',
      passing_score: payload.passing_score ?? 70,
    })
    .select('*')
    .single()

  if (quizError || !quiz) {
    return { error: quizError?.message || 'Failed to create quiz' }
  }

  if (payload.questions.length > 0) {
    const rows = payload.questions.map((q, idx) => ({
      quiz_id: quiz.id,
      question_text: q.question_text.trim(),
      question_type: q.question_type,
      options: q.options || [],
      correct_answer: q.correct_answer?.trim() || null,
      points: q.points ?? 1,
      sort_order: idx,
    }))
    const { error: qErr } = await supabaseAdmin.from('quiz_questions').insert(rows)
    if (qErr) {
      return { error: qErr.message }
    }
  }

  return { data: quiz as Quiz }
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

export async function cloneQuiz(
  quizId: string,
  teacherId: string,
): Promise<{ data?: Quiz; error?: string }> {
  const source = await getQuizById(quizId)
  if (!source) return { error: 'Source quiz not found' }

  return createQuizWithQuestions({
    course_id: source.course_id,
    batch_id: null,
    teacher_id: teacherId,
    title: `${source.title} (Copy)`,
    description: source.description || undefined,
    passing_score: source.passing_score,
    questions: (source.questions || []).map((q: QuizQuestion) => ({
      question_text: q.question_text,
      question_type: q.question_type,
      options: q.options || [],
      correct_answer: q.correct_answer || undefined,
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
      quiz:quizzes(id, title, passing_score, course_id, batch_id),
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

export function calculateQuizPercentage(gradedAnswers: QuizAnswerRecord[]): number {
  if (gradedAnswers.length === 0) return 0
  const correctCount = gradedAnswers.filter((a) => a.isCorrect).length
  return Math.round((correctCount / gradedAnswers.length) * 100)
}

export async function gradeQuizAttempt(payload: {
  attemptId: string
  gradedAnswers: QuizAnswerRecord[]
  passingScore?: number
  teacherFeedback?: string
}): Promise<{ percentage: number; badgeAwarded: boolean; error?: string }> {
  const percentage = calculateQuizPercentage(payload.gradedAnswers)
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
