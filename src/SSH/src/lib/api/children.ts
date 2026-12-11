import { supabase, supabaseAdmin } from '../supabase'
import type { Database } from '../../types/database'
import { getCountryCode, getCountyCode } from '../isoCodes'
import { normalizeCountryToISO3, normalizeStateToISO2 } from '../iso-utils'
import { encryptProfileFields, decryptProfileFields } from '../encryption'
import { logEncryptedFieldChanges, type ChangedByInfo } from './auditTrail'
import { sendChildAddedNotifications } from '../parent-child-email'
type Profile = Database['public']['Tables']['profiles']['Row']
export interface CreateChildData {
  full_name: string
  date_of_birth: string // Make this mandatory instead of age
  grade: string
  parent_id: string
  country: string // MANDATORY for proper student ID generation
  state: string // MANDATORY for proper student ID generation (county/state)
  phone?: string
  address_line_1?: string
  address_line_2?: string
  city?: string
  zip_code?: string
  status?: 'active' | 'pending' | 'inactive' | 'suspended'
}
/**
 * Generate next student ID in ISO format
 * Format: CountryCode(3) + CountyCode(2) + Year(4) + Sequence(5)
 * Example: IRLDU202500001 (Ireland + Dublin + 2025 + 00001)
 */
async function generateNextStudentId(
  country?: string | null,
  county?: string | null,
  city?: string | null,
): Promise<string> {
  try {
    const client = supabase

    const year = new Date().getFullYear()

    // Get ISO codes - pass city as fallback for county code
    const countryCode = getCountryCode(country)
    const countyCode = getCountyCode(county, countryCode, city)

    // Create the prefix for this location and year
    const prefix = `${countryCode}${countyCode}${year}`

    // Prefer SECURITY DEFINER RPC so RLS-restricted parents still get the global next sequence
    const { data: rpcStudentId, error: rpcError } = await client.rpc('get_next_student_id', {
      p_prefix: prefix,
    })
    if (!rpcError && typeof rpcStudentId === 'string' && rpcStudentId.startsWith(prefix)) {
      return rpcStudentId
    }

    // Fallback: query existing student IDs with this prefix
    const { data: existingStudents } = await client
      .from('profiles')
      .select('student_id')
      .not('student_id', 'is', null)
      .like('student_id', `${prefix}%`)

    let nextNumber = 1
    if (existingStudents && existingStudents.length > 0) {
      // Extract the numeric part (last 5 digits) from student IDs and find the maximum
      const numbers = existingStudents
        .map((student) => {
          const studentId = student.student_id
          if (!studentId || studentId.length < 5) return 0
          // Get last 5 characters as the sequence number
          const sequencePart = studentId.slice(-5)
          const num = parseInt(sequencePart, 10)
          return isNaN(num) ? 0 : num
        })
        .filter((num) => num > 0)

      if (numbers.length > 0) {
        nextNumber = Math.max(...numbers) + 1
      }
    }

    // Format: CCCCCYYYY##### (e.g., IRLDU202500001)
    const result = `${prefix}${nextNumber.toString().padStart(5, '0')}`
    return result
  } catch (error) {
    console.error('Error generating student ID:', error)
    // Fallback to a default pattern if there's an error
    const year = new Date().getFullYear()
    const randomNum = Math.floor(Math.random() * 99999) + 1
    return `XXX XX${year}${randomNum.toString().padStart(5, '0')}`
  }
}
/**
 * Generate email from full name and student ID
 */
function generateStudentEmail(fullName: string, studentId: string): string {
  // Convert name to lowercase, remove spaces and special characters
  const namePart = fullName
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .substring(0, 10)
  // Use last 5 digits of student ID (the sequence number)
  const idPart = studentId.slice(-5)
  return `${namePart}${idPart}@eyogi-student.com`
}
/**
 * Generate unique ID
 */
function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}
/**
 * Create a new child profile in the database
 */
export async function createChild(
  childData: CreateChildData,
  changedBy?: ChangedByInfo,
): Promise<Profile> {
  try {
    // Validate mandatory fields for student ID generation
    if (!childData.country || childData.country.trim() === '') {
      throw new Error('Country is required to generate student ID')
    }

    // Either state OR city must be provided
    const hasState = childData.state && childData.state.trim() !== ''
    const hasCity = childData.city && childData.city.trim() !== ''

    if (!hasState && !hasCity) {
      throw new Error('Either State/Province or City is required to generate student ID')
    }

    // Normalize country code to ISO format
    const normalizedCountry = normalizeCountryToISO3(childData.country)

    // Generate unique ID
    const childId = generateUUID()

    // Generate student ID - pass raw state name and city, let getCountyCode handle the lookup
    const studentId = await generateNextStudentId(
      normalizedCountry,
      childData.state || null,
      childData.city || null,
    )

    // Generate unique email for child
    const email = generateStudentEmail(childData.full_name, studentId)
    // Calculate age from date of birth
    const birthDate = new Date(childData.date_of_birth)
    const today = new Date()
    let age = today.getFullYear() - birthDate.getFullYear()
    const monthDiff = today.getMonth() - birthDate.getMonth()
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--
    }

    // Now normalize state for database storage (after student ID generation)
    const normalizedState = hasState ? normalizeStateToISO2(childData.state, normalizedCountry) : ''

    // Prepare child profile data with normalized ISO codes
    const profileData = {
      id: childId,
      email,
      full_name: childData.full_name,
      date_of_birth: childData.date_of_birth, // Add the missing date_of_birth field
      role: 'student' as const,
      age,
      grade: childData.grade,
      phone: childData.phone || null,
      address_line_1: childData.address_line_1 || null,
      address_line_2: childData.address_line_2 || null,
      city: childData.city || null,
      state: normalizedState, // Use normalized 2-letter state code
      zip_code: childData.zip_code || null,
      country: normalizedCountry, // Use normalized 3-letter country code
      student_id: studentId,
      parent_id: childData.parent_id, // Link child to parent
      ...(childData.status ? { status: childData.status } : {}),
    }

    // Insert into database (retry with incremented student_id if profiles_student_id_key collides)
    const client = supabase
    let currentStudentId = studentId
    let data: Profile | null = null
    let lastError: { code?: string; message: string } | null = null

    for (let attempt = 0; attempt < 5; attempt++) {
      const attemptEmail = generateStudentEmail(childData.full_name, currentStudentId)
      const attemptProfileData = {
        ...profileData,
        email: attemptEmail,
        student_id: currentStudentId,
      }
      const encryptedAttemptData = encryptProfileFields(attemptProfileData)

      const result = await client
        .from('profiles')
        .insert(encryptedAttemptData)
        .select()
        .single()

      if (!result.error && result.data) {
        data = result.data
        profileData.email = attemptEmail
        profileData.student_id = currentStudentId
        lastError = null
        break
      }

      lastError = result.error
      const isDuplicateStudentId =
        result.error?.code === '23505' &&
        result.error?.message?.includes('profiles_student_id_key')

      if (!isDuplicateStudentId) {
        break
      }

      // Increment the 5-digit sequence suffix and retry
      const prefixPart = currentStudentId.slice(0, -5)
      const seqNum = parseInt(currentStudentId.slice(-5), 10)
      const nextSeq = (isNaN(seqNum) ? 1 : seqNum + 1).toString().padStart(5, '0')
      currentStudentId = `${prefixPart}${nextSeq}`
    }

    if (lastError || !data) {
      throw new Error(`Failed to create child profile: ${lastError?.message || 'Unknown error'}`)
    }

    // Log audit trail for child creation (encrypted fields)
    if (changedBy) {
      try {
        await logEncryptedFieldChanges(
          'profiles',
          childId,
          null,
          profileData as Record<string, unknown>,
          changedBy,
          'CREATE',
        )
      } catch (auditError) {
        console.error('Failed to log audit trail for child creation:', auditError)
      }
    }

    // Parent-child relationship is now handled simply through parent_id field in profiles table
    // No need for complex parent_child_relationships table

    // Send email notifications (non-blocking)
    sendChildAddedNotifications(childId, childData.parent_id).catch((err) =>
      console.error('Failed to send child added notifications:', err),
    )

    // Decrypt before returning
    return decryptProfileFields(data)
  } catch (error) {
    throw error
  }
}
/**
 * Get children for a specific parent
 */
export async function getChildrenByParentId(parentId: string): Promise<Profile[]> {
  try {
    // Get children using parent_id field (current approach)
    const client = supabase

    const { data: directChildren, error: directError } = await client
      .from('profiles')
      .select('*')
      .eq('parent_id', parentId)
      .eq('role', 'student')
      .order('created_at', { ascending: false })
    if (directError) {
      throw new Error(`Failed to fetch children: ${directError.message}`)
    }
    // Decrypt sensitive fields before returning
    const decryptedChildren = (directChildren || []).map((child) => decryptProfileFields(child))
    return decryptedChildren
  } catch (error) {
    throw error
  }
}
/**
 * Update child profile - simplified to only work with profiles table
 * Parent-child relationship maintained through parent_id field
 */
export async function updateChild(
  childId: string,
  updates: Partial<CreateChildData> & { age?: number; email?: string },
  changedBy?: ChangedByInfo,
): Promise<Profile> {
  try {
    const client = supabase

    // Fetch current profile data for audit trail comparison
    const { data: currentProfile } = await client
      .from('profiles')
      .select('*')
      .eq('id', childId)
      .single()

    // Calculate age from date of birth if provided
    let calculatedAge = updates.age
    if (updates.date_of_birth) {
      const birthDate = new Date(updates.date_of_birth)
      const today = new Date()
      calculatedAge = today.getFullYear() - birthDate.getFullYear()
      const monthDiff = today.getMonth() - birthDate.getMonth()
      if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
        calculatedAge--
      }
    }

    // Normalize country and state codes if provided
    let normalizedCountry = updates.country || null
    let normalizedState = updates.state || null

    if (normalizedCountry) {
      normalizedCountry = normalizeCountryToISO3(normalizedCountry)
      if (normalizedState) {
        normalizedState = normalizeStateToISO2(normalizedState, normalizedCountry)
      }
    }

    // Build update data - only include fields that are provided
    const updateData: any = {
      full_name: updates.full_name,
      age: calculatedAge,
      grade: updates.grade,
    }

    // Only include date_of_birth if provided
    if (updates.date_of_birth !== undefined) {
      updateData.date_of_birth = updates.date_of_birth
    }

    // Only include email if provided
    if (updates.email !== undefined) {
      updateData.email = updates.email
    }

    // Only include phone if provided
    if (updates.phone !== undefined) {
      updateData.phone = updates.phone || null
    }

    // Only include address fields if explicitly provided (not for parent dashboard edits)
    if (updates.address_line_1 !== undefined) {
      updateData.address_line_1 = updates.address_line_1 || null
    }
    if (updates.address_line_2 !== undefined) {
      updateData.address_line_2 = updates.address_line_2 || null
    }
    if (updates.city !== undefined) {
      updateData.city = updates.city || null
    }
    if (normalizedState !== null && updates.state !== undefined) {
      updateData.state = normalizedState
    }
    if (updates.zip_code !== undefined) {
      updateData.zip_code = updates.zip_code || null
    }
    if (normalizedCountry !== null && updates.country !== undefined) {
      updateData.country = normalizedCountry
    }

    // Encrypt sensitive fields before updating
    const encryptedUpdateData = encryptProfileFields(updateData)

    const { data, error } = await client
      .from('profiles')
      .update(encryptedUpdateData)
      .eq('id', childId)
      .select()
      .single()
    if (error) {
      throw new Error(`Failed to update child profile: ${error.message}`)
    }

    // Log audit trail for child update (encrypted fields)
    if (changedBy && currentProfile) {
      try {
        // Decrypt old data and use plaintext new data for proper comparison
        const decryptedOldData = decryptProfileFields(currentProfile)
        await logEncryptedFieldChanges(
          'profiles',
          childId,
          decryptedOldData as Record<string, unknown>,
          updateData as Record<string, unknown>,
          changedBy,
          'UPDATE',
        )
      } catch (auditError) {
        console.error('Failed to log audit trail for child update:', auditError)
      }
    }

    // Decrypt before returning
    return decryptProfileFields(data)
  } catch (error) {
    throw error
  }
}
/**
 * Delete child profile - simplified to only work with profiles table
 * Parent-child relationship is automatically handled through parent_id field
 */
export async function deleteChild(childId: string): Promise<void> {
  try {
    const client = supabase

    const { error } = await client.from('profiles').delete().eq('id', childId).eq('role', 'student')
    if (error) {
      throw new Error(`Failed to delete child profile: ${error.message}`)
    }
  } catch (error) {
    throw error
  }
}

// -------------------------------------------------------------------------
// ADMIN PARENT-STUDENT BINDING
// -------------------------------------------------------------------------

export interface BoundPair {
  relationshipId: string
  parentId: string
  parentName: string
  parentEmail: string
  studentId: string
  studentName: string
  studentEmail: string
  studentStudentId: string | null
  boundAt: string
}

/**
 * Bind an existing student (with no parent) to a parent.
 * Sets parent_id on the student profile and creates/reactivates
 * a parent_child_relationships record.
 */
export async function bindStudentToParent(
  parentId: string,
  studentId: string,
): Promise<{ error: string | null }> {
  try {
    // Verify parent exists
    const { data: parent, error: parentError } = await supabaseAdmin
      .from('profiles')
      .select('id, role')
      .eq('id', parentId)
      .eq('role', 'parent')
      .single()
    if (parentError || !parent) {
      return { error: 'Parent not found' }
    }

    // Verify student exists and is unbound
    const { data: student, error: studentError } = await supabaseAdmin
      .from('profiles')
      .select('id, role, parent_id')
      .eq('id', studentId)
      .eq('role', 'student')
      .single()
    if (studentError || !student) {
      return { error: 'Student not found' }
    }
    if (student.parent_id) {
      return { error: 'Student is already bound to a parent' }
    }

    // Set parent_id on student profile
    const { error: updateError } = await supabaseAdmin
      .from('profiles')
      .update({ parent_id: parentId, updated_at: new Date().toISOString() })
      .eq('id', studentId)
    if (updateError) {
      return { error: 'Failed to update student profile' }
    }

    // Check if a relationship record already exists (previously deactivated)
    const { data: existingRel } = await supabaseAdmin
      .from('parent_child_relationships')
      .select('id')
      .eq('parent_id', parentId)
      .eq('child_id', studentId)
      .maybeSingle()

    if (existingRel) {
      // Re-activate
      await supabaseAdmin
        .from('parent_child_relationships')
        .update({ is_active: true })
        .eq('parent_id', parentId)
        .eq('child_id', studentId)
    } else {
      // Create fresh relationship
      await supabaseAdmin.from('parent_child_relationships').insert({
        parent_id: parentId,
        child_id: studentId,
        relationship_type: 'parent',
        is_primary_contact: true,
        is_active: true,
        permissions: {
          view_progress: true,
          manage_courses: true,
          view_assignments: true,
          contact_teachers: true,
        },
      })
    }

    // Invalidate caches
    const { queryCache } = await import('../cache')
    queryCache.invalidatePattern(`dashboard:.*:${parentId}`)
    queryCache.invalidatePattern(`dashboard:.*:${studentId}`)
    queryCache.invalidatePattern('users:.*')

    // Send notification to admin and parent
    sendChildAddedNotifications(studentId, parentId).catch(() => {
      /* non-critical */
    })

    return { error: null }
  } catch {
    return { error: 'An unexpected error occurred' }
  }
}

/**
 * Unbind a student from their parent.
 * Clears parent_id and deactivates the relationship record.
 */
export async function unbindStudentFromParent(
  parentId: string,
  studentId: string,
): Promise<{ error: string | null }> {
  try {
    // Deactivate relationship record if it exists (non-critical — student may have
    // been bound via parent_id only without a relationship row)
    await supabaseAdmin
      .from('parent_child_relationships')
      .update({ is_active: false })
      .eq('parent_id', parentId)
      .eq('child_id', studentId)

    // Clear parent_id on student profile (this is the source of truth)
    const { error: updateError } = await supabaseAdmin
      .from('profiles')
      .update({ parent_id: null, updated_at: new Date().toISOString() })
      .eq('id', studentId)
    if (updateError) {
      return { error: 'Failed to update student profile' }
    }

    // Invalidate caches
    const { queryCache } = await import('../cache')
    queryCache.invalidatePattern(`dashboard:.*:${parentId}`)
    queryCache.invalidatePattern(`dashboard:.*:${studentId}`)
    queryCache.invalidatePattern('users:.*')

    return { error: null }
  } catch {
    return { error: 'An unexpected error occurred' }
  }
}

/**
 * Fetch all active bound parent-student pairs (for the admin binding page).
 * Uses a two-step query to avoid relying on PostgREST FK join hints which
 * require registered FK constraints in the Supabase schema cache.
 */
export async function getAdminBoundPairs(): Promise<{
  data: BoundPair[] | null
  error: string | null
}> {
  try {
    // Step 1: Get all students who have a parent assigned (profiles.parent_id set)
    const { data: boundStudents, error: studentsError } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name, email, student_id, parent_id, created_at')
      .eq('role', 'student')
      .not('parent_id', 'is', null)
      .order('created_at', { ascending: false })

    if (studentsError) {
      return { data: null, error: 'Failed to fetch bound students' }
    }

    if (!boundStudents || boundStudents.length === 0) {
      return { data: [], error: null }
    }

    // Step 2: Fetch all relevant parent profiles in one query
    const parentIds = [...new Set(boundStudents.map((s) => s.parent_id as string))]
    const { data: parents, error: parentsError } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name, email')
      .in('id', parentIds)

    if (parentsError) {
      return { data: null, error: 'Failed to fetch parent profiles' }
    }

    const parentMap = new Map((parents || []).map((p) => [p.id, p]))

    // Step 3: Fetch relationship records to get canonical IDs and bound_at dates
    const { data: relationships } = await supabaseAdmin
      .from('parent_child_relationships')
      .select('id, parent_id, child_id, created_at')
      .eq('is_active', true)
      .in(
        'child_id',
        boundStudents.map((s) => s.id),
      )

    const relMap = new Map((relationships || []).map((r) => [`${r.parent_id}:${r.child_id}`, r]))

    const { decryptField } = await import('../encryption')

    const pairs: BoundPair[] = boundStudents.map((student) => {
      const parentId = student.parent_id as string
      const parent = parentMap.get(parentId)
      const rel = relMap.get(`${parentId}:${student.id}`)
      return {
        relationshipId: rel?.id || `${parentId}:${student.id}`,
        parentId,
        parentName: decryptField(parent?.full_name as string | null) || 'Unknown',
        parentEmail: parent?.email || '',
        studentId: student.id,
        studentName: decryptField(student.full_name as string | null) || 'Unknown',
        studentEmail: student.email || '',
        studentStudentId: (student.student_id as string | null) || null,
        boundAt: rel?.created_at || student.created_at,
      }
    })

    return { data: pairs, error: null }
  } catch {
    return { data: null, error: 'An unexpected error occurred' }
  }
}
