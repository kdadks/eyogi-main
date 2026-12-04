export type PaymentFrequency = 'Monthly' | 'Annually'
export type MemberStatus = 'Active' | 'Paused' | 'Cancelled'

export interface Member {
  id: string
  member_number: string
  full_name: string
  email: string
  phone?: string | null
  address?: string | null
  membership_start_date: string
  payment_amount: number
  payment_frequency: PaymentFrequency
  status: MemberStatus
  notes?: string | null
  created_at: string
  updated_at: string
}

export type ReceiptLayout = 'classic' | 'modern' | 'minimal'

export interface ReceiptTemplateData {
  layout: ReceiptLayout
  organization_name: string
  organization_address: string
  charity_number?: string
  header_title: string
  header_subtitle?: string
  footer_text: string
  logo_url?: string
  secondary_logo_url?: string
  signature_url?: string
  signature_name?: string
  signature_title?: string
  primary_color: string
  accent_color: string
}

export interface ReceiptTemplate {
  id: string
  name: string
  is_active: boolean
  template_data: ReceiptTemplateData
  created_by?: string | null
  created_at: string
  updated_at: string
}

export type DonorType = 'Member' | 'Non-Member'
export type DonationType = 'Membership Dues' | 'One-Off Donation'
export type ReceiptStatus = 'Issued' | 'Voided'

export interface DonationReceipt {
  id: string
  receipt_number: string
  member_id?: string | null
  donor_type: DonorType
  donor_name: string
  donor_email: string
  donor_phone?: string | null
  donor_address?: string | null
  donation_type: DonationType
  amount: number
  currency: string
  payment_method: string
  payment_date: string
  template_id?: string | null
  notes?: string | null
  pdf_url?: string | null
  pdf_storage_path?: string | null
  email_sent: boolean
  email_sent_at?: string | null
  status: ReceiptStatus
  created_by?: string | null
  created_at: string
  updated_at: string
}

export interface FinancialExpense {
  id: string
  title: string
  category: string
  amount: number
  expense_date: string
  notes?: string | null
  created_at: string
  updated_at: string
}

export interface BatchStudentSummary {
  student_id: string
  full_name: string
  age: number | null
  location: string
  attendance_marked: number
  attendance_present: number
  attendance_rate: number
}

export interface CourseBatchBreakdown {
  batch_id: string
  batch_name: string
  status: string
  start_date?: string | null
  end_date?: string | null
  enrolled_count: number
  max_students: number
  classes_total: number
  classes_completed: number
  attendance_marked: number
  attendance_present: number
  attendance_rate: number
  students: BatchStudentSummary[]
}

export interface EnterpriseCourseSummary {
  course_id: string
  course_number: string
  title: string
  level: string
  delivery_method: string
  is_active: boolean
  gurukul_name: string
  total_batches: number
  active_batches: number
  total_enrollments: number
  approved_enrollments: number
  total_capacity: number
  capacity_utilization: number
  total_classes: number
  completed_classes: number
  upcoming_classes: number
  attendance_sessions_marked: number
  attendance_present_count: number
  attendance_absent_count: number
  attendance_rate: number
  batches: CourseBatchBreakdown[]
}
