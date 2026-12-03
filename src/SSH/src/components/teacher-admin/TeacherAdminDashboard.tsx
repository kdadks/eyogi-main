import React, { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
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
} from '@heroicons/react/24/outline'
import FeatureGate from '../common/FeatureGate'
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

export type TeacherAdminModuleId =
  | 'overview'
  | 'students'
  | 'teachers'
  | 'courses'
  | 'assignments'
  | 'schedule'
  | 'availability'
  | 'certificates'
  | 'batches'
  | 'compliance'
  | 'gurukuls'

const TEACHER_ADMIN_MODULES: Array<{
  id: TeacherAdminModuleId
  label: string
  description: string
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>
}> = [
  {
    id: 'overview',
    label: '1. Operational Dashboard',
    description: 'Real-time batch metrics, teacher availability ratios, and schedule overview',
    icon: HomeIcon,
  },
  {
    id: 'students',
    label: '2. Student Directory',
    description: 'Student roster, enrollment approvals, and performance records',
    icon: AcademicCapIcon,
  },
  {
    id: 'teachers',
    label: '3. Teacher Management',
    description: 'Teacher profiles, qualification records, and workload balancing',
    icon: UserGroupIcon,
  },
  {
    id: 'courses',
    label: '4. Curriculum & Courses',
    description: 'Course catalogs, prerequisite trees, and syllabus revisions',
    icon: BookOpenIcon,
  },
  {
    id: 'assignments',
    label: '5. Course Assignment',
    description: 'Teacher-to-course and teacher-to-batch assignment matrix',
    icon: ClipboardDocumentListIcon,
  },
  {
    id: 'schedule',
    label: '6. Schedule Management',
    description: 'Day/Week/Month/Year schedule generation and room/Zoom allocation',
    icon: CalendarDaysIcon,
  },
  {
    id: 'availability',
    label: '7. Availability Management',
    description: 'Teacher shift tracking and recurring availability patterns',
    icon: ClockIcon,
  },
  {
    id: 'certificates',
    label: '8. Certificates Queue',
    description: 'Automated eligibility audits and bulk certificate approvals',
    icon: DocumentDuplicateIcon,
  },
  {
    id: 'batches',
    label: '9. Batch Management',
    description: 'Batch creation, capacity capping, and start/end timelines',
    icon: QueueListIcon,
  },
  {
    id: 'compliance',
    label: '10. Compliance & Safeguarding',
    description: 'DBS check validity, safeguarding certifications, and parental consents',
    icon: ShieldCheckIcon,
  },
  {
    id: 'gurukuls',
    label: '11. Gurukul Cluster Management',
    description: 'Multi-center physical and virtual classroom allocations',
    icon: BuildingLibraryIcon,
  },
]

const TeacherAdminOverview: React.FC<{ onSelectModule: (id: TeacherAdminModuleId) => void }> = ({
  onSelectModule,
}) => {
  const [metrics, setMetrics] = useState({
    activeBatches: 0,
    scheduledSessions: 0,
    availabilitySlots: 0,
  })

  useEffect(() => {
    Promise.all([
      getBatches({ is_active: true }),
      getCourseSchedules({ status: 'Scheduled' }),
      getTeacherAvailability({ is_available: true }),
    ]).then(([batches, schedules, availability]) => {
      setMetrics({
        activeBatches: batches.length,
        scheduledSessions: schedules.length,
        availabilitySlots: availability.length,
      })
    })
  }, [])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Active Batches</CardDescription>
            <CardTitle className="text-3xl text-orange-600">{metrics.activeBatches}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Scheduled Sessions</CardDescription>
            <CardTitle className="text-3xl text-blue-600">{metrics.scheduledSessions}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Available Teacher Slots</CardDescription>
            <CardTitle className="text-3xl text-green-600">{metrics.availabilitySlots}</CardTitle>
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
              className="text-left bg-white p-5 rounded-xl border border-gray-200 hover:border-orange-300 hover:shadow-sm transition-all"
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

  const activeModule: TeacherAdminModuleId = TEACHER_ADMIN_MODULES.some(
    (m) => m.id === moduleParam,
  )
    ? (moduleParam as TeacherAdminModuleId)
    : 'overview'

  const basePath = '/dashboard/teacher_admin'

  const handleSelectModule = (id: TeacherAdminModuleId) => {
    navigate(id === 'overview' ? basePath : `${basePath}/${id}`)
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h1 className="text-xl font-bold text-gray-900">Teacher Admin Operational Suite</h1>
            <p className="text-xs text-gray-500">
              11-module academic operations center with dedicated routes for each module
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {TEACHER_ADMIN_MODULES.map((mod) => {
            const Icon = mod.icon
            const isActive = activeModule === mod.id
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => handleSelectModule(mod.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-orange-500 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{mod.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {activeModule === 'overview' && <TeacherAdminOverview onSelectModule={handleSelectModule} />}
      {activeModule === 'students' && <StudentManagement />}
      {activeModule === 'teachers' && <TeacherManagement />}
      {activeModule === 'courses' && <CourseManagement />}
      {activeModule === 'assignments' && <CourseAssignmentManagement />}
      {activeModule === 'schedule' && <ScheduleManagement />}
      {activeModule === 'availability' && <TeacherAvailabilityManager />}
      {activeModule === 'certificates' && <CertificateManagement />}
      {activeModule === 'batches' && <BatchManagement />}
      {activeModule === 'compliance' && <ComplianceManagement />}
      {activeModule === 'gurukuls' && <GurukulManagement />}
    </div>
  )
}

export const TeacherAdminDashboard: React.FC = () => (
  <FeatureGate featureKey="teacher_admin_suite">
    <TeacherAdminSuiteContent />
  </FeatureGate>
)

export default TeacherAdminDashboard
