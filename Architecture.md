# 🏛️ System Architecture Reference (`Architecture.md`)
> **Project**: eYogi Platform (`eyogi-main`) & SSH Gurukul University Ecosystem (`src/SSH`)  
> **Last Updated**: December 3, 2026  
> **Purpose**: Authoritative technical architecture reference for AI agents and engineers.

---

## 🚨 Mandatory Agent Lifecycle Rule

> [!IMPORTANT]
> 1. **Before Implementation**: Every agent **must read** `Architecture.md`, [memory.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/memory.md), and [Test.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Test.md) before designing or writing code.
> 2. **After Implementation**: Whenever new features, routes, database tables/migrations, CMS modules, or architectural changes are implemented, the agent **must immediately update `Architecture.md`** (alongside `memory.md` and `Test.md`) so this document always remains current.

---

## 1. Dual-Project Repository Topology

This repository houses **two distinct web applications** with separate React versions, bundlers, package managers, and backends, unified at deployment under a single domain:

```text
eyogi-main/
├── src/                                  # PROJECT 1: eyogi (Next.js 15 + React 19 + PayloadCMS)
│   ├── app/
│   │   ├── (frontend)/                   # Public Next.js App Router pages
│   │   ├── (payload)/                    # PayloadCMS Admin (/admin) & API
│   │   ├── api/                          # Next.js API Route Handlers
│   │   └── not-found.tsx                 # Root 404 boundary for segregated route groups
│   ├── collections/                      # PayloadCMS PostgreSQL collections
│   ├── globals/                          # PayloadCMS globals (HeaderMenu, FooterMenu)
│   ├── blocks/                           # Lexical/CMS layout builder blocks
│   ├── components/                       # React 19 UI components & SSHAppWrapper
│   ├── lib/                              # Email (MS Graph / Nodemailer), UploadThing, utils
│   ├── utilities/                        # ensureSchema.ts, SEO, helpers
│   └── SSH/                              # PROJECT 2: ssh (Vite 7 + React 18 + Supabase LMS)
│       ├── src/
│       │   ├── App.tsx                   # React Router v7 routes (base: /ssh-app/)
│       │   ├── pages/                    # Public, Auth, Dashboard & API pages
│       │   ├── components/               # Admin, Student, Teacher, Parent, Common UI
│       │   ├── contexts/                 # Auth, WebsiteAuth, Permission, Refresh
│       │   ├── hooks/                    # Custom hooks (usePermissions, etc.)
│       │   ├── lib/                      # Supabase client, API modules, encryption, PDF
│       │   ├── types/                    # TypeScript interfaces
│       │   └── utils/                    # Sanitizers & helpers
│       ├── migrations/                   # Supabase SQL migrations & RLS policies
│       ├── scripts/                      # Maintenance CLIs (backfill, storage cleanup)
│       ├── server.mjs                    # Local Express 5 server (UploadThing dev)
│       ├── vite.config.ts                # Vite build config (base: '/ssh-app/')
│       └── package.json                  # Independent React 18 dependencies
├── public/
│   └── ssh-app/                          # GENERATED OUTPUT ONLY (copied from src/SSH/dist)
├── scripts/
│   └── migrate-supabase-rls.mjs          # Dry-run-first Supabase Postgres 17 RLS migrator
├── copy-ssh-files.js                     # Copies src/SSH/dist -> public/ssh-app/
├── next.config.js                        # Next.js config + /ssh-app/* rewrites
└── package.json                          # Root scripts & Yarn resolutions
```

### Technology Comparison Matrix

| Dimension | Project 1: `eyogi` (Root) | Project 2: `ssh` (`src/SSH/`) |
| :--- | :--- | :--- |
| **Framework** | Next.js `15.5.28` (App Router, Turbopack dev) | Vite `7.3.7` + React Router `7.18.4` |
| **React Version** | **React `19.0.0`** | **React `18.3.1`** (isolated from root) |
| **Package Manager** | **Yarn** (`yarn` at root; Yarn resolutions) | **npm** (`npm` inside `src/SSH/`) |
| **Primary Backend** | Neon PostgreSQL + PayloadCMS `3.92.0` | Supabase (PostgreSQL, Auth, RLS, Storage, Realtime) |
| **Media / Storage** | UploadThing (`@payloadcms/storage-uploadthing`) | Supabase Storage + UploadThing (`server.mjs`) |
| **Styling / UI** | Tailwind CSS `3.4.3`, Radix UI, Framer Motion | Tailwind CSS `4.1.12`, Headless UI `2.1.9`, Lucide |
| **Testing** | TypeScript (`tsc --noEmit`), ESLint | Vitest `4.1.11`, React Testing Library, `tsc`, ESLint |
| **Mount Path** | Root `/` | Sub-path `/ssh-app/` via Next.js rewrites |

> [!CAUTION]
> **Critical Architectural Guardrails**:
> - **Never install React 19 in `src/SSH`**, and **never run a blind `npm install` at root** (use `yarn` at root).
> - **Never edit `public/ssh-app/` directly** — it is overwritten on every `yarn build:ssh` via `node copy-ssh-files.js`. Always edit inside `src/SSH/`.

---

## 2. Build, Bundling & Routing Integration Pipeline

### 2.1 Root Build Orchestration (`package.json`)
1. `yarn build` runs:
   - `next build` (with `NODE_OPTIONS='--no-deprecation --max-old-space-size=8192'`).
   - `yarn build:ssh`, which runs `cd src/SSH && npm install --include=dev && npx vite build && cd ../.. && node copy-ssh-files.js`.
2. `yarn build:next` builds only the root Next.js app.
3. `cd src/SSH && npm run build` builds only the SSH Vite SPA into `src/SSH/dist/`.

### 2.2 Next.js Rewrites & Static Serving (`next.config.js`)
Requests to `/ssh-app` and `/ssh-app/*` (excluding static assets and files with extensions) are rewritten by Next.js to `/ssh-app/index.html`, enabling client-side routing inside the SSH React Router SPA while serving assets from `/ssh-app/assets/`.

### 2.3 Vite Chunking Strategy (`src/SSH/vite.config.ts`)
- Uses `esbuild` minification (`minify: !isDev ? 'esbuild' : false`).
- `manualChunks` strictly isolates heavy standalone libraries (`pdfjs-dist`, `jspdf`, `html2canvas`, `quill`/`quill-delta`, `@supabase`) so Rollup never creates circular dependency cycles with React or UI primitives (`@headlessui/react`, `lucide-react`), while pages and admin modules code-split via `React.lazy()`.

---

## 3. Project 1 Architecture: `eyogi` (Root Next.js + PayloadCMS)

### 3.1 App Router Layout & Routes (`src/app/`)
- **`(frontend)/`**: Public pages including `/` (`page.tsx`), `/about`, `/contact`, `/donation`, `/faq` & `/faq/[slug]`, `/forms`, `/hinduism`, `/membership`, `/privacy-policy`, `/search`, `/author`, and dynamic `[slug]`.
- **`(payload)/`**: PayloadCMS admin interface at `/admin` and Payload REST/GraphQL endpoints.
- **`api/`**: Server endpoints including `/api/auth`, `/api/admin`, `/api/enrollments`, `/api/certificate-issued`, `/api/send`, `/api/test-email`, `/api/uploadthing`, `/api/cleanup`, and `/api/migrate-schema`.
- **`src/app/not-found.tsx`**: Root-level 404 page required by Next.js 15 when `(frontend)` and `(payload)` use segregated root layouts.

### 3.2 PayloadCMS Collections, Globals & Schema Self-Healing
- **Collections (`src/collections/`)**: `Pages`, `Posts`, `Media`, `Categories`, `Users`, `aboutUs`, `donation`, `faq` (`categoriesFaq`, `index`), `forms`, `membership`, `PrivacyPolicy`, `Menu`.
- **Globals (`src/globals/`)**: `HeaderMenu.ts`, `FooterMenu.ts`.
- **Schema Self-Healing (`src/utilities/ensureSchema.ts`)**: `payload.config.ts` calls `ensureMediaSchema(payload)` in `onInit` to ensure `media._objectkey` and `thumbnail_url` / `thumbnail_u_r_l` column parity in Neon PostgreSQL (`push: false`).
- **Local SSL Guard (`src/payload.config.ts`)**: Disables PostgreSQL SSL when `DATABASE_URI` targets `localhost` or `127.0.0.1`.
- **Email Services (`src/lib/email/`)**: `graphEmailService.ts` (Microsoft Graph API via `@azure/identity`) and `emailService.ts` (Nodemailer).

---

## 4. Project 2 Architecture: `ssh` (`src/SSH` — Gurukul University LMS)

### 4.1 Client-Side Routing (`src/SSH/src/App.tsx`)
All routes are mounted under Vite `base: '/ssh-app/'`:
- **Public Routes**: `/`, `/about`, `/contact`, `/courses`, `/courses/:id`, `/schedule`, `/schedule/:scheduleId`, `/gurukuls`, `/gurukuls/:slug`, `/quiz-answer`, `/legal/:slug`, `/certificates/:certificateNumber`, `/auth/*`, `/reset-password`.
- **Role Dashboards**: `/dashboard`, `/dashboard/student`, `/dashboard/teacher`, `/dashboard/teacher/students`, `/dashboard/teacher/schedule`, `/dashboard/teacher/availability`, `/dashboard/teacher_admin`, `/dashboard/teacher_admin/:module`, `/dashboard/parent`, `/dashboard/business_admin`.
- **Admin Portal (`/admin/*`)**: `/admin/login`, `/admin/dashboard`, `/admin/users`, `/admin/permissions`, `/admin/courses`, `/admin/courses/new`, `/admin/courses/add`, `/admin/courses/:courseId`, `/admin/courses/:courseId/edit`, `/admin/course-assignments`, `/admin/enrollments`, `/admin/gurukuls`, `/admin/certificates`, `/admin/content`, `/admin/content/:tab`, `/admin/media`, `/admin/analytics`, `/admin/batches`, `/admin/schedule`, `/admin/schedule/:scheduleId`, `/admin/availability`, `/admin/students`, `/admin/teachers`, `/admin/teachers/:teacherId`, `/admin/compliance`, `/admin/invoice`, `/admin/payment`, `/admin/gdpr`, `/admin/audit-trail`, `/admin/reports`, `/admin/parent-student-binding`.

### 4.2 Contexts & State Management (`src/SSH/src/contexts/`)
- **`AuthContext.tsx` & `WebsiteAuthContext.tsx`**: Supabase Auth session and user profile resolution.
- **`MultiRoleContext.tsx`**: Concurrent multi-role state (`user_roles`), `activeRole` switching, and `localStorage` persistence (`ssh_active_role_<userId>`).
- **`PermissionContext.tsx` & `usePermissions.ts`**: Evaluates active-role permissions and menu visibility from `permissions` and `role_permissions` tables.
- **`RefreshContext.tsx`**: Cross-component data refresh triggers.
- **TanStack React Query & Zustand**: Server-state caching and local UI state.

### 4.3 Custom CMS & Permission Control Centers
- **Custom CMS (`/ssh-app/admin/content` — `ContentManagement.tsx`)**: Manages `pages`, built-in public routes (`Public App Pages` registry including `/ssh-app/schedule`), `HomePageCMSEditor`, `AboutPageCMSEditor`, `ContactPageCMSEditor`, `PageCMSEditor` (`schedule-cms`), `HeaderMenuManagement`, `FooterMenuManagement`, `SocialMediaManagement`, backed by Supabase (`pages`, `page_settings`, `dynamic_menus`, `media`).
- **Admin Sidebar (`AdminSidebar.tsx`)**: Organizes 21 admin items into 7 collapsible categories (`People & Directory`, `Teacher Management`, `Academics & Learning`, `Content & Media`, `Finance & Billing`, `Analytics & Reporting`, `Compliance & Security`) persisted in `localStorage` (`ssh_admin_sidebar_collapsed`), dynamically filtered by role permissions.
- **Permissions Matrix (`/ssh-app/admin/permissions` — `AdminPermissionManagement.tsx`)**: Manages role permissions and `menu_visible` toggles via `permissions` and `role_permissions` tables.

### 4.4 Supabase Client, RLS & Field Encryption
- **Publishable-Key Browser Client**: `src/SSH/src/lib/supabase.ts` uses `VITE_SUPABASE_PUBLISHABLE_KEY` (no secret/service-role key in browser bundles; `supabaseAdmin` is an alias to the authenticated client).
- **Row-Level Security (`src/SSH/migrations/20261124_publishable_secret_rls.sql` & `scripts/migrate-supabase-rls.mjs`)**: Enforces `authenticated` ownership/admin predicates across 44 public tables, scoped `anon` read allowlists, and blocks non-admin role escalation.
- **Server-Only Secret Key**: Maintenance CLIs (`src/SSH/scripts/backfill-student-ids.mjs`, `storage-cleanup-cli.ts`) read `SUPABASE_SECRET_KEY` from server environment only.
- **Public Student Count (`/api/ssh/public-stats`)**: The server-side route requires `SUPABASE_SECRET_KEY` or `SUPABASE_SERVICE_ROLE_KEY` (from server environment or `src/SSH/.env` / `.env.local`) and returns only the exact count of student profiles, allowing public SSH pages to show the database-backed student total without exposing profile data or relying on anon access to `profiles`. In Vite development, `/api` is proxied to the Next.js server on port 3000.
- **Field-Level Encryption (`src/SSH/src/lib/encryption.ts`)**: Encrypts/decrypts sensitive student, child, and parent fields (DOB, address, phone) via `crypto-js` (`VITE_ENCRYPTION_KEY`).
- **PDF & Certificates (`src/SSH/src/lib/pdf/`)**: Generates certificates and documents via `jspdf`, `html2canvas`, `@react-pdf/renderer`, and renders PDFs via `pdfjs-dist`.

---

## 5. Approved Phase 2 Target Architecture (Planned Evolution)

The following architectural evolution is approved and specified across [Phase 2 PRD.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20PRD.md), [Phase 2 Design.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20Design.md), and [Phase 2 Implementation Plan.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20Implementation%20Plan.md):

1. **Unified Supabase Consolidation**: Decommission Neon PostgreSQL and PayloadCMS; serve `eyogi-main` public pages directly from Supabase via Next.js server components + ISR, while managing all CMS content in `/ssh-app/admin/content`.
2. **Public Portal & SumUp/Stripe Donations**: Replace `/contact` with `WhatsAppStickyButton.tsx`; add automated SumUp/Stripe donation checkout, webhook verification, PDF tax receipts, and `DonationsLedger.tsx`.
3. **Multi-Role Engine & Super Admin Feature Toggles (`/ssh-app/admin/permissions`)**: Add `MultiRoleContext.tsx` (`user_roles`), Teacher Onboarding with mandatory electronic NDA (`document_signatures`, `trg_validate_teacher_assignment`), and extend `/ssh-app/admin/permissions` with `is_enabled`, `menu_visible`, `visible_from`, and `<FeatureGate>` across all roles including **`public`** and **`teacher_admin`**.
4. **Sub-Phase 3 (`ssh-app` Only, NOT `eyogi-main`)**: Public Guru Directory (`/ssh-app/gurus`, `/ssh-app/gurus/:slug`, `/ssh-app/teachers`) with `JSON-LD Person` schema and Enterprise Document Library (`document_library`, `document_assignments`).
5. **Sub-Phase 4 (Schedule, Public/Role-Gated Live Dashboard & Availability)**: `MasterCalendarView.tsx`, `TeacherAvailabilityCalendar.tsx`, conflict detection (`check_schedule_conflict`), and **Live Course Schedule Dashboard** (`PublicSchedulePage.tsx` at `/ssh-app/schedule` & `/ssh-app/schedule/:scheduleId`) gated by Module 12 (`live_course_schedule`) for `public` and all authenticated roles, showing live `available_seats` (`public_course_schedule_view`) and direct enrollment links (`/courses/:courseId?batch=:batchId`).
6. **Sub-Phases 5 & 6**: Quiz Management with active-batch lock & auto-badges (`>80%`), Course Materials with Canvas DRM viewer, Bidirectional Feedback (`student_course_feedback`, `parent_course_feedback`), 11-module Teacher Admin Suite, and full `InvoiceManagement.tsx` / `PaymentManagement.tsx`.
7. **Dedicated Route & CMS Control Standard**: Every page, CMS tab, and modal exposes its own route in `src/SSH/src/App.tsx`, and all new pages and menu options are controlled via `/ssh-app/admin/content`.

---

## 6. Architecture Change Log

| Date | Summary of Architectural Update | Author / Agent |
| :--- | :--- | :--- |
| **Dec 3, 2026** | Initial `Architecture.md` created by scanning `eyogi-main`, `src/SSH`, `memory.md`, and Phase 2 specifications. | Antigravity |
| **Dec 3, 2026** | Added full Teacher Availability CRUD for `super_admin`, `teacher_admin`, `business_admin`, `admin` (`TeacherAvailabilityManager.tsx`, `updateTeacherAvailability`, `AdminProtectedRoute.tsx`), and integrated `active` & `in_progress` batches from `/admin/batches` into `ScheduleManagement.tsx` and `public_course_schedule_view`. | Antigravity |
| **Dec 3, 2026** | Implemented `WhatsAppStickyButton.tsx` (`+353 89 4378148` / `wa.me/353894378148`) across all public pages in both `eyogi-main` (`src/app/(frontend)/layout.tsx`) and `ssh-app` (`src/SSH/src/App.tsx` gated by Module 12 `whatsapp_support`). | Antigravity |
| **Dec 3, 2026** | Implemented Phase 2 Modules 8, 9, 11, and 12 in `src/SSH`: `phase2_modules_8_9_11_12.sql`, `featureFlags.ts`, `FeatureGate.tsx`, extended `PermissionContext.tsx` & `AdminPermissionManagement.tsx` (`public` + `teacher_admin` + `visible_from`), `scheduleConflictDetector.ts`, `schedules.ts`, `MasterCalendarView.tsx`, `PublicSchedulePage.tsx` (`/schedule`), `ScheduleManagement.tsx`, `TeacherAvailabilityCalendar.tsx`, `TeacherAvailabilityManager.tsx`, `TeacherAdminDashboard.tsx` (11 modules), URL-synced `/admin/content/:tab`, and Pill Nav Bar redesign in `GlossyHeader.tsx`. | Antigravity |
| **Dec 3, 2026** | Reorganized `AdminSidebar.tsx` (`/ssh-app/admin`) to add a dedicated `Teacher Management` category and consolidated `Teachers`, `Course Assignments`, `Teacher Availability`, and `Teacher Admin Suite` under it; synced rebuilt SSH bundle to `public/ssh-app/`. | Antigravity |
| **Dec 3, 2026** | Removed redundant `/admin/teacher-admin` routes & sidebar link (keeping `TeacherAdminDashboard` exclusively at `/dashboard/teacher_admin/:module`), and implemented Section 2.2 Multi-Role Identity Architecture (`phase2_02_user_roles.sql`, `userRoles.ts`, `MultiRoleContext.tsx`, `RoleSwitcherDropdown.tsx` in `GlossyHeader.tsx` & `AdminSidebar.tsx`, active-role evaluation in `PermissionContext.tsx`, `usePermissions.ts`, `ProtectedRoute.tsx`, `AdminProtectedRoute.tsx`, `DashboardPage.tsx`, and multi-role assignment in `UserFormModal.tsx` & `AdminUserManagementNew.tsx`). | Antigravity |
| **Dec 3, 2026** | Added per-teacher **Availability** quick-access link (`/admin/availability?teacherId=<id>`) in `TeacherManagement.tsx` and query-parameter preselection in `TeacherAvailabilityManager.tsx`; synced rebuilt bundle to `public/ssh-app/`. | Antigravity |
| **Dec 3, 2026** | Surfaced built-in public pages (including `/ssh-app/schedule`) and `Schedule Page Editor` (`schedule-cms`) in `/ssh-app/admin/content` (`ContentManagement.tsx`, `PageCMSEditor.tsx`, `pageSettings.ts`), wired `getPageSettings('schedule')` into `PublicSchedulePage.tsx`, added public-page quick-fill selectors in `HeaderMenuManagement.tsx` & `FooterMenuManagement.tsx`, and synced rebuilt SSH bundle to `public/ssh-app/`. | Antigravity |
| **Dec 3, 2026** | Fixed `/ssh-app/admin/batches` `active` status filter to include `in_progress` (`BatchManagement.tsx`, `batches.ts`), restricted `/ssh-app/schedule` to active/in-progress batches only (`phase2_modules_8_9_11_12.sql`, `schedules.ts`), decrypted Guru names (`decryptField`/`decryptProfileFields`) and mapped `remote` -> `Online` (`PublicSchedulePage.tsx`), and added **What You'll Learn** snippet, direct `/courses/:id` link, and **Cards / Calendar** (`MasterCalendarView`) toggle to `PublicSchedulePage.tsx`. | Antigravity |
| **Dec 3, 2026** | Set **Calendar** as the default view on `/ssh-app/schedule`, and grouped **Cards** view by `batch_id` (1 card per active batch displaying scheduled class count and batch end date via `batch_end_date`), keeping Calendar view showing all individual sessions (`PublicSchedulePage.tsx`, `schedules.ts`, `types/index.ts`). | Antigravity |
| **Dec 3, 2026** | Added dedicated `/ssh-app/admin/courses` modal routes (`/admin/courses/new`, `/admin/courses/add`, `/admin/courses/:courseId`, `/admin/courses/:courseId/edit`) in `App.tsx` and `CourseManagement.tsx`, fixed Edit modal data parity with View (`part`, `includes_certificate`, `image_url`, HTML `prerequisites` unwrapping, `resources` `name`/`title` normalization, stringified `syllabus` handling, and `outcomesToHtml` HTML/string handling without restrictive `formats` whitelist), removed invalid `'bullet'` format, and fixed `SafeReactQuill.tsx` (`defaultValue` + Quill 2.0.2 `clipboard.convert({ html })` sync + `source !== 'user'` guard) so `ReactQuill.shouldComponentUpdate` never wipes editors back to `<p><br></p>` on re-renders; synced rebuilt bundle to `public/ssh-app/`. | Antigravity |
| **Dec 3, 2026** | Added server-side SSH website login bridge (`src/app/api/ssh/auth/login/route.ts` and `src/app/api/ssh/auth/permissions/route.ts`) using `SUPABASE_SECRET_KEY` (with `VITE_SUPABASE_SECRET_KEY` and `src/SSH/.env` fallback) and case-insensitive `profiles.email` lookup (`ilike`) to verify `profiles.password_hash`, provision/sign into a matching Supabase Auth session (`auth.uid() = profile.id`), and resolve active role permissions; added `src/SSH/migrations/20261203_fix_role_permissions_rls.sql` for authenticated `role_permissions` & active `batches` reads, updated `WebsiteAuthContext.tsx`, added `/api` dev proxy in `src/SSH/vite.config.ts`, and upgraded `@hookform/resolvers` to `5.9.2` in `src/SSH` for Zod v4 compatibility; synced rebuilt bundle to `public/ssh-app/`. | Antigravity |
| **Dec 3, 2026** | Added `start_time` and `end_time` support to `batches` (`src/SSH/migrations/20261203_batch_times.sql`, `types/index.ts`, `batches.ts`), exposed separate Start/End Date and Batch Timing (Start/End) inputs and a Batch View modal in `BatchModal.tsx` and `BatchManagement.tsx`, auto-generated weekly recurring `course_schedules` on `start_date`'s day of week until `end_date` from `BatchModal.tsx`, propagated batch timing updates in `updateBatch` to `Scheduled` `course_schedules` rows, added drag-and-drop date/time rescheduling + inline session edit + persistent in-page calendar `view` mode across refreshes in `MasterCalendarView.tsx` & `ScheduleManagement.tsx`, and defaulted `ScheduleManagement` recurring day to `start_date`'s day. | Antigravity |
| **Dec 3, 2026** | Fixed `/ssh-app/admin/permissions` enforcement for non-`super_admin` roles (including `business_admin`): updated `usePermissions.ts` to check `is_enabled` and `visible_from` timestamps on `role_permissions`, mapped `AdminSidebar.tsx` `Teacher Availability` and `Course Schedule` items to `availability.manage` and `schedule.manage`, and wrapped `/admin/schedule` & `/admin/availability` routes in `<FeatureGate>` in `App.tsx`; synced rebuilt bundle to `public/ssh-app/`. | Antigravity |
| **Dec 3, 2026** | Implemented Phase 2 Modules 4, 6, and 7 in `src/SSH` with Module 12 controls: `phase2_modules_4_6_7.sql` (`gurus` linked via unique `profile_id` to `profiles(role='teacher')` with backfill, `student_course_feedback`, `parent_course_feedback`, `quizzes`, `quiz_questions`, `quiz_attempts`, `student_badges`), `gurus.ts` (including `syncTeachersToGurus`), `GurusPage.tsx` (`/gurus`, `/gurus/:slug`, `/teachers` with JSON-LD Person schema), `GuruManagement.tsx` (`/admin/gurus` pulling existing teachers from `profiles`), `GlossyHeader.tsx` & `FooterDynamic.tsx` & Menu CMS (`/gurus` links gated by `public_guru_directory`), `feedback.ts`, `FeedbackHub.tsx` (`/admin/feedback`), `quizzes.ts`, `QuizManager.tsx` (`/admin/quizzes`), `QuizRunnerPage.tsx` (`/quizzes/:quizId`), and `StudentQuizzesAndBadges.tsx`; synced rebuilt bundle to `public/ssh-app/`. | Antigravity |
| **Dec 4, 2026** | Enhanced `/ssh-app/schedule` calendar view course tiles in `MasterCalendarView.tsx` with thicker course title typography (`font-extrabold`) and a deterministic 8-theme gradient/accent-border color palette per course (preserving conflict red and cancelled gray states); added `MasterCalendarView.test.tsx` and synced rebuilt bundle to `public/ssh-app/`. | Antigravity |
| **Dec 4, 2026** | Implemented Member Management (`/admin/members`), Donation & Receipt Generation + Dynamic Receipt Template Editor (`/admin/donations`, `/admin/receipts`), Financial Dashboard & Reporting (`/admin/finance`), and Enterprise Course Executive Dashboard (`/admin/courses-overview` & inline toggle in `AdminDashboard.tsx`) with Supabase migration `20261204_members_donations_receipts_finance.sql`, jsPDF receipt/audit PDF generation, email delivery via `sendEmailViaAPI`, and `membersAndReceipts.test.ts`; synced rebuilt bundle to `public/ssh-app/`. | Antigravity |
| **Dec 4, 2026** | Fixed `courseExecutive.ts` batch & attendance aggregation by joining `batches` to `courses` via `batch_courses` (and `course_schedules.batch_id` fallback) instead of a non-existent `batches.course_id` column; rebuilt and synced to `public/ssh-app/`. | Antigravity |
| **Dec 4, 2026** | Added optional Gurukul-filtered Course selector to `BatchModal.tsx` (persisting via `batch_courses`), enhanced `courseExecutive.ts` `classes_completed` calculation (Completed status + past non-cancelled sessions + distinct `attendance_records.class_date`), and registered `member_management`, `donation_receipt_management`, `financial_dashboard`, and `enterprise_course_dashboard` feature toggles in `featureFlags.ts`, `App.tsx`, `AdminSidebar.tsx`, and `AdminDashboard.tsx` for `/ssh-app/admin/permissions` control; rebuilt and synced to `public/ssh-app/`. | Antigravity |
| **Dec 4, 2026** | Removed Estimated Revenue from `EnterpriseCourseDashboard.tsx` & `courseExecutive.ts`, added `/admin/course-executive` route alias in `App.tsx`, added per-batch decrypted Student Details (`Name`, `Age`, `Location`, `Attendance`) to `EnterpriseCourseDashboard.tsx`, and added permission search filtering in `AdminPermissionManagement.tsx`; rebuilt and synced to `public/ssh-app/`. | Antigravity |
| **Dec 4, 2026** | Added dedicated routes for Donation & Receipt Management (`/admin/donations/issue`, `/admin/donations/:receiptId/reissue`, `/admin/donations/templates`, `/admin/donations/templates/new`, `/admin/donations/templates/:templateId/edit`), added pre-issue live receipt Preview, automatic email delivery + resend + Edit & Reissue workflow, and Supabase Storage PDF persistence in a dedicated `receipts` bucket (`EYGI/REC/YYYY/MM/XXXX` 4-digit receipt numbering, donor type omitted from receipt output); rebuilt and synced to `public/ssh-app/`. | Antigravity |
| **Dec 4, 2026** | Synchronized `Phase 2 PRD.md` and `Phase 2 Implementation Plan.md` with all completed Phase 2 modules, separating Dec 4 Enterprise Ops & Finance into **Module 13** (distinct from pending Module 1 Public Portal Redesign & Module 2 Automated SumUp Public Donation Checkout). | Antigravity |
| **Dec 4, 2026** | Wrapped `TeacherAdminDashboard.tsx` (`/dashboard/teacher_admin/:module`) in `<RefreshProvider>` so embedded admin modules (`TeacherManagement`, `StudentManagement`, `CourseManagement`, `BatchManagement`, etc.) resolve `useRefresh()` without throwing; rebuilt and synced to `public/ssh-app/`. | Antigravity |
| **Dec 4, 2026** | Added an Admin-style left-hand sidebar (`w-64` desktop + mobile drawer, categorized collapsible sections, `RoleSwitcherDropdown`, and Sign Out) to `TeacherAdminDashboard.tsx` and updated `App.tsx` (`isPortalShellRoute`) so `/dashboard/teacher_admin/:module` renders with the full portal shell; rebuilt and synced to `public/ssh-app/`. | Antigravity |
| **Dec 4, 2026** | Enabled full `teacher_admin` data & enrollment access: added `20261204_teacher_admin_rls.sql` updating `public.is_app_admin()` to include `teacher_admin` (via `profiles.role` and `user_roles.role`), added `teacher_admin` to `COMPONENT_PERMISSIONS` in `usePermissions.ts`, and added `enrollments` (`EnrollmentManagement`), `course-executive` (`EnterpriseCourseDashboard`), `analytics` (`AdminAnalytics`), permission-aware sidebar filtering (`isSuperAdminRole()`), + `/` redirect on sign-out in `TeacherAdminDashboard.tsx`; rebuilt and synced to `public/ssh-app/`. | Antigravity |
| **Dec 4, 2026** | Fixed `PermissionContext.tsx` (`isFeatureEnabled` & `isMenuVisible`) to evaluate `registeredFeatureKeys` from `permissions` so disabling/unchecking a feature (such as `public_guru_directory` for `public`) hides `/gurus` from `GlossyHeader.tsx` & `FooterDynamic.tsx` and gates `/gurus` routes; rebuilt and synced to `public/ssh-app/`. | Antigravity |
| **Dec 4, 2026** | Implemented Priority+ overflow **More ▾** dropdown in `GlossyHeader.tsx` using `ResizeObserver` so adding 7+ menu items never clips or distorts the desktop glossy pill navbar; rebuilt and synced to `public/ssh-app/`. | Antigravity |
| **Dec 4, 2026** | Raised `GlossyHeader.tsx` & `More ▾` dropdown `z-index` (`z-[100]` / `z-[120]`), added `relative z-50` on the header bar & `<nav>` containers while lowering the sibling `RollingText` ticker to `z-10` so `More ▾` always renders above the ticker, and added URL-synced tab routes `/dashboard/teacher/:tab` and `/dashboard/parent/:tab` in `App.tsx`, `TeacherDashboard.tsx`, and `ParentsDashboard.tsx`; rebuilt and synced to `public/ssh-app/`. | Antigravity |
| **Dec 4, 2026** | Passed `variant="sidebar"` to `RoleSwitcherDropdown` in `TeacherAdminDashboard.tsx` so the role switcher opens upward (`bottom-full`) above the sidebar footer; rebuilt and synced to `public/ssh-app/`. | Antigravity |
| **Dec 5, 2026** | Exposed all built-in header options (`Live Schedule`, `Gurus`, `← eYogi Gurukul` via `#main-site`, `Sign In`, `Register Now`) in `/ssh-app/admin/content/header-menu` (`HeaderMenuManagement.tsx` keeping SSH-app `Home` `/` distinct from `#main-site`), and redesigned `Sign In` & `Register Now` in `GlossyHeader.tsx` into a matching glossy pill container; rebuilt and synced to `public/ssh-app/`. | Antigravity |
| **Dec 5, 2026** | Updated `App.tsx` to close `WebsiteAuthModal` on route navigation (`setIsAuthModalOpen(false)`), and modernized `WebsiteAuthModal.tsx` (`z-[150]` above header/ticker, backdrop click-to-close, pinned gradient header with `Sign In | Register` segmented pill switcher, and `max-h-[90vh]` scrollable body); rebuilt and synced to `public/ssh-app/`. | Antigravity |
| **Dec 5, 2026** | Fixed `GlossyHeader.tsx` to cap desktop nav slots strictly at 7 (`6` links + `More ▾` when `navLinks.length > 7`, or all `<= 7` links) without `ResizeObserver` width-shrinking across portals (`max-w-[1536px]`, compact right-side user pill `max-w-[140px] xl:max-w-[180px]`), and removed stray `isEditProfileRoute` reference from `ProfileTab` in `ParentsDashboard.tsx` (retaining `isEditProfileRoute` only in top-level `ParentsDashboard`); rebuilt and synced to `public/ssh-app/`. | Antigravity |
| **Dec 5, 2026** | Made `GlossyHeader.tsx` consistent across all non-admin portals by evaluating `public` role `role_permissions` (`live_course_schedule`, `public_guru_directory`) and reserving **7 total pill slots** including `← eYogi Gurukul` (`maxNavSlots = headerActions.showMainSite ? 6 : 7`); redesigned logged-in header controls (`RoleSwitcherDropdown.tsx` + Dashboard pill + Sign Out) to match the glossy pill nav bar; enabled `WhatsAppStickyButton` on Parent/Teacher/Student portals (`!isPortalShellRoute` in `App.tsx`); and added single-flow Add Child + Course Enrollment (`AddChildModal.tsx` optional/preselected course) plus quick-enroll actions in `ParentsDashboard.tsx` (`My Children` card button, `Enrollments` tab CTA, and Quick Enroll modal). | Antigravity |
| **Dec 5, 2026** | Stacked `WhatsAppStickyButton.tsx` above `ChatBotTrigger` on `/dashboard/*` routes (`bottom-24 sm:bottom-20` vs `bottom-6`) to eliminate overlap; wired `QuizManager` (`mode="teacher"`) and `FeedbackHub` (`mode="teacher"`) into `TeacherDashboard.tsx` and `StudentQuizzesAndBadges` + `FeedbackHub` (`mode="parent"`) into `ParentsDashboard.tsx` gated by `isFeatureEnabled('quiz_management')` & `isFeatureEnabled('bidirectional_feedback')`; and restricted Multi-Role assignment in `UserFormModal.tsx` (`canManageMultiRole`, `allowMultiRole={false}` from `TeacherStudentManagement.tsx`) to admin roles only (`admin`, `super_admin`, `business_admin`). | Antigravity |
| **Dec 5, 2026** | Scoped Quizzes and Feedback strictly by enrollment/assignment: `StudentQuizzesAndBadges.tsx` and `FeedbackHub.tsx` (`mode="parent"`) now resolve `enrollments` + `batch_students` (+ `enrolledCourseIds` from `ParentsDashboard.tsx`) so parents only view quizzes and submit/view feedback for courses their children are enrolled in; `QuizManager.tsx` (`mode="teacher"`) and `FeedbackHub.tsx` (`mode="teacher"`) now scope courses (`getTeacherCourses`), batches, students, quizzes, attempts, and feedback strictly to the teacher's assigned courses/batches. | Antigravity |
| **Dec 5, 2026** | Added `QuizManager` (`quizzes`) and `FeedbackHub` (`feedback`) modules to `TeacherAdminDashboard.tsx` (`/dashboard/teacher_admin/quizzes`, `/dashboard/teacher_admin/feedback`); added `PortalMenuManagement.tsx` and a **Portal Menus** tab (`portal-menus`) in `ContentManagement.tsx` (`/admin/content/portal-menus`) to manage Parent, Teacher, Student, and Teacher Admin portal menus in `dynamic_menus`; and added Quiz & Feedback Quick Actions tiles with modernized card grids & URL-synced navigation in both `ParentsDashboard.tsx` (`HomeTab`) and `TeacherDashboard.tsx` (`Overview`). | Antigravity |
| **Dec 5, 2026** | Fixed `createMenuItemInDB` in `menus.ts` to honor `item.menu` (`item.menu \|\| item.metadata?.menuType \|\| 'header'`) and added `PortalMenuManagement.tsx` cleanup of misplaced `/dashboard/*` header items (plus `/dashboard/` guard in `GlossyHeader.tsx`) so portal menus stay isolated to `/admin/content/portal-menus`; aligned `TeacherAdminDashboard.tsx` sidebar categories with `AdminSidebar.tsx` (`Teacher Management` category with `Teachers`, `Course Assignments`, `Teacher Availability`), fixed `usePermissions.ts` `canAccessResource` to check `rolePermissionsMap` for active multi-role users, replaced `TeacherAdminOverview` menu cards with detailed 8-metric operational stats, and compacted stats & quick-action tiles in `ParentsDashboard.tsx` & `TeacherDashboard.tsx`. | Antigravity |
| **Dec 5, 2026** | Added a filterable **Recent Activities** feed to `TeacherAdminOverview` (`TeacherAdminDashboard.tsx`) covering Teacher registrations, Course assignments, Compliance submissions, Course created/updated, Batch created/updated, and Student enrollments with clickable module navigation, and expanded `TeacherDashboard.tsx` `recentActivity` to include Course and Batch created/updated events alongside enrollments and certificates. | Antigravity |
| **Dec 5, 2026** | Hardened `GlossyHeader.tsx` `Gurus` & `Live Schedule` visibility checks: normalized URL matching (`normalizeNavPath` stripping `/ssh-app` and trailing slashes + `builtInKey`/label checks) so inactive `Gurus` rows in `menu_items` are never re-injected, added `visible_from` evaluation for `public` `role_permissions`, and removed the logged-in `isMenuVisible` fallback when `public` permissions are queried. | Antigravity |
| **Dec 5, 2026** | Consolidated feature-toggle & permission evaluation into `PermissionContext.tsx` as the single source of truth: integrated `useWebsiteAuth()` into `getUserRole()`, loaded `publicFeatureFlags` alongside `activeRole` flags (with realtime `role_permissions` updates), exposed `isPublicMenuVisible()`, unified `canAccess()` & `hasAnyPermission()` with `registeredFeatureKeys` / `isFeatureActive()`, and updated `GlossyHeader.tsx` to use `isPublicMenuVisible` directly so `Live Schedule` and `Gurus` toggle consistently across all roles. | Antigravity |
| **Dec 5, 2026** | Replaced PostgREST embedded `permissions(...)` join in `PermissionContext.tsx` with flat `permissions` + `role_permissions` queries joined in memory by `permission_id` and mapped via `DEFAULT_FEATURE_CATALOG` (`(resource, action) -> feature_key`), ensuring features toggled on/off in `/admin/permissions` (even when `permissions.feature_key` is `NULL` or `is_active` varies) resolve identically and deterministically without flip-flopping. | Antigravity |
| **Dec 5, 2026** | Added resilient schema fallbacks in `PermissionContext.tsx` (`fetchAllPermissions` falling back to `id, resource, action` if `feature_key` column is absent; `fetchRolePermissionRows` falling back to `permission_id, role` if `visible_from` is absent) and added functional test suite `src/SSH/src/contexts/__tests__/PermissionContext.test.tsx` (`TC-SSH-PERM-01..05`). | Antigravity |
| **Dec 5, 2026** | Fixed `PermissionContext.tsx` `registeredFeatureKeys` to populate strictly from rows present in the DB `permissions` table (never pre-populating unsynced `DEFAULT_FEATURE_CATALOG` entries as denied) and added `schedule.read` / `gurus.view` canonical aliases so `Live Schedule` renders reliably whenever permitted while disabled `Gurus` stays hidden (`TC-SSH-PERM-06`). | Antigravity |
| **Dec 5, 2026** | Added server-side Next.js API route `GET /api/ssh/permissions/flags` (`src/app/api/ssh/permissions/flags/route.ts`) using `supabaseSecretKey` (`adminClient`) to read `permissions` and `role_permissions` (`public` + `activeRole`) bypassing anon/non-admin RLS, and updated `PermissionContext.tsx` to fetch from `/api/ssh/permissions/flags` first with direct Supabase client fallback (`TC-SSH-PERM-07`). | Antigravity |
| **Dec 5, 2026** | Completed `ssh-app` security & dependency audit: ran `npm audit fix` in `src/SSH` (resolved critical `cross-spawn` and runtime `dompurify`, `react-router`, `react-router-dom`, `terser`, `ws` vulnerabilities; reduced total advisories from 22 to 16 dev/build-only & breaking-upgrade `@effect/platform`), and sanitized all remaining `dangerouslySetInnerHTML` / `innerHTML` sinks via `sanitizeHtml` in `TeacherDetailView.tsx`, `BulkCourseAssignmentModal.tsx`, `RichTextEditor.tsx`, `HomePageCMSEditor.tsx`, `PublicSchedulePage.tsx`, and `CourseDetailPage.tsx`. | Antigravity |
| **Dec 5, 2026** | Added `created_at` and `updated_at` fields to `calendarSchedules` items in `PublicSchedulePage.tsx` to satisfy the `CourseSchedule[]` TypeScript interface. | Antigravity |
| **Dec 5, 2026** | Extracted shared `PortalPillNav.tsx` matching `GlossyHeader.tsx`'s glossy pill nav bar pattern (7-slot cap with `More ▾` overflow dropdown, orange-to-red active pill gradient) and applied it to `/dashboard/teacher` (`TeacherDashboard.tsx`) and `/dashboard/parent` (`ParentsDashboard.tsx`); hid the `RollingText` page ticker in `GlossyHeader.tsx` when signed in (`!websiteUser`) and adjusted `<main>` top padding in `App.tsx` (`pt-16 lg:pt-20` vs `pt-28 lg:pt-32`); rebuilt and synced to `public/ssh-app/`. | Antigravity |
| **Dec 8, 2026** | Added `/api/ssh/public-stats` to count student profiles server-side under the Supabase secret key; routed the shared home/Gurukul student statistic through this count-only endpoint, load local `.env.local`, surface safe API/invalid-response errors, and prevent loading or failed counts from appearing as `0+`; documented its Vite-to-Next dev proxy dependency and covered client and route behavior in `users.test.ts` and `publicStatsRoute.test.ts`. | Copilot |
| **Dec 9, 2026** | Added `src/SSH/migrations/20261209_parent_child_profiles_enrollments_rls.sql` with `SECURITY DEFINER` helpers (`is_app_parent`, `is_parent_of_student`, `get_next_student_id`) and parent RLS policies on `public.profiles` (SELECT/INSERT/UPDATE own children with `role = 'student'`) and `public.enrollments` (SELECT/INSERT pending enrollments for self or children); updated `generateNextStudentId` and `createChild` (`profiles_student_id_key` `23505` retry) in `children.ts`, synced parent address in `AddChildModal.tsx` & `ParentsDashboard.tsx` (with nested `address` & `user` fallbacks), surfaced errors in `handleAddChild`, and rebuilt/synced to `public/ssh-app/`. | Antigravity |
| **Dec 11, 2026** | Added `src/SSH/migrations/20261211_teacher_batches_students_rls.sql` with `SECURITY DEFINER` helpers (`is_teacher_of_batch`, `is_teacher_of_course`, `is_teacher_of_student`) and RLS policies for teachers on `batches`, `batch_students`, `batch_courses`, `batch_progress`, `profiles`, `enrollments`, `gurukuls`, and `course_assignments` (plus student/parent `SELECT` on `batch_students`); enabled single-flow active child creation (`status: 'active'`) and auto-approved parent-initiated child enrollments (`status: 'approved'` in `enrollInCourse`, `ParentsDashboard.tsx`, `children.ts`, and `enrollments_student_parent_insert` in `20261209_parent_child_profiles_enrollments_rls.sql`). | Antigravity |
| **Dec 21, 2026** | Fixed production `yarn build` failure at `yarn build:ssh` because `yarn` is not installed on CI/agents: changed root `package.json` `"build"` script from `next build && yarn build:ssh` to `next build && pnpm run build:ssh`. Verified `pnpm run build` exits 0 (Next.js + SSH Vite build + SSH file copy to `public/ssh-app/`). Also investigated Netlify `<Html> should not be imported outside of pages/_document` error: zero `next/document`/`<Html>` imports exist in current `src/` — the error came from a stale Netlify `.next` cache, not source code; `next build` passes cleanly (all 29 routes incl. `/404`) after removing `.next`. | FreeAgentCoder |
