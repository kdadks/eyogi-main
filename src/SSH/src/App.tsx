import React, { Suspense, useState, lazy, useEffect } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'

// Layout Components (keep these eager loaded as they're used everywhere)
import { GlossyHeader } from './components/layout/GlossyHeader'
import Footer from './components/layout/FooterDynamic'
import WebsiteAuthModal from './components/auth/WebsiteAuthModal'
import AuthRedirect from './components/auth/AuthRedirect'
import AdminProtectedRoute from './components/auth/AdminProtectedRoute'
import ProtectedRoute from './components/auth/ProtectedRoute'
import CookieConsentBanner from './components/tracking/CookieConsentBanner'
import PageTracker from './components/tracking/PageTracker'
import WhatsAppStickyButton from './components/layout/WhatsAppStickyButton'
import { FeatureGate } from './components/common/FeatureGate'
import { useWebsiteAuth } from './contexts/WebsiteAuthContext'

// Lazy load SSH Website Components
const HomePage = lazy(() => import('./pages/HomePage'))
const AboutPage = lazy(() => import('./pages/AboutPage'))
const ContactPage = lazy(() => import('./pages/ContactPage'))
const CoursesPage = lazy(() => import('./pages/CoursesPage'))
const GurukulPage = lazy(() => import('./pages/GurukulPage'))
const GurukulDetailPage = lazy(() => import('./pages/GurukulDetailPage'))
const CourseDetailPage = lazy(() => import('./pages/CourseDetailPage'))
const PublicSchedulePage = lazy(() => import('./pages/PublicSchedulePage'))
const QuizAnswerPage = lazy(() => import('./pages/QuizAnswerPage'))
const LegalPageDisplay = lazy(() => import('./components/legal/LegalPageDisplay'))
const CertificateViewer = lazy(() => import('./components/certificates/CertificateViewer'))
const ResetPasswordPage = lazy(() => import('./pages/auth/ResetPasswordPage'))

// Lazy load Dashboard Components
const StudentDashboard = lazy(() => import('./pages/dashboard/StudentDashboard'))
const TeacherDashboard = lazy(() => import('./pages/dashboard/TeacherDashboard'))
const DashboardPage = lazy(() => import('./pages/dashboard/DashboardPage'))
const ParentsDashboard = lazy(() => import('./pages/dashboard/parents/ParentsDashboard'))
const TeacherStudentManagement = lazy(() => import('./components/teacher/TeacherStudentManagement'))
const TeacherSchedulePortalPage = lazy(() => import('./pages/dashboard/TeacherSchedulePortalPage'))

// Lazy load Admin Components
const AdminLogin = lazy(() => import('./components/auth/AdminLogin'))
const AdminLayout = lazy(() => import('./components/admin/AdminLayout'))
const AdminDashboard = lazy(() => import('./components/admin/AdminDashboard'))
const AdminUserManagementNew = lazy(() => import('./components/admin/AdminUserManagementNew'))
const AdminPermissionManagement = lazy(() => import('./components/admin/AdminPermissionManagement'))
const CourseManagement = lazy(() => import('./components/admin/CourseManagement'))
const CourseAssignmentManagement = lazy(
  () => import('./components/admin/CourseAssignmentManagement'),
)
const EnrollmentManagement = lazy(() => import('./components/admin/EnrollmentManagement'))
const GurukulManagement = lazy(() => import('./components/admin/GurukulManagement'))
const AdminAnalytics = lazy(() => import('./components/admin/AdminAnalytics'))
const CertificateManagement = lazy(() => import('./components/admin/CertificateManagement'))
const ContentManagement = lazy(() => import('./components/admin/ContentManagement'))
const MediaManagement = lazy(() => import('./components/admin/MediaManagement'))
const BatchManagement = lazy(() => import('./components/admin/BatchManagement'))
const StudentManagement = lazy(() => import('./components/admin/StudentManagement'))
const TeacherManagement = lazy(() => import('./components/admin/TeacherManagement'))
const TeacherDetailView = lazy(() => import('./components/admin/TeacherDetailView'))
const ComplianceManagement = lazy(() => import('./components/admin/ComplianceManagement'))
const InvoiceManagement = lazy(() => import('./components/admin/InvoiceManagement'))
const PaymentManagement = lazy(() => import('./components/admin/PaymentManagement'))
const GDPRDeletionManagement = lazy(() => import('./components/admin/GDPRDeletionManagement'))
const AuditTrailManagement = lazy(() => import('./components/admin/AuditTrailManagement'))
const ReportsManagement = lazy(() => import('./components/admin/ReportsManagement'))
const ParentStudentBinding = lazy(() => import('./components/admin/ParentStudentBinding'))
const ScheduleManagement = lazy(() => import('./components/admin/ScheduleManagement'))
const TeacherAvailabilityManager = lazy(
  () => import('./components/admin/TeacherAvailabilityManager'),
)
const TeacherAdminDashboard = lazy(
  () => import('./components/teacher-admin/TeacherAdminDashboard'),
)
const GurusPage = lazy(() => import('./pages/GurusPage'))
const GuruManagement = lazy(() => import('./components/admin/GuruManagement'))
const FeedbackHub = lazy(() => import('./components/feedback/FeedbackHub'))
const QuizManager = lazy(() => import('./components/quiz/QuizManager'))
const QuizRunnerPage = lazy(() => import('./pages/QuizRunnerPage'))
const MemberManagement = lazy(() => import('./components/admin/MemberManagement'))
const DonationReceiptManagement = lazy(
  () => import('./components/admin/DonationReceiptManagement'),
)
const FinancialDashboard = lazy(() => import('./components/admin/FinancialDashboard'))
const EnterpriseCourseDashboard = lazy(
  () => import('./components/admin/EnterpriseCourseDashboard'),
)
const EnterpriseDocumentLibrary = lazy(
  () => import('./components/admin/EnterpriseDocumentLibrary'),
)
const PolicyManagement = lazy(() => import('./components/admin/PolicyManagement'))
const PublicPoliciesPage = lazy(() => import('./pages/PublicPoliciesPage'))
const CourseMaterialManagement = lazy(
  () => import('./components/materials/CourseMaterialManagement'),
)
const SecureMaterialViewer = lazy(() => import('./components/materials/SecureMaterialViewer'))
// Loading component
const LoadingFallback = () => (
  <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-orange-50 via-white to-red-50">
    <div className="flex flex-col items-center space-y-4">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500"></div>
      <p className="text-gray-600 animate-pulse">Loading eYogi Gurukul...</p>
    </div>
  </div>
)
function App() {
  const location = useLocation()
  const { user: websiteUser } = useWebsiteAuth()
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false)
  const [authModalMode, setAuthModalMode] = useState<'signin' | 'signup' | 'forgot-password'>(
    'signin',
  )

  // Check if current path uses the admin sidebar shell
  const isAdminRoute = location.pathname.startsWith('/admin')
  const isTeacherAdminRoute = location.pathname.startsWith('/dashboard/teacher_admin')
  const isPortalShellRoute = isAdminRoute || isTeacherAdminRoute
  const isDashboardRoute = location.pathname.startsWith('/dashboard')

  // Load cache testing utilities in PRODUCTION only
  useEffect(() => {
    if (import.meta.env.PROD) {
      // Import cache testing utility only in production
      import('./lib/quickCacheTest').catch(() => {
        // Silently fail if utility can't load
      })
    }
  }, [])

  // Scroll to top and close auth modal on route change
  useEffect(() => {
    window.scrollTo(0, 0)
    setIsAuthModalOpen(false)
  }, [location.pathname])

  const openAuthModal = (mode: 'signin' | 'signup' | 'forgot-password' = 'signin') => {
    setAuthModalMode(mode)
    setIsAuthModalOpen(true)
  }
  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-red-50">
      {/* Page Tracker - tracks page views for analytics */}
      {!isPortalShellRoute && <PageTracker />}
      {/* Only show GlossyHeader for non-admin/non-teacher-admin shell routes */}
      {!isPortalShellRoute && <GlossyHeader onOpenAuthModal={openAuthModal} />}
      {/* Main content with top padding only for non-admin shell routes */}
      <main className={isPortalShellRoute ? '' : websiteUser ? 'pt-16 lg:pt-20' : 'pt-28 lg:pt-32'}>
        <Suspense fallback={<LoadingFallback />}>
          <Routes>
            {/* SSH Website Pages */}
            <Route path="/" element={<HomePage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/courses" element={<CoursesPage />} />
            <Route path="/schedule" element={<PublicSchedulePage />} />
            <Route path="/schedule/:scheduleId" element={<PublicSchedulePage />} />
            <Route
              path="/gurus"
              element={
                <FeatureGate featureKey="public_guru_directory">
                  <GurusPage />
                </FeatureGate>
              }
            />
            <Route
              path="/gurus/:slug"
              element={
                <FeatureGate featureKey="public_guru_directory">
                  <GurusPage />
                </FeatureGate>
              }
            />
            <Route
              path="/teachers"
              element={
                <FeatureGate featureKey="public_guru_directory">
                  <GurusPage />
                </FeatureGate>
              }
            />
            <Route
              path="/quizzes/:quizId"
              element={
                <ProtectedRoute>
                  <FeatureGate featureKey="quiz_management">
                    <QuizRunnerPage />
                  </FeatureGate>
                </ProtectedRoute>
              }
            />
            <Route
              path="/policies"
              element={
                <FeatureGate featureKey="public_policies_directory">
                  <PublicPoliciesPage />
                </FeatureGate>
              }
            />
            <Route
              path="/policies/:slug"
              element={
                <FeatureGate featureKey="public_policies_directory">
                  <PublicPoliciesPage />
                </FeatureGate>
              }
            />
            <Route
              path="/materials/:materialId"
              element={
                <ProtectedRoute>
                  <FeatureGate featureKey="course_materials_drm">
                    <div className="max-w-5xl mx-auto px-4 py-8">
                      <SecureMaterialViewer />
                    </div>
                  </FeatureGate>
                </ProtectedRoute>
              }
            />
            <Route path="/gurukuls" element={<GurukulPage />} />
            <Route path="/quiz-answer" element={<QuizAnswerPage />} />
            {/* Legal Pages Route */}
            <Route path="/legal/:slug" element={<LegalPageDisplay />} />
            {/* Auth Redirects - Opens modals instead of separate pages */}
            <Route path="/auth/*" element={<AuthRedirect openModal={openAuthModal} />} />
            {/* Reset Password Page - Direct page (not modal) */}
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            {/* User Dashboard Routes */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/student"
              element={
                <ProtectedRoute requiredRole="student">
                  <StudentDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/teacher"
              element={
                <ProtectedRoute requiredRole="teacher">
                  <TeacherDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/teacher/:tab"
              element={
                <ProtectedRoute requiredRole="teacher">
                  <TeacherDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/teacher/students"
              element={
                <ProtectedRoute requiredRole="teacher">
                  <TeacherStudentManagement />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/teacher/schedule"
              element={
                <ProtectedRoute requiredRoles={['teacher', 'admin', 'super_admin']}>
                  <TeacherSchedulePortalPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/parent"
              element={
                <ProtectedRoute requiredRole="parent">
                  <ParentsDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/parent/edit-profile"
              element={
                <ProtectedRoute requiredRole="parent">
                  <ParentsDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/parent/:tab"
              element={
                <ProtectedRoute requiredRole="parent">
                  <ParentsDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/business_admin"
              element={
                <ProtectedRoute requiredRole="business_admin">
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/teacher_admin"
              element={
                <ProtectedRoute requiredRoles={['teacher_admin', 'admin', 'super_admin']}>
                  <TeacherAdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/teacher_admin/:module"
              element={
                <ProtectedRoute requiredRoles={['teacher_admin', 'admin', 'super_admin']}>
                  <TeacherAdminDashboard />
                </ProtectedRoute>
              }
            />
            {/* Admin Routes */}
            <Route path="/admin/login" element={<AdminLogin />} />
            {/* Protected admin routes */}
            <Route
              path="/admin/*"
              element={
                <AdminProtectedRoute>
                  <AdminLayout />
                </AdminProtectedRoute>
              }
            >
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<AdminDashboard />} />
              <Route path="users" element={<AdminUserManagementNew />} />
              <Route path="permissions" element={<AdminPermissionManagement />} />
              {/* Course Management */}
              <Route path="courses" element={<CourseManagement />} />
              <Route path="courses/new" element={<CourseManagement />} />
              <Route path="courses/add" element={<CourseManagement />} />
              <Route path="courses/:courseId" element={<CourseManagement />} />
              <Route path="courses/:courseId/edit" element={<CourseManagement />} />
              <Route path="course-assignments" element={<CourseAssignmentManagement />} />
              <Route path="enrollments" element={<EnrollmentManagement />} />
              <Route path="gurukuls" element={<GurukulManagement />} />
              <Route path="certificates" element={<CertificateManagement />} />
              <Route path="content" element={<ContentManagement />} />
              <Route path="content/:tab" element={<ContentManagement />} />
              <Route path="media" element={<MediaManagement />} />
              <Route path="analytics" element={<AdminAnalytics />} />
              <Route path="batches" element={<BatchManagement />} />
              <Route
                path="schedule"
                element={
                  <FeatureGate featureKey="course_schedule_management">
                    <ScheduleManagement />
                  </FeatureGate>
                }
              />
              <Route
                path="schedule/:scheduleId"
                element={
                  <FeatureGate featureKey="course_schedule_management">
                    <ScheduleManagement />
                  </FeatureGate>
                }
              />
              <Route
                path="availability"
                element={
                  <FeatureGate featureKey="teacher_availability">
                    <TeacherAvailabilityManager />
                  </FeatureGate>
                }
              />
              <Route
                path="gurus"
                element={
                  <FeatureGate featureKey="public_guru_directory">
                    <GuruManagement />
                  </FeatureGate>
                }
              />
              <Route
                path="feedback"
                element={
                  <FeatureGate featureKey="bidirectional_feedback">
                    <FeedbackHub mode="admin" />
                  </FeatureGate>
                }
              />
              <Route
                path="quizzes"
                element={
                  <FeatureGate featureKey="quiz_management">
                    <QuizManager mode="admin" />
                  </FeatureGate>
                }
              />
              <Route path="students" element={<StudentManagement />} />
              <Route path="teachers" element={<TeacherManagement />} />
              <Route path="teachers/:teacherId" element={<TeacherDetailView />} />
              <Route path="compliance" element={<ComplianceManagement />} />
              <Route
                path="documents"
                element={
                  <FeatureGate featureKey="enterprise_document_library">
                    <EnterpriseDocumentLibrary />
                  </FeatureGate>
                }
              />
              <Route
                path="documents/templates"
                element={
                  <FeatureGate featureKey="legal_document_authoring">
                    <EnterpriseDocumentLibrary />
                  </FeatureGate>
                }
              />
              <Route
                path="documents/create"
                element={
                  <FeatureGate featureKey="legal_document_authoring">
                    <EnterpriseDocumentLibrary />
                  </FeatureGate>
                }
              />
              <Route
                path="documents/:id/preview"
                element={
                  <FeatureGate featureKey="legal_document_authoring">
                    <EnterpriseDocumentLibrary />
                  </FeatureGate>
                }
              />
              <Route
                path="policies"
                element={
                  <FeatureGate featureKey="policy_sop_management">
                    <PolicyManagement />
                  </FeatureGate>
                }
              />
              <Route
                path="policies/templates"
                element={
                  <FeatureGate featureKey="policy_sop_management">
                    <PolicyManagement />
                  </FeatureGate>
                }
              />
              <Route
                path="policies/:policyId/preview"
                element={
                  <FeatureGate featureKey="policy_sop_management">
                    <PolicyManagement />
                  </FeatureGate>
                }
              />
              <Route
                path="teacher-approvals"
                element={
                  <FeatureGate featureKey="teacher_onboarding_nda">
                    <TeacherManagement initialTab="approvals" />
                  </FeatureGate>
                }
              />
              <Route
                path="materials"
                element={
                  <FeatureGate featureKey="course_materials_drm">
                    <CourseMaterialManagement mode="admin" />
                  </FeatureGate>
                }
              />
              <Route
                path="invoice"
                element={
                  <FeatureGate featureKey="invoice_management">
                    <InvoiceManagement />
                  </FeatureGate>
                }
              />
              <Route
                path="payment"
                element={
                  <FeatureGate featureKey="payment_management">
                    <PaymentManagement />
                  </FeatureGate>
                }
              />
              <Route path="gdpr" element={<GDPRDeletionManagement />} />
              <Route path="audit-trail" element={<AuditTrailManagement />} />
              <Route path="reports" element={<ReportsManagement />} />
              <Route path="parent-student-binding" element={<ParentStudentBinding />} />
              <Route
                path="members"
                element={
                  <FeatureGate featureKey="member_management">
                    <MemberManagement />
                  </FeatureGate>
                }
              />
              <Route
                path="donations"
                element={
                  <FeatureGate featureKey="donation_receipt_management">
                    <DonationReceiptManagement />
                  </FeatureGate>
                }
              />
              <Route
                path="donations/issue"
                element={
                  <FeatureGate featureKey="donation_receipt_management">
                    <DonationReceiptManagement />
                  </FeatureGate>
                }
              />
              <Route
                path="donations/:receiptId/reissue"
                element={
                  <FeatureGate featureKey="donation_receipt_management">
                    <DonationReceiptManagement />
                  </FeatureGate>
                }
              />
              <Route
                path="donations/templates"
                element={
                  <FeatureGate featureKey="donation_receipt_management">
                    <DonationReceiptManagement />
                  </FeatureGate>
                }
              />
              <Route
                path="donations/templates/new"
                element={
                  <FeatureGate featureKey="donation_receipt_management">
                    <DonationReceiptManagement />
                  </FeatureGate>
                }
              />
              <Route
                path="donations/templates/:templateId/edit"
                element={
                  <FeatureGate featureKey="donation_receipt_management">
                    <DonationReceiptManagement />
                  </FeatureGate>
                }
              />
              <Route
                path="receipts"
                element={
                  <FeatureGate featureKey="donation_receipt_management">
                    <DonationReceiptManagement />
                  </FeatureGate>
                }
              />
              <Route
                path="finance"
                element={
                  <FeatureGate featureKey="financial_dashboard">
                    <FinancialDashboard />
                  </FeatureGate>
                }
              />
              <Route
                path="courses-overview"
                element={
                  <FeatureGate featureKey="enterprise_course_dashboard">
                    <EnterpriseCourseDashboard />
                  </FeatureGate>
                }
              />
              <Route
                path="course-executive"
                element={
                  <FeatureGate featureKey="enterprise_course_dashboard">
                    <EnterpriseCourseDashboard />
                  </FeatureGate>
                }
              />
            </Route>
            {/* Detail pages */}
            <Route path="/courses/:id" element={<CourseDetailPage />} />
            <Route path="/gurukuls/:slug" element={<GurukulDetailPage />} />
            {/* Certificate viewer - public route */}
            <Route path="/certificates/:certificateNumber" element={<CertificateViewer />} />
            {/* Catch all route - redirect to homepage */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>
      {/* Footer for non-dashboard pages */}
      {!isPortalShellRoute && !location.pathname.startsWith('/dashboard') && <Footer />}
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: 'rgba(255, 255, 255, 0.9)',
            backdropFilter: 'blur(10px)',
            border: '1px solid rgba(255, 255, 255, 0.2)',
          },
        }}
      />
      {/* Website Auth Modal - Rendered at app level to avoid positioning issues */}
      <WebsiteAuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        initialMode={authModalMode}
        redirectAfterAuth="/dashboard" // Redirect to dashboard after successful login
      />
      {/* Cookie Consent Banner - Show only on public website pages (not admin or dashboard) */}
      {!isAdminRoute && !isDashboardRoute && <CookieConsentBanner />}
      {/* Sticky WhatsApp Support Button - Show on public pages and student/parent/teacher portals */}
      {!isPortalShellRoute && <WhatsAppStickyButton />}
    </div>
  )
}
export default App
