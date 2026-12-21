# 🧠 Project Memory (`memory.md`)
> **eYogi Ecosystem Architecture, Context, and State Memory**  
> *Last Updated: October 20, 2026*

---

## 1. Project Overview & Dual-Project Architecture

This repository contains a **dual-project educational ecosystem** consisting of two interconnected applications living in a single repository:

```
eyogi-main/
├── (Root: eyogi)                # Project 1: Next.js 15 + PayloadCMS 3.9 + PostgreSQL
│   ├── src/
│   │   ├── app/                # Next.js App Router (frontend, admin, api)
│   │   ├── collections/        # PayloadCMS Content Collections
│   │   ├── blocks/             # Layout and content builder blocks
│   │   ├── globals/            # Global CMS data (Header, Footer, About, Donation)
│   │   ├── components/         # React 19 components & UI primitives
│   │   └── SSH/                # Project 2: Vite + React 18 + Supabase LMS
│   │       ├── src/            # SSH Portal code (Student, Teacher, Parent, Admin)
│   │       ├── migrations/     # Supabase SQL migrations & RLS scripts
│   │       ├── vite.config.ts  # Vite build configuration (base: '/ssh-app/')
│   │       └── package.json    # Independent dependencies for SSH
│   ├── public/
│   │   └── ssh-app/            # Target directory where built SSH dist is copied
│   ├── copy-ssh-files.js       # Sync script moving src/SSH/dist -> public/ssh-app
│   └── package.json            # Root configuration, build scripts, orchestrator
```

### High-Level Roles of the Two Projects

| Dimension | Project 1: **eyogi** (Root) | Project 2: **ssh** (`src/SSH`) |
| :--- | :--- | :--- |
| **Name** | eYogi Main Platform & CMS | SSH (Spiritual & Scriptural Hub) Gurukul University |
| **Primary Role** | Public marketing website, blogs, pages, forms, PayloadCMS admin | Full-featured Learning Management System (LMS) with 4 user portals |
| **Framework** | Next.js 15.1.9 (App Router) | Vite 7.2.2 + React Router v6.25.1 |
| **React Version** | **React 19.0.0** | **React 18.3.1** |
| **Database** | PostgreSQL (Neon serverless) | Supabase PostgreSQL + Auth + Realtime + Storage |
| **ORM / Data Access** | `@payloadcms/db-postgres` (PayloadCMS 3.9) | `@supabase/supabase-js` v2.57.4 |
| **File Storage** | UploadThing CDN | Supabase Storage + UploadThing |
| **Styling** | Tailwind CSS 3.4.3 + Radix UI + Framer Motion | Tailwind CSS 4.1.12 + Headless UI + Framer Motion |
| **Deployment URL** | Root domain (`/`) | Sub-path (`/ssh-app/`) served through Next.js rewrite |

---

## 2. Interconnection & Integration Pipeline

The two projects are built and served cohesively through a multi-stage integration:

### 1. Build Orchestration (`package.json`)
The root `yarn build` triggers both systems:
```bash
yarn build
# Executes:
# 1. cross-env NODE_OPTIONS='--no-deprecation --max-old-space-size=8192' next build
# 2. yarn build:ssh
```

### 2. SSH Build & Asset Sync (`copy-ssh-files.js`)
`yarn build:ssh` executes:
1. `cd src/SSH && npm install && npx vite build`
2. Generates the static single-page application into `src/SSH/dist/` with base path `/ssh-app/`.
3. Returns to root and runs `node copy-ssh-files.js`.
4. `copy-ssh-files.js` recursively copies all contents from `src/SSH/dist/` to `public/ssh-app/`.

### 3. Next.js Routing & Rewrites (`next.config.js`)
Next.js handles requests for the SSH portal by rewriting URL paths to the static HTML bundle:
```javascript
async rewrites() {
  return [
    {
      source: '/ssh-app',
      destination: '/ssh-app/index.html',
    },
    {
      source: '/ssh-app/:path*',
      destination: '/ssh-app/index.html',
      has: [{ type: 'header', key: 'accept', value: '(text/html.*)' }],
    },
    {
      source: '/ssh-app/((?!assets|Images|.*\\..*).*)',
      destination: '/ssh-app/index.html',
    },
  ]
}
```

---

## 3. Project 1: eyogi (Root Next.js + PayloadCMS)

### Tech Stack & Dependencies
- **Runtime / Engine**: Node.js 22.x - 24.x (`package.json` engines specify `node: 24.x`)
- **Package Manager**: Yarn (v1.22+)
- **Core Frameworks**: Next.js 15.1.9, React 19.0.0, React DOM 19.0.0
- **CMS**: PayloadCMS 3.9.0 (`payload`, `@payloadcms/next`, `@payloadcms/ui`, `@payloadcms/db-postgres`)
- **Rich Text**: `@payloadcms/richtext-lexical`
- **Plugins**:
  - `@payloadcms/plugin-form-builder`
  - `@payloadcms/plugin-seo`
  - `@payloadcms/plugin-search`
  - `@payloadcms/plugin-redirects`
  - `@payloadcms/plugin-nested-docs`
  - `@payloadcms/storage-uploadthing`
- **Database**: PostgreSQL on Neon serverless (`DATABASE_URI`)
- **Styling**: Tailwind CSS 3.4.3, Radix UI primitives, Lucide React, Framer Motion, Lenis smooth scroll

### Directory Structure
```
src/
├── app/
│   ├── (frontend)/           # Public-facing Next.js pages
│   │   ├── [slug]/           # Dynamic CMS page renderer
│   │   ├── about/            # About Us page
│   │   ├── contact/          # Contact page
│   │   ├── donation/         # Donation page
│   │   ├── faq/              # FAQ listing
│   │   ├── forms/            # Dynamic form renderers
│   │   ├── membership/       # Membership page
│   │   ├── privacy-policy/   # Privacy policy page
│   │   ├── search/           # Global search page
│   │   ├── layout.tsx        # Root HTML layout with providers
│   │   └── page.tsx          # Homepage
│   ├── (payload)/            # PayloadCMS admin interface (`/admin`)
│   │   ├── admin/            # Admin route handler
│   │   └── layout.tsx        # Payload admin layout
│   └── api/                  # Next.js API route handlers
├── collections/              # Payload CMS Collections
│   ├── Pages/                # Static & dynamic page models
│   ├── Posts/                # Blog posts with lexical editor
│   ├── Media.ts              # Media uploads via UploadThing
│   ├── Categories.ts         # Categories taxonomy
│   ├── Users/                # CMS admin accounts
│   ├── faq/                  # FAQs and FAQ categories
│   ├── forms/                # Form links
│   ├── membership/           # Memberships
│   ├── PrivacyPolicy/        # Privacy policy configs
│   ├── aboutUs/              # About us details
│   ├── donation/             # Donation records
│   └── Menu/                 # Header & footer dynamic menus
├── blocks/                   # Reusable CMS page builder blocks
│   ├── ArchiveBlock/         # Filterable content archives
│   ├── CallToAction/         # Action prompts with buttons
│   ├── Content/              # Rich text content columns
│   ├── FormBlock/            # Dynamic form embed
│   ├── MediaBlock/           # Images/videos with captions
│   └── Code/                 # Syntax-highlighted code block
├── fields/                   # Reusable Payload field definitions
├── globals/                  # Global collections (Header, Footer)
└── payload.config.ts         # Central Payload configuration
```

### Key Environment Variables (`.env`)
```bash
DATABASE_URI=postgresql://<user>:<password>@<neon-host>/neondb?sslmode=require
PAYLOAD_SECRET=<secure-random-32-char-string>
NEXT_PUBLIC_SERVER_URL=http://localhost:3000
UPLOADTHING_TOKEN=<uploadthing-token>
MICROSOFT_TENANT_ID=<azure-tenant-id>
MICROSOFT_CLIENT_ID=<azure-client-id>
MICROSOFT_CLIENT_SECRET=<azure-client-secret>
MICROSOFT_FROM_EMAIL=noreply@eyogigurukul.com
```

---

## 4. Project 2: ssh (`src/SSH` Gurukul University LMS)

### Tech Stack & Dependencies
- **Build Tool**: Vite 7.2.2
- **Core Library**: React 18.3.1, React DOM 18.3.1 (isolated from root React 19)
- **Routing**: `react-router-dom` 6.25.1 with `base: '/ssh-app/'`
- **Styling**: Tailwind CSS 4.1.12 (`@tailwindcss/postcss`), Headless UI 2.1.9, Lucide React 0.454.0
- **State Management**: Zustand 5.0.0, TanStack React Query 5.59.0
- **Database / Backend**: Supabase (PostgreSQL, Auth, RLS, Storage buckets, Realtime)
- **Local Server**: Express 5.1.0 (`server.mjs`) for UploadThing and API routing
- **Document / PDF Processing**: jsPDF 3.0.3, html2canvas 1.4.1, `@react-pdf/renderer` 4.3.0, `pdfjs-dist`
- **Security & Encryption**: `crypto-js` 4.2.0 for field-level encryption of sensitive child/parent data
- **Rich Text**: Quill 2.0.3, React Quill 2.0.0
- **Testing**: Vitest 4.0.8, `@testing-library/react`, `@testing-library/jest-dom`

### User Portals & Features
1. **Student Portal** (`/dashboard` or role route):
   - Learning dashboard, course catalog, batch enrollment, quiz answers.
   - Progress tracking, module/lesson completions, attendance logs.
   - Certificate viewing and PDF download.
   - Participation consent tracking.
2. **Teacher Portal** (`/dashboard`):
   - Teacher performance metrics, enrolled student lists.
   - Course creation and lesson editing (videos, assignments, quizzes).
   - Batch scheduling, attendance marking, student grading.
   - Teacher code display and management.
3. **Parent Portal** (`/dashboard`):
   - Child profile registration and multi-child management.
   - Parent-child binding with unique access codes.
   - COPPA / GDPR consent management (data processing and course participation).
   - Course discovery, child enrollment, real-time progress monitoring.
4. **Admin & Business Admin Portal** (`/admin/*`):
   - Complete User Management with role-specific codes (`teacher_code`, `parent_code`, `admin_code`).
   - Course Management, Course Assignments, Batch Allocations.
   - Gurukul learning centers management.
   - Enrollment approvals, student transfers, prerequisites overrides.
   - Certificate template generation, automated issuance, and verification.
   - Finance, batch pricing, invoices, and payment tracking.
   - Permission management with granular role-based access control.
   - GDPR deletion requests, audit trails, and compliance reports.

### Key Environment Variables (`src/SSH/.env`)
```bash
VITE_SUPABASE_URL=https://<project-id>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<supabase-publishable-key>
VITE_ENCRYPTION_KEY=<32-char-encryption-key>
VITE_OPENAI_API_KEY=<openai-api-key>
VITE_MICROSOFT_TENANT_ID=<tenant-id>
VITE_MICROSOFT_CLIENT_ID=<client-id>
VITE_MICROSOFT_CLIENT_SECRET=<client-secret>
VITE_MICROSOFT_FROM_EMAIL=noreply@eyogigurukul.com
```

---

## 5. Critical Gotchas & Architectural Rules

1. **React Version Separation**:
   - `eyogi` uses **React 19**, while `src/SSH` uses **React 18**.
   - **Never run `npm install` at root without understanding peer dependencies**, as packages like `lucide-react@0.378.0` and `@monaco-editor/react` have React 18 peer deps that conflict in npm unless `--legacy-peer-deps` or Yarn resolutions are used.
   - **Always use `yarn` at root** and `npm` or `yarn` within `src/SSH`.

2. **Public Directory Inviolability**:
   - The directory `public/ssh-app/` is **auto-generated** by `copy-ssh-files.js`.
   - **Never edit files in `public/ssh-app/` directly**. Any changes will be overwritten on the next build. Always edit in `src/SSH/`.

3. **Database Segregation**:
   - CMS content and static pages reside in **Neon PostgreSQL** via PayloadCMS.
   - LMS operations, student data, grades, and parent-child links reside in **Supabase PostgreSQL**.
   - Always review existing schema and RLS policies before adding columns or tables.

4. **Field Encryption in SSH**:
   - Sensitive user information (e.g. child DOB, address, parent phone) is encrypted using CryptoJS (`src/SSH/src/lib/encryption.ts`).
   - Always route changes through existing encryption/decryption utilities.

---

## 6. Recent Work & State Log

- **Supabase PostgreSQL 17 RLS Migration Draft**: Added [scripts/migrate-supabase-rls.mjs](./scripts/migrate-supabase-rls.mjs), an analyze-first, dry-run-by-default migration. Applying requires `DATABASE_URL`, an explicit `--apply`, and a reviewed JSON policy definition covering every public table. It enables RLS, replaces existing public-table policies with configured authenticated CRUD predicates, revokes direct `anon` grants on public tables/sequences/functions, grants authenticated CRUD and sequence access, and grants public SELECT only for explicitly configured tables. The migration script does not mutate application keys or client code; the subsequent browser client key change is recorded separately below. PostgreSQL `PUBLIC` SELECT is inherited by Supabase anonymous requests, so it cannot simultaneously provide public reads and eliminate anonymous access to those explicitly configured tables.
- **SSH Supabase Client Key Update**: The browser client now reads `VITE_SUPABASE_PUBLISHABLE_KEY`; the old anon-key and service-role-key client construction has been removed. The legacy `supabaseAdmin` export remains as an alias to the same authenticated client for call-site compatibility and no longer bypasses RLS. As a result, existing operations now depend on the signed-in user's token and table policies; admin CRUD can fail until the missing/restrictive policies are reviewed and migrated. The backfill and storage-cleanup maintenance CLIs now read `SUPABASE_SECRET_KEY` from the process environment; keep it server-only and never expose it through a `VITE_` variable or browser bundle. These maintenance CLIs retain privileged operations.
- **Publishable/Secret RLS Policy Migration**: Added [src/SSH/migrations/20261124_publishable_secret_rls.sql](./src/SSH/migrations/20261124_publishable_secret_rls.sql). It changes `PUBLIC` policies to `authenticated` except the approved public-read/page-analytics allowlist, preserves anonymous quiz-answer submission, adds authenticated admin CRUD policies for all public tables, limits anonymous table grants to those public operations, and blocks non-admin profile role escalation. The specific migration is exempted from the repository's general `*.sql` ignore rule so it can be reviewed and versioned. The user reports executing it on Nov 24, 2026; this workspace has no database connection to independently verify the live result, so staging access-flow checks remain pending.
- **SSH and Root Build Results**: The Vite production build succeeded after adding the previously undeclared `sonner` and `embla-carousel-react` runtime dependencies to the SSH manifest and lockfile. The root Next.js build compiled but could not prerender `/forms` because `DATABASE_URL` is unset in this environment; the database adapter reports that its Postgres password must be a string. Complete root and end-to-end packaging builds require the configured database environment.
- **Local SSH Environment**: Added the local-only `src/SSH/.env.local` with the Supabase URL, Publishable key, and user-provided `VITE_ENCRYPTION_KEY` for Vite development. It is covered by `src/SSH/.gitignore`; no Supabase Secret key is included. `VITE_ENCRYPTION_KEY` is bundled into browser code by Vite, so it cannot be treated as a protected production secret.

- **Participation Consent Feature**: Integrated participation consent flows in child and student registration.
- **Teacher Dashboard Batch Handling**: Updated batch handling for enrollments and certificate calculations.
- **Enhanced UI Inputs**: Added `rightIcon` prop support to Input component in SSH.
- **User Management Codes**: Exposed `teacher_code`, `parent_code`, and `admin_code` in User Management tables and modal dialogs.
- **Phase 2 Enterprise Architecture Established**: Created comprehensive [Phase 2 PRD.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20PRD.md), [Phase 2 Design.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20Design.md), and [Phase 2 Implementation Plan.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20Implementation%20Plan.md) covering:
  - **Single Unified Backend**: Decommissioning of Neon PostgreSQL and PayloadCMS in favor of a single unified Supabase backend powering both `eyogi` and `ssh`.
  - **Custom CMS in SSH Admin Portal**: Consolidating all website CMS operations (Pages, Dynamic Menus, Blogs, FAQs, Media, Donations, Memberships) into the custom CMS inside the SSH Admin Portal.
  - **Next.js 15 App Router Frontend**: Public pages consume content directly from Supabase via server components and ISR caching.
  - Removal of Contact Us page in favor of an omnipresent WhatsApp floating action button on bottom right.
  - Automated SumUp / Stripe donation engine collecting First Name, Last Name, Email, and Phone with webhook verification and PDF tax receipt dispatch.
  - Teacher automated onboarding with Admin-uploaded default/specific documents and mandatory electronic NDA signing flow enforcing pre-approval assignment locks.
  - Public-facing Guru / Teachers directory & SEO profiles with modal overlays, 150-200 word active-voice bios, credentials, and JSON-LD Person schema.
  - Enterprise Document Library supporting DOCX, PPT, PDF with tagging, version control, dynamic entity association, and workflow triggers.
  - Bidirectional feedback engine: Teacher-to-student feedback and Parent-to-course feedback post-completion.
  - Comprehensive Quiz Management with active-batch enforcement, automatic score calculation, and motivational badge awarding for scores $>80\%$.
  - Master Schedule and Teacher Availability Management across Day/Week/Month/Year views with automatic batch schedule generation and proactive conflict prevention.
  - Course Material lifecycle (admin templates, review queue, secure viewer with disabled context menu and download controls).
  - Structured 6-Sub-Phase Implementation Roadmap.
- **Full NPM Vulnerability Remediation (Zero Vulnerabilities Achieved)**:
  - Eliminated all 90 vulnerabilities in root (`eyogi`) and all 42 vulnerabilities in `src/SSH`, achieving `found 0 vulnerabilities` across both projects.
  - Removed obsolete, unused `react-matter-js` dependency that was injecting vulnerable legacy packages (`src`, `underscore`, unpatched `uuid`).
  - Upgraded PayloadCMS dependencies (`payload`, `@payloadcms/*`) to `3.92.0` patch release resolving critical RCE advisory in Form Builder and transitive vulnerabilities.
  - Upgraded `next` to `15.5.28` and `eslint-config-next` to `15.5.28` within Next.js 15 App Router line, eliminating internal PostCSS and Image Optimization vulnerabilities.
  - Added `.npmrc` (`legacy-peer-deps=true`) and `.yarnrc` (`--ignore-engines true`) in root and `src/SSH/.npmrc` to guarantee seamless dependency resolution across Node 24 and dual React versions (React 19 at root, React 18 in SSH).
  - Configured matching `"overrides"` (for npm) and `"resolutions"` (for Yarn) for transitive libraries including `picomatch@4.0.7`, `postcss@8.5.31`, `source-map-js@1.2.2`, `ws@8.22.0`, `yaml@2.9.1`, `tar@7.5.22`, `uuid@11.1.1`, `nanoid@3.3.18`, `effect@3.22.4`, `axios@1.20.0`, `drizzle-orm@0.45.4`, `esbuild@0.28.2`, `image-size@2.0.4`, `file-type@22.2.0`, `@azure/msal-node@7.1.1`, `happy-dom@21.0.4`, `fast-xml-parser@5.11.2`, `immutable@5.1.9`, `js-cookie@3.0.8`, and `ajv@6.14.0`.
  - Pinned `quill` to `2.0.2` and upgraded `react-router-dom` to `^7.18.4` in `src/SSH`.
  - Fixed `tsconfig.json` compiler option `ignoreDeprecations` from `6.0` to `5.0` for TypeScript 5.7+ compatibility.
  - Rebuilt and synchronized both `package-lock.json` and `yarn.lock`.
- **Full Production Build Resolution (`yarn build` Exit Code 0)**:
  - **Next.js App Router Invariant (`/_not-found`)**: Created root [src/app/not-found.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/app/not-found.tsx) returning `<html><body>` structure to satisfy Next.js 15 route group segregation between `(frontend)` and `(payload)`.
  - **Local PostgreSQL SSL Incompatibility Fix**: In [src/payload.config.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/payload.config.ts), guarded `db.pool.ssl` logic so that when `NODE_ENV=production` during static site generation, SSL is not enforced against `localhost` / `127.0.0.1` unless connecting to a remote Neon instance.
  - **Next.js Turbopack Modernization**: Migrated deprecated `experimental.turbo` configuration in [next.config.js](file:///Users/prashant/Documents/Application%20directory/eyogi-main/next.config.js) to top-level `turbopack`.
  - **Disk Space Exhaustion (`ENOSPC`) Remediation**: Resolved an unexpected disk space error (`ENOSPC: no space left on device`) during Next.js cache writing by purging 11 GB of stale, gitignored `.yarn/cache` from an old Yarn Berry migration, freeing 14 GB of storage on the volume.
  - **Resilient Route Generation & Database Schema Drift Fix (`parse_relation.c errorMissingColumn`)**:
  - Resolved production export failure on `/(frontend)/privacy-policy`: in PostgreSQL `media` table, the column was created as `thumbnail_u_r_l`, whereas `@payloadcms/drizzle@3.92.0` queries `thumbnail_url`. During Next.js static prerendering export, PayloadCMS resolved Lexical richText media links at default depth 2, querying `media` and triggering PostgreSQL `errorMissingColumn` (parse_relation.c:3716).
  - Set `export const dynamic = 'force-dynamic'` and `depth: 0` on both [src/app/(frontend)/privacy-policy/page.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/app/(frontend)/privacy-policy/page.tsx) and [src/app/(frontend)/donation/page.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/app/(frontend)/donation/page.tsx) to decouple build-time static exports from database relational lookups.
  - **Vite Build & Minification Optimization (`[vite:terser]` & Circular Chunk Remediation)**:
    - Resolved Vercel build failure where Vite failed with `[vite:terser] terser not found. Since Vite v3, terser has become an optional dependency`:
      1. Switched `minify` from `'terser'` to Vite's high-performance built-in `'esbuild'` in [src/SSH/vite.config.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/vite.config.ts), cutting SSH client build time in half (from ~12s down to ~6s).
      2. Moved `terser` from `devDependencies` to `dependencies` in [src/SSH/package.json](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/package.json) and added `--include=dev` to `build:ssh` in root [package.json](file:///Users/prashant/Documents/Application%20directory/eyogi-main/package.json).
    - Eliminated all Rollup circular chunks and chunk-ordering runtime crashes (`Cannot read properties of undefined (reading 'forwardRef')`):
      1. Identified that artificially separating `@headlessui/react` and `lucide-react` into `vendor-ui` while `vendor-react` imported from `admin-misc` created a circular execution graph where React was not initialized when `vendor-ui` invoked `React.forwardRef`.
      2. Removed fragile manual chunks for application components and React UI primitives. Application pages and admin modules are already cleanly code-split on demand via `React.lazy()`.
      3. Restricted `manualChunks` strictly to massive, standalone libraries (`pdfjs-dist`, `jspdf`, `html2canvas`, `quill`, `@supabase`), allowing Rollup to bundle React and its direct component primitives in deterministic evaluation order.
    - Verified full production `yarn build` passes end-to-end with 0 circular chunk warnings, no minifier errors, and exit code 0.
- **Neon PostgreSQL Media Table Self-Healing Schema Migration & Route Resilience (`errorMissingColumn: "_objectkey"`)**:
  - **Root Cause**: Upgraded `@payloadcms/storage-uploadthing@3.92.0` (via `@payloadcms/plugin-cloud-storage@3.92.0`) automatically injects an `_objectKey` field mapped to PostgreSQL column `_objectkey`. Because `src/payload.config.ts` sets `push: false`, the production Neon database `media` table was never migrated to add `_objectkey`. When `/hinduism` or `/about-us` resolved media relationships with `depth: 3` / `depth: 2`, Drizzle generated `select "id", "alt", "_key", "prefix", "_objectkey", ... from "media"` which triggered PostgreSQL error `42703 (errorMissingColumn: position 39)`.
  - **Automated Self-Healing (`ensureMediaSchema`)**: Created [src/utilities/ensureSchema.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/utilities/ensureSchema.ts) executing non-destructive `ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "_objectkey" ...` and column synchronization between `thumbnail_url` and `thumbnail_u_r_l`.
  - **Payload Initialization Integration**: Hooked `ensureMediaSchema` directly into `onInit: async (payload) => { await ensureMediaSchema(payload) }` inside [src/payload.config.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/payload.config.ts). Every serverless container or Next.js worker verifies and self-heals the database schema before executing queries.
  - **Verification Endpoint**: Created [src/app/api/migrate-schema/route.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/app/api/migrate-schema/route.ts) returning current columns on `media` table.
  - **Query Resilience & Fallback UI**:
    1. In [src/app/(frontend)/hinduism/page.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/app/(frontend)/hinduism/page.tsx), [src/app/(frontend)/about/page.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/app/(frontend)/about/page.tsx), and pagination/slug routes, added `depth: 0` fallback query retry if relation loading encounters column errors.
    2. Guarded raw debug JSON dump in `hinduism/page.tsx` with `process.env.NODE_ENV !== 'production'` so visitors never see database query strings or stack traces.
- **FAQ Dynamic Lookup & Undefined Question Crash Fix (`/faq` and `/faq/[slug]`)**:
  - **Root Cause**: `/faq` hardcoded a client-side redirect to `/faq/what-is-eyogi-gurukul`. If that question did not exist in the database, `src/app/(frontend)/faq/[slug]/page.tsx` unconditionally accessed `result.docs[0].question`, throwing `TypeError: Cannot read properties of undefined (reading 'question')`. Additionally, `faq/layout.tsx` accessed unpopulated `obj.categories.title` without null safety.
  - **Resolution**:
    1. Made [src/app/(frontend)/faq/page.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/app/(frontend)/faq/page.tsx) a dynamic server component that looks up the first available FAQ document in the database and redirects to its slug, or renders a clean informational fallback if no FAQs exist.
    2. Added null checking in [src/app/(frontend)/faq/[slug]/page.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/app/(frontend)/faq/[slug]/page.tsx) with a friendly "Question not found" view with a link back to `/faq`.
    3. Added null-safe navigation in `groupByCategory` and `depth: 1` in [src/app/(frontend)/faq/layout.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/app/(frontend)/faq/layout.tsx).


- **SSH Admin Sidebar Industry Categorization (`/ssh-app/admin`)**: Refactored [src/SSH/src/components/admin/AdminSidebar.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/AdminSidebar.tsx) to organize the 21 admin navigation items into industry-standard collapsible categories while keeping `Dashboard` pinned at the top:
  - **People & Directory**: Users, Students, Teachers, Parent-Student Binding.
  - **Academics & Learning**: Gurukuls, Courses, Course Assignments, Batch Management, Enrollments, Certificates.
  - **Content & Media**: CMS, Media.
  - **Finance & Billing**: Invoice, Payment.
  - **Analytics & Reporting**: Analytics, Reports.
  - **Compliance & Security**: Permissions, Compliance, GDPR Requests, Audit Trail.
  - Categories support collapse/expand persisted in `localStorage` (`ssh_admin_sidebar_collapsed`), auto-expand when a child route is active, and automatically hide empty categories when permission filtering excludes all items for non-admin roles. Synced the rebuilt SSH bundle to `public/ssh-app/` via `node copy-ssh-files.js`.
- **Phase 2 Docs Scope Refinement (`ssh-app` Boundary & Public Live Schedule)**: Updated [Phase 2 PRD.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20PRD.md), [Phase 2 Design.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20Design.md), and [Phase 2 Implementation Plan.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20Implementation%20Plan.md):
  - Scoped **Sub-Phase 3** (Public Guru Directory `/gurus` & `/teachers`, SEO profiles, Enterprise Document Library) exclusively under `ssh-app` (`src/SSH/`), removing it from `eyogi-main` (root Next.js).
  - Expanded **Sub-Phase 4 / Module 8** with a dedicated **Live Course Schedule Dashboard** (`PublicSchedulePage.tsx` at `ssh-app` route `/schedule` and `/schedule/:scheduleId`), wrapped in `<FeatureGate featureKey="live_course_schedule">` so it is visible to `public` **and all authenticated roles** (`student`, `parent`, `teacher`, `teacher_admin`, `business_admin`, `admin`) whenever permitted by Super Admin via Module 12 (`/ssh-app/admin/permissions`), backed by `public_course_schedule_view` (accessible to `anon` and `authenticated`) and Supabase Realtime to show live **number of seats available** (`available_seats` of `max_students`) and a direct **"Enroll Now"** link to `/courses/:courseId?batch=:batchId` (or `"Batch Full"` when 0 seats remain).
- **Phase 2 Super Admin Feature Toggle & Role Visibility Matrix (`/ssh-app/admin/permissions`)**: Updated [Phase 2 PRD.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20PRD.md) (Module 12), [Phase 2 Design.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20Design.md) (Section 12), and [Phase 2 Implementation Plan.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20Implementation%20Plan.md) to extend `AdminPermissionManagement.tsx`, `PermissionContext.tsx`, `permissions`, and `role_permissions` so Super Admins can toggle all existing and Phase 2 features ON/OFF per role—including **`public`** and **`teacher_admin`**—control `menu_visible`, and optionally schedule `visible_from` go-live timestamps.
- **Phase 2 Dedicated Routing & `/ssh-app/admin/content` Control**: Updated [Phase 2 PRD.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20PRD.md), [Phase 2 Design.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20Design.md) (Sections 5.1 & 11.1), and [Phase 2 Implementation Plan.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20Implementation%20Plan.md) to require every page, CMS tab, and modal/detail view to have its own dedicated URL route (e.g., `/gurus/:slug`, `/schedule/:scheduleId`, `/quizzes/:quizId`, `/materials/:materialId`, `/admin/content/:tab`) for direct access and troubleshooting, and to ensure all new pages and menu options are registered in and controlled via `/ssh-app/admin/content` (`ContentManagement.tsx`, `HeaderMenuManagement.tsx`, `FooterMenuManagement.tsx`).
- **Created `Architecture.md` & Updated `AGENTS.md` Lifecycle**: Scanned `memory.md`, `eyogi-main`, and `src/SSH` to create [Architecture.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Architecture.md) documenting the dual-project topology, exact dependency/build/rewrite pipeline, PayloadCMS & Supabase RLS/encryption architecture, and Phase 2 target architecture. Updated [AGENTS.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/AGENTS.md) so agents must review `Architecture.md` before implementation and update it after implementing new features.
- **Implemented Sticky WhatsApp Button (`+353 89 4378148`) on All Public Pages**: Added [src/components/layout/WhatsAppStickyButton.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/components/layout/WhatsAppStickyButton.tsx) (mounted in [src/app/(frontend)/layout.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/app/(frontend)/layout.tsx)) and [src/SSH/src/components/layout/WhatsAppStickyButton.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/layout/WhatsAppStickyButton.tsx) (mounted on `!isAdminRoute && !isDashboardRoute` in [src/SSH/src/App.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/App.tsx) and gated by Module 12 `whatsapp_support`). Both open `https://wa.me/353894378148` (overridable via `NEXT_PUBLIC_WHATSAPP_NUMBER` / `VITE_WHATSAPP_NUMBER`).
- **Implemented Phase 2 Modules 8, 9, 11 & 12 in `src/SSH`**:
  - **SQL Migration**: Added [src/SSH/migrations/phase2_modules_8_9_11_12.sql](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/migrations/phase2_modules_8_9_11_12.sql) (extends `user_role` enum with `'public'` and `'teacher_admin'`, adds `permissions`/`role_permissions` feature-flag columns & `role::text`-safe RLS policies, `teacher_availability`, `course_schedules`, `check_schedule_conflict`, and `public_course_schedule_view` with `anon` + `authenticated` `SELECT`). Note: SQL migration is ready in repo; live Supabase execution is pending database access.
  - **Module 12 (Super Admin Feature Toggles)**: Added [featureFlags.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/featureFlags.ts) and [FeatureGate.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/common/FeatureGate.tsx); extended [PermissionContext.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/contexts/PermissionContext.tsx) and [AdminPermissionManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/AdminPermissionManagement.tsx) to support `public` and `teacher_admin` roles, `is_enabled`, `menu_visible`, `visible_from` go-live scheduling, and feature catalog sync; updated [GlossyHeader.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/layout/GlossyHeader.tsx) to respect `isMenuVisible`.
  - **Modules 8 & 9 (Schedule & Availability)**: Added [scheduleConflictDetector.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/scheduleConflictDetector.ts), [schedules.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/schedules.ts) (including `updateTeacherAvailability`), [MasterCalendarView.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/schedule/MasterCalendarView.tsx), [PublicSchedulePage.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/PublicSchedulePage.tsx) (`/schedule` & `/schedule/:scheduleId` with live seat counts and direct enrollment links), [ScheduleManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/ScheduleManagement.tsx) (auto-loads `active` and `in_progress` batches from `/admin/batches` with a compact `Sync Unscheduled Batches` button and preview entries on the calendar), [TeacherAvailabilityCalendar.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/teacher/TeacherAvailabilityCalendar.tsx), [TeacherAvailabilityManager.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/TeacherAvailabilityManager.tsx) (full Create/Read/Update/Delete for `super_admin`, `teacher_admin`, `business_admin`, `admin`), [AdminProtectedRoute.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/auth/AdminProtectedRoute.tsx) (added `teacher_admin` to `adminRoles`), and [TeacherSchedulePortalPage.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/dashboard/TeacherSchedulePortalPage.tsx).
  - **Module 11 (Teacher Admin 11-Module Suite) & Routing**: Added [TeacherAdminDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/teacher-admin/TeacherAdminDashboard.tsx) (`/admin/teacher-admin/:module` and `/dashboard/teacher_admin/:module`), wired routes in [App.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/App.tsx), [AdminSidebar.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/AdminSidebar.tsx), and URL-synced `/admin/content/:tab` in [ContentManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/ContentManagement.tsx). Redesigned [GlossyHeader.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/layout/GlossyHeader.tsx) desktop navigation into a bounded, horizontally scrollable frosted **Pill Nav Bar** so adding `Live Schedule` never overlaps the `SSH University / eYogi Gurukul` logo/title. Rebuilt and synced to `public/ssh-app/`.

- **SSH Admin Sidebar `Teacher Management` Category (`/ssh-app/admin`)**: Added a `Teacher Management` category in [AdminSidebar.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/AdminSidebar.tsx) and moved all teacher-management items (`Teachers`, `Course Assignments`, `Teacher Availability`, `Teacher Admin Suite`) under it from `People & Directory` and `Academics & Learning`. Updated [AdminSidebar.test.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/__tests__/AdminSidebar.test.tsx) and synced rebuilt bundle to `public/ssh-app/`.
- **Removed `/admin/teacher-admin` & Implemented Multi-Role Identity Architecture (Phase 2 PRD Section 2.2)**:
  - Removed `/admin/teacher-admin` and `/admin/teacher-admin/:module` from [App.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/App.tsx) and removed `Teacher Admin Suite` from [AdminSidebar.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/AdminSidebar.tsx) so `TeacherAdminDashboard` lives exclusively at `/dashboard/teacher_admin`.
  - Added [phase2_02_user_roles.sql](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/migrations/phase2_02_user_roles.sql) (`public.user_roles` table, `teacher_admin` enum value, backfill from `profiles`, `sync_profile_primary_role` trigger, and RLS policies; pending live Supabase execution).
  - Added [userRoles.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/userRoles.ts), [MultiRoleContext.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/contexts/MultiRoleContext.tsx), and [RoleSwitcherDropdown.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/layout/RoleSwitcherDropdown.tsx) (mounted in [GlossyHeader.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/layout/GlossyHeader.tsx) and [AdminSidebar.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/AdminSidebar.tsx)).
  - Updated [PermissionContext.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/contexts/PermissionContext.tsx), [usePermissions.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/hooks/usePermissions.ts), [ProtectedRoute.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/auth/ProtectedRoute.tsx), [AdminProtectedRoute.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/auth/AdminProtectedRoute.tsx), and [DashboardPage.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/dashboard/DashboardPage.tsx) to evaluate `activeRole` and `availableRoles`.
  - Enabled assigning multiple roles (including `teacher_admin`) per user in [UserFormModal.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/UserFormModal.tsx) and [AdminUserManagementNew.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/AdminUserManagementNew.tsx). Rebuilt and synced to `public/ssh-app/`.
- **Per-Teacher Availability Quick Access (`/ssh-app/admin/teachers`)**: Added an **Availability** action link in [TeacherManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/TeacherManagement.tsx) navigating to `/admin/availability?teacherId=<id>`, and updated [TeacherAvailabilityManager.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/TeacherAvailabilityManager.tsx) to read `teacherId` from URL search params and pre-filter/pre-select that teacher. Rebuilt and synced to `public/ssh-app/`.
- **Phase 2 Docs Status Sync**: Updated [Phase 2 PRD.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20PRD.md) and [Phase 2 Implementation Plan.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20Implementation%20Plan.md) to mark Section 2 (Multi-Role Identity Architecture) and Modules 8, 9, 11, and 12 as completed.
- **Public Pages & `/ssh-app/schedule` Control in `/ssh-app/admin/content`**:
  - Added a **Public App Pages (Built-in Routes)** section in [ContentManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/ContentManagement.tsx) listing `/`, `/about`, `/contact`, `/courses`, `/gurukuls`, and `/schedule` (`/ssh-app/schedule`, noting `Feature Gate: live_course_schedule`) with direct **Edit Settings** and **View** actions.
  - Added the **Schedule Page Editor** (`schedule-cms` tab) in [ContentManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/ContentManagement.tsx) using [PageCMSEditor.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/PageCMSEditor.tsx) (`pageSlug="schedule"`), extended [pageSettings.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/pageSettings.ts) to support `'schedule'` and auto-create missing `page_settings` rows on save, and wired `getPageSettings('schedule')` into [PublicSchedulePage.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/PublicSchedulePage.tsx).
  - Added a quick-fill public page route selector (including `/schedule`) to [HeaderMenuManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/HeaderMenuManagement.tsx) and [FooterMenuManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/FooterMenuManagement.tsx). Rebuilt and synced to `public/ssh-app/`.
- **Batch Filter & `/ssh-app/schedule` Enhancements**:
  - Updated [batches.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/batches.ts) (`getBatches` accepts `status: string | string[]`) and [BatchManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/BatchManagement.tsx) so filtering by `active` includes both `active` and `in_progress` batches (matching `getBatchStats`), added `in_progress` and `not_started` filter options, and avoided hardcoding `is_active: true` when filtering other statuses.
  - Updated [phase2_modules_8_9_11_12.sql](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/migrations/phase2_modules_8_9_11_12.sql) (`public_course_schedule_view`) and [schedules.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/schedules.ts) (`getPublicLiveSchedule` & `getCourseSchedules`) to show only active/in-progress batches (`is_active = true AND status IN ('active', 'in_progress')`) and decrypt Guru names via `decryptField`/`decryptProfileFields` (never displaying raw UUIDs).
  - Updated [PublicSchedulePage.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/PublicSchedulePage.tsx) to map `delivery_method === 'remote'` to `Online`, display a **What You'll Learn** snippet and direct **View Course Details** (`/courses/:course_id`) link in the session details modal, and provide a **Cards / Calendar** view toggle powered by [MasterCalendarView.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/schedule/MasterCalendarView.tsx). Rebuilt and synced to `public/ssh-app/`.
  - Set Calendar as the default view on `/ssh-app/schedule` and grouped Card view to show 1 card per active batch with total scheduled class count and batch end date (`batch_end_date` from `batches.end_date` or latest session date) in [PublicSchedulePage.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/PublicSchedulePage.tsx), [schedules.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/schedules.ts), and [index.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/types/index.ts). Rebuilt and synced to `public/ssh-app/`.
- **Dedicated `/ssh-app/admin/courses` Modal Routes & Edit Modal Parity**:
  - Added dedicated routes `/admin/courses/new`, `/admin/courses/add`, `/admin/courses/:courseId`, and `/admin/courses/:courseId/edit` in [App.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/App.tsx) and synced URL navigation with Add/View/Edit modals in [CourseManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/CourseManagement.tsx) (while preserving local modal fallback when mounted inside `TeacherAdminDashboard`).
  - Fixed Edit modal data parity with View Course modal in [CourseManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/CourseManagement.tsx): populated `part` and `image_url`, added `Includes Certificate` checkbox and `Course Image (Optional)` selector to Create & Edit modals, prevented double-wrapping HTML `prerequisites` arrays in `<ul><li>...</li></ul>`, normalized `resources` (`title || name`), handled stringified `syllabus` JSON, expanded `outcomesToHtml` to handle string/JSON/HTML `learning_outcomes`, hoisted stable `QUILL_LIST_MODULES` (removing the restrictive `formats` whitelist and invalid `'bullet'` format) with per-course `key` props + functional `setFormData` updates, and updated [SafeReactQuill.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/ui/SafeReactQuill.tsx) to use `defaultValue={safeValue}` (preventing `ReactQuill.shouldComponentUpdate` from calling Quill 1.x `clipboard.convert(string)` and wiping normalized HTML like `<ul>`/`<ol data-list="bullet">` to `<p><br></p>` on re-renders), sync external `value` via Quill 2.0.2's `clipboard.convert({ html })` + `setContents(delta, 'silent')`, and ignore non-user `onChange` events (`source !== 'user'`). Rebuilt and synced to `public/ssh-app/`.
- **Fixed SSH Website Login RLS Block & `zodResolver` Zod v4 Unhandled Rejection**:
  - **Root Cause 1 (`ZodError` in `zodResolver`)**: `src/SSH/package.json` used `zod@^4.6.7` with `@hookform/resolvers@^3.9.1` (`3.10.0`), which checks `Array.isArray(error?.errors)` (removed in Zod v4 in favor of `.issues`), causing `zodResolver` to rethrow `ZodError` as an unhandled promise rejection during `onChange`/submit validation in `WebsiteAuthModal.tsx` and other forms. Upgraded `@hookform/resolvers` to `^5.0.1` (`5.9.2`).
  - **Root Cause 2 (`[signIn] email not found in profiles`)**: After `20261124_publishable_secret_rls.sql` revoked `anon` access from `public.profiles` and `supabaseAdmin` was aliased to the publishable-key `supabase` client, `WebsiteAuthContext.signIn` queried `profiles` as `anon`, failing RLS and logging `[signIn] email not found in profiles`. Added server-side [src/app/api/ssh/auth/login/route.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/app/api/ssh/auth/login/route.ts) using `SUPABASE_SECRET_KEY` (with `SUPABASE_SERVICE_ROLE_KEY`/`VITE_SUPABASE_SERVICE_ROLE_KEY` fallback) to verify `profiles.password_hash`, provision/sync a matching `auth.users` record (`id = profile.id`), and return a Supabase Auth session. Updated [WebsiteAuthContext.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/contexts/WebsiteAuthContext.tsx) to authenticate via `/api/ssh/auth/login` + `supabase.auth.setSession(...)` (and clear it on `signOut`), added `/api` dev proxy in [src/SSH/vite.config.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/vite.config.ts), and synced rebuilt bundle to `public/ssh-app/`.
  - **Gotcha**: Next.js `/api/ssh/auth/login` reads `SUPABASE_SECRET_KEY` / `VITE_SUPABASE_SECRET_KEY` from `process.env` and falls back to `src/SSH/.env` in local Node/Next.js dev; `profiles.email` can contain mixed-case addresses (e.g. `Swetajain1@gmail.com`), so login lookup must use case-insensitive matching (`ilike`) rather than exact `.eq('email', normalizedEmail)`.
  - **Root Cause 3 (Blank Parent Dashboard & Missing Menu Options)**: `role_permissions` in Supabase had 17 rows for `parent`, but RLS returned **0 rows** to authenticated non-admin users (`student`, `parent`, `teacher`) because `phase2_modules_8_9_11_12.sql` only had a `SELECT` policy for `role::text = 'public'` and `20261124_publishable_secret_rls.sql` restricted other tables to `is_app_admin()`. Added [20261203_fix_role_permissions_rls.sql](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/migrations/20261203_fix_role_permissions_rls.sql) (pending live Supabase execution), returned resolved `permissions` from `/api/ssh/auth/login`, added [src/app/api/ssh/auth/permissions/route.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/app/api/ssh/auth/permissions/route.ts) fallback, and updated [WebsiteAuthContext.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/contexts/WebsiteAuthContext.tsx) to fall back to server-resolved permissions when `getUserPermissions` returns `[]`. Rebuilt and synced to `public/ssh-app/`.
- **Added Batch Start/End Time Support & Schedule Integration**:
  - Added [20261203_batch_times.sql](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/migrations/20261203_batch_times.sql) adding nullable `start_time TIME` and `end_time TIME` columns to `public.batches` (pending live Supabase execution).
  - Updated [index.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/types/index.ts), [batches.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/batches.ts), [BatchModal.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/BatchModal.tsx), and [BatchManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/BatchManagement.tsx) so admins can create, edit, and view Start/End Date separately from **Batch Timing** (`start_time` – `end_time`, optional for inactive batches).
  - Updated [schedules.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/schedules.ts) and [ScheduleManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/ScheduleManagement.tsx) to pull `start_time` and `end_time` from the batch when previewing, selecting, or syncing batches, and updated `updateBatch` in [batches.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/batches.ts) to propagate updated batch timing to all `Scheduled` `course_schedules` rows for that batch. Rebuilt and synced to `public/ssh-app/`.
- **Added Drag-and-Drop Session Rescheduling & Default Recurring Batch Day**:
  - Updated [MasterCalendarView.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/schedule/MasterCalendarView.tsx) with optional `onRescheduleSession` drag-and-drop support across Week/Month date cells and hourly Day view slots (`06:00–21:00`, preserving session duration).
  - Updated [ScheduleManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/ScheduleManagement.tsx) to handle drag-and-drop rescheduling via `updateCourseSchedule` (with conflict detection), added editable Date/Start Time/End Time fields to the `/admin/schedule/:scheduleId` modal, preserved selected calendar `view` (`day`/`week`/`month`/`year`) and `MasterCalendarView` mount across in-page data refreshes (resetting to `'week'` when leaving `/admin/schedule` or logging out), and defaulted `genDays` to `start_date`'s day of week on batch selection.
  - Updated [BatchModal.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/BatchModal.tsx) to auto-generate weekly recurring `course_schedules` on `start_date`'s day of week until `end_date` for active/in-progress batches with timing, teacher, and course when no schedules exist yet. Rebuilt and synced to `public/ssh-app/`.
- **Fixed `visible_from` & `is_enabled` Enforcement in `AdminSidebar` and `usePermissions`**:
  - **Root Cause**: [usePermissions.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/hooks/usePermissions.ts) queried `role_permissions` without `is_enabled` or `visible_from`, treating any row as active immediately; additionally, [AdminSidebar.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/AdminSidebar.tsx) checked `users.read` / `courses.read` for `Teacher Availability` and `Course Schedule` instead of `availability.manage` and `schedule.manage`.
  - **Fix**: Updated `usePermissions.ts` to enforce `is_enabled !== false` and `!visible_from || new Date(visible_from).getTime() <= Date.now()`, updated `AdminSidebar.tsx` to check `availability.manage` and `schedule.manage`, and wrapped `/admin/schedule`, `/admin/schedule/:scheduleId`, and `/admin/availability` in `<FeatureGate>` in [App.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/App.tsx). Rebuilt and synced to `public/ssh-app/`.
- **Implemented Phase 2 Modules 4, 6 & 7 with Module 12 Controls**:
  - **SQL Migration**: Added [phase2_modules_4_6_7.sql](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/migrations/phase2_modules_4_6_7.sql) creating `gurus`, `student_course_feedback`, `parent_course_feedback`, `quizzes`, `quiz_questions`, `quiz_attempts`, and `student_badges` with RLS policies (pending live Supabase execution).
  - **Module 4 (Public Guru Directory)**: Added [gurus.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/gurus.ts) (`normalizeGuruRow` decrypting names/emails & replacing any UUID slugs with name-based slugs, `syncTeachersToGurus` & `generateGuruStructuredData` without public email exposure), [GurusPage.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/GurusPage.tsx) (`/gurus`, `/gurus/:slug`, `/teachers`, JSON-LD `Person` schema, no public direct-contact CTA), and [GuruManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/GuruManagement.tsx) (`/admin/gurus`, linked to `profiles` where `role = 'teacher'` via unique `profile_id` with auto-sync/repair and `MediaSelector` photo upload/selection), surfaced **Gurus** (`/gurus`) in [GlossyHeader.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/layout/GlossyHeader.tsx), [FooterDynamic.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/layout/FooterDynamic.tsx), [HeaderMenuManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/HeaderMenuManagement.tsx), [FooterMenuManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/FooterMenuManagement.tsx), and [ContentManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/ContentManagement.tsx), gated by `public_guru_directory` (`gurus.read`).
  - **Module 6 (Bidirectional Feedback)**: Added [feedback.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/feedback.ts) and [FeedbackHub.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/feedback/FeedbackHub.tsx) (`/admin/feedback`), gated by `bidirectional_feedback` (`feedback.manage`).
  - **Module 7 (Quiz Management & `>80%` Badges)**: Added [quizzes.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/quizzes.ts) (active-batch-only publish lock, clone, draft/submit attempts, grading with `>80%` `EXCELLENCE_80_PLUS` badge), [QuizManager.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/quiz/QuizManager.tsx) (`/admin/quizzes`), [QuizRunnerPage.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/QuizRunnerPage.tsx) (`/quizzes/:quizId`), and [StudentQuizzesAndBadges.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/quiz/StudentQuizzesAndBadges.tsx), gated by `quiz_management` (`quizzes.manage`). Rebuilt and synced to `public/ssh-app/`.
- **Enhanced `/ssh-app/schedule` Calendar Course Tiles (Dec 4, 2026)**:
  - Updated [MasterCalendarView.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/schedule/MasterCalendarView.tsx) (`renderSessionChip`) to display the course name in a thicker, higher-emphasis font (`font-extrabold text-[13px] tracking-tight`) and apply deterministic per-course gradient & left-accent-border color themes (`COURSE_TILE_THEMES` via `getCourseTileTheme`) while preserving red conflict and gray cancelled states. Added unit test [MasterCalendarView.test.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/schedule/__tests__/MasterCalendarView.test.tsx) and synced rebuilt bundle to `public/ssh-app/`.
- **Implemented Member Management, Donations & Receipts, Financial Dashboard & Enterprise Course Executive View (Dec 4, 2026)**:
  - **SQL Migration**: Added [20261204_members_donations_receipts_finance.sql](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/migrations/20261204_members_donations_receipts_finance.sql) creating `members`, `receipt_templates`, `donations_receipts`, and `financial_expenses` with admin/business_admin RLS policies (pending live Supabase execution).
  - **Member Management (`/admin/members`)**: Added [members.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/members.ts) and [MemberManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/MemberManagement.tsx) with automated `EYGI/MEM/YYYY/MM/[Increment]` ID generation (`formatMemberNumber`, `generateNextMemberNumber`), full CRUD, and searchable/filterable directory.
  - **Donations & Receipt Generation (`/admin/donations`, `/admin/donations/issue`, `/admin/donations/:receiptId/reissue`, `/admin/donations/templates`, `/admin/donations/templates/new`, `/admin/donations/templates/:templateId/edit`, `/admin/receipts`)**: Added [receipts.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/receipts.ts), [receiptGenerator.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/pdf/receiptGenerator.ts), [ReceiptTemplateEditorModal.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/ReceiptTemplateEditorModal.tsx) (dynamic layouts, logos, headers, footers, signature assets with live preview), and [DonationReceiptManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/DonationReceiptManagement.tsx) supporting Membership Dues & One-Off Donations (member & non-member), `EYGI/REC/YYYY/MM/XXXX` 4-digit receipt numbering (without `(Member)`/`(Non-Member)` labels on receipts), pre-issue live receipt Preview, PDF generation & dedicated `receipts` Supabase Storage bucket persistence (`pdf_url`/`pdf_storage_path`), automatic email delivery (`sendEmailViaAPI`) + Resend, Edit & Reissue workflow, and issued receipts repository.
  - **Financial Dashboard (`/admin/finance`)**: Added [FinancialDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/FinancialDashboard.tsx) with Executive & Public Summary (Total Revenue, Membership Growth, Recurring vs. One-Off Ratio, Expenses & Net Health, 6-month trend) and Detailed Audit View (date/donor/method filters + CSV & PDF export).
  - **Enterprise Course Executive View (`/admin/courses-overview`, `/admin/course-executive` & `AdminDashboard.tsx`)**: Added [courseExecutive.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/courseExecutive.ts) and [EnterpriseCourseDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/EnterpriseCourseDashboard.tsx) wired into [AdminDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/AdminDashboard.tsx), [AdminSidebar.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/AdminSidebar.tsx), and [App.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/App.tsx) for single-snapshot and batch-level course drill-down (batches, enrollments, classes, attendance, and per-batch decrypted student details: Name, Age, Location, Attendance; Estimated Revenue column removed; CSV export). **Gotcha**: `public.batches` does not have a `course_id` column—batches link to courses via `public.batch_courses` (`batch_id`, `course_id`, `is_active`) and `course_schedules.batch_id`; updated `courseExecutive.ts` accordingly. Added optional Gurukul-filtered Course selector in [BatchModal.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/BatchModal.tsx), enhanced `classes_completed` in `courseExecutive.ts`, registered `member_management`, `donation_receipt_management`, `financial_dashboard`, and `enterprise_course_dashboard` in [featureFlags.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/featureFlags.ts), and added search filtering to [AdminPermissionManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/AdminPermissionManagement.tsx). Rebuilt and synced to `public/ssh-app/`.

- **Phase 2 PRD & Implementation Plan Synchronization (Dec 4, 2026)**:
  - Updated [Phase 2 PRD.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20PRD.md) and [Phase 2 Implementation Plan.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20Implementation%20Plan.md) to reflect completion of Modules 4, 6, 7, 8, 9, 11, and 12, WhatsApp sticky support, and **Module 13** (Member Management, Admin Donations & Receipts, Financial Dashboard, Enterprise Course Executive Dashboard, and `/ssh-app/schedule` calendar enhancements), keeping Module 1 (eYogi Public Portal Redesign) and Module 2 (Automated SumUp/Stripe Public Donation Checkout) cleanly separated as pending.
- **Fixed `useRefresh must be used within a RefreshProvider` & Added Admin-Style Left Sidebar to `TeacherAdminDashboard` (Dec 4, 2026)**:
  - Wrapped `TeacherAdminSuiteContent` in `<RefreshProvider>` inside [TeacherAdminDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/teacher-admin/TeacherAdminDashboard.tsx) so all 11 embedded modules (including `TeacherManagement`, `StudentManagement`, `CourseManagement`, `BatchManagement`, etc.) resolve `useRefresh()` outside `AdminLayout`.
  - Added an Admin-style fixed left-hand sidebar (`w-64` on desktop, slide-over drawer on mobile) with categorized collapsible sections (`People & Directory`, `Academics & Learning`, `Compliance & Security`), `RoleSwitcherDropdown`, and Sign Out in [TeacherAdminDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/teacher-admin/TeacherAdminDashboard.tsx), and updated [App.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/App.tsx) (`isPortalShellRoute`) to suppress `GlossyHeader` on `/dashboard/teacher_admin/*`. Rebuilt and synced to `public/ssh-app/`.

- **Fixed `teacher_admin` RLS Data Access, Permissions & Added Enrollment Management (Dec 4, 2026)**:
  - **Root Cause**: `public.is_app_admin()` in `20261124_publishable_secret_rls.sql` only checked `profiles.role IN ('admin', 'business_admin', 'super_admin')` (excluding `teacher_admin` and `user_roles` multi-role entries), and `COMPONENT_PERMISSIONS` in [usePermissions.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/hooks/usePermissions.ts) omitted `teacher_admin` on `CertificateManagement`, `CourseManagement`, `EnrollmentManagement`, `StudentManagement`, `GurukulManagement`, and `BatchManagement`.
  - **Fix**: Added [20261204_teacher_admin_rls.sql](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/migrations/20261204_teacher_admin_rls.sql) updating `public.is_app_admin()` to include `teacher_admin` (in both `profiles.role` and `user_roles.role`, pending live Supabase execution), added `teacher_admin` to `COMPONENT_PERMISSIONS` in `usePermissions.ts`, and added `enrollments` (`EnrollmentManagement`), `course-executive` (`EnterpriseCourseDashboard`), `analytics` (`AdminAnalytics`), `usePermissions`-driven sidebar filtering (`isSuperAdminRole()` invoked as a function), and `/` sign-out redirect (`navigate('/', { replace: true })` + `Promise.allSettled([signOut(), websiteSignOut()])`) to [TeacherAdminDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/teacher-admin/TeacherAdminDashboard.tsx). Rebuilt and synced to `public/ssh-app/`.

- **Fixed `public` Role Feature/Menu Disabling in `PermissionContext.tsx` (Dec 4, 2026)**:
  - **Root Cause**: Unchecking/disabling a feature in `/ssh-app/admin/permissions` deletes its `role_permissions` row; `PermissionContext.tsx` previously returned `true` whenever `featureFlags[featureKey]` was `undefined`.
  - **Fix**: Updated [PermissionContext.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/contexts/PermissionContext.tsx) to also load active `permissions` (`registeredFeatureKeys`) so `isFeatureEnabled` and `isMenuVisible` return `false` when a feature is registered in `permissions` but not granted to `activeRole` (e.g., `public_guru_directory` disabled for `public`), hiding **Gurus** from `GlossyHeader.tsx` & `FooterDynamic.tsx`. Rebuilt and synced to `public/ssh-app/`.

- **Priority+ Overflow `More ▾` Menu in `GlossyHeader.tsx` & Teacher/Parent Tab Routes (Dec 4, 2026)**:
  - Replaced horizontal `overflow-x-auto` clipping in [GlossyHeader.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/layout/GlossyHeader.tsx) with a `ResizeObserver`-driven Priority+ **More ▾** glassmorphic dropdown, added `relative z-50` to the header bar & `<nav>` containers, and lowered the sibling `RollingText` ticker to `z-10` (with `<motion.header>` at `z-[100]` and dropdown at `z-[120]`) so the dropdown always renders above the ticker.
  - Added dedicated URL-synced tab routes `/dashboard/teacher/:tab` and `/dashboard/parent/:tab` in [App.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/App.tsx), [TeacherDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/dashboard/TeacherDashboard.tsx), and [ParentsDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/dashboard/parents/ParentsDashboard.tsx), and passed `variant="sidebar"` to `RoleSwitcherDropdown` in [TeacherAdminDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/teacher-admin/TeacherAdminDashboard.tsx) so it opens upward above the sidebar footer. Rebuilt and synced to `public/ssh-app/`.

- **Built-In Header Options Exposed in `/ssh-app/admin/content/header-menu` & Pill Auth Buttons (Dec 5, 2026)**:
  - Updated [HeaderMenuManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/HeaderMenuManagement.tsx) to include `Live Schedule` (`/schedule`), `Gurus` (`/gurus`), `← eYogi Gurukul` (`#main-site`, `builtInKey: 'main-site'` so SSH-app `Home` `/` stays distinct in `navLinks`), `Sign In` (`#signin`), and `Register Now` (`#signup`), and updated [GlossyHeader.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/layout/GlossyHeader.tsx) to keep `Home` (`/`) in the center pill nav while rendering `Sign In` and `Register Now` inside a matching glossy pill container. Rebuilt and synced to `public/ssh-app/`.

- **Modernized `WebsiteAuthModal.tsx` & Auto-Close on Navigation (Dec 5, 2026)**:
  - Updated [App.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/App.tsx) to automatically close `WebsiteAuthModal` (`setIsAuthModalOpen(false)`) whenever `location.pathname` changes.
  - Updated [WebsiteAuthModal.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/auth/WebsiteAuthModal.tsx) to `z-[150]` (rendering above `GlossyHeader` and the ticker), added backdrop click-to-close, pinned a modern gradient header with a `Sign In | Register` segmented pill switcher matching the navbar, and made the form body `overflow-y-auto` inside `max-h-[90vh]`. Rebuilt and synced to `public/ssh-app/`.

---

## 7. Phase 2 Architectural Blueprint Reference

| Component / Subsystem | Primary Document | Key Technical Artifacts |
| :--- | :--- | :--- |
| **Product Requirements & User Flows** | [Phase 2 PRD.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20PRD.md) | Personas, Gherkin scenarios, acceptance criteria |
| **Technical Design & Schemas** | [Phase 2 Design.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20Design.md) | Database schemas, SumUp API, Multi-Role state machine |
| **WhatsApp Action Button** | [Phase 2 Design.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20Design.md#2-public-portal-architecture--whatsapp-action-component) | Fixed bottom-right sticky button, contact page deprecation |
| **Teacher Onboarding & NDA** | [Phase 2 Design.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20Design.md#4-teacher-automated-onboarding--mandatory-nda-workflow) | Electronic signature ledger, assignment block trigger |
| **Public Guru Directory & SEO** | [Phase 2 Design.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20Design.md#5-public-guru--teachers-directory--seo-profile-architecture) | Tile grid, modal overlay, JSON-LD Person schema |
| **Document Library & Triggers** | [Phase 2 Design.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20Design.md#6-enterprise-document-library-architecture) | `document_library`, `document_assignments`, audit trail |
| **Bidirectional Feedback** | [Phase 2 Design.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20Design.md#7-bidirectional-feedback-engine) | `student_course_feedback`, `parent_course_feedback` |
| **Quiz Engine & Badges (>80%)** | [Phase 2 Design.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20Design.md#8-quiz-engine-grading--motivation-badge-architecture) | `student_badges`, automated badge assignment trigger |
| **Schedule & Availability** | [Phase 2 Design.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20Design.md#9-course-schedule--teacher-availability-architecture) | `course_schedules`, `teacher_availability`, conflict function |
| **Course Materials & DRM** | [Phase 2 Design.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20Design.md#10-course-material-creation--drm-security-architecture) | `course_materials`, canvas viewer, right-click disabled |
| **Feature Toggles & Visibility** | [Phase 2 Design.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20Design.md#12-super-admin-feature-toggle--role-visibility-architecture-ssh-appadminpermissions) | `/ssh-app/admin/permissions`, `public` + all roles, `FeatureGate.tsx` |
| **6-Stage Implementation Plan**| [Phase 2 Implementation Plan.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20Implementation%20Plan.md) | 6 Sub-Phases, tasks, schemas, test gates |

- **GlossyHeader 7-Item Default, Parent Edit-Profile Route & Multi-Role Parent Permissions (Dec 5, 2026)**: Fixed `GlossyHeader.tsx` (`max-w-[1536px]`, fixed 7 desktop nav slots: `6` links + `More ▾` when `navLinks.length > 7`, no `ResizeObserver` shrinking across portals, compact user pill `max-w-[140px] xl:max-w-[180px]`); raised `ProfileEditModal.tsx` to `z-[150]` and added `/dashboard/parent/edit-profile` in `App.tsx` + top-level `ParentsDashboard.tsx` (fixing `ProfileTab`'s `ReferenceError: isEditProfileRoute is not defined`); updated `PermissionContext.tsx` `canAccess` to check `featureFlags[permissionKey]` for `activeRole` and switched `ParentsDashboard.tsx` from `useWebsiteAuth().canAccess` to `usePermissions().canAccess` so multi-role `parent` users see `My Children`, `Add Child`, and all parent tabs.
- **GlossyHeader 7-Pill Consistency, Logged-In Pill Controls, WhatsApp Portal Visibility & Single-Flow Child Enrollment (Dec 5, 2026)**: Updated `GlossyHeader.tsx` to evaluate `public` role `role_permissions` for `live_course_schedule` & `public_guru_directory` so all portals show identical header links, counted `← eYogi Gurukul` inside the 7-slot total (`6` nav slots when shown -> `5` links + `More ▾` + `← eYogi Gurukul` = 7), and matched logged-in `RoleSwitcherDropdown` + `Dashboard` + `Sign Out` to the glossy pill bar; updated `App.tsx` so `WhatsAppStickyButton` renders on `!isPortalShellRoute` (including Parent & Teacher portals); updated `AddChildModal.tsx` + `ParentsDashboard.tsx` for single-flow child creation + course enrollment and 1-click Quick Enroll from `My Children` & `Enrollments`.
- **WhatsApp Stacking, Quiz/Feedback Portal Tabs & Admin-Only Multi-Role Assignment (Dec 5, 2026)**: Positioned `WhatsAppStickyButton.tsx` at `bottom-24 sm:bottom-20` on `/dashboard/*` routes so it stacks cleanly above `ChatBotTrigger`; wired `QuizManager` & `FeedbackHub` into `TeacherDashboard.tsx` (`quizzes`, `feedback` tabs) and `StudentQuizzesAndBadges` & `FeedbackHub` into `ParentsDashboard.tsx` (`quizzes`, `feedback` tabs) gated by `isFeatureEnabled('quiz_management')` & `isFeatureEnabled('bidirectional_feedback')`; restricted `UserFormModal.tsx` multi-role assignment (`canManageMultiRole` + `allowMultiRole={false}` in `TeacherStudentManagement.tsx`) to `admin`, `super_admin`, and `business_admin` only.
- **Enrollment & Assignment Scoping for Parent & Teacher Quizzes/Feedback (Dec 5, 2026)**: Scoped `StudentQuizzesAndBadges.tsx` & `FeedbackHub.tsx` (`mode="parent"`) to courses their children are enrolled in (`enrollments` + `batch_students` + `enrolledCourseIds`), returning empty/blocked states if no children are enrolled; scoped `QuizManager.tsx` (`mode="teacher"`) & `FeedbackHub.tsx` (`mode="teacher"`) to the teacher's assigned courses (`getTeacherCourses`), batches, and enrolled students only.
- **Teacher Admin Quiz/Feedback, CMS Portal Menus & Modern Portal Quiz Tiles (Dec 5, 2026)**: Added `quizzes` & `feedback` modules to `TeacherAdminDashboard.tsx`; created `PortalMenuManagement.tsx` and wired `portal-menus` into `ContentManagement.tsx` (`/ssh-app/admin/content/portal-menus`) for managing Parent, Teacher, Student, and Teacher Admin portal menus; added Quiz & Feedback Quick Actions tiles and modernized responsive tile layouts with URL-synced navigation in `ParentsDashboard.tsx` & `TeacherDashboard.tsx`.
- **Portal Menu Isolation (`menus.ts`), Teacher Admin Alignment & Compact Portal Tiles (Dec 5, 2026)**: Fixed `createMenuItemInDB` in `menus.ts` to read `item.menu` before `metadata.menuType`, added auto-cleanup of misplaced `/dashboard/*` rows from `menu='header'` in `PortalMenuManagement.tsx` + `/dashboard/` filter in `GlossyHeader.tsx`; aligned `TeacherAdminDashboard.tsx` categories with `AdminSidebar.tsx` (`Teacher Management` with `Teachers`, `Course Assignments`, `Teacher Availability`), updated `usePermissions.ts` `canAccessResource` for active role lookup, replaced `TeacherAdminOverview` menu cards with detailed operational stats, and compacted stats & quick-action tiles in `ParentsDashboard.tsx` and `TeacherDashboard.tsx`.
- **Teacher Admin & Teacher Recent Activities Feeds (Dec 5, 2026)**: Added filterable **Recent Activities** (`All`, `Teachers`, `Courses & Batches`, `Enrollments`, `Compliance`) to `TeacherAdminOverview` in `TeacherAdminDashboard.tsx` (teacher registrations, `course_assignments`, `compliance_submissions`, course/batch creates & updates, and student enrollments); expanded `TeacherDashboard.tsx` `recentActivity` to include course and batch create/update events.
- **GlossyHeader `Gurus` Inactive & Public Permission Guard (Dec 5, 2026)**: Hardened `GlossyHeader.tsx` (`normalizeNavPath` + `builtInKey` + label matching on `hasGurusRow`/`hasScheduleRow`, `visible_from` check on `public` `role_permissions`, and no `isMenuVisible` fallback when `public` perms query is used) so marking `Gurus` inactive or removing `public_guru_directory` from `public` reliably hides it from the header menu.
- **Unified Feature-Toggle & Permission Single Source of Truth (Dec 5, 2026)**: Consolidated `publicFeatureFlags` (`isPublicMenuVisible`) and `useWebsiteAuth()` role resolution into `PermissionContext.tsx`, unified `canAccess()` / `hasAnyPermission()` with `registeredFeatureKeys` and `isFeatureActive()`, and switched `GlossyHeader.tsx` from its ad-hoc Supabase query to `isPublicMenuVisible` so `Live Schedule`, `Gurus`, and all feature toggles evaluate consistently.
- **Flat Permission Queries & Canonical `DEFAULT_FEATURE_CATALOG` Mapping (Dec 5, 2026)**: Replaced the PostgREST embedded `permissions(...)` join in `PermissionContext.tsx` with flat `permissions` + `role_permissions` queries joined in memory by `permission_id` and mapped through `DEFAULT_FEATURE_CATALOG` (`(resource, action) -> feature_key`), fixing the root cause where `NULL` `feature_key` rows caused `registeredFeatureKeys` misses and toggled-off features (`Gurus`) reappeared.
- **Permission Schema Fallbacks & Functional Test Suite (Dec 5, 2026)**: Added `fetchAllPermissions` / `fetchRolePermissionRows` schema fallbacks in `PermissionContext.tsx` (so missing `feature_key` or `visible_from` columns never break `Live Schedule` or `Gurus` toggles) and added 5 functional tests in `src/SSH/src/contexts/__tests__/PermissionContext.test.tsx` covering `GlossyHeader`, `menu_visible`, `visible_from`, and multi-role `parent` permissions.
- **Unsynced Feature Key & Alias Fix (Dec 5, 2026)**: Restricted `registeredFeatureKeys` in `PermissionContext.tsx` strictly to rows returned from the DB `permissions` table and added `schedule.read` -> `live_course_schedule` & `gurus.view` -> `public_guru_directory` aliases (`TC-SSH-PERM-06`), ensuring `Live Schedule` is never hidden when unsynced or aliased while disabled `Gurus` remains hidden.
- **Server-Side Feature Flags API (`/api/ssh/permissions/flags`, Dec 5, 2026)**: Added `src/app/api/ssh/permissions/flags/route.ts` using `supabaseSecretKey` to bypass client-side anon/non-admin RLS on `permissions` and `role_permissions`, and wired `PermissionContext.tsx` to fetch from `/api/ssh/permissions/flags?role=<activeRole>` first (falling back to direct Supabase queries in standalone Vite/Vitest), resolving the root cause where anon RLS returned empty `permissions`/`role_permissions` (`TC-SSH-PERM-07`).
- **`ssh-app` Security & Dependency Audit (Dec 5, 2026)**: Ran `npm audit fix` in `src/SSH` (eliminated critical `cross-spawn` and high/moderate runtime `dompurify`, `react-router`, `react-router-dom`, `terser`, `ws` advisories; 16 remaining are dev-tool `tar`/`minimatch` and breaking `@effect/platform` via `uploadthing`), and wrapped remaining unsanitized `dangerouslySetInnerHTML`/`innerHTML` usages in `sanitizeHtml` (`TeacherDetailView.tsx`, `BulkCourseAssignmentModal.tsx`, `RichTextEditor.tsx`, `HomePageCMSEditor.tsx`, `PublicSchedulePage.tsx`, `CourseDetailPage.tsx`).
- **`PublicSchedulePage` `CourseSchedule[]` Type Fix (Dec 5, 2026)**: Added `created_at` and `updated_at` to `calendarSchedules` in `src/SSH/src/pages/PublicSchedulePage.tsx` (`TS2345`).
- **Teacher & Parent Portal Pill Nav Bar + Signed-In Ticker Hiding (Dec 5, 2026)**: Created shared [PortalPillNav.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/dashboard/PortalPillNav.tsx) matching [GlossyHeader.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/layout/GlossyHeader.tsx)'s glossy pill nav bar pattern (7-slot cap with `More ▾` overflow dropdown and orange-to-red active pill gradient) and integrated it into [TeacherDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/dashboard/TeacherDashboard.tsx) and [ParentsDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/dashboard/parents/ParentsDashboard.tsx); hid the `RollingText` ticker in `GlossyHeader.tsx` when signed in (`!websiteUser`) and updated `<main>` top padding in [App.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/App.tsx) (`pt-16 lg:pt-20` when signed in vs `pt-28 lg:pt-32` when signed out). Rebuilt and synced to `public/ssh-app/`.
- **Public Student Count RLS Fix (Dec 8, 2026)**: `getStudentCount()` now fetches only the aggregate count from server route `/api/ssh/public-stats`, which requires server-only `SUPABASE_SECRET_KEY` or `SUPABASE_SERVICE_ROLE_KEY` to bypass anon RLS on `profiles`; the route reads SSH `.env` and `.env.local`, returns only a valid count, and caches for five minutes. Client errors expose safe API error details and handle empty/non-JSON responses without a parser exception. Home and Gurukul hero counters show a placeholder on failure instead of misrepresenting it as `0+`, and a true zero is displayed as `0 Students`. In Vite development, `/api` requires the Next.js server on port 3000; starting only Vite can return an empty proxy response. The local API was verified to return HTTP 200 after server credentials were configured. Added client and route coverage in `src/SSH/src/lib/__tests__/users.test.ts` and `publicStatsRoute.test.ts`.
- **Parent Add Child & Enrollment RLS Fix (Dec 9, 2026)**: `20261124_publishable_secret_rls.sql` restricted `profiles_authenticated_insert` to `id = (SELECT auth.uid())`, which blocked parents from inserting child profiles (`id` = new child UUID, `parent_id = auth.uid()`, `role = 'student'`), and `enrollments` policies checking `student_id = (SELECT auth.uid())` blocked parents from enrolling children. Added [20261209_parent_child_profiles_enrollments_rls.sql](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/migrations/20261209_parent_child_profiles_enrollments_rls.sql) with `SECURITY DEFINER` helpers (`is_app_parent()`, `is_parent_of_student(uuid)`, `get_next_student_id(text)`) and parent RLS policies on `public.profiles` and `public.enrollments`; updated `generateNextStudentId` and `createChild` (`profiles_student_id_key` `23505` retry loop) in [children.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/children.ts), fixed parent address loading/syncing in [ParentsDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/dashboard/parents/ParentsDashboard.tsx) (reading nested `address` + `user` fallbacks and surfacing `handleAddChild` error messages) and [AddChildModal.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/parents/AddChildModal.tsx) (syncing `parentInfo.address` when loaded after modal open and displaying partial city/state addresses), and rebuilt/synced to `public/ssh-app/`.
- **Teacher Batches & Assigned Students RLS Fix (Dec 11, 2026)**: Added [20261211_teacher_batches_students_rls.sql](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/migrations/20261211_teacher_batches_students_rls.sql) with `SECURITY DEFINER` helpers (`is_teacher_of_batch(uuid)`, `is_teacher_of_course(uuid)`, `is_teacher_of_student(uuid)`) so teachers on `/ssh-app/dashboard/teacher/batches` can read/manage their own `batches`, `batch_students`, `batch_courses`, and `batch_progress`, and read joined `profiles` (assigned students and `assigned_by`), `enrollments` (course enrollments/progress), `gurukuls`, and `course_assignments` without hitting `20261124_publishable_secret_rls.sql` denials.
- **Single-Flow Active Child & Auto-Approved Enrollment (Dec 11, 2026)**: Updated [children.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/children.ts) (`CreateChildData.status`), [enrollments.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/enrollments.ts) (`enrollInCourse(..., { autoApprove: true })` setting `status: 'approved'` for parent-linked students and surfacing `error.message`), [ParentsDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/dashboard/parents/ParentsDashboard.tsx) (creating children with `status: 'active'` from an active parent account and passing `{ autoApprove: true }` in `handleAddChild`, `handleQuickEnrollChildInCourse`, and `handleChildSelection`), and [20261209_parent_child_profiles_enrollments_rls.sql](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/migrations/20261209_parent_child_profiles_enrollments_rls.sql) (`enrollments_student_parent_insert` allowing `status IN ('pending', 'approved')` for `is_parent_of_student(student_id)`), and rebuilt/synced to `public/ssh-app/`.
- **Dec 21, 2026** — Fixed production `yarn build` failure at `yarn build:ssh` because `yarn` is not installed on CI/agents: changed root `package.json` `"build"` script from `next build && yarn build:ssh` to `next build && pnpm run build:ssh`. Verified `pnpm run build` exits 0 (Next.js + SSH Vite build + SSH file copy to `public/ssh-app/`). Also investigated Netlify `<Html> should not be imported outside of pages/_document` error: zero `next.document`/`<Html>` imports exist in current `src/` — the error came from a stale Netlify `.next` cache, not source code; `next build` passes cleanly (all 29 routes incl. `/404`) after removing `.next`.

