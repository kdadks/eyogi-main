import { supabaseAdmin } from '../supabase'
import { decryptProfileFields } from '../encryption'
import {
  Batch,
  BatchStudent,
  BatchCourse,
  BatchProgress,
  BatchStudentWithInfo,
  StudentBatchProgress,
  Course,
} from '../../types'

// Batch Management Functions

export async function getBatches(filters?: {
  gurukul_id?: string
  teacher_id?: string
  status?: string | string[]
  is_active?: boolean
}): Promise<Batch[]> {
  try {
    let query = supabaseAdmin.from('batches').select(`
        id,
        name,
        description,
        gurukul_id,
        teacher_id,
        created_by,
        status,
        certificates_issued,
        is_active,
        start_date,
        end_date,
        start_time,
        end_time,
        max_students,
        created_at,
        updated_at,
        gurukul:gurukuls (id, name, slug),
        teacher:profiles!batches_teacher_id_fkey (id, full_name, email),
        creator:profiles!batches_created_by_fkey (id, full_name, email)
      `)

    if (filters?.gurukul_id) {
      query = query.eq('gurukul_id', filters.gurukul_id)
    }
    if (filters?.teacher_id) {
      query = query.eq('teacher_id', filters.teacher_id)
    }
    if (filters?.status) {
      if (Array.isArray(filters.status)) {
        query = query.in('status', filters.status)
      } else {
        query = query.eq('status', filters.status)
      }
    }
    if (filters?.is_active !== undefined) {
      query = query.eq('is_active', filters.is_active)
    }

    const { data, error } = await query.order('created_at', { ascending: false })

    if (error) {
      console.error('Error fetching batches:', error)
      return []
    }

    if (!data || data.length === 0) {
      return []
    }

    // Get counts in parallel using batch IDs
    const batchIds = data.map((b) => b.id)

    // Fetch all student counts in one query
    const { data: studentCounts } = await supabaseAdmin
      .from('batch_students')
      .select('batch_id')
      .in('batch_id', batchIds)
      .eq('is_active', true)

    // Fetch all course assignments in one query with course details
    const { data: coursesData } = await supabaseAdmin
      .from('batch_courses')
      .select('batch_id, course:courses(*)')
      .in('batch_id', batchIds)
      .eq('is_active', true)

    // Fetch all batch progress in one query
    const { data: progressData } = await supabaseAdmin
      .from('batch_progress')
      .select('*')
      .in('batch_id', batchIds)
      .order('week_number', { ascending: true })

    // Create maps for quick lookup
    const studentCountMap = new Map<string, number>()
    const courseCountMap = new Map<string, number>()
    const courseMap = new Map<string, unknown>()
    const progressMap = new Map<string, unknown[]>()

    studentCounts?.forEach((item: { batch_id: string }) => {
      studentCountMap.set(item.batch_id, (studentCountMap.get(item.batch_id) || 0) + 1)
    })

    coursesData?.forEach((item: { batch_id: string; course: unknown }) => {
      courseCountMap.set(item.batch_id, (courseCountMap.get(item.batch_id) || 0) + 1)
      // Store the first course for this batch (assuming one course per batch for now)
      if (!courseMap.has(item.batch_id) && item.course) {
        courseMap.set(item.batch_id, item.course)
      }
    })

    progressData?.forEach((item: { batch_id: string } & Record<string, unknown>) => {
      if (!progressMap.has(item.batch_id)) {
        progressMap.set(item.batch_id, [])
      }
      progressMap.get(item.batch_id)?.push(item)
    })

    // Map the data with course and progress information
    const batchesWithData = data.map((batch: { id: string } & Record<string, unknown>) => {
      const progress = progressMap.get(batch.id) || []
      const course = courseMap.get(batch.id) || null

      // Calculate progress percentage
      let progress_percentage = 0
      if (course && typeof course === 'object' && 'duration_weeks' in course) {
        const totalWeeks = (course as { duration_weeks: number }).duration_weeks
        const completedWeeks = progress.filter(
          (p: unknown) =>
            typeof p === 'object' &&
            p !== null &&
            'is_completed' in p &&
            (p as { is_completed: boolean }).is_completed,
        ).length
        progress_percentage = totalWeeks > 0 ? Math.round((completedWeeks / totalWeeks) * 100) : 0
      }

      return {
        ...batch,
        teacher: batch.teacher ? decryptProfileFields(batch.teacher) : null,
        creator: batch.creator ? decryptProfileFields(batch.creator) : null,
        student_count: studentCountMap.get(batch.id) || 0,
        course_count: courseCountMap.get(batch.id) || 0,
        course,
        progress,
        progress_percentage,
        certificates_issued: batch.certificates_issued || false,
      }
    })

    return batchesWithData as unknown as Batch[]
  } catch (error) {
    console.error('Error in getBatches:', error)
    return []
  }
}

export async function getBatch(id: string): Promise<Batch | null> {
  try {
    const { data, error } = await supabaseAdmin
      .from('batches')
      .select(
        `
        *,
        gurukul:gurukuls (
          id,
          name,
          slug,
          description,
          image_url
        ),
        teacher:profiles!batches_teacher_id_fkey (
          id,
          full_name,
          email,
          role
        ),
        creator:profiles!batches_created_by_fkey (
          id,
          full_name,
          email,
          role
        )
      `,
      )
      .eq('id', id)
      .single()

    if (error) {
      console.error('Error fetching batch:', error)
      return null
    }

    return data
  } catch (error) {
    console.error('Error in getBatch:', error)
    return null
  }
}

export async function createBatch(
  batch: Omit<Batch, 'id' | 'created_at' | 'updated_at'>,
): Promise<Batch> {
  try {
    const { data, error } = await supabaseAdmin
      .from('batches')
      .insert({
        ...batch,
        id: crypto.randomUUID(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .select(
        `
        *,
        gurukul:gurukuls (
          id,
          name,
          slug,
          description,
          image_url
        ),
        teacher:profiles!batches_teacher_id_fkey (
          id,
          full_name,
          email,
          role
        ),
        creator:profiles!batches_created_by_fkey (
          id,
          full_name,
          email,
          role
        )
      `,
      )
      .single()

    if (error) {
      console.error('Error creating batch:', error)
      throw new Error('Failed to create batch')
    }

    return data
  } catch (error) {
    console.error('Error in createBatch:', error)
    throw error
  }
}

export async function updateBatch(id: string, updates: Partial<Batch>): Promise<Batch> {
  try {
    const { data, error } = await supabaseAdmin
      .from('batches')
      .update({
        ...updates,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select(
        `
        *,
        gurukul:gurukuls (
          id,
          name,
          slug,
          description,
          image_url
        ),
        teacher:profiles!batches_teacher_id_fkey (
          id,
          full_name,
          email,
          role
        ),
        creator:profiles!batches_created_by_fkey (
          id,
          full_name,
          email,
          role
        )
      `,
      )
      .single()

    if (error) {
      console.error('Error updating batch:', error)
      throw new Error('Failed to update batch')
    }

    // Propagate updated batch timing to any Scheduled course_schedules for this batch
    if (updates.start_time && updates.end_time) {
      const { error: schedSyncError } = await supabaseAdmin
        .from('course_schedules')
        .update({
          start_time: updates.start_time,
          end_time: updates.end_time,
          updated_at: new Date().toISOString(),
        })
        .eq('batch_id', id)
        .eq('status', 'Scheduled')

      if (schedSyncError) {
        console.warn('Failed to sync batch timing to course_schedules:', schedSyncError)
      }
    }

    // Fetch the course assigned to this batch
    const { data: courseData } = await supabaseAdmin
      .from('batch_courses')
      .select('course:courses(*)')
      .eq('batch_id', id)
      .eq('is_active', true)
      .limit(1)
      .single()

    // Add the course to the batch data if it exists
    if (courseData && courseData.course) {
      data.course = courseData.course as Course
    }

    return data
  } catch (error) {
    console.error('Error in updateBatch:', error)
    throw error
  }
}

export async function deleteBatch(id: string): Promise<void> {
  try {
    // Delete related records in the correct order (foreign key dependencies)

    // 1. Delete batch progress records
    const { error: progressError } = await supabaseAdmin
      .from('batch_progress')
      .delete()
      .eq('batch_id', id)

    if (progressError) {
      console.error('Error deleting batch progress:', progressError)
      throw new Error('Failed to delete batch progress records')
    }

    // 2. Delete batch student assignments
    const { error: studentsError } = await supabaseAdmin
      .from('batch_students')
      .delete()
      .eq('batch_id', id)

    if (studentsError) {
      console.error('Error deleting batch students:', studentsError)
      throw new Error('Failed to delete batch student assignments')
    }

    // 3. Delete batch course assignments
    const { error: coursesError } = await supabaseAdmin
      .from('batch_courses')
      .delete()
      .eq('batch_id', id)

    if (coursesError) {
      console.error('Error deleting batch courses:', coursesError)
      throw new Error('Failed to delete batch course assignments')
    }

    // 4. Finally delete the batch itself
    const { error: batchError } = await supabaseAdmin.from('batches').delete().eq('id', id)

    if (batchError) {
      console.error('Error deleting batch:', batchError)
      throw new Error('Failed to delete batch')
    }
  } catch (error) {
    console.error('Error in deleteBatch:', error)
    throw error
  }
}

// Student-Batch Assignment Functions

export async function getBatchStudents(batchId: string): Promise<BatchStudentWithInfo[]> {
  try {
    const { data, error } = await supabaseAdmin
      .from('batch_students')
      .select(
        `
        *,
        student:profiles!batch_students_student_id_fkey (
          id,
          full_name,
          email,
          student_id,
          role
        ),
        batch:batches (
          id,
          name,
          description,
          status,
          gurukul:gurukuls (
            id,
            name,
            slug
          ),
          batch_courses (
            course:courses (
              id,
              title
            )
          )
        ),
        assigned_by_user:profiles!batch_students_assigned_by_fkey (
          id,
          full_name,
          email,
          role
        )
      `,
      )
      .eq('batch_id', batchId)
      .eq('is_active', true)
      .order('assigned_at', { ascending: false })

    if (error) {
      console.error('Error fetching batch students:', error)
      return []
    }

    // Decrypt student and assigned_by profiles and add additional fields
    const decryptedData = await Promise.all((data || []).map(async (item: any) => {
      const courseId = item.batch?.batch_courses?.[0]?.course?.id
      let progressPercentage = 0

      if (courseId) {
        // Get enrollment progress for this student and course
        const { data: enrollmentData } = await supabaseAdmin
          .from('enrollments')
          .select('progress_percentage')
          .eq('student_id', item.student_id)
          .eq('course_id', courseId)
          .single()

        progressPercentage = enrollmentData?.progress_percentage || 0
      }

      return {
        ...item,
        student: item.student ? decryptProfileFields(item.student) : null,
        assigned_by_user: item.assigned_by_user ? decryptProfileFields(item.assigned_by_user) : null,
        name: item.student?.full_name || 'Unknown Student',
        email: item.student?.email || 'No Email',
        batch_name: item.batch?.name || 'Unknown Batch',
        course_title: item.batch?.batch_courses?.[0]?.course?.title || 'Unknown Course',
        course_id: courseId || null,
        progress_percentage: progressPercentage,
      }
    }))

    return decryptedData
  } catch (error) {
    console.error('Error in getBatchStudents:', error)
    return []
  }
}

export async function assignStudentToBatch(
  batchId: string,
  studentId: string,
  assignedBy: string,
): Promise<BatchStudent> {
  try {
    // First check if a record already exists (active or inactive)
    const { data: existing } = await supabaseAdmin
      .from('batch_students')
      .select('id, is_active')
      .eq('batch_id', batchId)
      .eq('student_id', studentId)
      .maybeSingle()

    let data, error

    if (existing) {
      // Record exists - if it's inactive, reactivate it
      if (!existing.is_active) {
        const result = await supabaseAdmin
          .from('batch_students')
          .update({
            is_active: true,
            assigned_by: assignedBy,
            assigned_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq('id', existing.id)
          .select(
            `
            *,
            student:profiles!batch_students_student_id_fkey (
              id,
              full_name,
              email,
              student_id,
              role
            ),
            batch:batches (
              id,
              name,
              description,
              status,
              gurukul:gurukuls (
                id,
                name,
                slug
              )
            ),
            assigned_by_user:profiles!batch_students_assigned_by_fkey (
              id,
              full_name,
              email,
              role
            )
          `,
          )
          .single()
        data = result.data
        error = result.error
      } else {
        // Already active - student is already in the batch
        throw new Error('Student is already assigned to this batch')
      }
    } else {
      // No existing record - create new one
      const result = await supabaseAdmin
        .from('batch_students')
        .insert({
          id: crypto.randomUUID(),
          batch_id: batchId,
          student_id: studentId,
          assigned_by: assignedBy,
          assigned_at: new Date().toISOString(),
          is_active: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .select(
          `
          *,
          student:profiles!batch_students_student_id_fkey (
            id,
            full_name,
            email,
            student_id,
            role
          ),
          batch:batches (
            id,
            name,
            description,
            status,
            gurukul:gurukuls (
              id,
              name,
              slug
            )
          ),
          assigned_by_user:profiles!batch_students_assigned_by_fkey (
            id,
            full_name,
            email,
            role
          )
        `,
        )
        .single()
      data = result.data
      error = result.error
    }

    if (error) {
      const errorMessage = error.message || error.details || 'Unknown database error'
      const errorCode = error.code || 'UNKNOWN'
      console.error('Error assigning student to batch:', {
        message: errorMessage,
        code: errorCode,
        hint: error.hint,
        details: error.details,
        batchId,
        studentId,
        assignedBy,
      })

      // Provide more specific error messages based on error codes
      if (errorCode === '23503') {
        throw new Error('Invalid batch, student, or user reference')
      } else {
        throw new Error(`Failed to assign student to batch: ${errorMessage}`)
      }
    }

    return data
  } catch (error) {
    console.error('Error in assignStudentToBatch:', {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    })
    throw error
  }
}

export async function removeStudentFromBatch(batchId: string, studentId: string): Promise<void> {
  try {
    const { error } = await supabaseAdmin
      .from('batch_students')
      .update({
        is_active: false,
        updated_at: new Date().toISOString(),
      })
      .eq('batch_id', batchId)
      .eq('student_id', studentId)

    if (error) {
      const errorMessage = error.message || error.details || 'Unknown database error'
      const errorCode = error.code || 'UNKNOWN'
      console.error('Error removing student from batch:', {
        message: errorMessage,
        code: errorCode,
        hint: error.hint,
        details: error.details,
        batchId,
        studentId,
      })
      throw new Error(`Failed to remove student from batch: ${errorMessage}`)
    }
  } catch (error) {
    console.error('Error in removeStudentFromBatch:', {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    })
    throw error
  }
}

// Batch-Course Assignment Functions

export async function getBatchCourses(batchId: string): Promise<BatchCourse[]> {
  try {
    const { data, error } = await supabaseAdmin
      .from('batch_courses')
      .select(
        `
        *,
        course:courses (
          id,
          title,
          description,
          level,
          duration_weeks,
          price,
          max_students
        ),
        batch:batches (
          id,
          name,
          description
        ),
        assigner:profiles!batch_courses_assigned_by_fkey (
          id,
          full_name,
          email,
          role
        )
      `,
      )
      .eq('batch_id', batchId)
      .eq('is_active', true)
      .order('assigned_at', { ascending: false })

    if (error) {
      console.error('Error fetching batch courses:', error)
      return []
    }

    return data || []
  } catch (error) {
    console.error('Error in getBatchCourses:', error)
    return []
  }
}

export async function assignCourseToBatch(
  batchId: string,
  courseId: string,
  assignedBy: string,
): Promise<BatchCourse> {
  try {
    // Check if course is already assigned to this batch
    const { data: existing } = await supabaseAdmin
      .from('batch_courses')
      .select('id, is_active')
      .eq('batch_id', batchId)
      .eq('course_id', courseId)
      .single()

    // If already exists and is active, return error
    if (existing && existing.is_active) {
      throw new Error('Course is already assigned to this batch')
    }

    // If exists but inactive, reactivate it
    if (existing && !existing.is_active) {
      const { data, error } = await supabaseAdmin
        .from('batch_courses')
        .update({
          is_active: true,
          assigned_by: assignedBy,
          assigned_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', existing.id)
        .select(
          `
          *,
          course:courses (
            id,
            title,
            description,
            level,
            duration_weeks,
            price,
            max_students
          ),
          batch:batches (
            id,
            name,
            description
          ),
          assigner:profiles!batch_courses_assigned_by_fkey (
            id,
            full_name,
            email,
            role
          )
        `,
        )
        .single()

      if (error) {
        console.error('Error reactivating course assignment:', error)
        throw new Error('Failed to reactivate course assignment')
      }

      return data
    }

    // Otherwise, create new assignment
    const { data, error } = await supabaseAdmin
      .from('batch_courses')
      .insert({
        id: crypto.randomUUID(),
        batch_id: batchId,
        course_id: courseId,
        assigned_by: assignedBy,
        assigned_at: new Date().toISOString(),
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .select(
        `
        *,
        courses (
          id,
          title,
          description,
          level,
          duration_weeks,
          price,
          max_students
        ),
        batches (
          id,
          name,
          description
        ),
        assigner:profiles!batch_courses_assigned_by_fkey (
          id,
          full_name,
          email,
          role
        )
      `,
      )
      .single()

    if (error) {
      console.error('Error assigning course to batch:', error)
      throw new Error('Failed to assign course to batch')
    }

    return data
  } catch (error) {
    console.error('Error in assignCourseToBatch:', error)
    throw error
  }
}

export async function removeCourseFromBatch(batchId: string, courseId: string): Promise<void> {
  try {
    const { error } = await supabaseAdmin
      .from('batch_courses')
      .update({
        is_active: false,
        updated_at: new Date().toISOString(),
      })
      .eq('batch_id', batchId)
      .eq('course_id', courseId)

    if (error) {
      console.error('Error removing course from batch:', error)
      throw new Error('Failed to remove course from batch')
    }
  } catch (error) {
    console.error('Error in removeCourseFromBatch:', error)
    throw error
  }
}

// Batch Analytics Functions

export async function getBatchStats(): Promise<{
  total: number
  active: number
  inactive: number
  completed: number
  archived: number
  in_progress: number
}> {
  try {
    // Use parallel count queries for each status - much faster than fetching all rows
    const [
      { count: totalCount, error: totalError },
      { count: activeCount },
      { count: inProgressCount },
      { count: completedCount },
      { count: archivedCount },
      { count: inactiveCount },
    ] = await Promise.all([
      supabaseAdmin.from('batches').select('id', { count: 'exact', head: true }),
      supabaseAdmin
        .from('batches')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'active'),
      supabaseAdmin
        .from('batches')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'in_progress'),
      supabaseAdmin
        .from('batches')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'completed'),
      supabaseAdmin
        .from('batches')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'archived'),
      supabaseAdmin
        .from('batches')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'inactive'),
    ])

    if (totalError) {
      // Check if error is due to table not existing
      if (totalError.code === '42P01' || totalError.message.includes('does not exist')) {
        return { total: 0, active: 0, inactive: 0, completed: 0, archived: 0, in_progress: 0 }
      }
      console.error('Error fetching batch stats:', totalError)
      return { total: 0, active: 0, inactive: 0, completed: 0, archived: 0, in_progress: 0 }
    }

    return {
      total: totalCount || 0,
      active: (activeCount || 0) + (inProgressCount || 0), // active includes in_progress
      inactive: inactiveCount || 0,
      completed: completedCount || 0,
      archived: archivedCount || 0,
      in_progress: inProgressCount || 0,
    }
  } catch (error) {
    console.error('Error in getBatchStats:', error)
    return { total: 0, active: 0, inactive: 0, completed: 0, archived: 0, in_progress: 0 }
  }
}

export async function getStudentBatches(studentId: string): Promise<BatchStudent[]> {
  try {
    const { data, error } = await supabaseAdmin
      .from('batch_students')
      .select(
        `
        *,
        batch:batches (
          id,
          name,
          description,
          status,
          start_date,
          end_date,
          progress_percentage,
          gurukul:gurukuls (
            id,
            name,
            slug
          )
        ),
        assigned_by_user:profiles!batch_students_assigned_by_fkey (
          id,
          full_name,
          email,
          role
        )
      `,
      )
      .eq('student_id', studentId)
      .eq('is_active', true)
      .order('assigned_at', { ascending: false })

    if (error) {
      console.error('Error fetching student batches:', error)
      return []
    }

    // Decrypt assigned_by_user profiles
    const decryptedData = (data || []).map((item: any) => ({
      ...item,
      assigned_by_user: item.assigned_by_user ? decryptProfileFields(item.assigned_by_user) : null,
    }))

    return decryptedData
  } catch (error) {
    console.error('Error in getStudentBatches:', error)
    return []
  }
}

export async function getCompletedBatchStudents(
  teacherId: string,
): Promise<BatchStudentWithInfo[]> {
  try {
    // Get all completed batches for the teacher
    const { data: batchData, error: batchError } = await supabaseAdmin
      .from('batches')
      .select(
        `
        *,
        gurukul:gurukuls (
          id,
          name,
          slug
        ),
        batch_courses!inner (
          course:courses (
            id,
            title,
            duration_weeks
          )
        )
      `,
      )
      .eq('teacher_id', teacherId)
      .eq('is_active', true)
      .eq('progress_percentage', 100) // Only batches that are 100% complete

    if (batchError) {
      console.error('Error fetching completed batches:', batchError)
      return []
    }

    if (!batchData || batchData.length === 0) {
      return []
    }

    // Get students from all completed batches
    const allStudentsPromises = batchData.map(async (batch) => {
      const { data: studentData, error: studentError } = await supabaseAdmin
        .from('batch_students')
        .select(
          `
          *,
          student:profiles!batch_students_student_id_fkey(
            id,
            full_name,
            email
          )
        `,
        )
        .eq('batch_id', batch.id)
        .eq('is_active', true)

      // Decrypt student profiles
      const decryptedStudents = (studentData || []).map((s: any) => ({
        ...s,
        student: s.student ? decryptProfileFields(s.student) : null,
      }))

      if (studentError) {
        console.error('Error fetching batch students:', studentError)
        return []
      }

      return decryptedStudents.map((bs: any) => ({
        ...bs,
        name: bs.student?.full_name || 'Unknown Student',
        email: bs.student?.email || 'No Email',
        batch_name: batch.name,
        course_title: batch.batch_courses?.[0]?.course?.title || 'Unknown Course',
        course_id: batch.batch_courses?.[0]?.course?.id || null,
      }))
    })

    const allStudentArrays = await Promise.all(allStudentsPromises)
    const allStudents = allStudentArrays.flat()

    return allStudents
  } catch (error) {
    console.error('Error in getCompletedBatchStudents:', error)
    return []
  }
}

export async function getBatchProgress(batchId: string): Promise<BatchProgress[]> {
  try {
    const { data, error } = await supabaseAdmin
      .from('batch_progress')
      .select('*')
      .eq('batch_id', batchId)
      .order('week_number', { ascending: true })

    if (error) {
      console.error('Error fetching batch progress:', error)
      return []
    }

    return data || []
  } catch (error) {
    console.error('Error in getBatchProgress:', error)
    return []
  }
}

// Get batch progress with course details for students
export async function getStudentBatchProgress(studentId: string): Promise<StudentBatchProgress[]> {
  try {
    // First get all batches the student is enrolled in with their individual progress
    const { data: studentBatches, error: batchError } = await supabaseAdmin
      .from('batch_students')
      .select(
        `
        batch_id,
        student_id,
        assigned_at,
        progress_percentage,
        progress_notes,
        batch:batches (
          id,
          name,
          description,
          status,
          start_date,
          end_date,
          progress_percentage,
          gurukul:gurukuls (
            id,
            name,
            slug
          )
        )
      `,
      )
      .eq('student_id', studentId)
      .eq('is_active', true)

    if (batchError) {
      console.error('Error fetching student batches for progress:', batchError)
      return []
    }

    const batchProgressData = []

    // For each batch, get the progress and course information
    for (const studentBatch of studentBatches || []) {
      const batchId = studentBatch.batch_id

      // Get batch progress
      const { data: progress, error: progressError } = await supabaseAdmin
        .from('batch_progress')
        .select('*')
        .eq('batch_id', batchId)
        .order('week_number', { ascending: true })

      if (progressError) {
        console.error(`Error fetching progress for batch ${batchId}:`, progressError)
        continue
      }

      // Get course information for this batch
      const { data: batchCourses, error: courseError } = await supabaseAdmin
        .from('batch_courses')
        .select(
          `
          course_id,
          courses (
            id,
            title,
            description,
            duration_weeks,
            course_number
          )
        `,
        )
        .eq('batch_id', batchId)
        .eq('is_active', true)

      if (courseError) {
        console.error(`Error fetching courses for batch ${batchId}:`, courseError)
        continue
      }

      // Ensure we have batch data
      const batchData = Array.isArray(studentBatch.batch)
        ? studentBatch.batch[0]
        : studentBatch.batch
      if (batchData) {
        // Use individual student progress from batch_students table, fallback to batch-level progress
        const individualProgress =
          studentBatch.progress_percentage ?? batchData.progress_percentage ?? 0

        batchProgressData.push({
          batch: {
            id: batchData.id,
            name: batchData.name,
            description: batchData.description,
            status: batchData.status,
            start_date: batchData.start_date,
            end_date: batchData.end_date,
            progress_percentage: batchData.progress_percentage,
            gurukul: Array.isArray(batchData.gurukul) ? batchData.gurukul[0] : batchData.gurukul,
          },
          assigned_at: studentBatch.assigned_at,
          progress: progress || [],
          courses: batchCourses
            ? (batchCourses.map((bc) => ({
                course_id: bc.course_id,
                courses: Array.isArray(bc.courses) ? bc.courses[0] : bc.courses,
              })) as { course_id: string; courses: Course }[])
            : [],
          total_weeks: progress?.length || 0,
          completed_weeks: progress?.filter((p) => p.is_completed)?.length || 0,
          progress_percentage: individualProgress, // Use individual student progress
        })
      }
    }

    return batchProgressData
  } catch (error) {
    console.error('Error in getStudentBatchProgress:', error)
    return []
  }
}

export async function updateBatchProgress(
  batchId: string,
  weekNumber: number,
  isCompleted: boolean,
  teacherId: string,
): Promise<void> {
  try {
    // Upsert the progress record
    const { error: progressError } = await supabaseAdmin.from('batch_progress').upsert(
      {
        batch_id: batchId,
        week_number: weekNumber,
        is_completed: isCompleted,
        updated_by: teacherId,
        // completed_at will be handled by the database trigger
      },
      {
        onConflict: 'batch_id,week_number',
        ignoreDuplicates: false,
      },
    )

    if (progressError) {
      console.error('Error updating batch progress:', progressError)
      throw new Error('Failed to update week progress')
    }

    // Recalculate overall progress and update batch (status updates disabled for now)
    await updateBatchOverallProgress(batchId)
  } catch (error) {
    console.error('Error in updateBatchProgress:', error)
    throw error
  }
}

async function updateBatchOverallProgress(batchId: string): Promise<void> {
  try {
    // Get batch info
    const { data: batch, error: batchError } = await supabaseAdmin
      .from('batches')
      .select('*')
      .eq('id', batchId)
      .single()

    if (batchError || !batch) {
      throw new Error('Failed to fetch batch information')
    }

    // Get course info through batch_courses junction table
    const { data: batchCoursesData, error: courseError } = await supabaseAdmin
      .from('batch_courses')
      .select(
        `
        courses (
          duration_weeks
        )
      `,
      )
      .eq('batch_id', batchId)
      .eq('is_active', true)
      .limit(1)

    if (courseError) {
      console.error('Error fetching course data:', courseError)
    }

    const courseData =
      batchCoursesData && batchCoursesData.length > 0 ? batchCoursesData[0].courses : null

    // Get all progress records for this batch
    const { data: progressRecords, error: progressError } = await supabaseAdmin
      .from('batch_progress')
      .select('*')
      .eq('batch_id', batchId)

    if (progressError) {
      throw new Error('Failed to fetch progress records')
    }

    const totalWeeks =
      courseData && 'duration_weeks' in courseData ? (courseData.duration_weeks as number) : 0
    const completedWeeks = progressRecords?.filter((p) => p.is_completed).length || 0

    const progressPercentage = totalWeeks > 0 ? Math.round((completedWeeks / totalWeeks) * 100) : 0

    // Prepare update data - now safe to update status since trigger is disabled
    const updateData: {
      progress_percentage: number
      updated_at: string
      status?: 'not_started' | 'active' | 'in_progress' | 'completed'
    } = {
      progress_percentage: progressPercentage,
      updated_at: new Date().toISOString(),
    }

    // Update status based on progress
    if (
      batch.status === 'not_started' ||
      batch.status === 'active' ||
      batch.status === 'in_progress'
    ) {
      if (progressPercentage === 100) {
        updateData.status = 'completed'

        // Auto-complete enrollments for all students in this batch
        // Get the course_id from batch_courses
        const { data: batchCourseData } = await supabaseAdmin
          .from('batch_courses')
          .select('course_id')
          .eq('batch_id', batchId)
          .eq('is_active', true)
          .limit(1)
          .single()

        if (batchCourseData && batchCourseData.course_id) {
          // Get all active students in this batch
          const { data: batchStudents } = await supabaseAdmin
            .from('batch_students')
            .select('student_id')
            .eq('batch_id', batchId)
            .eq('is_active', true)

          if (batchStudents && batchStudents.length > 0) {
            const studentIds = batchStudents.map((bs) => bs.student_id)

            // Update all enrollments for these students in this course to 'completed'
            await supabaseAdmin
              .from('enrollments')
              .update({
                status: 'completed',
                completed_at: new Date().toISOString(),
                progress_percentage: 100,
                updated_at: new Date().toISOString(),
              })
              .eq('course_id', batchCourseData.course_id)
              .in('student_id', studentIds)
              .in('status', ['approved', 'pending']) // Only update non-completed enrollments
          }
        }
      } else if (progressPercentage > 0) {
        updateData.status = 'in_progress'
      } else if (batch.status === 'not_started') {
        updateData.status = 'active'
      }
    } else if (batch.status === 'completed' && progressPercentage < 100) {
      // Batch was previously marked completed but progress was reduced back below 100%.
      // Revert the batch and, if no certificates have been issued yet, also revert
      // the enrollment statuses so the UI stays consistent.
      updateData.status = 'in_progress'

      const { data: batchCourseData } = await supabaseAdmin
        .from('batch_courses')
        .select('course_id')
        .eq('batch_id', batchId)
        .eq('is_active', true)
        .limit(1)
        .single()

      if (batchCourseData && batchCourseData.course_id) {
        // Only revert enrollments if no certificates have been issued for this course yet
        const { count: certCount } = await supabaseAdmin
          .from('certificates')
          .select('id', { count: 'exact', head: true })
          .eq('course_id', batchCourseData.course_id)
          .eq('is_active', true)

        if (!certCount || certCount === 0) {
          // Safe to revert — no certs issued yet
          const { data: batchStudents } = await supabaseAdmin
            .from('batch_students')
            .select('student_id')
            .eq('batch_id', batchId)
            .eq('is_active', true)

          if (batchStudents && batchStudents.length > 0) {
            const studentIds = batchStudents.map((bs) => bs.student_id)

            await supabaseAdmin
              .from('enrollments')
              .update({
                status: 'approved',
                completed_at: null,
                progress_percentage: progressPercentage,
                updated_at: new Date().toISOString(),
              })
              .eq('course_id', batchCourseData.course_id)
              .in('student_id', studentIds)
              .eq('status', 'completed')
          }
        }
      }
    }

    const { error: updateError } = await supabaseAdmin
      .from('batches')
      .update(updateData)
      .eq('id', batchId)

    if (updateError) {
      console.error('Batch update error:', updateError)
      throw new Error(`Failed to update batch progress: ${updateError.message}`)
    }
  } catch (error) {
    console.error('Error in updateBatchOverallProgress:', error)
    throw error
  }
}

// Individual Student Progress Management
export async function updateStudentProgress(
  batchId: string,
  studentId: string,
  progressPercentage: number,
  notes?: string,
): Promise<void> {
  try {
    const { error } = await supabaseAdmin
      .from('batch_students')
      .update({
        progress_percentage: Math.min(100, Math.max(0, progressPercentage)),
        progress_notes: notes,
        updated_at: new Date().toISOString(),
      })
      .eq('batch_id', batchId)
      .eq('student_id', studentId)
      .eq('is_active', true)

    if (error) {
      console.error('Error updating student progress:', error)
      throw new Error('Failed to update student progress')
    }
  } catch (error) {
    console.error('Error in updateStudentProgress:', error)
    throw error
  }
}

export async function getStudentProgressInBatch(
  batchId: string,
  studentId: string,
): Promise<{ progress_percentage: number; progress_notes: string | null } | null> {
  try {
    const { data, error } = await supabaseAdmin
      .from('batch_students')
      .select('progress_percentage, progress_notes')
      .eq('batch_id', batchId)
      .eq('student_id', studentId)
      .eq('is_active', true)
      .single()

    if (error) {
      console.error('Error fetching student progress:', error)
      return null
    }

    return data
  } catch (error) {
    console.error('Error in getStudentProgressInBatch:', error)
    return null
  }
}

/**
 * Clear all progress for a batch (used when resetting a batch)
 */
export async function clearBatchProgress(batchId: string): Promise<void> {
  try {
    // Delete all progress records for this batch
    const { error } = await supabaseAdmin.from('batch_progress').delete().eq('batch_id', batchId)

    if (error) {
      console.error('Error clearing batch progress:', error)
      throw new Error('Failed to clear batch progress')
    }
  } catch (error) {
    console.error('Error in clearBatchProgress:', error)
    throw error
  }
}
