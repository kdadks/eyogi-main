import { supabaseAdmin } from './supabase'

export type FeatureTargetRole =
  | 'public'
  | 'student'
  | 'parent'
  | 'teacher'
  | 'teacher_admin'
  | 'business_admin'
  | 'admin'

export const FEATURE_TARGET_ROLES: Array<{
  id: FeatureTargetRole
  label: string
  description: string
}> = [
  { id: 'public', label: 'Public (Unauthenticated)', description: 'Anonymous visitors on public pages' },
  { id: 'student', label: 'Student', description: 'Enrolled learners & student portal' },
  { id: 'parent', label: 'Parent', description: 'Parents & guardians portal' },
  { id: 'teacher', label: 'Teacher (Guru)', description: 'Instructors & teacher portal' },
  { id: 'teacher_admin', label: 'Teacher Admin', description: '11-module academic operations' },
  { id: 'business_admin', label: 'Business Admin', description: 'Financial & operational admins' },
  { id: 'admin', label: 'Admin', description: 'Standard system administrators' },
]

export interface FeatureCatalogItem {
  feature_key: string
  name: string
  description: string
  resource: string
  action: string
  category:
    | 'Public Portal'
    | 'Academics & Schedule'
    | 'Quizzes & Materials'
    | 'Onboarding & Documents'
    | 'Admin & Finance'
  defaultRoles: FeatureTargetRole[]
}

/**
 * Canonical registry of all Phase 1 and Phase 2 features controllable by Super Admin
 * via /ssh-app/admin/permissions (Module 12).
 */
export const DEFAULT_FEATURE_CATALOG: FeatureCatalogItem[] = [
  // Public Portal
  {
    feature_key: 'live_course_schedule',
    name: 'Live Course Schedule Dashboard',
    description: 'Live schedule dashboard (/schedule) with available seats and direct enrollment links',
    resource: 'schedule',
    action: 'view',
    category: 'Public Portal',
    defaultRoles: ['public', 'student', 'parent', 'teacher', 'teacher_admin', 'business_admin', 'admin'],
  },
  {
    feature_key: 'public_guru_directory',
    name: 'Public Guru / Teachers Directory',
    description: 'Public Guru directory (/gurus, /teachers) with SEO modal overlays',
    resource: 'gurus',
    action: 'read',
    category: 'Public Portal',
    defaultRoles: ['public', 'student', 'parent', 'teacher', 'teacher_admin', 'business_admin', 'admin'],
  },
  {
    feature_key: 'public_policies_directory',
    name: 'Public Policies & Governance Directory',
    description: 'Public policies & safeguarding statements (/policies, /policies/:slug)',
    resource: 'policies_public',
    action: 'read',
    category: 'Public Portal',
    defaultRoles: ['public', 'student', 'parent', 'teacher', 'teacher_admin', 'business_admin', 'admin'],
  },
  {
    feature_key: 'courses_catalog',
    name: 'Courses Catalog & Enrollment',
    description: 'Public and authenticated course discovery and batch enrollment',
    resource: 'courses',
    action: 'read',
    category: 'Public Portal',
    defaultRoles: ['public', 'student', 'parent', 'teacher', 'teacher_admin', 'business_admin', 'admin'],
  },
  {
    feature_key: 'gurukuls_catalog',
    name: 'Gurukuls Directory',
    description: 'Public Gurukul learning centers listing and details',
    resource: 'gurukuls',
    action: 'read',
    category: 'Public Portal',
    defaultRoles: ['public', 'student', 'parent', 'teacher', 'teacher_admin', 'business_admin', 'admin'],
  },
  {
    feature_key: 'donations',
    name: 'Automated Donations & Tax Receipts',
    description: 'SumUp / Stripe donation checkout and PDF tax receipt generation',
    resource: 'donations',
    action: 'create',
    category: 'Public Portal',
    defaultRoles: ['public', 'student', 'parent', 'teacher', 'business_admin', 'admin'],
  },
  {
    feature_key: 'whatsapp_support',
    name: 'WhatsApp Sticky Support Button',
    description: 'Floating WhatsApp quick-contact action button on public screens',
    resource: 'support',
    action: 'read',
    category: 'Public Portal',
    defaultRoles: ['public', 'student', 'parent'],
  },

  // Academics & Schedule
  {
    feature_key: 'course_schedule_management',
    name: 'Course Schedule Management',
    description: 'Master Day/Week/Month/Year schedule calendar and batch session generation',
    resource: 'schedule',
    action: 'manage',
    category: 'Academics & Schedule',
    defaultRoles: ['teacher', 'teacher_admin', 'business_admin', 'admin'],
  },
  {
    feature_key: 'teacher_availability',
    name: 'Teacher Availability Management',
    description: 'Recurring and specific-date teacher availability slots & conflict prevention',
    resource: 'availability',
    action: 'manage',
    category: 'Academics & Schedule',
    defaultRoles: ['teacher', 'teacher_admin', 'business_admin', 'admin'],
  },
  {
    feature_key: 'teacher_admin_suite',
    name: 'Teacher Admin 11-Module Suite',
    description: 'Dedicated 11-module academic operations dashboard for Teacher Admins',
    resource: 'teacher_admin',
    action: 'access',
    category: 'Academics & Schedule',
    defaultRoles: ['teacher_admin', 'admin'],
  },
  {
    feature_key: 'batch_management',
    name: 'Batch Management',
    description: 'Create and manage course batches, capacities, and student assignments',
    resource: 'batches',
    action: 'manage',
    category: 'Academics & Schedule',
    defaultRoles: ['teacher_admin', 'business_admin', 'admin'],
  },

  // Quizzes & Materials
  {
    feature_key: 'quiz_management',
    name: 'Quiz Management & Badging (>80%)',
    description: 'Teacher quiz authoring, active-batch publishing, grading, and motivational badges',
    resource: 'quizzes',
    action: 'manage',
    category: 'Quizzes & Materials',
    defaultRoles: ['teacher', 'teacher_admin', 'student', 'parent', 'admin'],
  },
  {
    feature_key: 'course_materials_drm',
    name: 'Course Materials & Secure DRM Viewer',
    description: 'Template-authored materials, review queue, and context-menu-protected viewer',
    resource: 'materials',
    action: 'read',
    category: 'Quizzes & Materials',
    defaultRoles: ['teacher', 'teacher_admin', 'student', 'business_admin', 'admin'],
  },
  {
    feature_key: 'bidirectional_feedback',
    name: 'Bidirectional Course & Student Feedback',
    description: 'Teacher-to-student and parent-to-course post-completion feedback',
    resource: 'feedback',
    action: 'manage',
    category: 'Quizzes & Materials',
    defaultRoles: ['teacher', 'parent', 'student', 'teacher_admin', 'business_admin', 'admin'],
  },

  // Onboarding & Documents
  {
    feature_key: 'teacher_onboarding_nda',
    name: 'Teacher Onboarding & Mandatory NDA',
    description: 'Electronic NDA signing modal and pre-approval course assignment lock',
    resource: 'onboarding',
    action: 'manage',
    category: 'Onboarding & Documents',
    defaultRoles: ['teacher', 'teacher_admin', 'business_admin', 'admin'],
  },
  {
    feature_key: 'enterprise_document_library',
    name: 'Enterprise Document Library',
    description: 'Interconnected document repository linked with /ssh-app/admin/media and workflow triggers',
    resource: 'documents',
    action: 'manage',
    category: 'Onboarding & Documents',
    defaultRoles: ['teacher_admin', 'business_admin', 'admin'],
  },
  {
    feature_key: 'legal_document_authoring',
    name: 'Irish-Law Legal Document Authoring',
    description: 'Irish-law NDA/contract builder with live preview, Header/Footer PDFs & Email/Module 3 dispatch',
    resource: 'legal_documents',
    action: 'manage',
    category: 'Onboarding & Documents',
    defaultRoles: ['teacher_admin', 'business_admin', 'admin'],
  },
  {
    feature_key: 'policy_sop_management',
    name: 'Policies & SOP Management',
    description: 'HR-style Policy & SOP lifecycle with Irish-law charity/children templates & acknowledgments',
    resource: 'policies',
    action: 'manage',
    category: 'Onboarding & Documents',
    defaultRoles: ['teacher_admin', 'business_admin', 'admin'],
  },
  {
    feature_key: 'compliance_management',
    name: 'Compliance & Safeguarding',
    description: 'DBS validity, safeguarding checklists, and GDPR consent audits',
    resource: 'compliance',
    action: 'read',
    category: 'Onboarding & Documents',
    defaultRoles: ['teacher_admin', 'business_admin', 'admin'],
  },

  // Admin & Finance
  {
    feature_key: 'cms_content_management',
    name: 'Custom CMS & Menu Control (/admin/content)',
    description: 'Manage pages, headers, footers, and dynamic menus via /ssh-app/admin/content',
    resource: 'content',
    action: 'manage',
    category: 'Admin & Finance',
    defaultRoles: ['business_admin', 'admin'],
  },
  {
    feature_key: 'invoice_management',
    name: 'Invoice Management',
    description: 'Automated enrollment invoicing and ledger tracking',
    resource: 'invoices',
    action: 'manage',
    category: 'Admin & Finance',
    defaultRoles: ['business_admin', 'admin'],
  },
  {
    feature_key: 'payment_management',
    name: 'Payment & SumUp Reconciliation',
    description: 'Payment gateway transactions and reconciliation',
    resource: 'payments',
    action: 'manage',
    category: 'Admin & Finance',
    defaultRoles: ['business_admin', 'admin'],
  },
  {
    feature_key: 'certificate_management',
    name: 'Certificates & Templates',
    description: 'Certificate generation, approval queue, and verification',
    resource: 'certificates',
    action: 'manage',
    category: 'Admin & Finance',
    defaultRoles: ['teacher', 'teacher_admin', 'business_admin', 'admin'],
  },
  {
    feature_key: 'member_management',
    name: 'Member Management (EYGI/MEM)',
    description: 'Member directory, automated EYGI/MEM/YYYY/MM IDs, and membership dues tracking',
    resource: 'members',
    action: 'manage',
    category: 'Admin & Finance',
    defaultRoles: ['business_admin', 'admin'],
  },
  {
    feature_key: 'donation_receipt_management',
    name: 'Donations & Receipt Generation',
    description: 'Membership & one-off donation receipts, dynamic template editor, PDF & email delivery',
    resource: 'receipts',
    action: 'manage',
    category: 'Admin & Finance',
    defaultRoles: ['business_admin', 'admin'],
  },
  {
    feature_key: 'financial_dashboard',
    name: 'Financial Dashboard & Audit Reporting',
    description: 'Board-ready executive financial summary, net health, and CSV/PDF audit logs',
    resource: 'finance',
    action: 'read',
    category: 'Admin & Finance',
    defaultRoles: ['business_admin', 'admin'],
  },
  {
    feature_key: 'enterprise_course_dashboard',
    name: 'Enterprise Course Executive View',
    description: 'Full-picture course snapshot & batch drill-down (attendance, classes, enrollments)',
    resource: 'course_executive',
    action: 'read',
    category: 'Admin & Finance',
    defaultRoles: ['teacher_admin', 'business_admin', 'admin'],
  },
]

export interface FeatureFlagEvaluationInput {
  is_enabled?: boolean
  visible_from?: string | null
}

/**
 * Evaluates whether a feature flag is active at the given point in time.
 * A feature is active iff `is_enabled !== false` and `visible_from` is null or in the past.
 */
export function isFeatureActive(
  flag: FeatureFlagEvaluationInput | undefined | null,
  now: Date = new Date(),
): boolean {
  if (!flag) return true
  if (flag.is_enabled === false) return false
  if (flag.visible_from) {
    const goLive = new Date(flag.visible_from)
    if (!Number.isNaN(goLive.getTime()) && now.getTime() < goLive.getTime()) {
      return false
    }
  }
  return true
}

/**
 * Upserts any missing features from DEFAULT_FEATURE_CATALOG into `public.permissions`.
 * Intended to be called by Super Admin from /ssh-app/admin/permissions.
 */
export async function syncFeatureCatalogToDatabase(): Promise<{
  inserted: number
  error?: string
}> {
  try {
    const { data: existing, error: fetchError } = await supabaseAdmin
      .from('permissions')
      .select('id, feature_key, resource, action')

    if (fetchError) {
      return { inserted: 0, error: fetchError.message }
    }

    const existingKeys = new Set(
      (existing || []).map((p: { feature_key?: string; resource?: string; action?: string }) =>
        p.feature_key || `${p.resource}.${p.action}`,
      ),
    )

    const missing = DEFAULT_FEATURE_CATALOG.filter(
      (item) =>
        !existingKeys.has(item.feature_key) &&
        !existingKeys.has(`${item.resource}.${item.action}`),
    )

    if (missing.length === 0) {
      return { inserted: 0 }
    }

    const rows = missing.map((item) => ({
      id: crypto.randomUUID(),
      name: item.name,
      description: item.description,
      resource: item.resource,
      action: item.action,
      feature_key: item.feature_key,
      category: item.category,
      is_feature_flag: true,
      is_active: true,
    }))

    const { error: insertError } = await supabaseAdmin.from('permissions').insert(rows)
    if (insertError) {
      return { inserted: 0, error: insertError.message }
    }

    return { inserted: rows.length }
  } catch (err) {
    return {
      inserted: 0,
      error: err instanceof Error ? err.message : 'Failed to sync feature catalog',
    }
  }
}
