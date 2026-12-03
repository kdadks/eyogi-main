import { supabaseAdmin } from '../supabase'
import { decryptProfileFields } from '../encryption'
import type { ParentCourseFeedback, StudentCourseFeedback } from '../../types'

export async function submitStudentCourseFeedback(payload: {
  batch_id: string
  course_id: string
  student_id: string
  teacher_id: string
  performance_rating: number
  strengths?: string
  areas_for_growth?: string
  general_comments: string
}): Promise<{ data?: StudentCourseFeedback; error?: string }> {
  const { data, error } = await supabaseAdmin
    .from('student_course_feedback')
    .insert({
      batch_id: payload.batch_id,
      course_id: payload.course_id,
      student_id: payload.student_id,
      teacher_id: payload.teacher_id,
      performance_rating: payload.performance_rating,
      strengths: payload.strengths?.trim() || null,
      areas_for_growth: payload.areas_for_growth?.trim() || null,
      general_comments: payload.general_comments.trim(),
    })
    .select('*')
    .single()

  if (error) return { error: error.message }
  return { data: data as StudentCourseFeedback }
}

export async function getStudentCourseFeedbackList(filters?: {
  student_id?: string
  student_ids?: string[]
  teacher_id?: string
  batch_id?: string
}): Promise<StudentCourseFeedback[]> {
  let query = supabaseAdmin
    .from('student_course_feedback')
    .select(
      `
      *,
      course:courses(id, title),
      batch:batches(id, name),
      student:profiles!student_course_feedback_student_id_fkey(id, full_name, email),
      teacher:profiles!student_course_feedback_teacher_id_fkey(id, full_name, email)
    `,
    )
    .order('created_at', { ascending: false })

  if (filters?.student_id) query = query.eq('student_id', filters.student_id)
  if (filters?.student_ids?.length) query = query.in('student_id', filters.student_ids)
  if (filters?.teacher_id) query = query.eq('teacher_id', filters.teacher_id)
  if (filters?.batch_id) query = query.eq('batch_id', filters.batch_id)

  const { data, error } = await query
  if (error) {
    console.error('Error loading student feedback:', error)
    return []
  }

  return ((data || []) as StudentCourseFeedback[]).map((row) => ({
    ...row,
    student: row.student
      ? (decryptProfileFields(row.student as Record<string, unknown>) as StudentCourseFeedback['student'])
      : row.student,
    teacher: row.teacher
      ? (decryptProfileFields(row.teacher as Record<string, unknown>) as StudentCourseFeedback['teacher'])
      : row.teacher,
  }))
}

export async function submitParentCourseFeedback(payload: {
  batch_id: string
  course_id: string
  parent_id: string
  overall_rating: number
  teacher_effectiveness: number
  curriculum_quality: number
  feedback_text: string
}): Promise<{ data?: ParentCourseFeedback; error?: string }> {
  const { data, error } = await supabaseAdmin
    .from('parent_course_feedback')
    .insert({
      batch_id: payload.batch_id,
      course_id: payload.course_id,
      parent_id: payload.parent_id,
      overall_rating: payload.overall_rating,
      teacher_effectiveness: payload.teacher_effectiveness,
      curriculum_quality: payload.curriculum_quality,
      feedback_text: payload.feedback_text.trim(),
    })
    .select('*')
    .single()

  if (error) return { error: error.message }
  return { data: data as ParentCourseFeedback }
}

export async function getParentCourseFeedbackList(filters?: {
  parent_id?: string
  batch_id?: string
}): Promise<ParentCourseFeedback[]> {
  let query = supabaseAdmin
    .from('parent_course_feedback')
    .select(
      `
      *,
      course:courses(id, title),
      batch:batches(id, name),
      parent:profiles!parent_course_feedback_parent_id_fkey(id, full_name, email)
    `,
    )
    .order('submitted_at', { ascending: false })

  if (filters?.parent_id) query = query.eq('parent_id', filters.parent_id)
  if (filters?.batch_id) query = query.eq('batch_id', filters.batch_id)

  const { data, error } = await query
  if (error) {
    console.error('Error loading parent course feedback:', error)
    return []
  }

  return ((data || []) as ParentCourseFeedback[]).map((row) => ({
    ...row,
    parent: row.parent
      ? (decryptProfileFields(row.parent as Record<string, unknown>) as ParentCourseFeedback['parent'])
      : row.parent,
  }))
}
