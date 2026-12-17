import React, { useEffect, useState } from 'react'
import { NavLink, useNavigate, useParams } from 'react-router-dom'
import {
  HomeIcon,
  AcademicCapIcon,
  UserGroupIcon,
  BookOpenIcon,
  ClipboardDocumentListIcon,
  CalendarDaysIcon,
  ClockIcon,
  DocumentDuplicateIcon,
  QueueListIcon,
  ShieldCheckIcon,
  BuildingLibraryIcon,
  Bars3Icon,
  XMarkIcon,
  ChevronDownIcon,
  ArrowRightOnRectangleIcon,
  ChartBarIcon,
  ClipboardDocumentCheckIcon,
  ChatBubbleLeftRightIcon,
} from '@heroicons/react/24/outline'
import FeatureGate from '../common/FeatureGate'
import { RefreshProvider } from '../../contexts/RefreshContext'
import { useSupabaseAuth } from '../../contexts/AuthContextTypes'
import { useWebsiteAuth } from '../../contexts/WebsiteAuthContext'
import { usePermissions } from '../../hooks/usePermissions'
import RoleSwitcherDropdown from '../layout/RoleSwitcherDropdown'
import { Card, CardDescription, CardHeader, CardTitle } from '../ui/Card'
import { getCourseSchedules, getTeacherAvailability } from '../../lib/api/schedules'
import { getBatches } from '../../lib/api/batches'
import { getAllUsers } from '../../lib/api/users'
import { getCourses } from '../../lib/api/courses'
import { getAllEnrollments } from '../../lib/api/enrollments'
import { supabaseAdmin } from '../../lib/supabase'
import { decryptField } from '../../lib/encryption'
import StudentManagement from '../admin/StudentManagement'
import TeacherManagement from '../admin/TeacherManagement'
import CourseManagement from '../admin/CourseManagement'
import CourseAssignmentManagement from '../admin/CourseAssignmentManagement'
import ScheduleManagement from '../admin/ScheduleManagement'
import TeacherAvailabilityManager from '../admin/TeacherAvailabilityManager'
import CertificateManagement from '../admin/CertificateManagement'
import BatchManagement from '../admin/BatchManagement'
import ComplianceManagement from '../admin/ComplianceManagement'
import GurukulManagement from '../admin/GurukulManagement'
import EnrollmentManagement from '../admin/EnrollmentManagement'
import EnterpriseCourseDashboard from '../admin/EnterpriseCourseDashboard'
import AdminAnalytics from '../admin/AdminAnalytics'
import QuizManager from '../quiz/QuizManager'
import FeedbackHub from '../feedback/FeedbackHub'
import EnterpriseDocumentLibrary from '../admin/EnterpriseDocumentLibrary'
import PolicyManagement from '../admin/PolicyManagement'
import CourseMaterialManagement from '../materials/CourseMaterialManagement'

export type TeacherAdminModuleId =
  | 'overview'
  | 'students'
  | 'teachers'
  | 'teacher-approvals'
  | 'courses'
  | 'assignments'
  | 'enrollments'
  | 'schedule'
  | 'availability'
  | 'certificates'
  | 'batches'
  | 'compliance'
  | 'documents'
  | 'policies'
  | 'materials'
  | 'gurukuls'
  | 'course-executive'
  | 'analytics'
  | 'quizzes'
  | 'feedback'

interface ModuleDefinition {
  id: TeacherAdminModuleId
  label: string
  shortLabel: string
  description: string
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>
  permission?: { resource: string; action: string }
}

const TEACHER_ADMIN_MODULES: ModuleDefinition[] = [
  {
    id: 'overview',
    label: '1. Operational Dashboard',
    shortLabel: 'Dashboard',
    description: 'Real-time batch metrics, teacher availability ratios, and schedule overview',
    icon: HomeIcon,
  },
  {
    id: 'students',
    label: '2. Student Directory',
    shortLabel: 'Students',
    description: 'Student roster, enrollment approvals, and performance records',
    icon: AcademicCapIcon,
    permission: { resource: 'users', action: 'read' },
  },
  {
    id: 'teachers',
    label: '3. Teachers & Approvals',
    shortLabel: 'Teachers & Approvals',
    description: 'Guru directory, onboarding NDAs, compliance reviews & account approvals',
    icon: UserGroupIcon,
    permission: { resource: 'users', action: 'read' },
  },
  {
    id: 'courses',
    label: '4. Course Catalog',
    shortLabel: 'Courses',
    description: 'Manage course offerings, levels, and Gurukul assignments',
    icon: BookOpenIcon,
    permission: { resource: 'courses', action: 'read' },
  },
  {
    id: 'assignments',
    label: '5. Course Assignments',
    shortLabel: 'Course Assignments',
    description: 'Assign qualified teachers to courses and batches',
    icon: ClipboardDocumentListIcon,
    permission: { resource: 'assignments', action: 'read' },
  },
  {
    id: 'enrollments',
    label: '6. Enrollments',
    shortLabel: 'Enrollments',
    description: 'Review, approve, and manage student course enrollments',
    icon: ClipboardDocumentListIcon,
    permission: { resource: 'enrollments', action: 'read' },
  },
  {
    id: 'schedule',
    label: '7. Master Schedule',
    shortLabel: 'Course Schedule',
    description: 'Day/Week/Month/Year schedule calendar and batch session generation',
    icon: CalendarDaysIcon,
    permission: { resource: 'schedule', action: 'manage' },
  },
  {
    id: 'availability',
    label: '8. Teacher Availability',
    shortLabel: 'Teacher Availability',
    description: 'Inspect and coordinate teacher availability and conflict alerts',
    icon: ClockIcon,
    permission: { resource: 'availability', action: 'manage' },
  },
  {
    id: 'certificates',
    label: '9. Certificates & Templates',
    shortLabel: 'Certificates',
    description: 'Certificate generation, verification, and template approvals',
    icon: DocumentDuplicateIcon,
    permission: { resource: 'certificates', action: 'read' },
  },
  {
    id: 'batches',
    label: '10. Batch Management',
    shortLabel: 'Batch Management',
    description: 'Create and monitor active, in-progress, and completed batches',
    icon: QueueListIcon,
    permission: { resource: 'batches', action: 'read' },
  },
  {
    id: 'compliance',
    label: '11. Compliance & Safeguarding',
    shortLabel: 'Compliance',
    description: 'DBS checks, safeguarding checklists, and GDPR readiness',
    icon: ShieldCheckIcon,
    permission: { resource: 'compliance', action: 'read' },
  },
  {
    id: 'gurukuls',
    label: '12. Gurukul Centers',
    shortLabel: 'Gurukuls',
    description: 'Manage Gurukul centers and campus metadata',
    icon: BuildingLibraryIcon,
    permission: { resource: 'gurukuls', action: 'read' },
  },
  {
    id: 'course-executive',
    label: '13. Course Executive View',
    shortLabel: 'Course Executive View',
    description: 'Single-snapshot & detailed batch/student view across all courses',
    icon: AcademicCapIcon,
    permission: { resource: 'course_executive', action: 'read' },
  },
  {
    id: 'analytics',
    label: '14. Analytics',
    shortLabel: 'Analytics',
    description: 'Platform-wide course, enrollment, and academic analytics',
    icon: ChartBarIcon,
    permission: { resource: 'analytics', action: 'read' },
  },
  {
    id: 'quizzes',
    label: '15. Quiz Management',
    shortLabel: 'Quizzes',
    description: 'Create, publish to active batches, and grade student quizzes',
    icon: ClipboardDocumentCheckIcon,
  },
  {
    id: 'feedback',
    label: '16. Feedback Hub',
    shortLabel: 'Feedback',
    description: 'Monitor teacher-to-student evaluations and parent course feedback',
    icon: ChatBubbleLeftRightIcon,
  },
  {
    id: 'documents',
    label: '18. Document Library & Authoring',
    shortLabel: 'Document Library & Authoring',
    description: 'Irish-law document authoring, templates, and Module 3 assignments',
    icon: DocumentDuplicateIcon,
    permission: { resource: 'documents', action: 'manage' },
  },
  {
    id: 'policies',
    label: '19. Policies & SOPs',
    shortLabel: 'Policies & SOPs',
    description: 'Irish-law charity/children policies, SOPs, and acknowledgment compliance',
    icon: ShieldCheckIcon,
    permission: { resource: 'policies', action: 'manage' },
  },
  {
    id: 'materials',
    label: '20. Course Materials (DRM)',
    shortLabel: 'Course Materials (DRM)',
    description: 'Review teacher-submitted course materials and manage templates',
    icon: BookOpenIcon,
    permission: { resource: 'materials', action: 'read' },
  },
]

const SIDEBAR_CATEGORIES: Array<{
  id: string
  label: string
  moduleIds: TeacherAdminModuleId[]
}> = [
  {
    id: 'people',
    label: 'People & Directory',
    moduleIds: ['students'],
  },
  {
    id: 'teacher-management',
    label: 'Teacher Management',
    moduleIds: ['teachers', 'assignments', 'availability'],
  },
  {
    id: 'academics',
    label: 'Academics & Learning',
    moduleIds: [
      'gurukuls',
      'courses',
      'batches',
      'enrollments',
      'certificates',
      'schedule',
      'quizzes',
      'feedback',
      'materials',
    ],
  },
  {
    id: 'analytics',
    label: 'Analytics & Reporting',
    moduleIds: ['analytics', 'course-executive'],
  },
  {
    id: 'compliance',
    label: 'Compliance & Security',
    moduleIds: ['compliance', 'documents', 'policies'],
  },
]

type ActivityCategory = 'all' | 'teacher' | 'course' | 'enrollment' | 'compliance'

interface OverviewActivityItem {
  id: string
  category: Exclude<ActivityCategory, 'all'>
  title: string
  detail: string
  timestamp: number
  targetModule: TeacherAdminModuleId
}

const formatRelativeTime = (ts: number): string => {
  if (!ts || Number.isNaN(ts)) return 'Recently'
  const diffMs = Date.now() - ts
  const mins = Math.floor(diffMs / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  if (days < 30) return `${days}d ago`
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

const TeacherAdminOverview: React.FC<{
  onSelectModule: (id: TeacherAdminModuleId) => void
}> = ({ onSelectModule }) => {
  const [counts, setCounts] = useState({
    students: 0,
    activeTeachers: 0,
    pendingTeachers: 0,
    courses: 0,
    activeBatches: 0,
    totalBatches: 0,
    schedules: 0,
    availabilitySlots: 0,
    pendingEnrollments: 0,
    approvedEnrollments: 0,
  })
  const [activities, setActivities] = useState<OverviewActivityItem[]>([])
  const [activityFilter, setActivityFilter] = useState<ActivityCategory>('all')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      getAllUsers().catch(() => []),
      getCourses().catch(() => ({ courses: [] })),
      getBatches().catch(() => []),
      getCourseSchedules().catch(() => []),
      getTeacherAvailability().catch(() => []),
      getAllEnrollments().catch(() => []),
      Promise.resolve(
        supabaseAdmin
          .from('course_assignments')
          .select('id, teacher_id, course_id, created_at')
          .order('created_at', { ascending: false })
          .limit(15),
      )
        .then((r) => r.data || [])
        .catch(() => []),
      Promise.resolve(
        supabaseAdmin
          .from('compliance_submissions')
          .select('id, user_id, status, submitted_at, reviewed_at')
          .order('submitted_at', { ascending: false })
          .limit(15),
      )
        .then((r) => r.data || [])
        .catch(() => []),
    ])
      .then(([users, coursesRes, batches, schedules, slots, enrollments, assignments, complianceRows]) => {
        const courseList = coursesRes.courses || []
        const students = users.filter((u) => u.role === 'student').length
        const teachers = users.filter((u) => u.role === 'teacher')
        const activeTeachers = teachers.filter((t) => t.status === 'active').length
        const pendingTeachers = teachers.filter((t) => t.status !== 'active').length
        const activeBatches = batches.filter(
          (b) => b.status === 'active' || b.status === 'in_progress' || b.is_active,
        ).length
        const pendingEnrollments = enrollments.filter((e) => e.status === 'pending').length
        const approvedEnrollments = enrollments.filter((e) => e.status === 'approved').length

        setCounts({
          students,
          activeTeachers,
          pendingTeachers,
          courses: courseList.length,
          activeBatches,
          totalBatches: batches.length,
          schedules: schedules.length,
          availabilitySlots: slots.length,
          pendingEnrollments,
          approvedEnrollments,
        })

        const userNameById = new Map<string, string>()
        users.forEach((u) => {
          const name = u.full_name ? decryptField(u.full_name) || u.full_name : u.email
          userNameById.set(u.id, name || 'User')
        })
        const courseTitleById = new Map<string, string>()
        courseList.forEach((c) => courseTitleById.set(c.id, c.title))

        const feed: OverviewActivityItem[] = []

        // Teacher registrations
        teachers.slice(0, 15).forEach((t) => {
          const name = userNameById.get(t.id) || 'Teacher'
          feed.push({
            id: `teacher-reg-${t.id}`,
            category: 'teacher',
            title: `New teacher registered: ${name}`,
            detail: `Status: ${t.status || 'pending'}`,
            timestamp: new Date(t.created_at).getTime(),
            targetModule: 'teachers',
          })
        })

        // Course assignments to teachers
        ;(assignments as Array<{ id: string; teacher_id: string; course_id: string; created_at: string }>).forEach(
          (a) => {
            const teacherName = userNameById.get(a.teacher_id) || 'Teacher'
            const courseName = courseTitleById.get(a.course_id) || 'Course'
            feed.push({
              id: `assign-${a.id}`,
              category: 'teacher',
              title: `Course assigned: ${courseName}`,
              detail: `Assigned to ${teacherName}`,
              timestamp: new Date(a.created_at).getTime(),
              targetModule: 'assignments',
            })
          },
        )

        // Compliance submissions / completions
        ;(complianceRows as Array<{ id: string; user_id: string; status: string; submitted_at: string; reviewed_at?: string | null }>).forEach(
          (c) => {
            const userName = userNameById.get(c.user_id) || 'Teacher'
            const ts = new Date(c.reviewed_at || c.submitted_at).getTime()
            feed.push({
              id: `comp-${c.id}`,
              category: 'compliance',
              title: `Compliance ${c.status === 'approved' ? 'completed' : c.status}: ${userName}`,
              detail: 'Teacher compliance submission',
              timestamp: ts,
              targetModule: 'compliance',
            })
          },
        )

        // Course created / updated
        courseList.forEach((c) => {
          const createdTs = new Date(c.created_at).getTime()
          const updatedTs = new Date(c.updated_at).getTime()
          feed.push({
            id: `course-create-${c.id}`,
            category: 'course',
            title: `Course created: ${c.title}`,
            detail: c.is_active ? 'Active course' : 'Draft course',
            timestamp: createdTs,
            targetModule: 'courses',
          })
          if (updatedTs - createdTs > 60000) {
            feed.push({
              id: `course-upd-${c.id}`,
              category: 'course',
              title: `Course updated: ${c.title}`,
              detail: `Level: ${c.level || 'Standard'}`,
              timestamp: updatedTs,
              targetModule: 'courses',
            })
          }
        })

        // Batch created / updated
        batches.forEach((b) => {
          const createdTs = new Date(b.created_at).getTime()
          const updatedTs = new Date(b.updated_at).getTime()
          feed.push({
            id: `batch-create-${b.id}`,
            category: 'course',
            title: `Batch created: ${b.name}`,
            detail: b.course?.title ? `Course: ${b.course.title}` : `Status: ${b.status || 'active'}`,
            timestamp: createdTs,
            targetModule: 'batches',
          })
          if (updatedTs - createdTs > 60000) {
            feed.push({
              id: `batch-upd-${b.id}`,
              category: 'course',
              title: `Batch updated: ${b.name}`,
              detail: `Status: ${b.status || (b.is_active ? 'active' : 'inactive')}`,
              timestamp: updatedTs,
              targetModule: 'batches',
            })
          }
        })

        // Student enrollments
        enrollments.slice(0, 20).forEach((e) => {
          const studentName = e.student?.full_name
            ? decryptField(e.student.full_name) || 'Student'
            : userNameById.get(e.student_id) || 'Student'
          const courseName = e.course?.title || courseTitleById.get(e.course_id) || 'Course'
          feed.push({
            id: `enr-${e.id}`,
            category: 'enrollment',
            title: `Student ${e.status === 'pending' ? 'requested enrollment' : 'enrolled'}: ${studentName}`,
            detail: `${courseName} • ${e.status}`,
            timestamp: new Date(e.updated_at || e.created_at).getTime(),
            targetModule: 'enrollments',
          })
        })

        feed.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
        setActivities(feed.slice(0, 25))
      })
      .finally(() => setLoading(false))
  }, [])

  const statCards = [
    { label: 'Total Students', value: counts.students, sub: 'Registered learners', color: 'text-blue-600' },
    { label: 'Active Teachers', value: counts.activeTeachers, sub: `${counts.pendingTeachers} pending approval`, color: 'text-emerald-600' },
    { label: 'Courses Catalog', value: counts.courses, sub: 'Published & draft courses', color: 'text-indigo-600' },
    { label: 'Active Batches', value: counts.activeBatches, sub: `${counts.totalBatches} total batches`, color: 'text-orange-600' },
    { label: 'Approved Enrollments', value: counts.approvedEnrollments, sub: `${counts.pendingEnrollments} pending review`, color: 'text-purple-600' },
    { label: 'Scheduled Sessions', value: counts.schedules, sub: 'Live & upcoming classes', color: 'text-cyan-600' },
    { label: 'Availability Slots', value: counts.availabilitySlots, sub: 'Teacher availability entries', color: 'text-teal-600' },
    { label: 'Pending Approvals', value: counts.pendingEnrollments + counts.pendingTeachers, sub: 'Enrollments & teachers', color: 'text-rose-600' },
  ]

  const filteredActivities =
    activityFilter === 'all'
      ? activities
      : activities.filter((a) => a.category === activityFilter)

  const categoryBadgeStyle: Record<OverviewActivityItem['category'], string> = {
    teacher: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    course: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    enrollment: 'bg-blue-50 text-blue-700 border-blue-200',
    compliance: 'bg-amber-50 text-amber-700 border-amber-200',
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat) => (
          <Card key={stat.label} className="border-gray-200/80 shadow-sm">
            <CardHeader className="p-4">
              <CardDescription className="text-xs font-medium text-gray-500">
                {stat.label}
              </CardDescription>
              <CardTitle className={`text-2xl font-bold ${stat.color}`}>
                {loading ? '—' : stat.value}
              </CardTitle>
              <p className="text-[11px] text-gray-500 mt-1">{stat.sub}</p>
            </CardHeader>
          </Card>
        ))}
      </div>

      {/* Recent Operational Activities */}
      <Card className="border-gray-200/80 shadow-sm">
        <CardHeader className="p-4 sm:p-5 border-b border-gray-100">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <CardTitle className="text-base font-bold text-gray-900">
                Recent Activities
              </CardTitle>
              <CardDescription className="text-xs text-gray-500">
                Latest teacher registrations, course assignments, compliance, course &amp; batch updates, and student enrollments
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'teacher', label: 'Teachers' },
                  { id: 'course', label: 'Courses & Batches' },
                  { id: 'enrollment', label: 'Enrollments' },
                  { id: 'compliance', label: 'Compliance' },
                ] as const
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setActivityFilter(pill.id)}
                  className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                    activityFilter === pill.id
                      ? 'bg-orange-600 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>
        </CardHeader>
        <div className="divide-y divide-gray-100 max-h-[420px] overflow-y-auto">
          {loading ? (
            <div className="p-6 text-sm text-gray-500 text-center">Loading recent activities...</div>
          ) : filteredActivities.length === 0 ? (
            <div className="p-6 text-sm text-gray-500 text-center">
              No recent activities found in this category.
            </div>
          ) : (
            filteredActivities.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectModule(item.targetModule)}
                className="w-full text-left px-4 sm:px-5 py-3 hover:bg-gray-50/80 transition-colors flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full border ${categoryBadgeStyle[item.category]}`}
                    >
                      {item.category}
                    </span>
                    <p className="text-sm font-medium text-gray-900 truncate">{item.title}</p>
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5 truncate">{item.detail}</p>
                </div>
                <span className="text-xs text-gray-400 whitespace-nowrap flex-shrink-0">
                  {formatRelativeTime(item.timestamp)}
                </span>
              </button>
            ))
          )}
        </div>
      </Card>
    </div>
  )
}

const TeacherAdminSuiteContent: React.FC = () => {
  const { module: moduleParam } = useParams<{ module?: string }>()
  const navigate = useNavigate()
  const { user, signOut } = useSupabaseAuth()
  const { signOut: websiteSignOut } = useWebsiteAuth()
  const { canAccessResource, canShowInMenu, getUserRole, isSuperAdminRole } = usePermissions()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({})
  const [isSigningOut, setIsSigningOut] = useState(false)

  const canViewModule = (mod: ModuleDefinition): boolean => {
    const role = getUserRole()
    if (role === 'admin' || role === 'super_admin' || isSuperAdminRole()) return true
    if (mod.id === 'teachers') {
      return (
        canAccessResource('users', 'read') ||
        canAccessResource('teachers', 'read') ||
        canAccessResource('assignments', 'read') ||
        role === 'teacher_admin'
      )
    }
    if (!mod.permission) return true
    return (
      canAccessResource(mod.permission.resource, mod.permission.action) &&
      canShowInMenu(mod.permission.resource, mod.permission.action)
    )
  }

  const activeModule: TeacherAdminModuleId = TEACHER_ADMIN_MODULES.some(
    (m) => m.id === moduleParam,
  )
    ? (moduleParam as TeacherAdminModuleId)
    : 'overview'

  const basePath = '/dashboard/teacher_admin'
  const moduleById = new Map(TEACHER_ADMIN_MODULES.map((m) => [m.id, m]))
  const activeDef = moduleById.get(activeModule) || TEACHER_ADMIN_MODULES[0]

  const handleSelectModule = (id: TeacherAdminModuleId) => {
    navigate(id === 'overview' ? basePath : `${basePath}/${id}`)
    setSidebarOpen(false)
  }

  const toggleCategory = (categoryId: string) => {
    setCollapsedCategories((prev) => ({ ...prev, [categoryId]: !prev[categoryId] }))
  }

  const handleSignOut = async () => {
    if (isSigningOut) return
    setIsSigningOut(true)
    try {
      navigate('/', { replace: true })
      await Promise.allSettled([signOut(), websiteSignOut()])
    } catch {
      setIsSigningOut(false)
    }
  }

  const renderSidebarLink = (mod: ModuleDefinition) => {
    const href = mod.id === 'overview' ? basePath : `${basePath}/${mod.id}`
    const isActive = activeModule === mod.id
    const Icon = mod.icon
    return (
      <NavLink
        key={mod.id}
        to={href}
        end={mod.id === 'overview'}
        onClick={() => setSidebarOpen(false)}
        className={`group flex items-center px-3 py-2 text-sm font-medium rounded-md cursor-pointer transition-colors ${
          isActive
            ? 'bg-blue-50 border-r-2 border-blue-500 text-blue-700'
            : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
        }`}
      >
        <Icon className="mr-3 h-5 w-5 flex-shrink-0" aria-hidden="true" />
        <span>{mod.shortLabel}</span>
      </NavLink>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="fixed inset-0 bg-gray-600 bg-opacity-75"
            onClick={() => setSidebarOpen(false)}
          />
        </div>
      )}

      {/* Left-hand Sidebar (matching AdminSidebar) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-gray-200 transform transition-transform duration-300 ease-in-out flex flex-col ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Sidebar Header */}
        <div className="flex items-center justify-between h-16 px-6 border-b border-gray-200 flex-shrink-0">
          <div className="flex items-center space-x-3">
            <img
              src="/ssh-app/Images/SSH_Logo.png"
              alt="SSH University"
              className="h-10 w-10 object-contain"
            />
            <div>
              <h1 className="text-base font-bold bg-gradient-to-r from-orange-400 to-red-500 bg-clip-text text-transparent">
                SSH University
              </h1>
              <h2 className="text-xs font-medium text-gray-600">Teacher Admin</h2>
            </div>
          </div>
          <button
            type="button"
            className="lg:hidden p-1 rounded-md text-gray-400 hover:text-gray-600"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <XMarkIcon className="h-6 w-6" />
          </button>
        </div>

        {/* Scrollable Navigation */}
        <nav aria-label="Teacher Admin navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          <div className="space-y-1">
            {renderSidebarLink(moduleById.get('overview')!)}
          </div>

          {SIDEBAR_CATEGORIES.map((category) => {
            const visibleModules = category.moduleIds
              .map((id) => moduleById.get(id))
              .filter((m): m is ModuleDefinition => m !== undefined)
              .filter(canViewModule)
            if (visibleModules.length === 0) return null
            const isCollapsed = Boolean(collapsedCategories[category.id])
            return (
              <div key={category.id} className="space-y-1">
                <button
                  type="button"
                  onClick={() => toggleCategory(category.id)}
                  aria-expanded={!isCollapsed}
                  className="w-full flex items-center justify-between px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
                >
                  <span>{category.label}</span>
                  <ChevronDownIcon
                    className={`h-3.5 w-3.5 transition-transform duration-200 ${
                      isCollapsed ? '-rotate-90' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {!isCollapsed && (
                  <div className="space-y-1">{visibleModules.map(renderSidebarLink)}</div>
                )}
              </div>
            )
          })}
        </nav>

        {/* Sidebar Footer: Role Switcher & Sign Out */}
        <div className="flex-shrink-0 p-4 border-t border-gray-200 space-y-2">
          <RoleSwitcherDropdown variant="sidebar" />
          {user && (
            <div className="text-xs text-gray-500 truncate px-2">
              {user.email}
            </div>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            disabled={isSigningOut}
            className="w-full flex items-center px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
          >
            <ArrowRightOnRectangleIcon className="mr-3 h-5 w-5" />
            <span>{isSigningOut ? 'Signing out...' : 'Sign Out'}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-gray-200 px-4 sm:px-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-md text-gray-500 hover:bg-gray-100"
              aria-label="Open menu"
            >
              <Bars3Icon className="h-6 w-6" />
            </button>
            <div>
              <h1 className="text-lg font-bold text-gray-900">{activeDef.label}</h1>
              <p className="text-xs text-gray-500 hidden sm:block">{activeDef.description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="text-xs font-medium text-orange-600 hover:text-orange-700 cursor-pointer"
          >
            ← Back to Site
          </button>
        </header>

        <main className="p-6">
          {activeModule === 'overview' && (
            <TeacherAdminOverview onSelectModule={handleSelectModule} />
          )}
          {activeModule === 'students' && <StudentManagement />}
          {activeModule === 'teachers' && <TeacherManagement />}
          {activeModule === 'teacher-approvals' && (
            <FeatureGate featureKey="teacher_onboarding_nda">
              <TeacherManagement initialTab="approvals" />
            </FeatureGate>
          )}
          {activeModule === 'courses' && <CourseManagement />}
          {activeModule === 'assignments' && <CourseAssignmentManagement />}
          {activeModule === 'enrollments' && <EnrollmentManagement />}
          {activeModule === 'schedule' && <ScheduleManagement />}
          {activeModule === 'availability' && <TeacherAvailabilityManager />}
          {activeModule === 'certificates' && <CertificateManagement />}
          {activeModule === 'batches' && <BatchManagement />}
          {activeModule === 'compliance' && <ComplianceManagement />}
          {activeModule === 'gurukuls' && <GurukulManagement />}
          {activeModule === 'course-executive' && <EnterpriseCourseDashboard />}
          {activeModule === 'analytics' && <AdminAnalytics />}
          {activeModule === 'quizzes' && <QuizManager mode="admin" />}
          {activeModule === 'feedback' && <FeedbackHub mode="admin" />}
          {activeModule === 'documents' && (
            <FeatureGate featureKey="enterprise_document_library">
              <EnterpriseDocumentLibrary />
            </FeatureGate>
          )}
          {activeModule === 'policies' && (
            <FeatureGate featureKey="policy_sop_management">
              <PolicyManagement />
            </FeatureGate>
          )}
          {activeModule === 'materials' && (
            <FeatureGate featureKey="course_materials_drm">
              <CourseMaterialManagement mode="teacher_admin" />
            </FeatureGate>
          )}
        </main>
      </div>
    </div>
  )
}

export const TeacherAdminDashboard: React.FC = () => (
  <FeatureGate featureKey="teacher_admin_suite">
    <RefreshProvider>
      <TeacherAdminSuiteContent />
    </RefreshProvider>
  </FeatureGate>
)

export default TeacherAdminDashboard
