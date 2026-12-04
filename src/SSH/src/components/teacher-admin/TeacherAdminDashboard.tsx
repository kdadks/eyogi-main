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

export type TeacherAdminModuleId =
  | 'overview'
  | 'students'
  | 'teachers'
  | 'courses'
  | 'assignments'
  | 'enrollments'
  | 'schedule'
  | 'availability'
  | 'certificates'
  | 'batches'
  | 'compliance'
  | 'gurukuls'
  | 'course-executive'
  | 'analytics'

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
    label: '3. Teacher Management',
    shortLabel: 'Teachers',
    description: 'Guru profiles, qualifications, and onboarding status',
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
]

const SIDEBAR_CATEGORIES: Array<{
  id: string
  label: string
  moduleIds: TeacherAdminModuleId[]
}> = [
  {
    id: 'people',
    label: 'People & Directory',
    moduleIds: ['students', 'teachers'],
  },
  {
    id: 'academics',
    label: 'Academics & Learning',
    moduleIds: [
      'gurukuls',
      'courses',
      'assignments',
      'enrollments',
      'batches',
      'schedule',
      'availability',
      'certificates',
    ],
  },
  {
    id: 'analytics',
    label: 'Analytics & Reporting',
    moduleIds: ['course-executive', 'analytics'],
  },
  {
    id: 'compliance',
    label: 'Compliance & Security',
    moduleIds: ['compliance'],
  },
]

const TeacherAdminOverview: React.FC<{
  onSelectModule: (id: TeacherAdminModuleId) => void
}> = ({ onSelectModule }) => {
  const [counts, setCounts] = useState({
    schedules: 0,
    activeBatches: 0,
    availabilitySlots: 0,
  })

  useEffect(() => {
    Promise.all([
      getCourseSchedules().catch(() => []),
      getBatches({ is_active: true }).catch(() => []),
      getTeacherAvailability().catch(() => []),
    ]).then(([schedules, batches, slots]) => {
      setCounts({
        schedules: schedules.length,
        activeBatches: batches.length,
        availabilitySlots: slots.length,
      })
    })
  }, [])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl text-orange-600">{counts.activeBatches}</CardTitle>
            <CardDescription>Active Batches</CardDescription>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl text-blue-600">{counts.schedules}</CardTitle>
            <CardDescription>Scheduled Sessions</CardDescription>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl text-green-600">{counts.availabilitySlots}</CardTitle>
            <CardDescription>Teacher Availability Slots</CardDescription>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {TEACHER_ADMIN_MODULES.filter((m) => m.id !== 'overview').map((mod) => {
          const Icon = mod.icon
          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => onSelectModule(mod.id)}
              className="text-left bg-white p-5 rounded-xl border border-gray-200 hover:border-orange-300 hover:shadow-sm transition-all cursor-pointer"
            >
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 rounded-lg bg-orange-50 text-orange-600">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-semibold text-gray-900 text-sm">{mod.label}</h3>
              </div>
              <p className="text-xs text-gray-500">{mod.description}</p>
            </button>
          )
        })}
      </div>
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
