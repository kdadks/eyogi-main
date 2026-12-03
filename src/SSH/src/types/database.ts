export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]
export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          email: string
          full_name: string | null
          avatar_url: string | null
          role: 'student' | 'teacher' | 'teacher_admin' | 'admin' | 'business_admin' | 'super_admin' | 'parent'
          status: 'pending_verification' | 'active' | 'inactive' | 'suspended' | null
          age: number | null
          date_of_birth: string | null
          phone: string | null
          country: string | null
          address_line_1: string | null
          address_line_2: string | null
          city: string | null
          state: string | null
          zip_code: string | null
          parent_guardian_name: string | null
          parent_guardian_email: string | null
          parent_guardian_phone: string | null
          student_id: string | null
          grade: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          email: string
          full_name?: string | null
          avatar_url?: string | null
          role?: 'student' | 'teacher' | 'admin' | 'business_admin' | 'super_admin' | 'parent'
          status?: 'pending_verification' | 'active' | 'inactive' | 'suspended' | null
          age?: number | null
          date_of_birth?: string | null
          phone?: string | null
          country?: string | null
          address_line_1?: string | null
          address_line_2?: string | null
          city?: string | null
          state?: string | null
          zip_code?: string | null
          parent_guardian_name?: string | null
          parent_guardian_email?: string | null
          parent_guardian_phone?: string | null
          student_id?: string | null
          grade?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          email?: string
          full_name?: string | null
          avatar_url?: string | null
          role?: 'student' | 'teacher' | 'admin' | 'business_admin' | 'super_admin' | 'parent'
          status?: 'pending_verification' | 'active' | 'inactive' | 'suspended' | null
          age?: number | null
          date_of_birth?: string | null
          phone?: string | null
          country?: string | null
          address_line_1?: string | null
          address_line_2?: string | null
          city?: string | null
          state?: string | null
          zip_code?: string | null
          parent_guardian_name?: string | null
          parent_guardian_email?: string | null
          parent_guardian_phone?: string | null
          student_id?: string | null
          grade?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      gurukuls: {
        Row: {
          id: string
          name: string
          slug: string
          description: string
          image_url: string | null
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          slug: string
          description: string
          image_url?: string | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          slug?: string
          description?: string
          image_url?: string | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
      }
      courses: {
        Row: {
          id: string
          gurukul_id: string
          course_number: string
          title: string
          description: string
          level: 'elementary' | 'basic' | 'intermediate' | 'advanced'
          age_group_min: number
          age_group_max: number
          duration_weeks: number
          fee: number
          max_students: number
          delivery_method: 'physical' | 'remote' | 'hybrid'
          entry_requirements: string | null
          learning_outcomes: string[]
          syllabus: Json
          is_active: boolean
          teacher_id: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          gurukul_id: string
          course_number: string
          title: string
          description: string
          level: 'elementary' | 'basic' | 'intermediate' | 'advanced'
          age_group_min: number
          age_group_max: number
          duration_weeks: number
          fee: number
          max_students: number
          delivery_method: 'physical' | 'remote' | 'hybrid'
          entry_requirements?: string | null
          learning_outcomes: string[]
          syllabus: Json
          is_active?: boolean
          teacher_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          gurukul_id?: string
          course_number?: string
          title?: string
          description?: string
          level?: 'elementary' | 'basic' | 'intermediate' | 'advanced'
          age_group_min?: number
          age_group_max?: number
          duration_weeks?: number
          fee?: number
          max_students?: number
          delivery_method?: 'physical' | 'remote' | 'hybrid'
          entry_requirements?: string | null
          learning_outcomes?: string[]
          syllabus?: Json
          is_active?: boolean
          teacher_id?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      enrollments: {
        Row: {
          id: string
          student_id: string
          course_id: string
          status: 'pending' | 'approved' | 'rejected' | 'completed' | 'cancelled'
          enrolled_at: string
          approved_at: string | null
          completed_at: string | null
          payment_status: 'pending' | 'paid' | 'failed' | 'refunded'
          payment_id: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          student_id: string
          course_id: string
          status?: 'pending' | 'approved' | 'rejected' | 'completed' | 'cancelled'
          enrolled_at?: string
          approved_at?: string | null
          completed_at?: string | null
          payment_status?: 'pending' | 'paid' | 'failed' | 'refunded'
          payment_id?: string | null
          // certificate_issued?: boolean  // Moved to certificates table
          // certificate_url?: string | null  // Moved to certificates table
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          student_id?: string
          course_id?: string
          status?: 'pending' | 'approved' | 'rejected' | 'completed' | 'cancelled'
          enrolled_at?: string
          approved_at?: string | null
          completed_at?: string | null
          payment_status?: 'pending' | 'paid' | 'failed' | 'refunded'
          payment_id?: string | null
          // certificate_issued?: boolean  // Moved to certificates table
          // certificate_url?: string | null  // Moved to certificates table
          created_at?: string
          updated_at?: string
        }
      }
      certificates: {
        Row: {
          id: string
          enrollment_id: string
          student_id: string
          course_id: string
          certificate_number: string
          template_id: string
          issued_at: string
          issued_by: string
          verification_code: string
          certificate_data: Json
          file_url: string
          created_at: string
        }
        Insert: {
          id?: string
          enrollment_id: string
          student_id: string
          course_id: string
          certificate_number: string
          template_id: string
          issued_at?: string
          issued_by: string
          verification_code: string
          certificate_data: Json
          file_url: string
          created_at?: string
        }
        Update: {
          id?: string
          enrollment_id?: string
          student_id?: string
          course_id?: string
          certificate_number?: string
          template_id?: string
          issued_at?: string
          issued_by?: string
          verification_code?: string
          certificate_data?: Json
          file_url?: string
          created_at?: string
        }
      }
      certificate_templates: {
        Row: {
          id: string
          name: string
          type: 'student' | 'teacher'
          template_data: Json
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          type: 'student' | 'teacher'
          template_data: Json
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          type?: 'student' | 'teacher'
          template_data?: Json
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
      }
      batches: {
        Row: {
          id: string
          name: string
          description: string | null
          gurukul_id: string
          teacher_id: string | null
          start_date: string | null
          end_date: string | null
          max_students: number | null
          status: 'not_started' | 'active' | 'in_progress' | 'completed' | 'archived'
          created_by: string
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          description?: string | null
          gurukul_id: string
          teacher_id?: string | null
          start_date?: string | null
          end_date?: string | null
          max_students?: number | null
          status?: 'not_started' | 'active' | 'in_progress' | 'completed' | 'archived'
          created_by: string
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          description?: string | null
          gurukul_id?: string
          teacher_id?: string | null
          start_date?: string | null
          end_date?: string | null
          max_students?: number | null
          status?: 'not_started' | 'active' | 'in_progress' | 'completed' | 'archived'
          created_by?: string
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
      }
      batch_students: {
        Row: {
          id: string
          batch_id: string
          student_id: string
          assigned_by: string
          assigned_at: string
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          batch_id: string
          student_id: string
          assigned_by: string
          assigned_at?: string
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          batch_id?: string
          student_id?: string
          assigned_by?: string
          assigned_at?: string
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
      }
      batch_courses: {
        Row: {
          id: string
          batch_id: string
          course_id: string
          assigned_by: string
          assigned_at: string
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          batch_id: string
          course_id: string
          assigned_by: string
          assigned_at?: string
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          batch_id?: string
          course_id?: string
          assigned_by?: string
          assigned_at?: string
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
      }
      permissions: {
        Row: {
          id: string
          name: string
          description: string | null
          resource: string
          action: string
          is_active: boolean
          created_by: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          description?: string | null
          resource: string
          action: string
          is_active?: boolean
          created_by: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          description?: string | null
          resource?: string
          action?: string
          is_active?: boolean
          created_by?: string
          created_at?: string
          updated_at?: string
        }
      }
      user_permissions: {
        Row: {
          id: string
          user_id: string
          permission_id: string
          granted_by: string
          granted_at: string
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          permission_id: string
          granted_by: string
          granted_at?: string
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          permission_id?: string
          granted_by?: string
          granted_at?: string
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
      }
      attendance_records: {
        Row: {
          id: string
          batch_id: string
          student_id: string
          class_date: string
          status: 'present' | 'absent' | 'late' | 'excused'
          marked_by: string
          marked_at: string
          notes: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          batch_id: string
          student_id: string
          class_date: string
          status: 'present' | 'absent' | 'late' | 'excused'
          marked_by: string
          marked_at?: string
          notes?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          batch_id?: string
          student_id?: string
          class_date?: string
          status?: 'present' | 'absent' | 'late' | 'excused'
          marked_by?: string
          marked_at?: string
          notes?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      attendance_sessions: {
        Row: {
          id: string
          batch_id: string
          class_date: string
          session_number: number
          topic: string | null
          notes: string | null
          created_by: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          batch_id: string
          class_date: string
          session_number: number
          topic?: string | null
          notes?: string | null
          created_by: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          batch_id?: string
          class_date?: string
          session_number?: number
          topic?: string | null
          notes?: string | null
          created_by?: string
          created_at?: string
          updated_at?: string
        }
      }
      deletion_requests: {
        Row: {
          id: string
          user_id: string | null
          target_user_id: string | null
          request_type: 'student_data' | 'parent_data' | 'full_account'
          status: 'pending' | 'approved' | 'rejected' | 'processing' | 'completed' | 'failed'
          reason: string | null
          requested_at: string
          reviewed_at: string | null
          reviewed_by: string | null
          completed_at: string | null
          rejection_reason: string | null
          ip_address: string | null
          user_agent: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id?: string | null
          target_user_id?: string | null
          request_type: 'student_data' | 'parent_data' | 'full_account'
          status?: 'pending' | 'approved' | 'rejected' | 'processing' | 'completed' | 'failed'
          reason?: string | null
          requested_at?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          completed_at?: string | null
          rejection_reason?: string | null
          ip_address?: string | null
          user_agent?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string | null
          target_user_id?: string | null
          request_type?: 'student_data' | 'parent_data' | 'full_account'
          status?: 'pending' | 'approved' | 'rejected' | 'processing' | 'completed' | 'failed'
          reason?: string | null
          requested_at?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          completed_at?: string | null
          rejection_reason?: string | null
          ip_address?: string | null
          user_agent?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      deletion_audit_logs: {
        Row: {
          id: string
          deletion_request_id: string
          action: string
          table_name: string
          records_affected: number
          success: boolean
          error_message: string | null
          performed_by: string | null
          performed_at: string
          metadata: Json | null
        }
        Insert: {
          id?: string
          deletion_request_id: string
          action: string
          table_name: string
          records_affected?: number
          success?: boolean
          error_message?: string | null
          performed_by?: string | null
          performed_at?: string
          metadata?: Json | null
        }
        Update: {
          id?: string
          deletion_request_id?: string
          action?: string
          table_name?: string
          records_affected?: number
          success?: boolean
          error_message?: string | null
          performed_by?: string
          performed_at?: string
          metadata?: Json | null
        }
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      generate_student_id: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
    }
    Enums: {
      user_role: 'student' | 'teacher' | 'admin'
      course_level: 'elementary' | 'basic' | 'intermediate' | 'advanced'
      enrollment_status: 'pending' | 'approved' | 'rejected' | 'completed' | 'cancelled'
      payment_status: 'pending' | 'paid' | 'failed' | 'refunded'
      delivery_method: 'physical' | 'remote' | 'hybrid'
      attendance_status: 'present' | 'absent' | 'late' | 'excused'
    }
  }
}
