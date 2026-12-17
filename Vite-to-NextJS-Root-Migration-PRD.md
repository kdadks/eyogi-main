# Product Requirements Document (PRD) & AI Agent Execution Blueprint: Vite (`src/SSH`) to Root Next.js Migration

> **Project:** eYogi Platform & SSH Gurukul University Consolidated Ecosystem  
> **Target Version:** Consolidated Root Next.js Architecture (`/` = Unified Public Site + SSH LMS + Custom Admin CMS)  
> **Execution Stage:** **Stage B — Executed AFTER Stage A ([Payload-Neon-Removal-and-SSH-Root-Migration-Plan.md](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/Payload-Neon-Removal-and-SSH-Root-Migration-Plan.md))**  
> **Precondition (Stage A Complete):** PayloadCMS, Neon (`DATABASE_URI`), UploadThing, and old root `(frontend)`/`(payload)`/`collections` are already removed; public CMS data/pages live in Supabase & `src/SSH/`; root Next.js serves `/api/*` and temporarily rewrites `/` -> `/ssh-app/index.html`.  
> **Date:** December 16, 2026  
> **Status:** Approved Planning & Architecture PRD (Ready for Stage B Execution)  
> **Companion Plans:** [Payload-Neon-Removal-and-SSH-Root-Migration-Plan.md](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/Payload-Neon-Removal-and-SSH-Root-Migration-Plan.md), [Phase 2 PRD.md](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/Phase%202%20PRD.md), [Phase 2 Design.md](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/Phase%202%20Design.md), [Architecture.md](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/Architecture.md), [memory.md](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/memory.md)

---

## 1. Executive Summary & Non-Negotiable Directives

This PRD defines all functional, visual, technical, and AI-agent operational requirements to migrate the entire SSH University application (`src/SSH/` — Vite `7.3.7` + React `18.3.1` + React Router `7.18.4` + Tailwind CSS `4.1.12`) into the **root Next.js (`15.5.28`) App Router** application while integrating all retained public eYogi content into Supabase and retiring PayloadCMS, Neon (`DATABASE_URI`), UploadThing, and `src/SSH/`.

### Core Mandate for Executing AI Agents
1. **Maintain 100% of SSH-App's Look and Feel:** Every color palette, gradient, typography family (`League Spartan`), header gloss, rolling text banner, sunrise hero animation, card elevation, portal pill navigation bar, admin sidebar shell, modal z-index layer, custom CSS rule, and mobile responsive behavior in `src/SSH/` MUST remain visually identical unless explicitly instructed otherwise by the user.
2. **Zero Functional Regressions:** Every Student, Parent, Teacher, Teacher Admin, Business Admin, Super Admin, and Public workflow documented in `Architecture.md`, `memory.md`, `Phase 2 PRD.md`, and `Test.md` MUST continue working identically after moving from Vite to Next.js.
3. **Verify, Never Assume:** Never mix Payload's Tailwind v3 dark/red-orange root layout styles (`from-orange-400 to-red-600`, `src/app/(frontend)/globals.css`) with SSH's styles (`from-orange-50 via-white to-red-50`, Tailwind v4 `src/SSH/src/index.css`). Replace the Payload styling layer cleanly with SSH's design system during consolidation.
4. **Preserve Server Security & Encryption Keys:** Never expose `SUPABASE_SECRET_KEY` to client code, never change `VITE_ENCRYPTION_KEY` -> `NEXT_PUBLIC_ENCRYPTION_KEY` key value (or legacy `U2FsdGVkX1...` ciphertext breaks), and never weaken Supabase RLS or private storage buckets (`documents-secure`, `certificates`, `receipts`).
5. **Single Admin Panel Only:** Both public website CMS (`/admin/content`, `/admin/media`) and LMS/Finance/Governance (`/admin/*`) live exclusively inside the **same SSH Custom Admin (`AdminLayout` + `AdminSidebar`)**. Never introduce a second admin UI during Stage A or Stage B.

---

## 2. Verified Current Project Scan Summary

| Property | Current Root (`/` — Payload/Next.js) | Current SSH (`src/SSH/` — Vite SPA) | Post-Migration Root (`/`) |
| :--- | :--- | :--- | :--- |
| **Framework** | Next.js `15.5.28` (`output: 'standalone'`) | Vite `7.3.7` + Express (`server.mjs`) | Next.js `15.5.x` App Router (`output: 'standalone'`) |
| **React** | `react` `^19.0.0`, `react-dom` `^19.0.0` | `react` `^18.3.1`, `react-dom` `^18.3.1` | Single root React 19 tree (with verified v19 library shims/replacements) |
| **Routing** | App Router (`src/app/(frontend)`, `src/app/(payload)`, `src/app/api`) | `react-router-dom` `^7.18.4` (`66` files in `src/SSH/src/`, `basename="/ssh-app"`) | Next.js App Router at `/` + 301/308 redirects from `/ssh-app/*` to `/*` |
| **Styling** | Tailwind CSS `^3.4.3`, `src/app/(frontend)/globals.css`, `tailwind.config.mjs` (excludes `src/SSH`) | Tailwind CSS `^4.1.12` + `@tailwindcss/postcss`, 1,130-line `src/SSH/src/index.css` | Unified **Tailwind CSS v4** (`@tailwindcss/postcss`) preserving `src/SSH/src/index.css` verbatim |
| **Database** | Neon Postgres (`@payloadcms/db-postgres`) + Supabase (`src/app/api/ssh/*`) | Supabase PostgreSQL (`60+` tables, RLS, Realtime, PKCE Auth) | **Supabase PostgreSQL only** |
| **File Storage** | UploadThing (`@payloadcms/storage-uploadthing`) | Supabase Storage (`media`, `certificates`, `certificate-templates`, `compliance-files`, `documents-secure`, `receipts`) | **Supabase Storage only** |
| **Custom Server** | Next.js Route Handlers (`src/app/api/*`) | `src/SSH/server.mjs` (UploadThing + `/api/watermark/preview` via `sharp`) & `src/SSH/src/pages/api/admin/storage-*.ts` | Next.js Route Handlers only (`/api/ssh/*`, `/api/auth/*`, `/api/admin/*`, `/api/watermark/*`, `/api/send`, etc.) |
| **Build Output** | `.next` + `yarn build:ssh` (`copy-ssh-files.js` -> `public/ssh-app/`) | `src/SSH/dist/` | Single `yarn build` (`next build`); zero `src/SSH/` and zero `public/ssh-app/` |

---

## 3. Complete Look-and-Feel Preservation Specification (SSH-App Design System)

Agents executing UI/CSS migration **MUST NOT** modify SSH-App styling to match the old Payload site or introduce generic shadcn/Next defaults. Preserve every token and layout behavior below:

### 3.1 Global Shell, Colors, Gradients & Typography
- **Root Page Canvas (`src/SSH/src/App.tsx`):** `min-h-screen bg-gradient-to-br from-orange-50 via-white to-red-50`. **Do NOT** keep root `src/app/(frontend)/layout.tsx`'s `bg-gradient-to-tl from-orange-400 to-red-600`!
- **Font Family (`src/SSH/index.html`):** Load `League Spartan` (`weights: 400, 500, 600, 700, 800`, `subsets: ['latin']`, `display: 'swap'`) via `next/font/google` in root `src/app/layout.tsx`. Remove conflicting root fonts (`Anta`, `Great_Vibes`, dark theme forcing `html[data-theme]`) unless specifically needed by an explicitly migrated legacy Payload page.
- **Brand Gradients & Buttons (`src/SSH/src/index.css`, `Button.tsx`):**
  - Brand gradient (`.gradient-bg`, `.gradient-text`, `.rolling-text-container`, `.btn-glow`, active nav pills): `linear-gradient(135deg, #f97316, #dc2626)` (Tailwind `from-orange-500 to-red-600`).
  - `Button` variants (`src/SSH/src/components/ui/Button.tsx`): Keep `primary` (`bg-orange-600 hover:bg-orange-700`), `secondary` (`bg-blue-600 hover:bg-blue-700`), `outline`, `ghost`, `danger` (`bg-red-600 hover:bg-red-700`), ripple animation (`createRipple`), `cursor-pointer`, and exact heights (`sm: min-h-[32px]`, `md: min-h-[36px]`, `lg: min-h-[40px]`).
  - **Rule:** Do not overwrite `src/SSH/src/components/ui/*` (`Button`, `Card`, `Badge`) with root's Payload shadcn `src/components/ui/*` primitives. Keep SSH's UI primitives or namespace any public-blog extras carefully.

### 3.2 CSS Engine & Custom Animations (`src/SSH/src/index.css` — 1,130 lines)
- **Use Tailwind v4 (`tailwindcss@^4.1.12` + `@tailwindcss/postcss@^4.1.13`) at root**, migrating `postcss.config.js` from `{ tailwindcss: {} }` to `{ '@tailwindcss/postcss': {}, autoprefixer: {} }`. Why: SSH uses `@import "tailwindcss";` (Tailwind v4 cascade, zero `bg-opacity-*` legacy behavior, v4 ring/border defaults, container/spacing scale). Switching back to Tailwind v3 would subtly alter paddings, borders, shadows, and colors across 159 SSH components.
- **Preserve ALL custom CSS rules from `src/SSH/src/index.css` verbatim**, including:
  - Sunrise Hero animations: `.sunrise-bg` (`@keyframes sunriseSky`), `.sunrise-sun` (`@keyframes sunRise`, `@keyframes sunPulse`), `.sunrise-rays` / `.sunrise-ray:nth-child(1..12)` (`@keyframes rayGlow`), `.sunrise-horizon-glow` (`@keyframes horizonGlow`), `.sunrise-cloud` (`1..3`, `cloudFloat`, `cloudAppear`), `.sunrise-content` (`contentReveal`).
  - Rolling Banner & Header Gloss: `.rolling-text-container`, `.rolling-text` (`@keyframes roll` `-50%`), `.glossy-header` + `@supports not (backdrop-filter: blur(20px))`, `.nav-link-shine`, `.logo-glow`, `.gradient-text-enhanced`, `.btn-glow`, `.mobile-menu-backdrop`.
  - Cards & Utilities: `.card-hover`, `.spinner`, `.container-max`, `.section-padding`, `.section-padding-first`, `.seo-content`, `.line-clamp-2/3`, `.animate-slide-up`.
  - Quill WYSIWYG Fixes: `.ql-editor li > p`, `.ql-snow .ql-editor li > p`, `.ql-editor .ql-indent-1..3` AND `src/SSH/src/components/styles/quill-preview.css`.
  - Mobile Form/Select/Touch Rules: `@media (max-width: 640px)` (`html { font-size: 14px }`, `select { font-size: 13px !important; height: 2.25rem !important }`), `.touch-manipulation`, `@media (prefers-reduced-motion: reduce)`.
  - Preserve `html { scroll-behavior: auto !important; }` — do **not** bring over root `LenisProv` smooth-scroll overrides unless scoped!

### 3.3 Shell Isolation & Navigation Chrome (Critical Structural Parity)
In `src/SSH/src/App.tsx`, route chrome switches cleanly by route group. In Next.js App Router, model this using **Route Groups** (`src/app/(site)/layout.tsx`, `src/app/(portal)/layout.tsx`, `src/app/(admin)/layout.tsx`) OR client pathname shell detection matching the exact rules below:
1. **Public Routes (`/`, `/about`, `/courses`, `/courses/[id]`, `/gurukuls`, `/gurukuls/[slug]`, `/gurus`, `/gurus/[slug]`, `/teachers`, `/schedule`, `/schedule/[scheduleId]`, `/policies`, `/policies/[slug]`, `/legal/[slug]`, `/certificates/[certificateNumber]`, `/contact`, `/quiz-answer`, plus migrated CMS `/hinduism`, `/faq`, `/forms`, `/membership`, `/donation`, `/search`):**
   - Renders `PageTracker`, `GlossyHeader` (including fixed glassy bar, `RoleSwitcherDropdown`, auth triggers, and `RollingText` ticker ONLY when signed out `!websiteUser`), `<main className={websiteUser ? 'pt-16 lg:pt-20' : 'pt-28 lg:pt-32'}>`, `FooterDynamic`, `CookieConsentBanner`, and `WhatsAppStickyButton`.
2. **User Dashboard Routes (`/dashboard`, `/dashboard/student`, `/dashboard/teacher`, `/dashboard/teacher/*`, `/dashboard/parent`, `/dashboard/parent/*`, `/dashboard/business_admin`, `/materials/[materialId]`, `/quizzes/[quizId]`):**
   - Renders `GlossyHeader`, `<main className={websiteUser ? 'pt-16 lg:pt-20' : 'pt-28 lg:pt-32'}>`, `WhatsAppStickyButton`.
   - **No `FooterDynamic` and no `CookieConsentBanner`** on `/dashboard/*` routes (`App.tsx` lines 605 & 624).
   - Preserves `PortalPillNav` responsive cap (`4` mobile, `5` tablet, `compactMaxSlots={5}` under `1440px` MacBook Air width, `maxSlots={7}` desktop with `More ▾` dropdown).
3. **Admin & Teacher Admin Shell Routes (`/admin/*` excluding `/admin/login`, and `/dashboard/teacher_admin/*`):**
   - **Must NOT render `GlossyHeader`, `FooterDynamic`, `PageTracker`, `CookieConsentBanner`, or `WhatsAppStickyButton` (`isPortalShellRoute === true`)**.
   - `/admin/*` wraps children in `AdminProtectedRoute` -> `AdminLayout` (`EncryptionStatusBanner` + fixed/drawer `AdminSidebar` 7 collapsible groups + `AdminHeaderNew` + `<main className="p-6">`) + `RefreshProvider`.
   - `/dashboard/teacher_admin/*` wraps children in `ProtectedRoute` (`['teacher_admin', 'admin', 'super_admin']`) + `TeacherAdminDashboard` (its own self-contained sidebar shell).
4. **Global App Overlays & Modals:**
   - `Toaster` (`react-hot-toast`, `position="top-right"`, translucent frosted glass styling) + `sonner` Toaster where used.
   - `WebsiteAuthModal` mounted at root provider level.
   - Preserve explicit high modal z-index layers (`z-[160]` for Teacher Create/Edit Course modals, `z-[170]` for Course Material Management modals) above `GlossyHeader` (`z-[100]`).

---

## 4. Complete Route & Component Mapping Matrix (Vite -> Next.js App Router)

Every `react-router-dom` route in `src/SSH/src/App.tsx` MUST map 1:1 to a Next.js App Router path at `/` (plus permanent redirects for `/ssh-app/:path*` -> `/:path*`):

### 4.1 Public, Auth & Shared LMS Routes
| Current Vite Route (`App.tsx`) | Target Next.js App Router File (`src/app/...`) | Source Component / Page | Auth / Gate |
| :--- | :--- | :--- | :--- |
| `/` | `(site)/page.tsx` | `HomePage` | Public |
| `/about` | `(site)/about/page.tsx` | `AboutPage` | Public |
| `/contact` | `(site)/contact/page.tsx` | `ContactPage` (preserve existing route/toggle per Module 1 decision) | Public |
| `/courses`, `/courses/:id` | `(site)/courses/page.tsx`, `(site)/courses/[id]/page.tsx` | `CoursesPage`, `CourseDetailPage` | Public |
| `/gurukuls`, `/gurukuls/:slug` | `(site)/gurukuls/page.tsx`, `(site)/gurukuls/[slug]/page.tsx` | `GurukulPage`, `GurukulDetailPage` | Public |
| `/gurus`, `/gurus/:slug`, `/teachers` | `(site)/gurus/page.tsx`, `(site)/gurus/[slug]/page.tsx`, `(site)/teachers/page.tsx` | `GurusPage` | `FeatureGate('public_guru_directory')` |
| `/schedule`, `/schedule/:scheduleId` | `(site)/schedule/page.tsx`, `(site)/schedule/[scheduleId]/page.tsx` | `PublicSchedulePage` | Public (`live_course_schedule`) |
| `/policies`, `/policies/:slug` | `(site)/policies/page.tsx`, `(site)/policies/[slug]/page.tsx` | `PublicPoliciesPage` | `FeatureGate('public_policies_directory')` |
| `/legal/:slug` | `(site)/legal/[slug]/page.tsx` | `LegalPageDisplay` | Public |
| `/certificates/:certificateNumber` | `(site)/certificates/[certificateNumber]/page.tsx` | `CertificateViewer` | Public |
| `/quiz-answer` | `(site)/quiz-answer/page.tsx` | `QuizAnswerPage` | Public / Token |
| `/materials/:materialId` | `(site)/materials/[materialId]/page.tsx` | `SecureMaterialViewer` (`ssr: false` wrapper) | `ProtectedRoute` + `FeatureGate('course_materials_drm')` |
| `/quizzes/:quizId` | `(site)/quizzes/[quizId]/page.tsx` | `QuizRunnerPage` | `ProtectedRoute` + `FeatureGate('quiz_management')` |
| `/auth/[[...slug]]` & `/reset-password` | `(site)/auth/[[...slug]]/page.tsx`, `(site)/reset-password/page.tsx` | `AuthRedirect` (or `SignInPage`/`SignUpPage`), `ResetPasswordPage` | Public |
| **Migrated Payload Public Routes** | `(site)/hinduism/**`, `faq/**`, `author/[slug]`, `membership`, `forms`, `donation`, `privacy-policy`, `search` | Supabase-backed CMS Blog/FAQ/Forms/Membership/Donations | Public |

### 4.2 Portal Dashboards (`/dashboard/*`)
| Current Vite Route | Target Next.js App Router File | Source Component | Guard |
| :--- | :--- | :--- | :--- |
| `/dashboard` | `(portal)/dashboard/page.tsx` | `DashboardPage` | `ProtectedRoute` |
| `/dashboard/student` | `(portal)/dashboard/student/page.tsx` | `StudentDashboard` | `ProtectedRoute('student')` |
| `/dashboard/teacher`, `/dashboard/teacher/:tab` | `(portal)/dashboard/teacher/page.tsx`, `(portal)/dashboard/teacher/[tab]/page.tsx` | `TeacherDashboard` (excluding explicit `/students`, `/schedule`, `/availability`) | `ProtectedRoute('teacher')` |
| `/dashboard/teacher/students` | `(portal)/dashboard/teacher/students/page.tsx` | `TeacherStudentManagement` | `ProtectedRoute('teacher')` |
| `/dashboard/teacher/schedule`, `/dashboard/teacher/availability` | `(portal)/dashboard/teacher/schedule/page.tsx`, `(portal)/dashboard/teacher/availability/page.tsx` | `TeacherSchedulePortalPage` | `ProtectedRoute(['teacher','admin','super_admin'])` |
| `/dashboard/parent`, `/dashboard/parent/edit-profile`, `/dashboard/parent/:tab` | `(portal)/dashboard/parent/page.tsx`, `edit-profile/page.tsx`, `[tab]/page.tsx` | `ParentsDashboard` | `ProtectedRoute('parent')` |
| `/dashboard/business_admin` | `(portal)/dashboard/business_admin/page.tsx` | `AdminDashboard` | `ProtectedRoute('business_admin')` |
| `/dashboard/teacher_admin`, `/dashboard/teacher_admin/:module` | `(admin)/dashboard/teacher_admin/page.tsx`, `[module]/page.tsx` | `TeacherAdminDashboard` (shell without `GlossyHeader`) | `ProtectedRoute(['teacher_admin','admin','super_admin'])` |

### 4.3 Admin Suite (`/admin/*`)
- `/admin/login` (`(site)` or dedicated `(auth)` without `AdminSidebar`) -> `AdminLogin`
- All protected admin routes share `(admin)/admin/layout.tsx` (`AdminProtectedRoute` -> `AdminLayout`) and map 1:1 to pages for:
  - `dashboard`, `users`, `permissions`, `courses`, `courses/new`, `courses/add`, `courses/[courseId]`, `courses/[courseId]/edit`, `course-assignments`, `enrollments`, `gurukuls`, `certificates`, `content`, `content/[tab]`, `media`, `analytics`, `batches`, `schedule`, `schedule/[scheduleId]`, `availability`, `gurus`, `feedback`, `quizzes`, `students`, `teachers`, `teachers/[teacherId]`, `teacher-approvals`, `compliance`, `documents`, `documents/templates`, `documents/create`, `documents/[id]/preview`, `policies`, `policies/templates`, `policies/[policyId]/preview`, `materials`, `invoice`, `payment`, `gdpr`, `audit-trail`, `reports`, `parent-student-binding`, `members`, `donations`, `donations/issue`, `donations/[receiptId]/reissue`, `donations/templates`, `donations/templates/new`, `donations/templates/[templateId]/edit`, `receipts`, `finance`, `courses-overview`, `course-executive`.
- **Important Next.js Routing Parity Rule:** Preserve modal-triggering deep links (`courses/[courseId]/edit`, `documents/create`, `documents/[id]/preview`, `policies/[policyId]/preview`, `donations/[receiptId]/reissue`, `content/[tab]`, `teachers/[teacherId]`)! In Next.js App Router, inspect `useParams()` + `usePathname()` consistently inside those client components just as `react-router-dom` did previously.

---

## 5. Technical Migration Requirements & Dependency Compatibility Matrix

| Package / Pattern in `src/SSH` | Issue in Next.js 15 / React 19 | Required Migration Action | Verification |
| :--- | :--- | :--- | :--- |
| `react-router-dom` (`66` files) | Client-only hash/browser router with `basename="/ssh-app"` | Replace `Link` with `next/link`; `useNavigate()` -> `useRouter()`; `useLocation()` -> `usePathname()` + `useSearchParams()` (wrapped in `<Suspense>`); `useParams()` -> `next/navigation` `useParams()`; `<Navigate>` -> `router.replace()` inside `useEffect` (returning `null` while redirecting). Update `ScrollLink.tsx` cleanly. | All links navigate smoothly; deep links reload without 404 |
| `react-quill@2.0.0` (`SafeReactQuill.tsx`, `RichTextEditor.tsx`) | Calls `ReactDOM.findDOMNode` which was **removed in React 19** (`TypeError: findDOMNode is not a function`) | Replace underlying package with React 19-compatible `react-quill-new` (drop-in Quill v2 wrapper preserving `quill@2.0.2` and `.ql-editor` DOM/CSS!) OR TipTap keeping `.ql-snow`/`.ql-editor` classes. Keep `SafeReactQuill.tsx` wrapper API (`value`, `onChange`, Quill `2.x` `clipboard.convert({ html })`). | `SafeReactQuill.test.tsx`, `PolicyManagement`, `LegalDocumentBuilder`, `CourseMaterialManagement` WYSIWYG typing & paste work with 0 runtime errors |
| `react-helmet-async` (`SEOHead.tsx`) | React 19 peer mismatch & SSR `<HelmetProvider>` complexity | Replace `SEOHead.tsx` with Next.js route `generateMetadata` where static/SSR, plus an internal `useEffect` DOM meta/JSON-LD helper (`src/SSH/src/components/seo/SEOHead.tsx` ALREADY uses `React.useEffect` on `document` — verify whether `react-helmet-async` is actually only an unused package in `package.json` and remove it!). | Check `<title>`, meta tags, and `<script type="application/ld+json">` on `/gurus`, `/courses`, `/schedule` |
| `pdfjs-dist@5.4.394` (`SecureMaterialViewer.tsx`, `CompleteCertificateEditor.tsx`) | References browser globals (`DOMMatrix`, `Canvas`, `window`) + worker file path (`/ssh-app/assets/pdf.worker.min.mjs`) | Always import dynamically (`dynamic(() => import(...), { ssr: false })`) or run only in client `useEffect`; copy `pdf.worker.min.mjs` to `public/assets/pdf.worker.min.mjs` or use version-pinned CDN worker URL consistently. | Viewing PDFs in `/materials/[materialId]` and Certificate Editor renders cleanly with zero SSR `DOMMatrix` crash |
| `jspdf@4.2.1`, `html2canvas@1.4.1`, `@react-pdf/renderer@4.3.0`, `crypto-js@4.2.0` | Heavy client libs; some depend on `stream`/`buffer`/`zlib`/`crypto` Node shims in webpack/browser | Isolate in `'use client'` modules; ensure `next.config.js` `webpack` `resolve.fallback` provides `{ fs: false, net: false, tls: false }` (and `crypto`/`stream`/`buffer` browser shims only if bundler warns). Verify `vite.config.ts` lines 82–91 polyfills are checked against Next build warnings. | PDF generation for Certificates, Donation Receipts, Legal NDAs, Policies, and `encryption.ts` AES decrypt pass |
| `@hookform/resolvers` (`^3.10.0` at root vs `^5.9.2` in SSH) | Zod v4 (`^4.6.7`) compatibility requires `@hookform/resolvers@^5.9.2` | Upgrade root `package.json` `@hookform/resolvers` to `^5.9.2` so `zodResolver(schema)` never throws Zod v4 runtime errors (`WebsiteAuthContext.test.tsx`). | `WebsiteAuthModal` & form validation pass |
| `import.meta.env.VITE_*` (`14` files) | Vite bundler macro; invalid or `undefined` in Next.js | Convert `import.meta.env.VITE_FOO` -> `process.env.NEXT_PUBLIC_FOO` (remember Next.js requires static `process.env.NEXT_PUBLIC_...` property access for inlining in client bundles!). Convert `import.meta.env.PROD` / `.DEV` -> `process.env.NODE_ENV === 'production'` / `'development'`. Keep legacy `VITE_*` fallback reads ONLY in server-side `process.env` helpers during transition. | Client Supabase URL/Key, AES `encryption.ts`, GA, WhatsApp number, and dev logging work |
| Hardcoded `/ssh-app` paths (`30` files) | Old mount prefix breaks assets, nav normalization, and email CTAs after moving to `/` | Strip `/ssh-app` prefix across all TS/TSX routes, logo `src` (`/Images/SSH_Logo.png`), `pdf.worker` paths, and transactional email templates (`parent-child-email.ts`, `enrollment-email.ts`, `activation-email.ts`). Add permanent `/ssh-app/:path*` -> `/:path*` redirects in `next.config.js` for backward compatibility. | Zero 404s on `/Images/*`, `/admin/*`, `/dashboard/*`, and legacy links |
| Express `server.mjs` & SSH `/pages/api/*` | Express server won't run in production Next.js | Port `POST /api/watermark/preview` (`sharp`) to `src/app/api/watermark/preview/route.ts`, port `storage-audit` & `storage-cleanup` to `src/app/api/admin/storage-*/route.ts` with mandatory Supabase Admin role verification, and remove hardcoded `src/SSH/.env` fallback from `src/app/api/ssh/*`. | Image watermarking and admin storage tools work in Next.js |
| `vite-plugin` / Vite asset imports (`import logoImage from '/Images/SSH_Logo.png'`) | Vite resolves public-root string imports (`'/Images/...'`), whereas Next.js/Webpack treats `'/Images/...'` imports differently | Replace static `import img from '/Images/...'` (`GlossyHeader.tsx` lines 11–12 etc.) with string URL paths `src="/Images/SSH_Logo.png"` or static imports from `@/../public/Images/...` compatible with Next.js (`<img>` vs `next/image`). Keep explicit `<img>` styling/classes intact so dimensions/aspect ratios never shift! | Zero Webpack module-not-found build errors & identical logo sizing |

---

## 6. Strict AI Agent Execution Rules & Step-by-Step Playbook

> **CRITICAL FOR AI AGENTS:** Execute phases strictly in order. Never skip verification gates, never mix Tailwind v3 Payload CSS with SSH Tailwind v4 CSS, and never run refactoring + deletion in the same unverified step.

### Rulebook: Mandatory Guardrails for Every Agent
1. **Visual Fidelity Check Before & After:** Capture baseline screenshots (via browser tooling or staging preview) of SSH-App's core screens BEFORE migrating each area:
   - Home (`/`) with Sunrise Hero, Stats, Gurukuls, Testimonials
   - `GlossyHeader` + `RollingText` ticker (signed out vs signed in at desktop `1440px` and compact laptop `1280px` & mobile `390px`)
   - Course Detail & Gurukul Directory (`/courses`, `/gurus`)
   - Live Schedule (`/schedule`) colorful tiles
   - Student, Parent, and Teacher Dashboards (`PortalPillNav`, Course Materials LMS modal & `/materials/[id]` split-pane Reader)
   - Admin Sidebar + `/admin/dashboard`, `/admin/documents/create`, `/admin/policies`, `/admin/teachers/[id]`
   Compare post-migration renders pixel/structure-by-structure. Any unintended margin, color, font, z-index, or overflow shift is a blocking defect.
2. **`'use client'` vs Server Component Boundaries:**
   - All existing SSH contexts (`AuthContext`, `WebsiteAuthContext`, `MultiRoleContext`, `PermissionContext`, `RefreshContext`), hooks, interactive pages, and components relying on React state/effects/browser APIs MUST declare `'use client'` at top of file.
   - Root `src/app/layout.tsx` remains a Server Component that loads `League_Spartan` font, wraps global styles (`globals.css` Tailwind v4), and mounts `<AppProviders>{children}</AppProviders>` (`AuthProvider -> WebsiteAuthProvider -> MultiRoleProvider -> PermissionProvider -> AppShell`).
   - Any component using `useSearchParams()` MUST be wrapped in `<Suspense fallback={<LoadingFallback />}>` per Next.js 15 App Router build rules so `next build` never fails during static optimization.
3. **Preserve Auth, Multi-Role & Permission Behavior:**
   - Do not modify `storageKey: 'eyogi-ssh-app-auth'` in client Supabase initialization (`supabase.ts`) so existing logged-in browser sessions remain valid.
   - Keep `PermissionContext.tsx` `featureFlagsLoaded` (`loadedRole === activeRole`) zero-flash guard intact so `/dashboard/teacher_admin` never flashes `Feature Currently Unavailable`.
   - Keep `/api/ssh/*` routes reading root environment variables (`process.env.*`), NOT `src/SSH/.env`.
4. **Static Asset Import Cleanup:**
   - Copy all files from `src/SSH/public/` (including `Images/Logo.png`, `Images/SSH_Logo.png`, `Images/itwala.png`, favicons, `site.webmanifest`, `robots.txt`) into root `public/` cleanly.
   - Audit every `import ... from '/Images/...'` and rewrite cleanly so Next.js Turbopack/Webpack resolves assets natively.

#### Stage B Execution Order (Assuming Stage A Is Already Complete)

> **Entry Precondition Check:** Before starting Step 1 below, verify Stage A is complete: `package.json` contains zero `@payloadcms/*` or `uploadthing`, `next.config.js` has no `withPayload`, `src/payload.config.ts` / `src/app/(payload)` / `src/collections` are gone, and all public pages + media run cleanly via Supabase & `src/SSH`. (Because Payload/Tailwind v3 `(frontend)` is already removed in Stage A, Stage B never collides with Payload build or style conflicts.)

#### Step B1: Prepare Root Infrastructure, Fonts & Tailwind v4 CSS Baseline
1. Install missing runtime packages from `src/SSH/package.json` into root `package.json` via `yarn` (`@headlessui/react`, `@heroicons/react`, `@react-pdf/renderer`, `@tanstack/react-query`, `@tailwindcss/postcss`, `tailwindcss@^4.1.12`, `date-fns`, `dompurify`, `html2canvas`, `jspdf`, `pdfjs-dist`, `recharts`, `react-hot-toast`, `sonner`, `zustand`, `react-quill-new` + `quill@2.0.2`, upgrade `@hookform/resolvers` to `^5.9.2`, devDeps `@testing-library/*`, `jsdom`, `vitest`).
2. Copy `src/SSH/public/*` -> `public/` cleanly (`Images/*`, favicons, `site.webmanifest`, `robots.txt`).
3. Update `postcss.config.js` to `@tailwindcss/postcss`, retire `tailwind.config.mjs` Payload overrides, and import `@import "tailwindcss";` + full `src/SSH/src/index.css` + `quill-preview.css` in root `src/app/globals.css`.
4. Update `next.config.js` webpack config (node browser fallbacks for `jspdf`/`crypto-js`/`html2canvas` if needed) and copy `pdf.worker.min.mjs` from `node_modules/pdfjs-dist/build/` into `public/assets/`.

#### Step B2: Port Core Libs, Contexts, Auth, Env Vars & Express APIs to Root `src/`
1. Move `src/SSH/src/types/`, `src/SSH/src/utils/`, `src/SSH/src/hooks/`, `src/SSH/src/contexts/`, `src/SSH/src/components/`, and `src/SSH/src/lib/` into root `src/` (removing leftover `src/SSH/.env` reads in `src/app/api/ssh/*` once root `.env` holds Supabase keys).
2. Replace `import.meta.env.VITE_*` with static `process.env.NEXT_PUBLIC_*` across the 14 files (`supabase.ts`, `config.ts`, `encryption.ts`, `email-service.ts`, `communication.ts`, `media.ts`, `useWatermark.ts`, `WhatsAppStickyButton.tsx`, `EncryptionStatusBanner.tsx`, `cache.ts`, `authDebug.ts`, etc.).
3. Replace `react-router-dom` imports across the 66 files using a consistent Next.js App Router adapter (`next/link`, `useRouter`, `usePathname`, `useSearchParams` inside `<Suspense>`, `useParams`), and rewrite `/ssh-app/` paths & email CTAs (`parent-child-email.ts`, `enrollment-email.ts`, `activation-email.ts`) to root `/...` URLs.
4. Wire `<SafeReactQuill>` to the React 19-compatible Quill wrapper and verify SSR safety (`dynamic(..., { ssr: false })` on `pdfjs-dist`, `jspdf`, `html2canvas`, `react-quill`).
5. Port `POST /api/watermark/preview` (`sharp` from `src/SSH/server.mjs`), `/api/admin/storage-audit`, and `/api/admin/storage-cleanup` into Next.js `src/app/api/**` handlers with mandatory Supabase Admin verification.

#### Step B3: Build Next.js App Router Routes, Layout Shells & Native SEO Metadata
1. Create `(site)/layout.tsx` (matching non-portal SSH `GlossyHeader` + `<main>` offset + `FooterDynamic` + `PageTracker` + `CookieConsentBanner` + `WhatsAppStickyButton` + `WebsiteAuthModal` + `Toaster`).
2. Create `(portal)/dashboard/layout.tsx` (matching `GlossyHeader` + `<main>` offset + `WhatsAppStickyButton`, omitting footer and cookie banner).
3. Create `(admin)/admin/layout.tsx` (mounting `AdminProtectedRoute` + `AdminLayout` without public header/footer) and `(admin)/dashboard/teacher_admin/layout.tsx` (mounting `ProtectedRoute` + `TeacherAdminDashboard` shell).
4. Create all route `page.tsx` files listed in Section 4 (`(site)`, `(portal)`, `(admin)` — including Blog `/hinduism`, FAQ `/faq`, `/forms`, `/membership`, `/donation`, `/search` migrated during Stage A), wrapping `useSearchParams()` consumers in `<Suspense>` and exporting Next.js `metadata` / `generateMetadata` + `src/app/sitemap.ts` (replacing `react-helmet-async`).

#### Step B4: Cut Over Rewrites, Validate All Unused Files & Safely Retire Legacy Artifacts
1. Remove the temporary `/ -> /ssh-app/index.html` bridge rewrites from `next.config.js` and `vercel.json`; replace with permanent 301/308 `redirects()` mapping `/ssh-app` -> `/` and `/ssh-app/:path*` -> `/:path*`.
2. **Mandatory Post-Migration Dead-Code & Unused-File Validation Protocol (No Assumptions Allowed):**
   > **ZERO ASSUMPTION RULE:** Do **not** blindly delete `src/SSH/`, old config files, helpers, scripts, images, or `package.json` entries until explicit verification proves nothing in the migrated app, builds, APIs, tests, emails, or Supabase SQL/seed scripts still references them.
   - **Check 1 — Full Codebase Import & String-Reference Graph:**
     - Run repository-wide searches (`grep -rn` / TypeScript compiler `tsc --noEmit` / unused-export analyzer such as `npx knip` or `ts-prune`) for every candidate deletion across:
       * `src/SSH/` (especially `.env`, `migrations/`, `scripts/backfill-student-ids.mjs`, `scripts/storage-cleanup-cli.ts`, `public/` images, test fixtures — relocate any still-needed migrations/scripts to root `supabase/migrations/` & `scripts/` **before** deleting `src/SSH/`!)
       * Legacy root files (`tailwind.config.mjs`, `next-sitemap.config.cjs`, `redirects.js`, `components.json`, `deploy.js`, `copy-ssh-files.js`, unused `src/components/ui/*`, unused `src/utilities/*`, unused `public/*` assets such as `/Certificate template.jpeg`, `/photo1.png`, `/photo2.png`, `/eyogiLogo.png`, `/ssh/`)
       * Legacy dev/server files (`src/SSH/server.mjs`, `src/SSH/vite.config.ts`, `src/SSH/index.html`, `src/SSH/tsconfig.*.json`)
     - Explicitly verify **zero** callers exist in:
       1. TypeScript/TSX imports (`@/...`, relative paths) and `dynamic(() => import(...))`
       2. `next.config.js`, `vercel.json`, `postcss.config.js`, `eslint.config.mjs`, `tsconfig.json`, `package.json` scripts
       3. CSS `@import` / `url(...)` and `pdfjsLib.GlobalWorkerOptions.workerSrc`
       4. Image/asset paths in JSX (`src="..."`) and transactional email HTML (`src/lib/email/*`, `src/lib/*-email.ts`)
       5. Test suites (`vitest` / `__tests__`), CLI tools (`scripts/`), and CI/GitHub workflows (`.github/`)
   - **Check 2 — Asset & Environment Variable Parity Verification:**
     - Confirm every file in `public/ssh-app/Images/*` and `src/SSH/public/*` has been verified present in root `public/` and zero code references `/ssh-app/Images/` or `src/SSH/.env` before deleting `public/ssh-app/` or `src/SSH/`.
     - Confirm every Vercel / `.env` key (`VITE_*` replaced by `NEXT_PUBLIC_*`, `NEXT_PUBLIC_ENCRYPTION_KEY` preserved identically) is documented and loaded before removing `src/SSH/.env` fallback code in `/api/ssh/*`.
   - **Check 3 — Staged Deletion & Post-Deletion Full Build/Test Proof:**
     - Delete ONLY the files verified unused by Check 1 & Check 2. Relocate (never delete) still-used SQL migrations (`src/SSH/migrations/*.sql` -> `supabase/migrations/`) and active admin/maintenance scripts (`scripts/`).
     - Immediately after deletion, execute **all** verification gates in full:
       1. `npx tsc --noEmit` (**0 errors**)
       2. `yarn lint` (**0 errors**)
       3. `npx vitest run` (all unit/integration/parity tests **100% PASS**)
       4. `yarn build` (`next build` standalone **PASS** with zero warnings about missing modules or workers)
       5. Live server smoke test (`yarn start`): verify `/`, `/about`, `/courses`, `/schedule`, `/gurus`, `/policies`, `/hinduism`, `/faq`, `/donation`, `/dashboard/student`, `/dashboard/parent`, `/dashboard/teacher`, `/dashboard/teacher_admin`, `/admin`, `/materials/[id]`, `/ssh-app/*` -> `/*` redirects, image loads, PDF downloads/previews, watermark endpoint, and email APIs return `200`/`308` with zero runtime errors or missing assets.
     - If ANY build error, broken test, 404 asset, or missing route appears, restore or re-port the missing artifact immediately — **never bypass with `@ts-ignore` or `ignoreBuildErrors`**.
3. Update `Architecture.md`, `memory.md`, `Test.md`, `Agents.Md`, and `README.md` with the final single-Next.js repository structure and exact deleted-file audit log.

---

## 7. Mandatory Parity & Acceptance Verification Checklist

An AI agent may ONLY declare migration complete when **every single gate passes after the final edit**:
- [ ] **Build & Static Analysis:** `npx tsc --noEmit` (0 errors), `yarn lint` (0 errors), and single root `yarn build` (`next build`) pass cleanly without `DATABASE_URI`, `PAYLOAD_SECRET`, `UPLOADTHING_TOKEN`, or Next.js `ignoreBuildErrors`/`ignoreDuringBuilds` bypasses.
- [ ] **Automated Test Suite:** All `16+` Vitest test files (`60+` tests) + newly added App Router & migrated Blog/FAQ/Donation tests pass **after** final unused-file deletion.
- [ ] **Unused-File & Zero-Legacy Verification:** Import/call-site/asset audit confirms every deleted file had 0 live references, active SQL migrations & maintenance scripts were relocated (not lost), and zero active references remain to `@payloadcms`, `uploadthing`, `utfs.io`, `react-router-dom`, `react-helmet-async`, `import.meta.env`, `src/SSH/`, or `public/ssh-app/`.
- [ ] **Visual Parity Sign-Off:** Side-by-side comparison confirms identical SSH-App layout, Sunrise hero, `GlossyHeader`, `RollingText`, `PortalPillNav` responsive cap, `AdminSidebar` groups, `TeacherAdminDashboard`, modal z-indices, PDF exports, and split-pane LMS Material Reader.
- [ ] **Role & Security Parity:** Public, Student, Parent (Add Child + Auto-Enrollment + PII encryption), Teacher (Onboarding NDA + Courses + Course-Scoped Materials + Availability), Teacher Admin (Zero-flash dashboard + Materials multi-edit review), Business Admin, and Super Admin (Module 12 Permissions toggle matrix) all pass end-to-end tests.
