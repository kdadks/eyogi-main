export interface Address {
  street?: string
  city?: string
  state?: string
  postal_code?: string
  country?: string
}
export interface EmergencyContact {
  name?: string
  relationship?: string
  phone?: string
  email?: string
}
export interface UserPreferences {
  language?: string
  notifications?: {
    email?: boolean
    sms?: boolean
    push?: boolean
  }
  accessibility?: {
    large_text?: boolean
    high_contrast?: boolean
    reduced_motion?: boolean
  }
}
export type UserRole =
  | 'student'
  | 'teacher'
  | 'teacher_admin'
  | 'admin'
  | 'business_admin'
  | 'super_admin'
  | 'parent'

export interface UserRoleAssignment {
  id: string
  user_id: string
  role: UserRole
  is_active: boolean
  is_primary: boolean
  assigned_by?: string | null
  created_at?: string
  updated_at?: string
}

export interface User {
  id: string
  email: string
  password_hash?: string | null
  full_name?: string | null
  avatar_url?: string | null
  role: 'student' | 'teacher' | 'teacher_admin' | 'admin' | 'business_admin' | 'super_admin' | 'parent'
  status?: 'active' | 'inactive' | 'suspended' | 'pending_verification'
  date_of_birth?: string | null
  phone?: string | null
  address_line_1?: string | null
  address_line_2?: string | null
  city?: string | null
  state?: string | null
  zip_code?: string | null
  country?: string | null
  emergency_contact?: EmergencyContact | null
  preferences?: UserPreferences
  age?: number | null
  student_id?: string | null
  teacher_code?: string | null
  parent_code?: string | null
  admin_code?: string | null
  parent_id?: string | null
  parent_guardian_name?: string | null
  parent_guardian_email?: string | null
  parent_guardian_phone?: string | null
  created_at: string
  updated_at: string
}
export interface Gurukul {
  id: string
  name: string
  slug: string
  description: string
  image_url?: string
  cover_image_url?: string
  is_active: boolean
  sort_order?: number
  created_at: string
  updated_at: string
}
export interface Course {
  id: string
  gurukul_id: string
  course_number: string
  title: string
  slug?: string // Unique URL slug for the course
  description: string
  detailed_description?: string
  level: 'elementary' | 'basic' | 'intermediate' | 'advanced'
  age_group_min: number
  age_group_max: number
  duration_weeks: number
  duration_hours?: number
  price: number
  currency: string
  max_students: number
  min_students?: number
  delivery_method: 'physical' | 'remote' | 'hybrid'
  prerequisites?: string[] | null // Array of prerequisite text (can be HTML from rich editor)
  prerequisite_courses?: string[] // Array of course IDs that must be completed
  prerequisite_skills?: string[] // Array of skill requirements
  prerequisite_level?: 'elementary' | 'basic' | 'intermediate' | 'advanced' // Minimum level required
  learning_outcomes: string[]
  includes_certificate?: boolean
  certificate_template_id?: string
  image_url?: string
  cover_image_url?: string
  video_preview_url?: string
  syllabus: Syllabus | null
  resources?: Array<{ name: string; url: string; type: string }>
  is_active: boolean
  featured?: boolean
  tags?: string[]
  meta_title?: string
  meta_description?: string
  created_by?: string
  created_at: string
  updated_at: string
  gurukul?: Gurukul
  teacher?: User
  enrolled_count?: number
}
export interface Enrollment {
  id: string
  student_id: string
  course_id: string
  status: 'pending' | 'approved' | 'rejected' | 'completed' | 'cancelled'
  enrolled_at: string
  approved_at?: string
  completed_at?: string
  payment_status: 'pending' | 'paid' | 'failed' | 'refunded'
  payment_id?: string
  // certificate_issued: boolean  // Moved to certificates table
  // certificate_url?: string  // Moved to certificates table
  progress_percentage?: number
  final_grade?: string
  created_at: string
  updated_at: string
  course?: Course
  student?: User
}
export interface Certificate {
  id: string
  certificate_number: string
  student_id: string
  course_id: string
  template_id?: string | null
  teacher_id?: string | null // References profiles.id (UUID)
  title: string
  completion_date: string
  issue_date?: string | null
  certificate_data?: object | null
  file_url?: string | null
  verification_code?: string | null
  is_verified?: boolean | null
  downloaded_at?: string | null
  shared_count?: number | null
  metadata?: object | null
  created_at: string
  updated_at: string
  is_active?: boolean | null
  // Extended properties for UI compatibility
  enrollment_id?: string // For backward compatibility
  issued_at?: string // Alias for issue_date for backward compatibility
  issued_by?: string // For backward compatibility
  course?: Course
  student?: User
  teacher?: User
}
export interface DynamicField {
  id: string
  name: string
  label: string
  type: 'text' | 'date' | 'number' | 'select' | 'image'
  x: number // Position from left (percentage or pixels)
  y: number // Position from top (percentage or pixels)
  width: number
  height: number
  fontSize: number
  fontColor: string
  fontFamily: string
  textAlign: 'left' | 'center' | 'right'
  isBold: boolean
  isItalic: boolean
  isRequired: boolean
  options?: string[] // For select type
}

export interface CertificateTemplate {
  id: string
  name: string
  type: 'student' | 'teacher'
  template_data: {
    design?: {
      colors?: {
        primary?: string
        secondary?: string
        text?: string
      }
      layout?: {
        orientation?: 'portrait' | 'landscape'
        size?: 'a4' | 'letter'
      }
      background_image?: string // Base64 background image
    }
    logos?: {
      eyogi_logo_url?: string
      eyogi_logo_data?: string // Base64 image data
      ssh_logo_url?: string
      ssh_logo_data?: string // Base64 image data
    }
    signatures?: {
      vice_chancellor_signature_url?: string
      vice_chancellor_signature_data?: string // Base64 image data
      vice_chancellor_name?: string // Name label (Secretary)
      president_signature_url?: string
      president_signature_data?: string // Base64 image data
      president_name?: string // Name label (Chancellor)
    }
    signature_positions?: {
      secretary?: {
        x: number
        y: number
        width: number
        height: number
      }
      chancellor?: {
        x: number
        y: number
        width: number
        height: number
      }
    }
    seal?: {
      official_seal_url?: string
      official_seal_data?: string // Base64 image data
    }
    placeholders?: {
      student_name?: boolean
      student_id?: boolean
      course_name?: boolean
      course_id?: boolean
      gurukul_name?: boolean
      completion_date?: boolean
      certificate_number?: boolean
      verification_code?: boolean
    }
    custom_text?: {
      title?: string
      subtitle?: string
      header_text?: string
      footer_text?: string
    }
    assignments?: {
      gurukul_id?: string
      course_id?: string
      assigned_at?: string
    }
    template_pdf?: string // PDF-based template (stored as base64 data URL)
    pdf_dimensions?: {
      width: number // Width in mm
      height: number // Height in mm
    }
    template_type?: 'pdf' // Type of template (always 'pdf')
    pdf_page_count?: number // Number of pages in PDF template
    dynamic_fields?: DynamicField[] // Dynamic field configuration for templates
    text_message?: {
      x: number
      y: number
      width: number
      height: number
      text: string
      fontSize: number
      fontColor: string
      fontFamily: string
      textAlign: 'left' | 'center' | 'right'
      isBold: boolean
      isItalic: boolean
    }
  }
  is_active: boolean
  created_by?: string
  created_at: string
  updated_at: string
}
export interface DashboardStats {
  total_students: number
  total_courses: number
  total_enrollments: number
  total_certificates: number
  recent_enrollments: Enrollment[]
  popular_courses: Course[]
}
export interface PrerequisiteCheckResult {
  canEnroll: boolean
  missingPrerequisites: {
    courses: Array<{
      id: string
      title: string
      completion_status: 'not_enrolled' | 'pending' | 'in_progress' | 'not_completed'
    }>
    skills: string[]
    level: {
      required: string
      current: string
    } | null
  }
  message: string
}
export interface CourseProgress {
  course_id: string
  student_id: string
  progress_percentage: number
  completed_modules: string[]
  total_modules: number
  last_accessed: string
  completion_status: 'not_started' | 'in_progress' | 'completed'
  created_at: string
  updated_at: string
}
export interface CourseAssignment {
  id: string
  teacher_id: string // References profiles.id (UUID)
  course_id: string
  assigned_by?: string
  assigned_at: string
  is_active: boolean
  notes?: string
  created_at: string
  updated_at: string
  course?: Course
  teacher?: User
  assigned_by_user?: User
}
// Database profile type (from Supabase)
export type Profile = {
  id: string
  email: string
  full_name: string | null
  phone: string | null
  date_of_birth: string | null
  address: Address | null
  emergency_contact: EmergencyContact | null
  preferences: UserPreferences | null
  role: 'student' | 'teacher' | 'teacher_admin' | 'admin' | 'business_admin' | 'super_admin' | 'parent'
  student_id: string | null
  teacher_code: string | null
  parent_id: string | null
  created_at: string
  updated_at: string
}
export interface Syllabus {
  classes?: Array<{
    number: number
    title: string
    topics: string[]
    duration: string
  }>
}

// Batch Management Interfaces
export interface Batch {
  id: string
  name: string
  description?: string | null
  gurukul_id: string
  teacher_id?: string | null // References profiles.id (UUID)
  course_id?: string | null
  start_date?: string | null
  end_date?: string | null
  start_time?: string | null
  end_time?: string | null
  max_students?: number | null
  status: 'not_started' | 'active' | 'in_progress' | 'completed' | 'archived'
  certificates_issued?: boolean
  progress_percentage?: number // Calculated percentage based on completed weeks
  created_by: string
  is_active: boolean
  created_at: string
  updated_at: string
  // Extended properties for UI
  gurukul?: Gurukul
  teacher?: User
  students?: User[]
  courses?: Course[]
  course?: Course
  student_count?: number
  course_count?: number
  progress?: BatchProgress[] // Weekly progress records
}

export interface BatchStudent {
  id: string
  batch_id: string
  student_id: string
  assigned_by: string
  assigned_at: string
  is_active: boolean
  created_at: string
  updated_at: string
  // Extended properties for UI
  student?: User
  batch?: Batch
  assigned_by_user?: User
}

export interface BatchCourse {
  id: string
  batch_id: string
  course_id: string
  assigned_by: string
  assigned_at: string
  is_active: boolean
  created_at: string
  updated_at: string
  // Extended properties for UI
  course?: Course
  batch?: Batch
  assigned_by_user?: User
}

export interface BatchProgress {
  id: string
  batch_id: string
  week_number: number
  is_completed: boolean
  updated_by?: string
  completed_at?: string
  notes?: string
  created_at: string
  updated_at: string
}

export interface BatchStudentWithInfo extends BatchStudent {
  name: string
  email: string
  batch_name: string
  course_title: string
  course_id: string | null
  progress_percentage?: number
}

export interface StudentBatchProgress {
  batch: {
    id: string
    name: string
    description?: string
    status: string
    start_date?: string
    end_date?: string
    progress_percentage?: number
    gurukul?: {
      id: string
      name: string
      slug: string
    }
  }
  assigned_at: string
  progress: BatchProgress[]
  courses: {
    course_id: string
    courses: Course
  }[]
  total_weeks: number
  completed_weeks: number
  progress_percentage: number
}

export interface Permission {
  id: string
  name: string
  description?: string | null
  resource: string
  action: string
  is_active: boolean
  created_by: string
  created_at: string
  updated_at: string
  // Extended properties for UI
  created_by_user?: User
}

export interface UserPermission {
  id: string
  user_id: string
  permission_id: string
  granted_by: string
  granted_at: string
  is_active: boolean
  created_at: string
  updated_at: string
  // Extended properties for UI
  user?: User
  permission?: Permission
  granted_by_user?: User
}

export interface Page {
  id: string
  title: string
  slug: string
  content: Record<string, unknown> // JSONB content from database
  page_type: string
  gurukul_id?: string
  is_published: boolean
  seo_title?: string
  seo_description?: string
  seo_keywords?: string[]
  featured_image_url?: string
  template?: string
  sort_order?: number
  created_by?: string
  published_by?: string
  published_at?: string
  created_at: string
  updated_at: string
  // Extended properties for UI
  created_by_user?: User
  published_by_user?: User
  gurukul?: {
    id: string
    name: string
    slug: string
  }
}

export interface PageAnalytics {
  id: string
  page_path: string
  user_id?: string
  session_id?: string
  referrer?: string
  device_type?: string
  browser?: string
  country?: string
  duration_seconds?: number
  created_at: string
  // Extended properties for UI
  user?: User
}

// Attendance Management Interfaces
export interface AttendanceRecord {
  id: string
  batch_id: string
  student_id: string
  class_date: string // ISO date string (YYYY-MM-DD)
  status: 'present' | 'absent' | 'late' | 'excused'
  marked_by: string
  marked_at: string
  notes?: string | null
  created_at: string
  updated_at: string
  // Extended properties for UI
  student?: User
  batch?: Batch
  marked_by_user?: User
  session?: AttendanceSession
}

export interface AttendanceSession {
  id: string
  batch_id: string
  class_date: string // ISO date string (YYYY-MM-DD)
  session_number: number
  topic?: string | null
  notes?: string | null
  created_by: string
  created_at: string
  updated_at: string
  // Extended properties for UI
  batch?: Batch
  created_by_user?: User
  attendance_records?: AttendanceRecord[]
}

export interface AttendanceStats {
  total_classes: number
  present: number
  absent: number
  late: number
  excused: number
  attendance_percentage: number
}

export interface StudentAttendanceSummary {
  student_id: string
  student_name: string
  student_email: string
  batch_id: string
  batch_name: string
  stats: AttendanceStats
  recent_records: AttendanceRecord[]
}

export interface BatchAttendanceSummary {
  batch_id: string
  batch_name: string
  total_students: number
  total_sessions: number
  average_attendance_percentage: number
  student_summaries: StudentAttendanceSummary[]
}

export interface TeacherAvailabilitySlot {
  id: string
  teacher_id: string
  day_of_week?: number | null
  specific_date?: string | null
  start_time: string
  end_time: string
  is_recurring: boolean
  effective_start: string
  effective_end?: string | null
  is_available: boolean
  notes?: string | null
  created_at: string
  updated_at: string
  teacher?: {
    id: string
    full_name?: string | null
    email?: string | null
    teacher_code?: string | null
  }
}

export interface CourseSchedule {
  id: string
  course_id: string
  batch_id: string
  teacher_id: string
  schedule_date: string
  start_time: string
  end_time: string
  duration_minutes?: number
  status: 'Scheduled' | 'Completed' | 'Cancelled'
  room_or_zoom_link?: string | null
  notes?: string | null
  created_at: string
  updated_at: string
  course?: {
    id: string
    title: string
    slug?: string
    delivery_method?: string
    gurukul_id?: string
    max_students?: number
  }
  batch?: {
    id: string
    name: string
    max_students?: number
    is_active?: boolean
    status?: string
  }
  teacher?: {
    id: string
    full_name?: string | null
    email?: string | null
    teacher_code?: string | null
  }
}

export interface PublicScheduleEntry {
  schedule_id: string
  course_id: string
  course_title: string
  course_slug?: string | null
  delivery_method?: string | null
  gurukul_id?: string | null
  gurukul_name?: string | null
  batch_id: string
  batch_name: string
  batch_end_date?: string | null
  max_students: number
  enrolled_count: number
  available_seats: number
  teacher_id: string
  teacher_name?: string | null
  schedule_date: string
  start_time: string
  end_time: string
  duration_minutes?: number | null
  status: string
  room_or_zoom_link?: string | null
}

// Module 4: Public Guru / Teachers Directory
export interface GuruCredential {
  title: string
  institution: string
  year?: string
}

export interface GuruProfile {
  id: string
  profile_id?: string | null
  slug: string
  full_name: string
  email?: string | null
  photo_url?: string | null
  bio: string
  credentials: GuruCredential[]
  achievements: string[]
  teaching_specialties: string[]
  extracurricular: string[]
  sort_order: number
  is_active: boolean
  created_at: string
  updated_at: string
}

// Module 6: Bidirectional Feedback Engine
export interface StudentCourseFeedback {
  id: string
  batch_id: string
  course_id: string
  student_id: string
  teacher_id: string
  performance_rating: number
  strengths?: string | null
  areas_for_growth?: string | null
  general_comments: string
  created_at: string
  updated_at: string
  course?: { id: string; title: string }
  batch?: { id: string; name: string }
  student?: { id: string; full_name?: string | null; email?: string | null }
  teacher?: { id: string; full_name?: string | null; email?: string | null }
}

export interface ParentCourseFeedback {
  id: string
  batch_id: string
  course_id: string
  parent_id: string
  overall_rating: number
  teacher_effectiveness: number
  curriculum_quality: number
  feedback_text: string
  submitted_at: string
  course?: { id: string; title: string }
  batch?: { id: string; name: string }
  parent?: { id: string; full_name?: string | null; email?: string | null }
}

// Module 7: Comprehensive Quiz Management & Badges
export type QuizStatus = 'Draft' | 'Published' | 'Archived'
export type QuizAttemptStatus = 'Draft' | 'Submitted' | 'Graded'

export interface QuizQuestion {
  id: string
  quiz_id: string
  question_text: string
  question_type: 'mcq' | 'short_answer'
  options: string[]
  correct_answer?: string | null
  explanation?: string | null
  points: number
  sort_order: number
  created_at?: string
}

export interface Quiz {
  id: string
  course_id?: string | null
  batch_id?: string | null
  teacher_id: string
  title: string
  description?: string | null
  status: QuizStatus
  passing_score: number
  due_date?: string | null
  is_standalone?: boolean
  target_audience?: 'batch' | 'course' | 'all_students' | 'selected_students'
  target_student_ids?: string[]
  published_at?: string | null
  cloned_from_id?: string | null
  created_at: string
  updated_at: string
  course?: { id: string; title: string } | null
  batch?: { id: string; name: string; status?: string; is_active?: boolean } | null
  teacher?: {
    id: string
    full_name?: string | null
    email?: string | null
    teacher_code?: string | null
  } | null
  questions?: QuizQuestion[]
}

export interface QuizAnswerRecord {
  question_id: string
  answer: string
  isCorrect?: boolean
  correct_answer?: string | null
  teacher_comment?: string | null
  points_earned?: number
}

export interface QuizAttempt {
  id: string
  quiz_id: string
  student_id: string
  submitted_by_id?: string | null
  status: QuizAttemptStatus
  answers: QuizAnswerRecord[]
  score?: number | null
  passed?: boolean | null
  teacher_feedback?: string | null
  submitted_at?: string | null
  graded_at?: string | null
  created_at: string
  updated_at: string
  quiz?: Quiz
  student?: { id: string; full_name?: string | null; email?: string | null }
}

export interface StudentBadge {
  id: string
  student_id: string
  badge_code: string
  title: string
  description?: string | null
  icon_url: string
  quiz_id?: string | null
  awarded_at: string
}
