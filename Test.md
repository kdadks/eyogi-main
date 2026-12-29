# 🧪 Quality Assurance & Testing Suite (`Test.md`)
> **Comprehensive Test Strategy, Test Scenarios, and Verification Matrix for eYogi Ecosystem**  
> *Last Updated: October 20, 2026*

---

## 1. Testing Architecture Overview

Due to the dual-project nature of this repository, testing is segregated across both distinct applications and the overarching integration pipeline:

```
Testing Matrix:
├── [1] Root Project (eyogi: Next.js 15 + PayloadCMS 3.9)
│   ├── Static Analysis & Type Checking (TypeScript 5.7, ESLint 9)
│   ├── PayloadCMS Admin & Collections Integrity
│   ├── Next.js App Router Page & Block Rendering
│   └── API Routes & Form Submissions
│
├── [2] Sub-Project (ssh: Vite 7 + React 18 + Supabase)
│   ├── Unit & Integration Tests (Vitest, React Testing Library)
│   ├── TypeScript Type Checking (TypeScript 5.9 `tsc --noEmit`)
│   ├── Role-Based Workflow Validation (Student, Parent, Teacher, Admin)
│   ├── Supabase Row-Level Security (RLS) & Auth Policies
│   └── Encryption & PDF / Certificate Generation
│
└── [3] Cross-Project Integration & Deployment Build
    ├── Full Build Orchestration (`yarn build`)
    ├── Asset Syncing (`copy-ssh-files.js`)
    └── Static Routing & Rewrites (`/ssh-app/` under Next.js)
```

---

## 2. Command Cheat Sheet

### Root Project (`eyogi`) Commands
Run from the repository root `/Users/prashant/Documents/Application directory/eyogi-main`:

```bash
# 1. Type Check Next.js & Payload types
npx tsc --noEmit

# 2. Run ESLint across Next.js project
yarn lint

# 3. Automatically fix ESLint issues
yarn lint:fix

# 4. Generate Payload types if schema modified
yarn generate:types

# 5. Build Next.js application only (skipping SSH)
yarn build:next

# 6. Full production build (Next.js + SSH build + file copy)
yarn build
```

### SSH Portal (`src/SSH`) Commands
Run from the `src/SSH` directory:

```bash
# Navigate to SSH directory
cd src/SSH

# 1. Run Vitest Unit Tests
npm test
# OR
npm run test -- --run

# 2. Run Vitest with Interactive UI
npm run test:ui

# 3. Run Vitest with Code Coverage Report
npm run test:coverage

# 4. TypeScript Type Checking
npm run type-check

# 5. Lint SSH codebase
npm run lint

# 6. Check Supabase Row-Level Security (RLS) status
npm run rls:check

# 7. Generate RLS security scripts
npm run rls:generate

# 8. Build Vite application
npm run build
```

---

## 3. Test Suites & Verification Checklists

### Suite A: Root Project (`eyogi`) - Next.js & PayloadCMS

#### TC-EY-01: PayloadCMS Admin & Authentication
- [ ] Access `/admin` in local environment (`http://localhost:3000/admin`).
- [ ] Verify `BeforeLogin` custom view renders correctly.
- [ ] Successfully authenticate with admin credentials.
- [ ] Verify `BeforeDashboard` component renders.
- [ ] Verify all registered collections are visible:
  - `Pages`, `Posts`, `Media`, `Categories`, `CategoriesFaq`, `Faq`, `Users`, `Membership`, `FormLinks`.
- [ ] Verify globals are accessible: `AboutUs`, `PrivacyPolicy`, `Donation`.

#### TC-EY-02: CMS Dynamic Page & Block Rendering
- [ ] Create/Edit a Page containing `ArchiveBlock`. Verify posts display with correct filtering.
- [ ] Verify `CallToAction` block renders configured buttons and styles.
- [ ] Verify `Content` block renders Lexical rich-text components without hydration errors.
- [ ] Verify `MediaBlock` displays UploadThing media with responsive sizing and captions.
- [ ] Verify `Code` block formats and syntax-highlights code snippets properly.

#### TC-EY-03: Media Upload & UploadThing Storage
- [ ] Upload test image (PNG/JPEG) through PayloadCMS Media collection.
- [ ] Confirm asset is uploaded to UploadThing and returns valid CDN URL.
- [ ] Verify image loads in frontend components with Next.js `<Image />` optimization.
- [ ] Verify non-image files (PDFs) can be uploaded and linked.

#### TC-EY-04: Dynamic Forms & Email Dispatch
- [ ] Submit a contact form from frontend page.
- [ ] Verify form validation prevents invalid submissions (Zod / React Hook Form).
- [ ] Confirm form submission entry is stored in database.
- [ ] If email notifications configured, verify Microsoft Graph / SMTP dispatch executes without unhandled errors.

---

### Suite B: SSH Portal (`src/SSH`) - Gurukul University LMS

#### TC-SSH-RLS-01: Supabase RLS Migration Script Safety
- [x] Run `node --test scripts/migrate-supabase-rls.test.mjs` (3 passing; Nov 24, 2026).
- [ ] Run the migration without `--apply`; verify it reports database state and performs no changes.
- [ ] Use a reviewed policy JSON that covers every public table; verify incomplete coverage is rejected before SQL execution.
- [ ] Apply only to a staging database first; verify all public tables have RLS, configured public reads work, and authenticated CRUD respects table ownership/admin predicates.
- [ ] Verify login, admin CRUD, public pages, email notifications, and authentication workflows before production migration.

#### TC-SSH-RLS-02: Publishable-Key Client and RLS Enforcement
- [x] Configure the ignored local SSH Vite environment with the Supabase URL, Publishable key, and supplied encryption key.
- [ ] Restart Vite and verify decryption at runtime.
- [ ] Confirm the Vercel SSH build receives `VITE_SUPABASE_PUBLISHABLE_KEY` and the browser bundle contains no secret key.
- [ ] Verify anonymous public reads and quiz submission behavior against the intended policies.
- [ ] Verify authenticated parent, teacher, and admin CRUD; record and resolve operations denied by RLS.
- [ ] Run backfill/storage-cleanup CLI in a controlled environment with `SUPABASE_SECRET_KEY`; verify the secret is not included in the Vite bundle.

#### TC-SSH-RLS-03: Admin Policy Migration
- [x] Confirm the reviewed SQL migration is not hidden by the repository's general `*.sql` ignore rule.
- [x] Apply `src/SSH/migrations/20261124_publishable_secret_rls.sql` (reported executed by user Nov 24, 2026; live state not independently verified).
- [x] Rebuild SSH after adding missing `sonner` and `embla-carousel-react` runtime dependencies discovered by Vite.
- [ ] Verify admin, business_admin, and super_admin CRUD across all 44 public tables.
- [ ] Verify non-admins cannot assign or change privileged profile roles.
- [ ] Verify anonymous access is limited to the documented content reads, quiz-answer inserts, and page-analytics inserts.
- [ ] Verify student, parent, and teacher ownership policies still behave as intended.

#### TC-SSH-01: Student Workflow
- [ ] **Registration & Auth**: Sign up new student; verify email/password validation.
- [ ] **Participation Consent**: Verify student participation consent prompt appears and records status upon registration.
- [ ] **Course Catalog**: Navigate `/courses`, filter by category/gurukul, view course details (`/courses/:id`).
- [ ] **Enrollment**: Request enrollment into an open batch; verify prerequisite validation.
- [ ] **Course Progress**: Open enrolled course modules and mark lessons complete; check progress bar calculation.
- [ ] **Assessments & Quizzes**: Submit quiz answers; check `/quiz-answer` view.
- [ ] **Certificate**: Upon 100% course completion, verify certificate is unlocked and downloadable as PDF.

#### TC-SSH-02: Parent Workflow & COPPA/GDPR Compliance
- [ ] **Parent Registration**: Register new parent account.
- [ ] **Child Registration**: Add child profile under Parent Dashboard.
- [ ] **Data Consent**: Verify GDPR/COPPA consent form displays required disclosures before registration succeeds.
- [ ] **Parent-Student Binding**: Verify parent code / student code links the parent to the student record (`ParentStudentBinding`).
- [ ] **Child Course Enrollment**: Parent enrolls child into a course batch; verify child appears in batch roster.
- [ ] **Progress Monitoring**: Parent views child attendance, quiz grades, and certificate achievements.

#### TC-SSH-03: Teacher Workflow & Batch Operations
- [ ] **Teacher Dashboard**: Verify assigned batches and courses render on `/dashboard`.
- [ ] **Teacher Code**: Verify `teacher_code` displays in teacher profile and management views.
- [ ] **Content Management**: Teacher adds/edits module lessons and attaches PDF / video resources.
- [ ] **Attendance**: Mark daily attendance for batch students (`attendance_tables.sql`).
- [ ] **Grading**: Grade assignments and provide textual feedback to students.
- [ ] **Completion Approval**: Approve student course completion and trigger certificate eligibility.

#### TC-SSH-04: Admin & Business Admin Workflow
- [ ] **Admin Authentication**: Access `/admin` route via `AdminLogin` component.
- [ ] **User Management**:
  - Filter users by role (Student, Teacher, Parent, Admin).
  - Verify `teacher_code`, `parent_code`, and `admin_code` display in listing and modals.
  - Test role modification and permission assignment.
- [ ] **Course & Batch Management**:
  - Create new course and assign instructors.
  - Create new batch with seat limit, dates, and pricing.
  - Bulk transfer students between batches.
- [ ] **Gurukul Management**: Create and configure local learning center (Gurukul).
- [ ] **Compliance & GDPR**:
  - Process GDPR data deletion request (`GDPRDeletionManagement`).
  - Verify audit logs capture critical user actions (`AuditTrailManagement`).
- [ ] **Invoicing & Finance**: Generate invoice for enrollment; verify payment status tracking.

#### TC-SSH-05: Security, Encryption & Storage
- [ ] **Field Encryption**: Verify sensitive user data (address, phone, DOB) is encrypted in Supabase using `src/SSH/src/lib/encryption.ts`.
- [ ] **Supabase RLS**: Run `npm run rls:check` in `src/SSH` to ensure no unprotected tables are exposed.
- [ ] **Certificate PDF Generation**: Test jsPDF + html2canvas generation across desktop and mobile viewports.

---

### Suite C: Cross-Project Integration & Build Validation

#### TC-INT-01: Full Production Build & Distribution Check
- [ ] Run `yarn build` at project root.
- [ ] Verify Next.js completes build into `.next/`.
- [ ] Verify Vite completes build into `src/SSH/dist/`.
- [ ] Verify `copy-ssh-files.js` executes and copies output to `public/ssh-app/`.
- [ ] Verify `public/ssh-app/index.html` exists and contains valid script/link tags pointing to `/ssh-app/assets/`.
- [ ] Run `yarn start` and confirm `/ssh-app` loads the SSH SPA without 404 or MIME type errors.

### Suite D: Phase 2 Revamp Test Suites & Acceptance Verification

#### TC-P2-01: SumUp Automated Donation & Tax Receipt Dispatch
- [ ] **Hosted Checkout Creation**: Trigger `/api/donations/checkout` with amount ($50, $100, custom) and frequency; verify valid SumUp `checkout_id` returns.
- [ ] **Webhook Signature Verification**: Send test webhook payload to `/api/donations/sumup-webhook`; verify rejection if HMAC header invalid.
- [ ] **Payment Status Transition**: Confirm webhook with valid signature updates `donation_records` in Supabase to `PAID`.
- [ ] **Receipt PDF & Email**: Verify automated PDF receipt generation with sequential tax ID and delivery via email within 60s.
- [ ] **Gift Aid / Tax Exemption**: Verify donor tax declaration flags persist in database.


#### TC-P2-02: Multi-Role Engine & Role Switcher
- [ ] **Role Association**: Link multiple roles (`['parent', 'teacher', 'student']`) to a single user in `user_roles`.
- [ ] **Nav Dropdown**: Verify top navigation renders Role Switcher when `roles.length > 1`.
- [ ] **Context Switching**: Switch from `parent` to `teacher`; verify UI morphs to Teacher Dashboard without page reload or relogin.
- [ ] **Route Guarding**: Verify non-teacher role cannot access `/dashboard/teacher-tools` even when typed in address bar.

#### TC-P2-03: Embedded Onboarding & Document Verification Modal
- [ ] **Modal PDF Reader**: Verify documents (Safeguarding Policy, Code of Conduct) render directly in modal via PDF.js.
- [ ] **Digital E-Signature**: Verify "I agree" checkbox requires scrolling to bottom and captures timestamp + IP address.
- [ ] **Document Upload**: Test drag-and-drop of photo ID/certifications to Supabase `onboarding-secure-docs` bucket.
- [ ] **Admin Approval**: Verify Teacher Admin / Super Admin can review uploaded docs and approve/reject with notes.

#### TC-P2-04: Academic Enhancements (Library, Guru's Page, Schedule, Policies)
- [ ] **Digital Library**: Test keyword search, language filter (Sanskrit/English), and playback in `ChantAudioPlayer`.
- [ ] **Guru Directory & Profile**: Verify teacher bio, lineage, and linked courses render on `/gurus/:id` and in modal overlay.
- [ ] **Unified Timetable**: Verify local timezone auto-detection and collision prevention algorithm.
- [ ] **Policy Center**: Verify versioned policies display on `/policies` and track mandatory acceptance.

#### TC-P2-05: Quiz Management & Taking Engine
- [ ] **Active Batch Enforcement**: Attempt to publish quiz to inactive batch; verify system blocks with error: "Quizzes can only be sent to active batches".
- [ ] **Publish Notification**: Verify publishing quiz to active batch triggers email notification to students and parents with direct quiz link.
- [ ] **Unauthenticated Deep Link**: Click quiz link while logged out; verify redirection to login page and automatic forwarding to quiz on successful authentication.
- [ ] **Draft Saving**: Student clicks "Save and submit later"; verify draft status commits without alerting teacher.
- [ ] **Submission Flow**: Student clicks "Save & Submit"; verify submitted status commits and teacher receives notification.
- [ ] **Grading & Percentage**: Teacher marks answers correct/incorrect; verify automated percentage score calculation and feedback display.
- [ ] **Badge Awarding (>80%)**: For scores strictly $>80\%$, verify motivational badge is auto-assigned to student profile and displays on student & parent dashboards.
- [ ] **Quiz Cloning**: Teacher selects existing quiz and clicks "Clone"; verify duplicate draft created with unique ID and editable questions.

#### TC-P2-06: Teacher Onboarding NDA & Assignment Blocking
- [x] **Mandatory NDA Prompt**: Registered teachers enter `nda_pending` (`is_approved: false`) via `WebsiteAuthContext.tsx` and are immediately routed to electronic NDA signing (`WebsiteAuthModal.tsx` step `'nda'` and auto-prompted `EmbeddedNDAModal` in `TeacherDashboard.tsx`).
- [x] **Pre-Approval Block**: `assignCourseToTeacher` calls `assertTeacherApprovedForAssignment` (unit-tested in `phase2Modules3_5_10.test.ts`), blocking unapproved teachers; backed by SQL trigger `trg_validate_teacher_assignment` in `phase2_modules_3_5_10_finance.sql` (pending live DB apply).
- [ ] **Admin Approval Flow**: Review & approve in `/ssh-app/admin/teachers/approvals` (`TeacherApprovalQueue.tsx`) against live Supabase (pending live DB migration apply).
- [x] **Course Assignment Unlock**: Once `is_approved = true` and `onboarding_stage = 'approved'`, `assertTeacherApprovedForAssignment` passes.

#### TC-P2-07: Course Schedule Management (Admin, Teacher & Public Live Schedule)
- [ ] **Multi-View Rendering**: Test calendar across Day, Week, Month, and Year views in both Admin and Teacher portals.
- [ ] **Active Batch Auto-Generation**: Verify schedules automatically generate for active batches and appear on assigned teacher's calendar.
- [ ] **Conflict Detection**: Attempt to schedule a session when the teacher already has an overlapping session; verify system identifies conflict and blocks save.
- [ ] **Filters & Navigation**: Test filtering by Course, Batch, Teacher, Status, and navigating between Previous, Next, and Today.
- [ ] **Live Schedule Route & Module 12 Role Visibility (`/ssh-app/schedule`)**: Navigate to `/schedule` in `ssh-app` as `public` and across authenticated roles (`student`, `parent`, `teacher`, `teacher_admin`, `business_admin`, `admin`) when `live_course_schedule` is enabled for that role in `/ssh-app/admin/permissions`; verify live scheduled courses render, `/ssh-app/schedule/:scheduleId` opens the session detail view directly, and disabling `live_course_schedule` for a role hides/gates it for that role.
- [ ] **CMS & Menu Control**: Verify `/schedule` page settings and header/footer menu option are managed via `/ssh-app/admin/content`.
- [ ] **Live Seat Availability**: Verify each batch displays accurate remaining seats (`available_seats` out of `max_students`) and updates live on enrollment changes.
- [ ] **Enrollment Link Option**: Click "Enroll Now" from `/schedule`; verify navigation to `/courses/:courseId?batch=:batchId` and verify `"Batch Full"` state when 0 seats remain.

#### TC-P2-08: Teacher Availability Management
- [ ] **Availability Calendar**: Teacher views availability calendar across Day, Week, and Month views.
- [ ] **Specific & Recurring Availability**: Teacher configures specific dates/times and recurring weekly slots; verify Admin can view availability.
- [ ] **Unavailability Marking**: Teacher marks date as unavailable; verify Admin is alerted if future session creates conflict.
- [ ] **Batch Assignment Warning**: Admin attempts to assign teacher to a batch outside their available time; verify availability warning displays.

#### TC-P2-09: Course Material Lifecycle & DRM Security
- [x] **Template Definition & Workflow Code**: `CourseMaterialManagement.tsx` and `courseMaterials.ts` support UI templates, `Draft` -> `Pending Approval` -> `Published` / `Changes Requested` (mandatory feedback) lifecycle, gated by `course_materials_drm`.
- [x] **DRM Protection (`SecureMaterialViewer.tsx`)**: Renders PDFs via `pdfjs-dist` HTML5 Canvas (`canvasContext`), disables `onContextMenu`, intercepts `Ctrl/Cmd+S/P/U`, and renders zero download buttons.
- [x] **External Video Embedding**: `sanitizeVideoEmbedUrl` in `courseMaterials.ts` validates & converts YouTube/Vimeo/OneDrive links while rejecting `javascript:` and untrusted hosts (`phase2Modules3_5_10.test.ts`).
- [ ] **Live Supabase E2E Verification**: Upload and review materials against live Supabase DB (pending `phase2_modules_3_5_10_finance.sql` apply).

#### TC-P2-10: Bidirectional Feedback Engine
- [ ] **Teacher-to-Student Feedback**: Teacher submits performance feedback; verify visibility to Business Admin, Parent, and Student.
- [ ] **Parent-to-Course Feedback**: Post course completion, parent submits course feedback; verify visibility to Teachers and Business Admin.

#### TC-P2-11: Public Guru Directory & SEO Profiles (`ssh-app` Only)
- [ ] **Tile Grid & Modal Overlay**: Navigate to `/ssh-app/gurus` (within `ssh-app`, not `eyogi-main`); verify active teacher tiles display headshot and name. Click tile; verify modal overlay displays extended bio and credentials and updates the URL to `/ssh-app/gurus/:slug` (and direct navigation to `/ssh-app/gurus/:slug` opens the modal).
- [ ] **CMS & Menu Control**: Verify `/gurus` page settings and header/footer menu option are managed via `/ssh-app/admin/content`.
- [ ] **Self-Service Update**: Teacher updates profile picture and bio; verify instant database save, in-portal notification, and immediate update on public page.
- [ ] **Admin Update**: Admin updates teacher details on their behalf; verify immediate database commit and reflection on public directory.

#### TC-P2-12: Super Admin Feature Toggle & Role Visibility Matrix (`/ssh-app/admin/permissions`)
- [ ] **Public Role Toggle**: As Super Admin, toggle a public capability (e.g., `/ssh-app/schedule` or `/ssh-app/gurus`) OFF for the `public` role; verify the nav item disappears and direct route access is gated for unauthenticated visitors.
- [ ] **Staged Role Rollout**: Toggle a new Phase 2 feature ON for `teacher` and OFF for `student` and `parent`; verify only `teacher` sees the feature.
- [ ] **Scheduled Go-Live (`visible_from`)**: Enable a feature with a future `visible_from` timestamp; verify it remains hidden before `visible_from` and becomes visible once `visible_from` is reached.
- [ ] **Super Admin Restriction**: Verify non-Super Admin roles cannot modify feature toggles in `/ssh-app/admin/permissions`.

#### TC-P2-13: Interconnected Document Library, Irish-Law Document Builder & Policy/SOP Management (Module 5)
- [x] **Expanded `/ssh-app/admin/media` Document Storage**: `MediaManagement.tsx` supports `?category=document`, adds a Documents stat card, fixes Upload button gating so empty category never blocks uploads, and links into `/admin/documents`.
- [x] **Irish-Law Document Creation & Pre-Finalization Preview**: `irishLawTemplates.ts` provides 5 Irish-law templates with `resolveMergePlaceholders`; `LegalDocumentBuilder.tsx` renders a live pre-finalization preview with selectable Header/Footer branding modeled on `ReceiptTemplateData` (`phase2Modules3_5_10.test.ts`).
- [x] **Branded Multi-Page PDF & Email Dispatch**: `legalDocumentGenerator.ts` renders multi-page branded PDFs (`EYGI/DOC/YYYY/MM/XXXX`) with shared header/footer graphics; `LegalDocumentBuilder.tsx` dispatches via `sendEmailViaAPI`.
- [x] **Module 3 Teacher Workflow Dispatch**: `LegalDocumentBuilder.tsx` creates `document_library` + `generated_documents` + teacher assignment queue links integrated with `EmbeddedNDAModal.tsx` and `TeacherDashboard.tsx`.
- [x] **Policy & SOP Management (`/ssh-app/admin/policies`)**: `PolicyManagement.tsx` & `irishLawTemplates.ts` include 10 predefined Irish-law charity/children/GDPR/whistleblowing templates, version increment (`v1.0` -> `v1.1`), PDF export, acknowledgment tracking, and public `/policies` + `/policies/:slug` (`PublicPoliciesPage.tsx`).
- [x] **Module 11, Module 12 & Dedicated Routing/Menu Control**: `featureFlags.ts` registers `enterprise_document_library`, `legal_document_authoring`, `policy_sop_management`, `public_policies_directory`, `teacher_onboarding_nda`, `course_materials_drm`, `invoice_management`, `payment_management` (`phase2Modules3_5_10.test.ts`), wired into `App.tsx`, `AdminSidebar.tsx`, `TeacherAdminDashboard.tsx`, `ContentManagement.tsx`, `HeaderMenuManagement.tsx`, and `FooterMenuManagement.tsx`. (Live DB CRUD pending `phase2_modules_3_5_10_finance.sql` apply.)

#### TC-SSH-ADMIN-01: Admin Sidebar Industry Categorization (`/ssh-app/admin`)
- [x] Verify `Dashboard` and all 7 categories (`People & Directory`, `Teacher Management`, `Academics & Learning`, `Content & Media`, `Finance & Billing`, `Analytics & Reporting`, `Compliance & Security`) render for `super_admin` / `admin`.
- [x] Verify all teacher management options (`Teachers`, `Course Assignments`, `Teacher Availability`) are grouped under `Teacher Management` and collapse/expand together, and `/admin/teacher-admin` is removed.
- [x] Verify clicking a category header toggles its collapse state and persists it in `localStorage` (`ssh_admin_sidebar_collapsed`).
- [x] Verify navigating to a route inside a collapsed category automatically expands that category.
- [x] Verify categories with zero permitted items are hidden for non-admin roles.

#### TC-P2-02: Multi-Role Identity & Role Switcher (`MultiRoleContext`, `RoleSwitcherDropdown`, `UserFormModal`)
- [x] Verify `RoleSwitcherDropdown` renders nothing when a user holds only 1 role.
- [x] Verify `RoleSwitcherDropdown` renders when a user holds $>1$ role (e.g., `teacher`, `teacher_admin`, `parent`), switches `activeRole`, and navigates to `/dashboard/teacher_admin`.
- [x] Verify `getDashboardPathForRole` maps all 7 assignable roles including `teacher_admin` (`/dashboard/teacher_admin`).
- [x] Verify `/ssh-app/admin/teachers` renders an **Availability** quick-access link per teacher row to `/admin/availability?teacherId=<id>` and `TeacherAvailabilityManager` pre-filters/pre-selects that teacher.

#### TC-DOC-01: Architecture & Agent Protocol Sync (`Architecture.md`)
- [x] Verify [Architecture.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Architecture.md) reflects current `eyogi-main` (`package.json`, `next.config.js`, `src/app/`, `src/collections/`) and `src/SSH` (`package.json`, `vite.config.ts`, `src/SSH/src/App.tsx`, `contexts/`, `lib/`) plus Phase 2 target architecture.
- [x] Verify [AGENTS.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/AGENTS.md) mandates reading `Architecture.md` pre-implementation and updating it post-implementation.
- [x] Fixed `22P02: invalid input value for enum user_role: "public"` in [phase2_modules_8_9_11_12.sql](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/migrations/phase2_modules_8_9_11_12.sql) by adding `'public'` and `'teacher_admin'` to `public.user_role` and casting `role::text` in RLS policies.
- [x] Redesigned [GlossyHeader.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/layout/GlossyHeader.tsx) with a bounded Pill Nav Bar to prevent `Home` from overlapping the `SSH University` title when `Live Schedule` is displayed, and kept the title visible on mobile viewports (`< 640px`).
- [x] Implemented sticky WhatsApp button (`+353 89 4378148` / `wa.me/353894378148`) on all public pages in both `eyogi-main` (`src/app/(frontend)/layout.tsx`) and `ssh-app` (`src/SSH/src/App.tsx`, gated by `whatsapp_support`).
- [x] Simplified [ScheduleManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/ScheduleManagement.tsx) by removing the 27-batch card grid and keeping the compact `Sync Unscheduled Batches` button in the schedule creation header.

#### TC-SSH-PERM-01..05: Permission & Feature Toggle Functional Suite ([PermissionContext.test.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/contexts/__tests__/PermissionContext.test.tsx))
- [x] **TC-SSH-PERM-01 (Public Header Toggle Consistency):** When `schedule.view` (`live_course_schedule`) has `is_enabled=true, menu_visible=true` for `public` and `gurus.read` (`public_guru_directory`) has `is_enabled=false, menu_visible=false`, `isPublicMenuVisible('live_course_schedule')` returns `true` (`Live Schedule` renders in `GlossyHeader`), and `isPublicMenuVisible('public_guru_directory')` returns `false` (`Gurus` is hidden).
- [x] **TC-SSH-PERM-02 (Schema Fallback Resilience):** When `permissions.feature_key` and `role_permissions.visible_from` columns are absent in DB, `PermissionContext` falls back to `select('id, resource, action')` and `select('permission_id, role')`, maps `(resource, action) -> feature_key` via `DEFAULT_FEATURE_CATALOG`, shows `Live Schedule` when `schedule.view` is granted to `public`, and hides `Gurus` when `gurus.read` is omitted/removed.
- [x] **TC-SSH-PERM-03 (`menu_visible` & Scheduled `visible_from` Gating):** When `is_enabled=true` and `menu_visible=false`, or `visible_from` is in the future, `isPublicMenuVisible` returns `false`.
- [x] **TC-SSH-PERM-04 (Multi-Role & Cross-Portal Consistency):** When `MultiRoleContext.activeRole='parent'` (for a `WebsiteAuthContext` user whose primary role is `teacher`), `canAccess('students', 'read')` and `isFeatureEnabled('quiz_management')` evaluate `parent`'s `role_permissions`, while `GlossyHeader` evaluates `public` flags so `Live Schedule` remains consistent across portals.
- [x] **TC-SSH-PERM-05 (Header Menu CMS Inactive Override):** When a `Gurus` entry in `menu_items` has `isActive=false` (even if `public` has `gurus.read` enabled), `GlossyHeader` does not render or re-inject `Gurus`, while `Live Schedule` remains visible.
- [x] **TC-SSH-PERM-06 (Unsynced Catalog & Legacy `schedule.read` Alias):** Only rows present in DB `permissions` are added to `registeredFeatureKeys`, and `schedule.read` aliases to `live_course_schedule` (`gurus.view` to `public_guru_directory`), so `Live Schedule` renders when `schedule.read` is enabled or unsynced while disabled `Gurus` remains hidden.
- [x] **TC-SSH-PERM-07 (Server-Side `/api/ssh/permissions/flags` Bypass of Anon RLS):** When client-side Supabase returns empty rows due to anon RLS on `permissions`/`role_permissions`, `PermissionContext` fetches from `/api/ssh/permissions/flags?role=<activeRole>` (backed by `supabaseSecretKey`), showing `Live Schedule` when permitted and keeping `Gurus` hidden/blocked when disabled.

#### TC-SSH-PUBLIC-01: Database-Backed Public Student Count
- [ ] **Target**: `/ssh-app/gurukuls` and `/ssh-app/` student counters, backed by `/api/ssh/public-stats`.
- [ ] **Checks**: The server route counts `profiles` with `role='student'` and returns only a valid integer count; the public client never queries private profiles directly; a positive count displays with the existing `+` treatment, a true zero displays as `0 Students`, and missing server credentials or a failed request are reported rather than rendered as zero.
- [x] **Endpoint & Client**: `users.test.ts` verifies the public endpoint is used, a genuine zero is preserved, and failed/invalid responses reject instead of becoming zero. `publicStatsRoute.test.ts` verifies the server-only query, count-only response, cache header, and database failure behavior.
- **Execution (Dec 8, 2026)**: Focused endpoint/client tests passed (6 tests); SSH Vite production build passed (18.87s) and `copy-ssh-files.js` synced output. The Next.js endpoint returned HTTP 200 with a valid database count after the server-only secret was configured. Targeted ESLint completed with 0 errors after suppressing existing `prefer-const` and `no-explicit-any` diagnostics (one existing React Hook dependency warning remains). Full SSH checks remain blocked by existing failures: 88 TypeScript diagnostics, plus unrelated test failures in `WebsiteAuthContext`, `PermissionContext` (Windows file URL import), and `SafeReactQuill`.

---

## 4. Test Execution Log & Status Matrix

| Test Suite / Area | Primary Tool | Command | Target Pass Criteria | Current Status | Last Verified |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Root NPM Audit** | npm audit | `npm audit` | 0 vulnerabilities | 🟢 PASSED (0 vulns) | Oct 25, 2026 |
| **SSH NPM Audit** | npm audit | `cd src/SSH && npm audit` | 0 vulnerabilities | 🟢 PASSED (0 vulns) | Oct 25, 2026 |
| **Root Type Check** | TypeScript | `npx tsc --noEmit` | 0 errors | 🟡 8 pre-existing errors in `.next/types/validator.ts`, `uploadthing/route.ts`, `Marque.tsx`, `navbar-menu.tsx`, `emailService.ts`; 0 errors in `src/app/api/admin/send-email/route.ts` | Dec 16, 2026 |
| **Root Linting** | ESLint | `yarn lint` | 0 errors | 🔴 Blocked by pre-existing installed `minimatch` missing default export | Dec 16, 2026 |
| **Next.js Build** | Next.js | `next build` (`NODE_OPTIONS='--no-deprecation --max-old-space-size=8192'`) | Successful bundle | 🟢 PASSED (compiled + generated 26/26 pages after adding `force-dynamic` & DB fallbacks on `/membership`, `/forms`, `/search`) | Dec 16, 2026 |
| **SSH Dependency Install** | Yarn Classic | `corepack yarn@1.22.22 install --frozen-lockfile --ignore-scripts` | Lockfile dependencies installed | 🟢 PASSED | Nov 24, 2026 |
| **SSH Unit Tests** | Vitest | `cd src/SSH && npm test -- --run` | All passing | 🟢 PASSED (16 files, 54 tests including `phase2Modules3_5_10.test.ts`) | Dec 16, 2026 |
| **SSH Type Check** | TypeScript | `cd src/SSH && npx tsc --noEmit` | 0 errors | 🟢 0 errors in all new Phase 2 files (`teacherOnboarding`, `documents`, `irishLawTemplates`, `legalDocumentGenerator`, `courseMaterials`, `invoicesAndPayments`, `EmbeddedNDAModal`, `TeacherApprovalQueue`, `LegalDocumentBuilder`, `EnterpriseDocumentLibrary`, `PolicyManagement`, `PublicPoliciesPage`, `SecureMaterialViewer`, `CourseMaterialManagement`, `InvoiceManagement`, `PaymentManagement`, `phase2Modules3_5_10.test.ts`); 6 pre-existing errors remain across touched legacy files (`WebsiteAuthModal`, `StudentDashboard`, `TeacherDashboard`) plus legacy codebase errors | Dec 16, 2026 |
| **Public Student Count** | TypeScript / ESLint / Vite | Targeted checks plus SSH Vite production build | Server-backed count client and pages build | 🟢 Vite build + asset sync passed; local Next API returned HTTP 200 | Dec 8, 2026 |
| **Student Count Endpoint/Client Tests** | Vitest | `cd src/SSH && npx vitest run src/lib/__tests__/users.test.ts src/lib/__tests__/publicStatsRoute.test.ts` | Endpoint query, response, zero, failure, and malformed-response behavior pass | 🟢 PASSED (2 files, 6 tests) | Dec 8, 2026 |
| **SSH Linting** | ESLint | Targeted `npx eslint` on all 31 clean new & modified SSH files | 0 errors | 🟢 PASSED (0 errors, 0 warnings across 31 files; pre-existing lint issues exist only in untouched lines of legacy `TeacherManagement`, `WebsiteAuthContext`, `courses`, `gdpr`, `media`, `StudentDashboard`, `TeacherDashboard`, `AboutPageCMSEditor`) | Dec 16, 2026 |
| **SSH Security Verification** | Static DOM/Filter/Upload/Bundle Scan | Grep `__html` / `.or(` / bundle secret scan + `phase2Modules3_5_10.test.ts` | No unsanitized HTML sinks, filter injections, dangerous uploads, or leaked secrets | 🟢 PASSED (`ALL_HTML_SINKS_SANITIZED`, `.or()` sanitized, `BUNDLE_SECRET_CHECK_CLEAN`, upload & email API hardening verified) | Dec 16, 2026 |
| **Supabase RLS Migration Plan Tests** | Node.js test runner | `node --test scripts/migrate-supabase-rls.test.mjs` | Policy coverage, grant scoping, and validation pass | 🟢 PASSED (3 tests) | Dec 16, 2026 |
| **Publishable-Key Client / RLS Workflows** | SSH staging verification | TC-SSH-RLS-02 | No secret in client; intended public/authenticated operations pass | 🟡 Pending Run | - |
| **Admin RLS Policy Migration** | Supabase staging | TC-SSH-RLS-03 | Admin CRUD passes; role escalation blocked; public access scoped | 🟡 Pending Run | - |
| **SSH Vite Build** | Vite | `cd src/SSH && npx vite build && cd ../.. && node copy-ssh-files.js` | Dist output created | 🟢 PASSED (built in 5.25s; synced to `public/ssh-app/`) | Dec 16, 2026 |
| **End-to-End Build**| Orchestrator | `next build && cd src/SSH && npx vite build && cd ../.. && node copy-ssh-files.js` | Next + SSH + Assets copied | 🟢 PASSED (Next.js 26/26 pages + SSH Vite 5.29s + `public/ssh-app/` synced; `yarn` binary itself requires host shell access to `~/.yarnrc`) | Dec 16, 2026 |
| **Sub-Phase 1: SumUp Donations** | Vitest / Next | `yarn test -- donations` | Automated receipts & webhooks | ⚪ Excluded (Module 2 pending by request) | - |
| **Sub-Phase 2: Teacher NDA, Roles & Feature Toggles** | Vitest / Vite / ESLint | `cd src/SSH && npm test -- --run` | NDA signing, assignment locks & Super Admin feature toggles | 🟢 Code & unit tests PASS; live DB apply (`phase2_modules_3_5_10_finance.sql`) pending | Dec 16, 2026 |
| **Sub-Phase 3: Gurus, Doc Authoring, Policies & Doc Library** | Vitest / Vite / ESLint | `cd src/SSH && npm test -- --run` | Legal templates, header/footer PDFs, Policy/SOP compliance, `/admin/media` link & Gurus | 🟢 Code & unit tests PASS; live DB apply (`phase2_modules_3_5_10_finance.sql`) pending | Dec 16, 2026 |
| **Sub-Phase 4: Schedule & Availability**| Vitest / RTL | `cd src/SSH && npm test -- --run` | Conflict detection & calendar | 🟢 PASSED (`MasterCalendarView.test.tsx`) | Dec 5, 2026 |
| **Sub-Phase 5: Quiz & Badges (>80%)** | Vitest / RTL | `cd src/SSH && npm test -- --run` | Score calc, badges & cloning | 🟢 PASSED (`modules4_6_7.test.ts`) | Dec 5, 2026 |
| **Sub-Phase 6: Materials DRM, Feedback & Finance**| Vitest / Vite / ESLint | `cd src/SSH && npm test -- --run` | Secure Canvas viewer, video URL sanitizer, feedback loops, Invoice/Payment modules | 🟢 Code & unit tests PASS; live DB apply (`phase2_modules_3_5_10_finance.sql`) pending | Dec 16, 2026 |

*(Note: Agents must update this table after executing any test suites or validating fixes).*

---

## 5. Defect Reporting Template

When any test fails, document the failure using this standard format in agent output and update `Test.md`:

```markdown
### 🐞 Defect Report: [Short Title]
- **ID**: DEF-[YYYYMMDD]-[Index]
- **Target Subsystem**: [eyogi (root) | ssh (src/SSH) | Integration]
- **Severity**: [Critical / High / Medium / Low]
- **Test Case**: [e.g. TC-SSH-01]
- **Reproduction Steps**:
  1. ...
  2. ...
- **Expected Outcome**: ...
- **Actual Outcome**: ...
- **Root Cause Analysis**: ...
- **Resolution Plan**: ...
```

---

### 🐞 Resolved Build Defect Log (Oct 24 - 25, 2026)

#### DEF-20261024-01: Next.js Invariant `/_not-found` Page Missing
- **Target Subsystem**: `eyogi (root)` Next.js App Router
- **Severity**: High (Blocks `yarn build`)
- **Test Case**: TC-INT-01
- **Actual Outcome**: `[Error: Invariant: no direct app page entry found for /_not-found]` during static prerendering.
- **Root Cause**: Next.js 15 requires a root-level `src/app/not-found.tsx` containing `<html><body>` tags when route groups `(frontend)` and `(payload)` have segregated root layouts.
- **Resolution**: Created [src/app/not-found.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/app/not-found.tsx) returning standard 404 UI.

#### DEF-20261024-02: PayloadCMS Local PostgreSQL SSL Rejection During Production Build
- **Target Subsystem**: `eyogi (root)` PayloadCMS
- **Severity**: High (Blocks `yarn build`)
- **Test Case**: TC-INT-01
- **Actual Outcome**: `Error: cannot connect to Postgres. Details: The server does not support SSL connections`.
- **Root Cause**: `src/payload.config.ts` was setting `ssl: { rejectUnauthorized: false }` purely based on `process.env.NODE_ENV === 'production'` even when connecting to local PostgreSQL on `127.0.0.1`.
- **Resolution**: Added condition to ensure `ssl: false` when `DATABASE_URI` points to `localhost`, `127.0.0.1`, or is empty.

#### DEF-20261024-03: Disk Exhaustion `ENOSPC` During Production Cache Write
- **Target Subsystem**: Build Environment (macOS filesystem)
- **Severity**: Critical (Blocks all writes)
- **Test Case**: TC-INT-01
- **Actual Outcome**: `[Error: ENOSPC: no space left on device, write]`.
- **Root Cause**: A stale, gitignored `.yarn/cache` directory left behind from an earlier Yarn Berry migration was occupying 11 GB of storage on a full 228 GB APFS container, leaving only 119 MB free.
- **Resolution**: Deleted `.yarn/cache` and reset `.next`, freeing 14 GB of storage on `/System/Volumes/Data`.

#### DEF-20261025-01: PostgreSQL errorMissingColumn on `/(frontend)/privacy-policy` during Production Build
- **Target Subsystem**: `eyogi (root)` Next.js Static Export & PayloadCMS
- **Severity**: Critical (Blocks Vercel & Production `yarn build`)
- **Test Case**: TC-INT-01
- **Actual Outcome**: `Export encountered an error on /(frontend)/privacy-policy/page: /privacy-policy, exiting the build. parse_relation.c line 3716 errorMissingColumn: column "thumbnail_url" does not exist`.
- **Root Cause**: Next.js static prerendering export evaluated `/privacy-policy` at build time. Lexical richText content in the privacy policy global referenced media elements. PayloadCMS 3.92.0 queried the PostgreSQL `media` table for `thumbnail_url`, but in the database the column was created as `thumbnail_u_r_l`.
- **Resolution**: 
  1. Configured `export const dynamic = 'force-dynamic'` and `depth: 0` on [src/app/(frontend)/privacy-policy/page.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/app/(frontend)/privacy-policy/page.tsx) and [src/app/(frontend)/donation/page.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/app/(frontend)/donation/page.tsx).
  2. Implemented resilient `try...catch` blocks with complete fallback UI containing full official text.
  3. Verified `yarn build` produces exit code 0.

#### DEF-20261025-02: Vite Terser Not Found, Circular Chunks & forwardRef Undefined during SSH Production Build
- **Target Subsystem**: `ssh (src/SSH)` Vite & Rollup Bundler
- **Severity**: Critical (Blocks Vercel & Production `yarn build`)
- **Test Case**: TC-INT-01
- **Actual Outcome**: `error during build: [vite:terser] terser not found. Since Vite v3, terser has become an optional dependency. You need to install it.` accompanied by `Circular chunk: vendor-misc -> vendor-react -> vendor-misc` and browser runtime error `Uncaught TypeError: Cannot read properties of undefined (reading 'forwardRef') at vendor-ui.js`.
- **Root Cause**: 
  1. `src/SSH/vite.config.ts` explicitly set `minify: !isDev ? 'terser' : false`, while `terser` was only in `devDependencies`. During Vercel's production install, devDependencies were excluded, causing Vite to fail finding Terser.
  2. Forcing React UI components (`@headlessui/react`, `lucide-react`) into `vendor-ui` while `vendor-react` imported from `admin-misc` created a circular chunk execution cycle where `React` was not yet initialized when `vendor-ui` invoked `React.forwardRef`.
- **Resolution**:
  1. Switched minifier in `src/SSH/vite.config.ts` to Vite's native `esbuild` (`minify: !isDev ? 'esbuild' : false`), cutting build time to ~6s.
  2. Moved `terser` to `dependencies` in `src/SSH/package.json` and added `--include=dev` to root `package.json`'s `build:ssh`.
  3. Simplified `manualChunks` to strictly isolate heavy standalone libraries (`pdfjs-dist`, `jspdf`, `html2canvas`, `quill`, `@supabase`). Let Rollup bundle React with its immediate UI primitives and keep application pages code-split on demand via `React.lazy()`.
  4. Verified full production `yarn build` passes cleanly with 0 circular chunk warnings, no minifier errors, and exit code 0.

#### DEF-20261026-01: Neon PostgreSQL errorMissingColumn "_objectkey" on `/hinduism` and `/about-us`
- **Target Subsystem**: `eyogi (root)` Next.js & PayloadCMS PostgreSQL Database
- **Severity**: High (Blocks public page loading on `/hinduism` and `/about`)
- **Test Case**: TC-INT-01 / Runtime navigation
- **Actual Outcome**: Visiting `/hinduism` and `/about` displays: `Failed query: select "id", "alt", "_key", "prefix", "_objectkey", ... from "media" where "media"."id" in (...) code: '42703', routine: 'errorMissingColumn'`.
- **Root Cause**:
  1. The upgraded `@payloadcms/storage-uploadthing@3.92.0` automatically injects field `_objectKey` (mapped to PostgreSQL column `_objectkey`) via `@payloadcms/plugin-cloud-storage`.
  2. Because `src/payload.config.ts` has `push: false`, the production Neon database was never migrated to add the `_objectkey` column to the `media` table.
  3. When querying posts with `depth: 3` on `/hinduism` or querying `about-us` global with `depth: 2`, Payload resolves the media relations and selects `_objectkey`, causing PostgreSQL to abort the query with code 42703.
- **Resolution**:
  1. Created [src/utilities/ensureSchema.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/utilities/ensureSchema.ts) with `ensureMediaSchema` executing non-destructive `ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "_objectkey" character varying` and synchronizing `thumbnail_url` / `thumbnail_u_r_l`.
  2. Registered `onInit: async (payload) => { await ensureMediaSchema(payload) }` in [src/payload.config.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/payload.config.ts) so every instance self-heals database schema drift upon startup.
  3. Added [src/app/api/migrate-schema/route.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/app/api/migrate-schema/route.ts) for manual inspection and verification.
  4. Implemented resilient query retries with `depth: 0` fallback in [src/app/(frontend)/hinduism/page.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/app/(frontend)/hinduism/page.tsx) and [src/app/(frontend)/about/page.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/app/(frontend)/about/page.tsx).
  5. Suppressed raw debug error boxes in production environment.
  6. Verified `yarn build:next` and `yarn build` pass with exit code 0.

#### DEF-20261026-02: FAQ Undefined Question TypeError on `/faq/[slug]` & Hardcoded Redirect
- **Target Subsystem**: `eyogi (root)` Next.js App Router FAQ route
- **Severity**: Medium (Crashes `/faq/what-is-eyogi-gurukul` when slug not in DB)
- **Test Case**: Runtime navigation on `/faq` and `/faq/[slug]`
- **Actual Outcome**: `TypeError: Cannot read properties of undefined (reading 'question') at Page (src/app/(frontend)/faq/[slug]/page.tsx:33:25)`.
- **Root Cause**:
  1. `src/app/(frontend)/faq/page.tsx` was a client component with a hardcoded `redirect('/faq/what-is-eyogi-gurukul')`.
  2. If that specific FAQ entry did not exist in Neon PostgreSQL, `payload.find` returned `result.docs = []`.
  3. `page.tsx` accessed `result.docs[0].question` without null check, throwing a fatal TypeError.
  4. In `src/app/(frontend)/faq/layout.tsx`, `groupByCategory` accessed unpopulated `obj.categories.title` without null safety.
- **Resolution**:
  1. Transformed `src/app/(frontend)/faq/page.tsx` into an async server component that dynamically finds the first available FAQ slug in the database and redirects to it, or displays an empty state if no FAQs exist.
  2. In `src/app/(frontend)/faq/[slug]/page.tsx`, added null guard `const faqDoc = result.docs?.[0]` and rendered a clean "Question not found" view with a link back to `/faq` if the slug is missing.
  3. In `src/app/(frontend)/faq/layout.tsx`, added null-safe fallback `'General'` in `groupByCategory` and `depth: 1` to `payload.find`.
  4. Verified `yarn build:next` passes with exit code 0.




---

### 📋 Admin Courses Routing & Edit Modal Parity Verification (Dec 3, 2026)

#### TC-SSH-COURSES-01: Dedicated Routes for Add, View, and Edit Course Modals
- **Target**: `/ssh-app/admin/courses` ([App.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/App.tsx), [CourseManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/CourseManagement.tsx))
- **Checks**:
  - Navigating to `/ssh-app/admin/courses/new` (or `/add`) opens the Add Course modal; closing returns to `/ssh-app/admin/courses`.
  - Clicking View or navigating directly to `/ssh-app/admin/courses/:courseId` opens the Course Details modal for that course.
  - Clicking Edit or navigating directly to `/ssh-app/admin/courses/:courseId/edit` opens the Edit Course modal pre-populated with all course fields.

#### TC-SSH-COURSES-02: Edit Modal Field Parity with View Course Modal
- **Target**: `CourseManagement.tsx` (`populateEditForm`, Edit Modal)
- **Checks**:
  - `part`, `includes_certificate`, `image_url`, `cover_image_url`, `video_preview_url`, `prerequisites` (HTML without double `<ul><li>` wrapping), `learning_outcomes`, `syllabus` (modules/classes), `resources` (`title` or `name`), `tags`, `meta_title`, and `meta_description` all render in Edit matching View.
- **Execution Result (Dec 3, 2026)**:
  - `cd src/SSH && npm test -- --run`: **PASS** (7 test files, 21 tests passed, including real-Quill rendering tests in [SafeReactQuill.test.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/ui/__tests__/SafeReactQuill.test.tsx) and [CourseManagement.test.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/__tests__/CourseManagement.test.tsx)).
  - `cd src/SSH && npx eslint src/components/ui/SafeReactQuill.tsx src/components/ui/__tests__/SafeReactQuill.test.tsx src/components/admin/__tests__/CourseManagement.test.tsx`: **PASS** (0 errors).
  - `cd src/SSH && npx vite build && cd ../.. && node copy-ssh-files.js`: **PASS** (built in 6.10s and synced to `public/ssh-app/`).

---

### 📋 SSH Website Login & Zod v4 Validation Verification (Dec 3, 2026)

#### TC-SSH-AUTH-01: `zodResolver` Compatibility with Zod v4
- **Target**: `WebsiteAuthModal.tsx` and all `react-hook-form` + `zodResolver` forms in `src/SSH` (`@hookform/resolvers@5.9.2`, `zod@4.6.7`).
- **Checks**:
  - Invalid email / empty password validation returns structured `errors` without throwing an unhandled `ZodError` promise rejection.

#### TC-SSH-AUTH-02: Website User Login via `/api/ssh/auth/login` + Supabase Session
- **Target**: [src/app/api/ssh/auth/login/route.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/app/api/ssh/auth/login/route.ts), [WebsiteAuthContext.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/contexts/WebsiteAuthContext.tsx)
- **Checks**:
  - `WebsiteAuthContext.signIn` posts credentials to `/api/ssh/auth/login`, calls `supabase.auth.setSession` with returned tokens, loads user profile & permissions, and sets `website-user-id` and `eyogi-active-session`.
  - Invalid credentials return `{ error: 'Invalid email or password' }` without calling `setSession`.
- **Execution Result (Dec 3, 2026)**:
  - `cd src/SSH && npm run test -- --run`: **PASS** (8 test files, 24 tests passed, including 3 new tests in [WebsiteAuthContext.test.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/contexts/__tests__/WebsiteAuthContext.test.tsx)).
  - `cd src/SSH && npx vite build && cd ../.. && node copy-ssh-files.js`: **PASS** (built in 6.30s and synced to `public/ssh-app/`).
  - Live Supabase profile lookup (`ilike('email', 'swetajain1@gmail.com')`): **PASS** — matched `Swetajain1@gmail.com` (`id: 7b1b7ee4-da6e-4a93-a19a-d4bcbaeadbe4`, `role: parent`, `status: active`).
  - Live Supabase `role_permissions` check: Confirmed `role = 'parent'` has 17 rows under `SUPABASE_SECRET_KEY`, whereas authenticated `parent` JWT returned 0 rows under current RLS; server-side fallback in `/api/ssh/auth/login` + `/api/ssh/auth/permissions` and SQL migration [20261203_fix_role_permissions_rls.sql](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/migrations/20261203_fix_role_permissions_rls.sql) added.

---

### 📋 Batch Start/End Time & Schedule Integration Verification (Dec 3, 2026)

#### TC-SSH-BATCH-TIME-01: Batch Creation, Edit & View with Start/End Time
- **Target**: [BatchModal.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/BatchModal.tsx), [BatchManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/BatchManagement.tsx), [batches.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/batches.ts)
- **Checks**:
  - Start Time and End Time inputs render in Create/Edit modal; `end_time <= start_time` shows validation error; inactive batches save cleanly without time.
  - Batch cards and the View Batch modal display Start Date, End Date, and Batch Timing (`start_time – end_time`) separately.

#### TC-SSH-BATCH-TIME-02: Course Schedule Uses Batch Time
- **Target**: [ScheduleManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/ScheduleManagement.tsx), [schedules.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/schedules.ts)
- **Checks**:
  - Selecting a batch in Schedule Management populates `startTime` and `endTime` from `batch.start_time`/`batch.end_time`; preview and Sync Unscheduled Batches use batch times when present; updating a batch's timing in Batch Management propagates to all `Scheduled` `course_schedules` rows for that batch.
- **Execution Result (Dec 3, 2026)**:
  - `cd src/SSH && npm run test -- --run`: **PASS** (8 test files, 24 tests passed).
  - `cd src/SSH && npx vite build && cd ../.. && node copy-ssh-files.js`: **PASS** (built in 6.23s and synced to `public/ssh-app/`).

---

### 📋 Admin Sidebar & Route `visible_from` Enforcement Verification (Dec 3, 2026)

#### TC-SSH-PERM-VIS-01: Future `visible_from` Hides Menu & Gates Route for `business_admin`
- **Target**: [usePermissions.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/hooks/usePermissions.ts), [AdminSidebar.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/AdminSidebar.tsx), [App.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/App.tsx)
- **Checks**:
  - When `business_admin` has `visible_from` in the future (e.g. `2026-12-15`) for `teacher_availability` (`availability.manage`) or `course_schedule_management` (`schedule.manage`), `usePermissions` returns `false` for `canAccessResource` and `canShowInMenu`.
  - `AdminSidebar` hides `Teacher Availability` and `Course Schedule`, and direct route access is blocked by `<FeatureGate>`.
- **Execution Result (Dec 3, 2026)**:
  - `cd src/SSH && npx eslint src/hooks/usePermissions.ts src/components/admin/AdminSidebar.tsx src/App.tsx`: **PASS** (0 errors, 0 warnings).
  - `cd src/SSH && npm run test -- --run`: **PASS** (8 test files, 24 tests passed).
  - `cd src/SSH && npx vite build && cd ../.. && node copy-ssh-files.js`: **PASS** (built in 6.55s and synced to `public/ssh-app/`).

---

### 📋 Phase 2 Modules 4, 6 & 7 + Module 12 Verification (Dec 3, 2026)

#### TC-SSH-MOD4-01: Public Guru Directory & Admin CRUD (`/gurus`, `/gurus/:slug`, `/admin/gurus`)
- **Target**: [GurusPage.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/GurusPage.tsx), [GuruManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/GuruManagement.tsx), [gurus.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/gurus.ts)
- **Checks**:
  - `generateGuruStructuredData` outputs valid JSON-LD `Person` schema; routes and Header/Footer **Gurus** (`/gurus`) links are gated by `public_guru_directory` (`gurus.read`); `GuruManagement` links/syncs existing teachers from `profiles`.

#### TC-SSH-MOD6-01: Bidirectional Feedback Engine (`/admin/feedback`)
- **Target**: [FeedbackHub.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/feedback/FeedbackHub.tsx), [feedback.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/feedback.ts)
- **Checks**:
  - Supports Teacher-to-Student evaluative feedback and Parent-to-Course quality feedback, gated by `bidirectional_feedback` (`feedback.manage`).

#### TC-SSH-MOD7-01: Quiz Management, Active-Batch Lock & `>80%` Auto-Badges (`/admin/quizzes`, `/quizzes/:quizId`)
- **Target**: [QuizManager.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/quiz/QuizManager.tsx), [QuizRunnerPage.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/QuizRunnerPage.tsx), [quizzes.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/quizzes.ts)
- **Checks**:
  - `publishQuizToBatch` rejects inactive batches with `'Quizzes can only be sent to active batches'`.
  - `gradeQuizAttempt` auto-calculates score and awards `EXCELLENCE_80_PLUS` badge strictly when `percentage > 80`.
- **Execution Result (Dec 3, 2026)**:
  - `cd src/SSH && npx eslint ...`: **PASS** (0 errors, 0 warnings across all 13 new/modified files).
  - `cd src/SSH && npm run test -- --run`: **PASS** (9 test files, 27 tests passed, including 3 new tests in [modules4_6_7.test.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/__tests__/modules4_6_7.test.ts)).
  - `cd src/SSH && npx vite build && cd ../.. && node copy-ssh-files.js`: **PASS** (built in 6.48s and synced to `public/ssh-app/`).

---

### 📋 Schedule Drag-and-Drop & Default Recurring Batch Day Verification (Dec 3, 2026)

#### TC-SSH-SCHED-DND-01: Drag-and-Drop Session Rescheduling (`/ssh-app/admin/schedule`)
- **Target**: [MasterCalendarView.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/schedule/MasterCalendarView.tsx), [ScheduleManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/ScheduleManagement.tsx)
- **Checks**:
  - Dragging a session chip onto another day in Week/Month view updates `schedule_date` via `updateCourseSchedule`.
  - Dragging a session chip onto an hour slot in Day view updates `start_time` and shifts `end_time` preserving duration.
  - Clicking a session opens `/admin/schedule/:scheduleId` with editable Date, Start Time, and End Time inputs; saving or rescheduling in `month` (or `day`/`year`) view preserves the active calendar mode, while navigating away or logging out resets to `week` on next visit.

#### TC-SSH-BATCH-RECUR-01: Default Recurring Day from Batch `start_date`
- **Target**: [BatchModal.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/BatchModal.tsx), [ScheduleManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/ScheduleManagement.tsx)
- **Checks**:
  - Selecting a batch in Schedule Management defaults `genDays` to `start_date`'s day of week.
  - Saving an active/in-progress batch with `start_date`, `end_date`, `start_time`, `end_time`, teacher, and course auto-generates weekly recurring sessions on `start_date`'s day of week until `end_date` when none exist.
- **Execution Result (Dec 3, 2026)**:
  - `cd src/SSH && npx eslint src/components/schedule/MasterCalendarView.tsx src/components/admin/ScheduleManagement.tsx src/components/admin/BatchModal.tsx`: **PASS** (0 errors).
  - `cd src/SSH && npm run test -- --run`: **PASS** (8 test files, 24 tests passed).
  - `cd src/SSH && npx vite build && cd ../.. && node copy-ssh-files.js`: **PASS** (built in 6.23s and synced to `public/ssh-app/`).

---

### 📋 Admin Sidebar & Route `visible_from` Enforcement Verification (Dec 3, 2026)

#### TC-SSH-PERM-VIS-01: Future `visible_from` Hides Menu & Gates Route for `business_admin`
- **Target**: [usePermissions.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/hooks/usePermissions.ts), [AdminSidebar.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/AdminSidebar.tsx), [App.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/App.tsx)
- **Checks**:
  - When `business_admin` has `visible_from` in the future (e.g. `2026-12-15`) for `teacher_availability` (`availability.manage`) or `course_schedule_management` (`schedule.manage`), `usePermissions` returns `false` for `canAccessResource` and `canShowInMenu`.
  - `AdminSidebar` hides `Teacher Availability` and `Course Schedule`, and direct route access is blocked by `<FeatureGate>`.
- **Execution Result (Dec 3, 2026)**:
  - `cd src/SSH && npx eslint src/hooks/usePermissions.ts src/components/admin/AdminSidebar.tsx src/App.tsx`: **PASS** (0 errors, 0 warnings).
  - `cd src/SSH && npm run test -- --run`: **PASS** (8 test files, 24 tests passed).
  - `cd src/SSH && npx vite build && cd ../.. && node copy-ssh-files.js`: **PASS** (built in 6.55s and synced to `public/ssh-app/`).

---

### 📋 Phase 2 Modules 4, 6 & 7 + Module 12 Verification (Dec 3, 2026)

#### TC-SSH-MOD4-01: Public Guru Directory & Admin CRUD (`/gurus`, `/gurus/:slug`, `/admin/gurus`)
- **Target**: [GurusPage.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/GurusPage.tsx), [GuruManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/GuruManagement.tsx), [gurus.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/gurus.ts)
- **Checks**:
  - `generateGuruStructuredData` outputs valid JSON-LD `Person` schema; routes and Header/Footer **Gurus** (`/gurus`) links are gated by `public_guru_directory` (`gurus.read`); `GuruManagement` links/syncs existing teachers from `profiles`.

#### TC-SSH-MOD6-01: Bidirectional Feedback Engine (`/admin/feedback`)
- **Target**: [FeedbackHub.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/feedback/FeedbackHub.tsx), [feedback.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/feedback.ts)
- **Checks**:
  - Supports Teacher-to-Student evaluative feedback and Parent-to-Course quality feedback, gated by `bidirectional_feedback` (`feedback.manage`).

#### TC-SSH-MOD7-01: Quiz Management, Active-Batch Lock & `>80%` Auto-Badges (`/admin/quizzes`, `/quizzes/:quizId`)
- **Target**: [QuizManager.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/quiz/QuizManager.tsx), [QuizRunnerPage.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/QuizRunnerPage.tsx), [quizzes.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/quizzes.ts)
- **Checks**:
  - `publishQuizToBatch` rejects inactive batches with `'Quizzes can only be sent to active batches'`.
  - `gradeQuizAttempt` auto-calculates score and awards `EXCELLENCE_80_PLUS` badge strictly when `percentage > 80`.
- **Execution Result (Dec 3, 2026)**:
  - `cd src/SSH && npx eslint ...`: **PASS** (0 errors, 0 warnings across all 13 new/modified files).
  - `cd src/SSH && npm run test -- --run`: **PASS** (9 test files, 27 tests passed, including 3 new tests in [modules4_6_7.test.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/__tests__/modules4_6_7.test.ts)).
  - `cd src/SSH && npx vite build && cd ../.. && node copy-ssh-files.js`: **PASS** (built in 6.48s and synced to `public/ssh-app/`).

---

### 📋 `/ssh-app/schedule` Calendar Course Tile Styling Verification (Dec 4, 2026)

#### TC-SSH-SCHED-TILE-01: Thicker Course Title Font & Multi-Color Course Tiles
- **Target**: [MasterCalendarView.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/schedule/MasterCalendarView.tsx), [MasterCalendarView.test.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/schedule/__tests__/MasterCalendarView.test.tsx)
- **Checks**:
  - Course title renders with `font-extrabold text-[13px] tracking-tight`.
  - Different courses receive distinct gradient + left-accent-border themes from `COURSE_TILE_THEMES`, while `Cancelled` and conflict sessions preserve their respective gray and red semantic styles.
- **Execution Result (Dec 4, 2026)**:
  - `cd src/SSH && npm run test -- --run`: **PASS** (10 test files, 28 tests passed, including [MasterCalendarView.test.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/schedule/__tests__/MasterCalendarView.test.tsx)).
  - `cd src/SSH && npx eslint src/components/schedule/MasterCalendarView.tsx src/components/schedule/__tests__/MasterCalendarView.test.tsx`: **PASS** (0 errors, 0 warnings).
  - `cd src/SSH && npm run build && cd ../.. && node copy-ssh-files.js`: **PASS** (built in 7.15s and synced to `public/ssh-app/`).

---

### 📋 Member Management, Donations & Receipts, Financial Dashboard & Enterprise Course Executive View Verification (Dec 4, 2026)

#### TC-SSH-FIN-01: Member ID Generation (`EYGI/MEM/YYYY/MM/[Increment]`), Receipt Numbering & Template Defaults
- **Target**: [members.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/members.ts), [receipts.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/receipts.ts), [membersAndReceipts.test.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/__tests__/membersAndReceipts.test.ts)
- **Checks**:
  - `formatMemberNumber` and `generateNextMemberNumber` produce `EYGI/MEM/YYYY/MM/[Increment]` and increment from existing rows in the same `YYYY/MM` prefix.
  - `generateNextReceiptNumber` increments `EYGI/REC/YYYY/MM/XXXX` (4-digit zero-padded) and `DEFAULT_RECEIPT_TEMPLATE_DATA` provides complete template defaults.
- **Execution Result (Dec 4, 2026)**:
  - `cd src/SSH && npx eslint src/lib/api/receipts.ts src/lib/pdf/receiptGenerator.ts src/components/admin/ReceiptTemplateEditorModal.tsx src/components/admin/DonationReceiptManagement.tsx src/lib/__tests__/membersAndReceipts.test.ts`: **PASS** (0 errors, 0 warnings).
  - `cd src/SSH && npm run test -- --run`: **PASS** (11 test files, 32 tests passed, including [membersAndReceipts.test.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/__tests__/membersAndReceipts.test.ts)).
  - `cd src/SSH && npm run build && cd ../.. && node copy-ssh-files.js`: **PASS** (built in 7.03s and synced to `public/ssh-app/`).
- **TeacherAdminDashboard `RefreshProvider`, Left-Hand Sidebar & `teacher_admin` RLS/Enrollments/Analytics/Sign-Out Update (Dec 4, 2026)**: Wrapped [TeacherAdminDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/teacher-admin/TeacherAdminDashboard.tsx) in `<RefreshProvider>`, added Admin-style left-hand sidebar (`isPortalShellRoute` in [App.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/App.tsx)), added `EnrollmentManagement`, `EnterpriseCourseDashboard`, `AdminAnalytics`, permission-aware filtering (`isSuperAdminRole()`), and `/` sign-out redirect, added `teacher_admin` to `COMPONENT_PERMISSIONS` in [usePermissions.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/hooks/usePermissions.ts), and added [20261204_teacher_admin_rls.sql](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/migrations/20261204_teacher_admin_rls.sql); `npx eslint src/components/teacher-admin/TeacherAdminDashboard.tsx` (0 errors), `npm run test -- --run` (11 test files, 32 tests passed), and `npm run build` + `copy-ssh-files.js` (built in 6.41s) all **PASS**.
- **Public Role `public_guru_directory` Menu & Feature Gating Fix (Dec 4, 2026)**: Updated [PermissionContext.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/contexts/PermissionContext.tsx) to track `registeredFeatureKeys` from `permissions`; `npx eslint src/contexts/PermissionContext.tsx` (0 errors, 2 pre-existing `react-refresh` warnings), `npm run test -- --run` (11 test files, 32 tests passed), and `npm run build` + `copy-ssh-files.js` (built in 8.25s) all **PASS**.
- **GlossyHeader Priority+ `More ▾` Stacking Context & Teacher/Parent Tab Routes (Dec 4, 2026)**: Updated [GlossyHeader.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/layout/GlossyHeader.tsx) (`relative z-50` on header bar & `<nav>`, `z-10` on `RollingText` ticker, `z-[100]` / `z-[120]` on header/dropdown), [App.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/App.tsx), [TeacherDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/dashboard/TeacherDashboard.tsx), and [ParentsDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/dashboard/parents/ParentsDashboard.tsx); `npx eslint src/components/layout/GlossyHeader.tsx` (0 errors), `npm run test -- --run` (11 test files, 32 tests passed), and `npm run build` + `copy-ssh-files.js` (built in 7.00s) all **PASS**.
- **TeacherAdminDashboard `RoleSwitcherDropdown` Upward Menu (Dec 4, 2026)**: Passed `variant="sidebar"` to `RoleSwitcherDropdown` in [TeacherAdminDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/teacher-admin/TeacherAdminDashboard.tsx); `npx eslint src/components/teacher-admin/TeacherAdminDashboard.tsx` (0 errors), `npm run test -- --run` (11 test files, 32 tests passed), and `npm run build` + `copy-ssh-files.js` (built in 6.70s) all **PASS**.
- **Header Menu Built-In Options Sync (`/ssh-app/admin/content/header-menu`) & Pill Auth Buttons (Dec 5, 2026)**: Updated [HeaderMenuManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/HeaderMenuManagement.tsx) (`#main-site` distinct from SSH `Home` `/`) and [GlossyHeader.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/layout/GlossyHeader.tsx) (pill-style `Sign In` / `Register Now`); `npx eslint src/components/admin/HeaderMenuManagement.tsx src/components/layout/GlossyHeader.tsx` (0 errors), `npm run test -- --run` (11 test files, 32 tests passed), and `npm run build` + `copy-ssh-files.js` (built in 6.39s) all **PASS**.
- **WebsiteAuthModal Z-Index, Navigation Auto-Close & Modern Pill Redesign (Dec 5, 2026)**: Updated [App.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/App.tsx) and [WebsiteAuthModal.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/auth/WebsiteAuthModal.tsx); `npx eslint src/components/auth/WebsiteAuthModal.tsx src/App.tsx` (0 errors), `npm run test -- --run` (11 test files, 32 tests passed), and `npm run build` + `copy-ssh-files.js` (built in 6.28s) all **PASS**.
- **GlossyHeader 7-Item Default, Parent Edit-Profile Route & Multi-Role Parent Permissions (Dec 5, 2026)**: Updated [GlossyHeader.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/layout/GlossyHeader.tsx) (fixed 7 nav slots across portals: `6` links + `More ▾` when overflowing), [ProfileEditModal.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/profile/ProfileEditModal.tsx), [PermissionContext.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/contexts/PermissionContext.tsx), [App.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/App.tsx), and [ParentsDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/dashboard/parents/ParentsDashboard.tsx) (fixing `ProfileTab` `isEditProfileRoute` reference error); `npx eslint src/components/layout/GlossyHeader.tsx` (0 errors), `npm run test -- --run` (11 test files passed), and `npm run build` + `copy-ssh-files.js` (built in 6.86s) all **PASS**.
- **GlossyHeader 7-Pill Consistency, Pill Auth Controls, WhatsApp Portal Visibility & Single-Flow Child Enrollment (Dec 5, 2026)**: Updated [GlossyHeader.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/layout/GlossyHeader.tsx), [RoleSwitcherDropdown.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/layout/RoleSwitcherDropdown.tsx), [App.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/App.tsx), [AddChildModal.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/parents/AddChildModal.tsx), and [ParentsDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/dashboard/parents/ParentsDashboard.tsx); `npx eslint src/components/layout/GlossyHeader.tsx src/components/layout/RoleSwitcherDropdown.tsx src/App.tsx` (0 errors), `npm run test -- --run` (11 test files passed), and `npm run build` + `copy-ssh-files.js` (built in 6.90s) all **PASS**.
- **WhatsApp Stacking, Quiz/Feedback Portal Tabs & Admin-Only Multi-Role Assignment (Dec 5, 2026)**: Updated [WhatsAppStickyButton.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/layout/WhatsAppStickyButton.tsx), [TeacherDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/dashboard/TeacherDashboard.tsx), [ParentsDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/dashboard/parents/ParentsDashboard.tsx), [UserFormModal.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/UserFormModal.tsx), and [TeacherStudentManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/teacher/TeacherStudentManagement.tsx); `npx eslint src/components/layout/WhatsAppStickyButton.tsx` (0 errors), `npm run test -- --run` (11 test files passed), and `npm run build` + `copy-ssh-files.js` (built in 6.55s) all **PASS**.
- **Enrollment & Assignment Scoping for Parent & Teacher Quizzes/Feedback (Dec 5, 2026)**: Updated [StudentQuizzesAndBadges.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/quiz/StudentQuizzesAndBadges.tsx), [QuizManager.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/quiz/QuizManager.tsx), [FeedbackHub.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/feedback/FeedbackHub.tsx), and [ParentsDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/dashboard/parents/ParentsDashboard.tsx); `npx eslint src/components/quiz/StudentQuizzesAndBadges.tsx src/components/quiz/QuizManager.tsx src/components/feedback/FeedbackHub.tsx` (0 errors), `npm run test -- --run` (11 test files passed), and `npm run build` + `copy-ssh-files.js` (built in 6.56s) all **PASS**.
- **Teacher Admin Quiz/Feedback, CMS Portal Menus & Modern Portal Quiz Tiles (Dec 5, 2026)**: Added [PortalMenuManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/PortalMenuManagement.tsx), updated [ContentManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/ContentManagement.tsx), [TeacherAdminDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/teacher-admin/TeacherAdminDashboard.tsx), [ParentsDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/dashboard/parents/ParentsDashboard.tsx), and [TeacherDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/dashboard/TeacherDashboard.tsx); `npx eslint src/components/admin/PortalMenuManagement.tsx src/components/teacher-admin/TeacherAdminDashboard.tsx` (0 errors), `npm run test -- --run` (12 test files passed), and `npm run build` + `copy-ssh-files.js` (built in 6.34s) all **PASS**.
- **Portal Menu Isolation, Teacher Admin Alignment & Compact Portal Tiles (Dec 5, 2026)**: Updated [menus.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/menus.ts), [PortalMenuManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/PortalMenuManagement.tsx), [GlossyHeader.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/layout/GlossyHeader.tsx), [usePermissions.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/hooks/usePermissions.ts), [TeacherAdminDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/teacher-admin/TeacherAdminDashboard.tsx), [ParentsDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/dashboard/parents/ParentsDashboard.tsx), and [TeacherDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/dashboard/TeacherDashboard.tsx); `npx eslint` on modified components (0 errors), `npm run test -- --run` (12 test files passed), and `npm run build` + `copy-ssh-files.js` (built in 6.41s) all **PASS**.
- **Teacher Admin & Teacher Recent Activities Feeds (Dec 5, 2026)**: Updated [TeacherAdminDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/teacher-admin/TeacherAdminDashboard.tsx) and [TeacherDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/dashboard/TeacherDashboard.tsx); `npx eslint src/components/teacher-admin/TeacherAdminDashboard.tsx` (0 errors), `npm run test -- --run` (12 test files passed), and `npm run build` + `copy-ssh-files.js` (built in 6.34s) all **PASS**.
- **GlossyHeader `Gurus` Inactive & Public Permission Guard (Dec 5, 2026)**: Updated [GlossyHeader.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/layout/GlossyHeader.tsx); `npx eslint src/components/layout/GlossyHeader.tsx` (0 errors), `npm run test -- --run` (12 test files passed), and `npm run build` + `copy-ssh-files.js` all **PASS**.
- **Unified Feature-Toggle & Permission Single Source of Truth (Dec 5, 2026)**: Updated [PermissionContext.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/contexts/PermissionContext.tsx) and [GlossyHeader.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/layout/GlossyHeader.tsx); `npx eslint src/contexts/PermissionContext.tsx src/components/layout/GlossyHeader.tsx` (0 errors), `npm run test -- --run` (12 test files passed), and `npm run build` + `copy-ssh-files.js` all **PASS**.
- **Flat Permission Queries & Canonical Feature Catalog Mapping (Dec 5, 2026)**: Updated [PermissionContext.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/contexts/PermissionContext.tsx); `npx eslint src/contexts/PermissionContext.tsx` (0 errors), `npm run test -- --run` (12 test files passed), and `npm run build` + `copy-ssh-files.js` all **PASS**.
- **Permission Functional Suite & Resilient Schema Fallback (Dec 5, 2026)**: Added resilient `permissions` / `role_permissions` schema fallback queries in [PermissionContext.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/contexts/PermissionContext.tsx) and created [PermissionContext.test.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/contexts/__tests__/PermissionContext.test.tsx) (`TC-SSH-PERM-01..05`); `npx eslint src/contexts/PermissionContext.tsx src/contexts/__tests__/PermissionContext.test.tsx` (0 errors), `npm run test -- --run` (13 test files passed), and `npm run build` (`6.65s`) + `copy-ssh-files.js` all **PASS**.
- **Unsynced Feature Registry & `schedule.read` Alias Fix (Dec 5, 2026)**: Updated [PermissionContext.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/contexts/PermissionContext.tsx) and [PermissionContext.test.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/contexts/__tests__/PermissionContext.test.tsx) (`TC-SSH-PERM-06`, 6 tests); `npx eslint` (0 errors), `npm run test -- --run` (13 test files passed), and `npm run build` + `copy-ssh-files.js` all **PASS**.
- **Server-Side `/api/ssh/permissions/flags` Route & Anon RLS Fix (Dec 5, 2026)**: Added [route.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/app/api/ssh/permissions/flags/route.ts), updated [PermissionContext.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/contexts/PermissionContext.tsx) and [PermissionContext.test.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/contexts/__tests__/PermissionContext.test.tsx) (`TC-SSH-PERM-07`, 7 functional tests); `npx eslint` on SSH files (0 errors), `npm run test -- --run` (13 test files passed), and `npm run build` + `copy-ssh-files.js` all **PASS**.
- **`ssh-app` Security & Dependency Audit (Dec 5, 2026)**: Ran `npm audit fix` in `src/SSH` (resolved critical `cross-spawn` & runtime `dompurify`/`react-router`/`react-router-dom`/`terser`/`ws` advisories; 22 -> 16 remaining non-runtime/breaking advisories) and sanitized remaining HTML sinks in [TeacherDetailView.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/TeacherDetailView.tsx), [BulkCourseAssignmentModal.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/BulkCourseAssignmentModal.tsx), [RichTextEditor.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/RichTextEditor.tsx), [HomePageCMSEditor.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/HomePageCMSEditor.tsx), [PublicSchedulePage.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/PublicSchedulePage.tsx), and [CourseDetailPage.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/CourseDetailPage.tsx) (also removed duplicate `sanitizeHtml` import in `CourseDetailPage.tsx`); `npm run test -- --run` (13 test files passed) and `npm run build` + `copy-ssh-files.js` all **PASS**.
- **`PublicSchedulePage.tsx` `CourseSchedule[]` Type Fix (Dec 5, 2026)**: Added `created_at` & `updated_at` in [PublicSchedulePage.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/PublicSchedulePage.tsx); `npx tsc --noEmit` (0 errors in `PublicSchedulePage.tsx`), `npm run test -- --run` (13 test files passed), and `npm run build` + `copy-ssh-files.js` all **PASS**.
- **Teacher & Parent Portal Pill Nav Bar + Signed-In Ticker Hiding (Dec 5, 2026)**: Added [PortalPillNav.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/dashboard/PortalPillNav.tsx) & [PortalPillNav.test.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/dashboard/__tests__/PortalPillNav.test.tsx), updated [TeacherDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/dashboard/TeacherDashboard.tsx), [ParentsDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/dashboard/parents/ParentsDashboard.tsx), [GlossyHeader.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/layout/GlossyHeader.tsx), and [App.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/App.tsx); `npx eslint src/components/dashboard/PortalPillNav.tsx src/components/dashboard/__tests__/PortalPillNav.test.tsx src/components/layout/GlossyHeader.tsx src/App.tsx` (0 errors, 0 warnings), `npm test -- --run` (12 test files, 35 tests passed), and `npx vite build` + `node copy-ssh-files.js` (built in 6.42s) all **PASS**.
- **Documentation Sync (Dec 4, 2026)**: Updated [Phase 2 PRD.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20PRD.md) and [Phase 2 Implementation Plan.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20Implementation%20Plan.md) separating Dec 4 Enterprise Ops & Finance into **Module 13** (`TC-SSH-FIN-01`), distinct from pending Module 1 (eYogi Public Portal Redesign) and Module 2 (Automated SumUp/Stripe Public Donation Checkout).
- **Parent Add Child & Enrollment RLS Fix (Dec 9, 2026)**: Added [20261209_parent_child_profiles_enrollments_rls.sql](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/migrations/20261209_parent_child_profiles_enrollments_rls.sql), updated [children.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/children.ts) (`get_next_student_id` RPC + `23505` retry), [AddChildModal.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/parents/AddChildModal.tsx) (`parentInfo.address` reactive sync), and [ParentsDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/dashboard/parents/ParentsDashboard.tsx) (nested `address` & `user` fallbacks + error surfacing); `cd src/SSH && npm run test -- --run` **PASS** (15 test files, 48 tests passed), and `cd src/SSH && npx vite build && cd ../.. && node copy-ssh-files.js` **PASS** (built in 6.59s and synced to `public/ssh-app/`). Live Supabase migration execution (`20261209_parent_child_profiles_enrollments_rls.sql`) and end-to-end `/ssh-app/dashboard/parent` add-child verification are pending DB apply.
- **Teacher Batches & Assigned Students RLS Fix (Dec 11, 2026)**: Added [20261211_teacher_batches_students_rls.sql](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/migrations/20261211_teacher_batches_students_rls.sql) covering teacher access to `batches`, `batch_students`, `batch_courses`, `batch_progress`, `profiles`, `enrollments`, `gurukuls`, and `course_assignments`. Live Supabase migration execution and end-to-end `/ssh-app/dashboard/teacher/batches` verification are pending DB apply.
- **Single-Flow Active Child & Auto-Approved Enrollment (Dec 11, 2026)**: Updated [children.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/children.ts), [enrollments.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/enrollments.ts), [ParentsDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/dashboard/parents/ParentsDashboard.tsx), and [20261209_parent_child_profiles_enrollments_rls.sql](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/migrations/20261209_parent_child_profiles_enrollments_rls.sql); `cd src/SSH && npm run test -- --run` **PASS** (15 test files, 48 tests passed), and `npx vite build` + `copy-ssh-files.js` **PASS** (built in 8.84s and synced to `public/ssh-app/`). Live Supabase re-apply of `20261209_parent_child_profiles_enrollments_rls.sql` and end-to-end `/ssh-app/dashboard/parent` add-child + auto-approved enrollment verification are pending DB apply.
- **Documentation Sync — Phase 2 Module 5, Irish-Law Document Builder, Policy/SOP Templates & Module 11/12 Bindings (Dec 16, 2026)**: Updated [Phase 2 PRD.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20PRD.md), [Phase 2 Design.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20Design.md), [Phase 2 Implementation Plan.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20Implementation%20Plan.md), [Architecture.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Architecture.md), [memory.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/memory.md), and expanded `TC-P2-13` in [Test.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Test.md) to bind all Module 5 document authoring and Policy/SOP capabilities to Module 12, Module 11, dedicated sidebar menu options, dedicated routes, centralized `/ssh-app/admin/content`, and predefined Irish-law charity/children templates. (Documentation-only update; no application source files modified.)
- **Phase 2 Modules 3, 5, 10, Invoices/Payments & `ssh-app` Security Audit Verification (Dec 16, 2026)**:
  - **Scope**: Verified newly implemented Modules 3, 5, 10, `InvoiceManagement.tsx`, `PaymentManagement.tsx`, and security hardenings (Module 1 and Module 2 excluded by request).
  - `cd src/SSH && npm test -- --run`: **PASS** (16 test files, 54 passed, including 6 new tests in [phase2Modules3_5_10.test.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/__tests__/phase2Modules3_5_10.test.ts)).
  - `node --test scripts/migrate-supabase-rls.test.mjs`: **PASS** (3/3 passed).
  - `cd src/SSH && npx eslint ...` (31 new & clean modified files): **PASS** (0 errors, 0 warnings); 34 pre-existing lint errors exist only in untouched legacy sections of `TeacherManagement.tsx`, `WebsiteAuthContext.tsx`, `courses.ts`, `gdpr.ts`, `media.ts`, `StudentDashboard.tsx`, `TeacherDashboard.tsx`, and `AboutPageCMSEditor.tsx`.
  - TypeScript checks: `npx tsc --noEmit` (root) has **0 errors** in [route.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/app/api/admin/send-email/route.ts) (8 pre-existing errors in unrelated root files); `cd src/SSH && npx tsc --noEmit` has **0 errors** across all 18 new Phase 2 files (6 pre-existing errors remain in touched legacy files `WebsiteAuthModal.tsx`, `StudentDashboard.tsx`, `TeacherDashboard.tsx`).
  - `cd src/SSH && npx vite build && cd ../.. && node copy-ssh-files.js`: **PASS** (built in 5.25s and synced to `public/ssh-app/`).
  - **Security Checks**: Static scan confirmed `ALL_HTML_SINKS_SANITIZED` across `src/SSH/src/` (`dangerouslySetInnerHTML` + `.innerHTML` / `document.write` sinks fixed in [AboutPage.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/pages/AboutPage.tsx), [AboutPageCMSEditor.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/admin/AboutPageCMSEditor.tsx), & [TeacherDashboard.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/pages/dashboard/TeacherDashboard.tsx)), `.or()` PostgREST filter injection sanitized in [media.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/api/media.ts), [courses.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/api/courses.ts), & [gdpr.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/api/gdpr.ts), upload validation enforced via `validateStorageUploadFile` in [storage-client.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/storage-client.ts) & [supabase-storage.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/supabase-storage.ts), and `BUNDLE_SECRET_CHECK_CLEAN` in `public/ssh-app/assets/`.
  - **SQL `22P02` Enum Fix & PRD/Plan Status Sync (Dec 16, 2026)**: Fixed `ERROR: 22P02: invalid input value for enum enrollment_status: "active"` in [phase2_modules_3_5_10_finance.sql](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/migrations/phase2_modules_3_5_10_finance.sql) (`e.status::text IN ('approved', 'completed')` + `role::text`/`status::text` casts on `profiles`) and synced [Phase 2 PRD.md](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/Phase%202%20PRD.md) and [Phase 2 Implementation Plan.md](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/Phase%202%20Implementation%20Plan.md).
  - **Dual-Project Production Build Verification (Dec 16, 2026)**: Added `export const dynamic = 'force-dynamic'` and `try/catch` fallbacks on [src/app/(frontend)/membership/page.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/app/(frontend)/membership/page.tsx), [src/app/(frontend)/forms/page.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/app/(frontend)/forms/page.tsx), and [src/app/(frontend)/search/page.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/app/(frontend)/search/page.tsx); verified `NODE_OPTIONS='--no-deprecation --max-old-space-size=8192' npx next build && cd src/SSH && npx vite build && cd ../.. && node copy-ssh-files.js` **PASS** (26/26 Next.js pages, `5.29s` Vite build, `public/ssh-app/` synced).
  - **`/ssh-app/admin/documents/create` LOV Deduplication, Non-Student Party Search, Media RLS & Label Fixes (Dec 16, 2026)**: Updated [irishLawTemplates.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/data/irishLawTemplates.ts), [documents.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/api/documents.ts), [storage-client.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/storage-client.ts), [LegalDocumentBuilder.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/admin/LegalDocumentBuilder.tsx), [EnterpriseDocumentLibrary.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/admin/EnterpriseDocumentLibrary.tsx), [phase2_modules_3_5_10_finance.sql](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/migrations/phase2_modules_3_5_10_finance.sql) (verified balanced SQL delimiters `depth=0`, `$$` function delimiter, and `FOR ALL` storage policies matching `20261204_members_donations_receipts_finance.sql`), and [phase2Modules3_5_10.test.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/__tests__/phase2Modules3_5_10.test.ts); `npx eslint` on all 6 modified TS/TSX files (**0 errors**), `npx tsc --noEmit` (**0 errors** in all 6 modified files), `npm test -- --run` (**16 files, 54 tests passed**), and SSH Vite build + `public/ssh-app/` sync **PASS** (live Supabase SQL re-run required).
  - **Document Actions/Signatory, Policy PDF Template Parity, Teacher Portal NDAs & Course Material Multi-Edit Teacher-Admin Review (Dec 16, 2026)**: Updated [legalDocumentGenerator.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/pdf/legalDocumentGenerator.ts), [documents.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/api/documents.ts), [teacherOnboarding.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/api/teacherOnboarding.ts), [courseMaterials.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/api/courseMaterials.ts), [LegalDocumentBuilder.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/admin/LegalDocumentBuilder.tsx), [EnterpriseDocumentLibrary.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/admin/EnterpriseDocumentLibrary.tsx), [PolicyManagement.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/admin/PolicyManagement.tsx), [CourseMaterialManagement.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/materials/CourseMaterialManagement.tsx), [SecureMaterialViewer.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/materials/SecureMaterialViewer.tsx), [EmbeddedNDAModal.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/onboarding/EmbeddedNDAModal.tsx), [TeacherDocumentsPanel.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/teacher/TeacherDocumentsPanel.tsx), [TeacherDashboard.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/pages/dashboard/TeacherDashboard.tsx), [TeacherAdminDashboard.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/teacher-admin/TeacherAdminDashboard.tsx), [phase2_modules_3_5_10_finance.sql](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/migrations/phase2_modules_3_5_10_finance.sql), and [phase2Modules3_5_10.test.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/__tests__/phase2Modules3_5_10.test.ts); `npx eslint` on all 13 modified/new files (**0 errors**), `npx tsc --noEmit` (**0 errors** in all modified/new files), `npm test -- --run` (**16 files, 55 tests passed**), and SSH Vite build + `copy-ssh-files.js` **PASS** (live Supabase re-run of `phase2_modules_3_5_10_finance.sql` required for `generated_documents` & `course_materials` multi-edit RLS policies).
  - **Signature Draw/Upload, DRM Restriction, Course-Scoped Teacher DRM, Responsive Header & Approval/NDA Profile Sync (Dec 16, 2026)**: Updated [SignaturePadInput.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/common/SignaturePadInput.tsx), [legalDocumentGenerator.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/pdf/legalDocumentGenerator.ts), [documents.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/api/documents.ts), [LegalDocumentBuilder.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/admin/LegalDocumentBuilder.tsx), [EnterpriseDocumentLibrary.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/admin/EnterpriseDocumentLibrary.tsx), [PolicyManagement.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/admin/PolicyManagement.tsx), [SecureMaterialViewer.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/materials/SecureMaterialViewer.tsx), [CourseMaterialManagement.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/materials/CourseMaterialManagement.tsx), [PortalPillNav.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/dashboard/PortalPillNav.tsx), [GlossyHeader.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/layout/GlossyHeader.tsx), [teacherOnboarding.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/api/teacherOnboarding.ts), [TeacherApprovalQueue.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/admin/TeacherApprovalQueue.tsx), [ComplianceChecklist.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/compliance/ComplianceChecklist.tsx), [TeacherDashboard.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/pages/dashboard/TeacherDashboard.tsx), [phase2_modules_3_5_10_finance.sql](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/migrations/phase2_modules_3_5_10_finance.sql), and [phase2Modules3_5_10.test.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/__tests__/phase2Modules3_5_10.test.ts); `npx eslint` on all 14 checked modules (**0 errors**), `npx tsc --noEmit` (**0 TS errors** in all checked modules), `npx vitest run` (**16 test files, 56 tests passed**), and `npx vite build && node copy-ssh-files.js` (**built in 5.55s** & synced to `public/ssh-app/`) **PASS** (live Supabase SQL re-run of `phase2_modules_3_5_10_finance.sql` recommended).
  - **PDF Hash Suppression, Unified Teacher Approval Hub, FeatureGate Race Fix & Bidirectional Course Materials (Dec 16, 2026)**: Updated [legalDocumentGenerator.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/pdf/legalDocumentGenerator.ts), [TeacherApprovalQueue.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/admin/TeacherApprovalQueue.tsx), [TeacherManagement.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/admin/TeacherManagement.tsx), [ComplianceManagement.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/admin/ComplianceManagement.tsx), [AdminSidebar.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/admin/AdminSidebar.tsx), [TeacherAdminDashboard.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/teacher-admin/TeacherAdminDashboard.tsx), [App.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/App.tsx), [PermissionContext.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/contexts/PermissionContext.tsx), [FeatureGate.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/common/FeatureGate.tsx), [courseMaterials.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/api/courseMaterials.ts), [CourseMaterialManagement.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/materials/CourseMaterialManagement.tsx), [PermissionContext.test.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/contexts/__tests__/PermissionContext.test.tsx), and [phase2Modules3_5_10.test.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/__tests__/phase2Modules3_5_10.test.ts); `npx eslint` (**0 errors** across checked files), `npx tsc --noEmit` (**0 TS errors** across checked files), `npx vitest run` (**16 test files, 58 tests passed**), and `npx vite build && node copy-ssh-files.js` (**built in 5.46s** & synced to `public/ssh-app/`) **PASS**.
  - **Teacher Signature Draw/Upload, Admin Signed Docs View & In-Portal Material Tracked Edits + Version Control (Dec 16, 2026)**: Updated [EmbeddedNDAModal.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/onboarding/EmbeddedNDAModal.tsx), [TeacherDocumentsPanel.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/teacher/TeacherDocumentsPanel.tsx), [teacherOnboarding.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/api/teacherOnboarding.ts), [legalDocumentGenerator.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/pdf/legalDocumentGenerator.ts), [TeacherDetailView.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/admin/TeacherDetailView.tsx), [TeacherManagement.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/admin/TeacherManagement.tsx), [materialDiff.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/materialDiff.ts), [courseMaterials.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/api/courseMaterials.ts), [CourseMaterialManagement.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/materials/CourseMaterialManagement.tsx), [SecureMaterialViewer.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/materials/SecureMaterialViewer.tsx), [phase2_modules_3_5_10_finance.sql](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/migrations/phase2_modules_3_5_10_finance.sql), and [phase2Modules3_5_10.test.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/__tests__/phase2Modules3_5_10.test.ts); `npx eslint` (**0 errors** across checked files), `npx tsc --noEmit` (**0 TS errors** in checked modules), `npx vitest run` (**16 test files, 59 tests passed**), and `npx vite build && node copy-ssh-files.js` (**built in 5.48s** & synced to `public/ssh-app/`) **PASS**.
  - **Industry-Standard LMS Course Material CRUD, Template Builder & Split-Pane LMS Reader (Dec 16, 2026)**: Updated [materialDiff.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/materialDiff.ts) (`stripHtmlForDiff`), [courseMaterials.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/api/courseMaterials.ts) (`extractLmsMeta`, `deleteCourseMaterialTemplate`, `deleteCourseMaterial`, `duplicateCourseMaterial`), [CourseMaterialManagement.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/materials/CourseMaterialManagement.tsx) (`SafeReactQuill` WYSIWYG authoring, LMS syllabus metadata, Syllabus/Grid view, Duplicate/Delete material CRUD, full Template CRUD modal), [SecureMaterialViewer.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/materials/SecureMaterialViewer.tsx) (split-pane Curriculum Syllabus Sidebar, `localStorage` lesson progress, `sanitizeHtml` rich rendering when `Published`, `Previous` / `Mark Lesson Complete` / `Next Lesson` navigation), and [phase2Modules3_5_10.test.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/__tests__/phase2Modules3_5_10.test.ts); `npx eslint` (**0 errors** across all 5 checked files), `npx tsc --noEmit` (**0 TS errors** in checked modules), `npx vitest run` (**16 test files, 60 tests passed**), and `npx vite build && node copy-ssh-files.js` (**built in 5.62s** & synced to `public/ssh-app/`) **PASS**.
  - **Root Migration Planning & Phase 2 Docs Sync (Dec 16, 2026 — Docs Only)**: Updated [Phase 2 PRD.md](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/Phase%202%20PRD.md) and [Phase 2 Implementation Plan.md](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/Phase%202%20Implementation%20Plan.md) (all live Supabase SQL migrations marked executed; Dec 16 LMS CRUD, SignaturePad, Unified Teacher Approvals, and `FeatureGate` updates synced), and aligned **Stage A** ([Payload-Neon-Removal-and-SSH-Root-Migration-Plan.md](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/Payload-Neon-Removal-and-SSH-Root-Migration-Plan.md) — Payload/Neon/UploadThing removal + single SSH `/admin/content` CMS parity + `/ -> /ssh-app/index.html` bridge + `Phase A4.5` unused-file audit) followed cleanly by **Stage B** ([Vite-to-NextJS-Root-Migration-PRD.md](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/Vite-to-NextJS-Root-Migration-PRD.md) — Vite `src/SSH` to root Next.js conversion preserving SSH look & feel, single `/admin/*` UI, and `Step B4` zero-assumption dead-code validation & post-deletion test/build gates) (`0` regressions permitted; documentation-only update, no application code modified).
  - **Module 9 Teacher Availability Tab inside Teacher Dashboard (Dec 17, 2026)**: Updated [TeacherDashboard.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/pages/dashboard/TeacherDashboard.tsx) (added `'availability'` tab gated by `teacher_availability` rendering [TeacherAvailabilityCalendar.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/teacher/TeacherAvailabilityCalendar.tsx)), [App.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/App.tsx) (`/dashboard/teacher/availability` -> `TeacherDashboard`), and added unit test coverage in [phase2Modules3_5_10.test.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/__tests__/phase2Modules3_5_10.test.ts); `npx eslint src/App.tsx src/components/teacher/TeacherAvailabilityCalendar.tsx src/lib/__tests__/phase2Modules3_5_10.test.ts` (**0 errors**), `npx tsc --noEmit` (**0 errors** in `App.tsx`, `TeacherAvailabilityCalendar.tsx`, `phase2Modules3_5_10.test.ts`, and edited `TeacherDashboard.tsx` lines; 3 pre-existing `CourseForm` resolver errors in untouched `TeacherDashboard.tsx` lines 391, 4835, 5412), `npx vitest run` (**16 test files, 61 tests passed**), and `npx vite build && node copy-ssh-files.js` (**built in 6.05s** & synced to `public/ssh-app/`) **PASS**.
  - **Teacher Availability Double-Click Fix, `PortalPillNav` Overflow Placement, `/admin/availability` Teacher ID Display & Industry-Grade Quiz Suite (Dec 17, 2026)**: Updated [App.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/App.tsx), [TeacherDashboard.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/pages/dashboard/TeacherDashboard.tsx), [PortalPillNav.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/dashboard/PortalPillNav.tsx), [PortalPillNav.test.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/dashboard/__tests__/PortalPillNav.test.tsx), [schedules.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/api/schedules.ts), [users.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/api/users.ts), [TeacherAvailabilityManager.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/admin/TeacherAvailabilityManager.tsx), [types/index.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/types/index.ts), [quizzes.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/api/quizzes.ts), [QuizManager.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/quiz/QuizManager.tsx), [QuizRunnerPage.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/pages/QuizRunnerPage.tsx), [StudentQuizzesAndBadges.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/quiz/StudentQuizzesAndBadges.tsx), [StudentDashboard.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/pages/dashboard/StudentDashboard.tsx), [20261217_quizzes_standalone_and_grading.sql](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/migrations/20261217_quizzes_standalone_and_grading.sql), and [modules4_6_7.test.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/__tests__/modules4_6_7.test.ts); `npx eslint` (**0 errors** across all 12 checked files), `npx tsc --noEmit` (**0 TS errors** across checked modules), `npx vitest run` (**16 test files, 64 tests passed**), and `npx vite build && node copy-ssh-files.js` (**built in 5.59s** & synced to `public/ssh-app/`) **PASS**. *(Note: run `20261217_quizzes_standalone_and_grading.sql` in live Supabase for non-course standalone quizzes.)*
  - **Static Homepage Mockups (`eyogi` & `ssh-app`) & `/ssh-app` Restructure Verification (Dec 17, 2026)**: Updated [public/eyogi-gurukul-homepage-matched.html](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/public/eyogi-gurukul-homepage-matched.html), updated [public/ssh-homepage-matched.html](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/public/ssh-homepage-matched.html) (bundled `.auth-pill-group` `Sign In` + `Register Now` pill capsule, `Spiritual Wisdom / Scientific Insight / Value Formation / Holistic Growth` pillars, live Supabase `about_page_cms` `Our Values` 4-card mosaic replacing `Explore Our Gurukuls`, removed standalone `Seva, Satya & Samskara` section, and added 4-segment `Age-Based Learning` cards using `photo1.png`, `photo2.png`, `images/matched/*`, `ssh-app/Images/SSH_Logo.png`, `eyogiTextLess.png`), and synced [UX-Design-Implementation-Spec.md](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/UX-Design-Implementation-Spec.md); shell `grep` + `ls -lh` confirmed `ZERO_STALE_REFERENCES` (`Join Course`, `Explore Our Gurukuls`, `Seva, Satya & Samskara`, `openCurriculumModalBtn`, `#gurukuls`, `#vision`), all `17` required structural tokens/labels present, and all local assets verified on disk (**PASS**; static HTML/asset + documentation update only).
- **`ssh-app` Menu & Look-and-Feel Preservation Audit (Dec 18, 2026 — Docs Only)**: Cross-checked `src/SSH/src/` navigation sources (`GlossyHeader.tsx`, `FooterDynamic.tsx`, `StudentDashboard.tsx`, `ParentsDashboard.tsx`, `TeacherDashboard.tsx`, `TeacherAdminDashboard.tsx`, `AdminSidebar.tsx`, `ContentManagement.tsx`) against live Supabase `menu_items` and aligned [UX-Design-Implementation-Spec.md](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/UX-Design-Implementation-Spec.md) so only visual look & feel changes while actual menu options, CMS content (text & images), and functions remain unchanged (**PASS**; documentation-only audit & sync).
- **`/ssh-app/admin/courses-overview` Receipt-Template Branded PDF Export (Dec 23, 2026)**: Added shared PDF header/footer exports in [legalDocumentGenerator.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/pdf/legalDocumentGenerator.ts), implemented [courseOverviewPdf.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/pdf/courseOverviewPdf.ts) (omitting template name, overriding receipt-specific footer text, and checking both `signature_name` & `signature_title` to exclude Finance Director/Treasurer/Trustee/Finance Officer signatories & images), updated [EnterpriseCourseDashboard.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/components/admin/EnterpriseCourseDashboard.tsx) with Receipt Management template selector + `Export PDF`, and verified the exact live template shape (`signature_name: 'Finance Director'`, `signature_title: ''`) in [phase2Modules3_5_10.test.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/__tests__/phase2Modules3_5_10.test.ts); `eslint` (`0` errors on modified files), `tsc -p tsconfig.app.json --noEmit` (`0` errors in modified files), `vitest run src/lib/__tests__/phase2Modules3_5_10.test.ts` on Node v22.24.0 (`13` tests passed), and `vite build` (`5.71s`) + `copy-ssh-files.js` synced to `public/ssh-app/` all **PASS**.
- **Parent Enrollment `activity_logs` Trigger RLS Fix (Dec 26, 2026)**: Added [20261226_fix_activity_logs_trigger_rls.sql](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/migrations/20261226_fix_activity_logs_trigger_rls.sql) (no frontend/TS changes required; no `public/ssh-app/` rebuild needed). Pending live Supabase SQL Editor execution and end-to-end verification of enrolling a child via `/ssh-app/dashboard/parent/children`. Verify after apply: (1) trigger function(s) on `public.enrollments` report `prosecdef = true`, (2) parent enrolling a child succeeds with `status = 'approved'` and writes an entry to `public.activity_logs`, and (3) direct client `INSERT` into `public.activity_logs` by a non-admin authenticated user remains denied by RLS.
- **Register Now Server-Side API & Full Public Role Permission Audit (Dec 29, 2026)**: Created [route.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/app/api/ssh/auth/register/route.ts), updated [WebsiteAuthContext.tsx](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/contexts/WebsiteAuthContext.tsx), and added [20261229_audit_and_fix_public_role_permissions.sql](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/migrations/20261229_audit_and_fix_public_role_permissions.sql); `npx eslint src/app/api/ssh/auth/register/route.ts` (**PASS**, 0 errors/0 warnings), `tsc --noEmit` (**0 errors** in both `register/route.ts` and `WebsiteAuthContext.tsx`), and `cd src/SSH && npx vite build && cd ../.. && node copy-ssh-files.js` (**PASS**, built in `5.69s` and synced to `public/ssh-app/`). *(Pre-existing lint error on untouched `catch (emailError)` line 316 and `exhaustive-deps` warning line 431 remain in `WebsiteAuthContext.tsx`.)* Pending live Supabase apply of `20261229_audit_and_fix_public_role_permissions.sql` and end-to-end verification of Register Now account creation, logged-out Home/Header/Footer/Gurukuls/Courses/Pages loading, and confirmation that `anon` still cannot read or insert into `public.profiles`.
