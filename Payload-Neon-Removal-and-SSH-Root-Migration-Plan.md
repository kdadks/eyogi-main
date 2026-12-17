# Payload, Neon, UploadThing Removal & SSH Root Migration Plan

> **Document Status:** Stage A of Two-Stage Consolidation Plan (Planning Only — No Code Moves Yet)  
> **Execution Order:** **Execute Stage A (`Payload-Neon-Removal-and-SSH-Root-Migration-Plan.md`) FIRST**, followed immediately by **Stage B ([Vite-to-NextJS-Root-Migration-PRD.md](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/Vite-to-NextJS-Root-Migration-PRD.md))**  
> **Updated:** December 16, 2026  
> **Repository Baseline:** Dual-project repo (`eyogi` Next.js 15 / Payload 3.92 / Neon at root + `src/SSH` Vite 7 / React 18 / Supabase LMS & CMS)  
> **End-of-Stage-A State:** Zero PayloadCMS, zero Neon (`DATABASE_URI`), zero UploadThing; all public website content & media migrated to Supabase + served cleanly via SSH/Supabase while root Next.js retains only lightweight server `/api/*` handlers and temporarily rewrites `/` -> `/ssh-app/index.html` (`public/ssh-app/`) until Stage B converts `src/SSH` into native Next.js App Router and deletes `src/SSH/`.  
> **Final Target State (Post-Stage-B):** Single root-level **Next.js App Router** application serving SSH University + unified eYogi public website at `/`, backed exclusively by **Supabase**, with zero `src/SSH/` or `public/ssh-app/` directory.

---

## 1. Status, Scope, and Non-Negotiables

- **This planning milestone:** Updates this plan and produces the companion migration PRD; it does **not** move or edit application source files, dependencies, lockfiles, databases, or deployment configuration yet.
- **Confirmed root consolidation target:** The SSH University application becomes the sole root-level Next.js application (`src/app/`, `src/components/`, `src/lib/`, `src/contexts/`, `src/hooks/`, `src/types/`, `public/`). After migration and parity verification, `src/SSH/` and generated `public/ssh-app/` are retired.
- **Strict Visual & Functional Preservation Rule:** Converting SSH from Vite/React Router to Next.js App Router MUST preserve **100% of existing SSH functionality AND 100% of SSH-App's visual look and feel** (colors, sunrise hero, `GlossyHeader`, `RollingText` ticker, `PortalPillNav`, `AdminSidebar`, typography, card hovers, modal z-indices, responsive breakpoints, PDF branding, and split-pane LMS Reader), unless explicitly advised otherwise by the user. (Full UI/UX specifications live in [Vite-to-NextJS-Root-Migration-PRD.md](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/Vite-to-NextJS-Root-Migration-PRD.md).)
- **Public website & media preservation:** Every active public eYogi page currently powered by Payload/Neon is migrated into SSH's Supabase-backed CMS (`page_settings`, `pages`, `menu_items`, `social_media_links`, plus missing CMS tables for Blogs, FAQs, Forms, Membership, Public Donations, Redirects, and Search). All UploadThing media objects are migrated to Supabase Storage buckets before UploadThing removal.
- **All Phase 2 SSH SQLs verified in Supabase:** All Phase 2 Supabase SQL migrations (`phase2_02_user_roles.sql`, `phase2_modules_4_6_7.sql`, `phase2_modules_8_9_11_12.sql`, `phase2_modules_3_5_10_finance.sql`, plus `20261204`, `20261209`, `20261211` RLS scripts) have already been executed cleanly in Supabase and form the authoritative DB foundation.

---

## 2. Verified Current Architecture & Coupling Inventory

A full repository audit identified the exact files, versions, routes, APIs, tables, styles, and build steps across both sub-projects:

### 2.1 Dual-Project Runtime & Manifest Comparison

| Dimension | Root Project (`/` — `eyogi`) | Nested Project (`src/SSH/` — `eyogi-gurukul`) | Migration Action |
| :--- | :--- | :--- | :--- |
| **Framework** | Next.js `15.5.28` (App Router, `output: 'standalone'`) | Vite `7.3.7` SPA + `express` (`server.mjs`) | Standardize on root Next.js `15.5.x` App Router |
| **React / DOM** | `react` `^19.0.0`, `react-dom` `^19.0.0` | `react` `^18.3.1`, `react-dom` `^18.3.1` | Validate/adapt React 18 libraries for React 19 (or pin React version deliberately; see §3.1) |
| **Routing** | Next.js File-System App Router | `react-router-dom` `^7.18.4` (`66` files import it; `basename="/ssh-app"`) | Convert `src/SSH/src/App.tsx` routes to Next.js `src/app/**/page.tsx` + layouts + `next/navigation` |
| **Styling Engine** | Tailwind CSS `^3.4.3` + `tailwindcss-animate`, `@tailwindcss/typography`, `tailwind-scrollbar` (`tailwind.config.mjs` explicitly excludes `!./src/SSH/**/*`) | Tailwind CSS `^4.1.12` + `@tailwindcss/postcss` `^4.1.13` (`@import "tailwindcss";` + 1,130-line `src/SSH/src/index.css`) | Adopt SSH Tailwind v4 CSS tokens & animations seamlessly in root Next.js so zero SSH visual fidelity is lost |
| **Fonts** | `geist`, Google Font `Great Vibes`, `Anta` | System / `League Spartan` (`src/SSH/index.html`) | Load `League Spartan` via `next/font/google` in root Next.js layout |
| **Database** | Neon Postgres via `@payloadcms/db-postgres` (`DATABASE_URI`) + `@supabase/supabase-js` `^2.57.4` (`src/app/api/ssh/*`) | Supabase (`@supabase/supabase-js` `^2.57.4`, client PKCE + custom `/api/ssh/*` routes) | Remove `@payloadcms/db-postgres` & `DATABASE_URI`; keep `pg` ONLY if `scripts/migrate-supabase-rls.mjs` remains active |
| **Rich Text Editor** | `@payloadcms/richtext-lexical` | `react-quill` `^2.0.0` + `quill` `2.0.2` via `SafeReactQuill.tsx` | **Critical React 19 Blocker**: `react-quill@2.0.0` uses removed `ReactDOM.findDOMNode`; replace/upgrade (e.g. `@tiptap/react` or `react-quill-new`) preserving `.ql-editor` typography |
| **Validation** | `zod` `^4.6.7` + `@hookform/resolvers` `^3.10.0` | `zod` `^4.6.7` + `@hookform/resolvers` `^5.9.2` (tested in `WebsiteAuthContext.test.tsx`) | Align root to `@hookform/resolvers` `^5.9.2` so Zod v4 resolver behavior never regresses |
| **Head / SEO** | Next.js Metadata API (`generateMetadata`) | `react-helmet-async` `^2.0.5` (`1` file / `SEOHead.tsx`) | Remove `react-helmet-async` (peer conflict with React 19); use Next.js Metadata API + client JSON-LD `<script type="application/ld+json">` |
| **Build Pipeline** | `yarn build` runs `next build && yarn build:ssh` (`copy-ssh-files.js` copies `src/SSH/dist/` -> `public/ssh-app/`) | `npx vite build` (`vite.config.ts` Node polyfills for `stream`, `buffer`, `util`, `http`, `https`, `url`, `zlib`, `assert`) | Retire `build:ssh`, `copy-ssh-files.js`, `src/SSH/vite.config.ts`, `public/ssh-app/`, and `/ssh-app` rewrites; configure Webpack/Turbopack fallbacks only for client crypto/PDF libs that need them |

### 2.2 PayloadCMS & Neon Coupling Inventory (To Remove in Phase 5)

Verified `118` files inside root `src/` reference `@payloadcms`, `payload`, `payload-types`, or `getPayload`:
1. **Payload Config, Schema & Types**:
   - `src/payload.config.ts` (`postgresAdapter`, `uploadthingStorage`, collections/globals, `ensureMediaSchema`)
   - `src/payload-types.ts`
   - `src/utilities/ensureSchema.ts`
   - `src/plugins/index.ts` (`form-builder`, `nested-docs`, `redirects`, `search`, `seo`)
   - `src/access/*`, `src/fields/*`, `src/hooks/*`, `src/search/*`, `src/utilities/{getDocument,getGlobals,getMeUser,getRedirects,generateMeta,formatAuthors}.ts`
2. **Payload Admin Panel & Internal APIs**:
   - `src/app/(payload)/admin/[[...segments]]/{page,not-found}.tsx`, `importMap.js`, `custom.scss`, `layout.tsx`
   - `src/app/(payload)/api/{[...slug],graphql,graphql-playground}/route.ts`
   - `src/app/api/migrate-schema/route.ts` (Payload Neon media/tables migration endpoint)
   - `src/app/api/cleanup/broken-references/route.ts` (queries `payload.find` / Lexical references)
   - `src/components/AdminBar/*`, `src/components/BeforeDashboard/*`, `src/components/BeforeLogin/*`, `src/components/LivePreviewListener/*`
3. **Payload Collections & Globals**:
   - Collections (`src/collections/`): `Pages`, `Posts`, `Media`, `Categories`, `CategoriesFaq`, `Faq`, `Users` (Payload admin users), `Membership`, `FormLinks`
   - Globals (`src/globals/`): `HeaderMenu`, `FooterMenu`, `AboutUs`, `PrivacyPolicy`, `Donation`
4. **Payload-Dependent Frontend Routes & Blocks**:
   - `src/app/(frontend)/`: `page.tsx`, `[slug]/page.tsx`, `about/page.tsx`, `author/[slug]/page.tsx`, `contact/page.tsx`, `donation/page.tsx`, `faq/{page,layout,[slug]/page}.tsx`, `forms/page.tsx`, `hinduism/{page,[slug]/page,page/[pageNumber]/page}.tsx`, `membership/page.tsx`, `privacy-policy/page.tsx`, `search/page.tsx`, `(sitemaps)/{pages-sitemap.xml,posts-sitemap.xml}/route.ts`, `next/{preview,exit-preview}/route.ts`
   - Coupled UI directories: `src/blocks/*`, `src/heros/*`, `src/Header/*`, `src/Footer/*`, `src/components/{AboutUs,Blogs,Card,CollectionArchive,Faq,Hero,Link,MainCard,Media,Membership,PageRange,Pagination,PayloadRedirects,RichText,SlideIn,SlideInSection,WhatWeOffer}/*`

### 2.3 UploadThing Inventory (Audited Callers vs. Already-Supabase Paths)

Important verified finding: **`src/SSH` upload UI already writes to Supabase Storage (`media` bucket)** inside [storage-client.ts](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/src/SSH/src/lib/storage-client.ts) (`uploadFilesToStorage`, exported under a compatibility alias `uploadFilesToUploadThing`). Genuine UploadThing couplings are isolated to:
1. **Root Next.js / Payload**:
   - `package.json`: `uploadthing`, `@payloadcms/storage-uploadthing`
   - `src/payload.config.ts`: `uploadthingStorage({ collections: { media: true }, ... })`
   - `src/lib/uploadthing.ts`: `ourFileRouter` (`UploadThing`)
   - `src/app/api/uploadthing/route.ts` and `src/app/api/uploadthing/config/route.ts`
   - `next.config.js`: `uploadthing.com`, `*.uploadthing.com`, `utfs.io`, `*.utfs.io` remotePatterns
   - `src/components/Media/ImageMedia/index.tsx` and `src/utilities/ensureSchema.ts`
2. **Legacy / Express-side UploadThing code inside `src/SSH/`**:
   - `src/SSH/package.json`: `uploadthing`, `@uploadthing/react`
   - `src/SSH/server.mjs` (`UTApi` + `/api/uploadthing` Express routes + `vite` dev proxy)
   - `src/SSH/src/pages/api/uploadthing.ts`, `src/SSH/src/server/uploadthing.ts`, `src/SSH/src/server/api-handler.ts`
   - `src/SSH/src/lib/uploadthing.ts`, `src/SSH/src/lib/upload.ts`, `src/SSH/src/lib/cachedApiExamples-uploadthing.ts`
   - Alias/config names in `src/SSH/src/lib/storage-client.ts` (`uploadFilesToUploadThing`, `deleteFromUploadThing`, `uploadWatermarkedFilesToUploadThing`, `uploadthingConfig`) called by `MediaSelector.tsx`, `MediaManagement.tsx`, `TeacherDetailView.tsx`, and `media.ts`.
3. **Media URL audit required before deletion:** Stored rows in Payload `media` (`utfs.io` / `uploadthing.com` URLs) and any matching `media_files` / `page_settings` / CMS rich text URLs MUST be downloaded, uploaded into Supabase Storage (`media` bucket), and URL-rewritten before retiring UploadThing credentials (`UPLOADTHING_TOKEN`, `UPLOADTHING_SECRET`, `VITE_UPLOADTHING_*`).

### 2.4 Surviving Server APIs & Hidden Express Routes (Must Be Preserved / Ported)

Do **not** delete these when removing Payload:
- **Existing Next.js Root API Routes for SSH & Email (`src/app/api/`):**
  - `/api/ssh/auth/login` (`src/app/api/ssh/auth/login/route.ts`)
  - `/api/ssh/auth/permissions` (`src/app/api/ssh/auth/permissions/route.ts`)
  - `/api/ssh/permissions/flags` (`src/app/api/ssh/permissions/flags/route.ts`)
  - `/api/ssh/public-stats` (`src/app/api/ssh/public-stats/route.ts`)
  - `/api/admin/send-email` (`src/app/api/admin/send-email/route.ts`)
  - `/api/auth/{register,welcome,reset-password,password-reset-confirmation}`
  - `/api/certificate-issued`, `/api/enrollments/confirm`, `/api/send`, `/api/test-email`
- **Express / Legacy Pages-API Routes Currently Inside `src/SSH/` (Missing at Root — Must Port to App Router):**
  - `POST /api/watermark/preview` (`src/SSH/server.mjs` using `sharp`) — actively called by `src/SSH/src/hooks/useWatermark.ts` and `src/SSH/src/lib/api/media.ts`! Must become `src/app/api/watermark/preview/route.ts` (and `/api/watermark/batch` if used). Note: replace hardcoded `https://www.eyogigurukul.com/api/watermark/preview` fallback with relative `/api/watermark/preview` (same origin in unified Next.js!).
  - `/api/admin/storage-audit` & `/api/admin/storage-cleanup` (`src/SSH/src/pages/api/admin/storage-*.ts`) — convert from Next Pages API handler format to Next.js App Router `route.ts` **and add mandatory Supabase Bearer token + Super Admin/Admin role verification** (fixing existing `TODO` auth gaps!).
- **Hardcoded `src/SSH/.env` Fallback in Root APIs:** Notice `/api/ssh/*` routes currently call `loadSshEnvFallback()` reading `src/SSH/.env`. When removing `src/SSH/`, consolidate those env vars (`SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SUPABASE_PUBLISHABLE_KEY`, etc.) into root `.env` / `.env.local` / Vercel env settings and remove the `src/SSH/.env` read dependency cleanly.

### 2.5 Public Website & CMS Parity Gap (Payload Collections vs. SSH Supabase CMS)

Current SSH CMS (`src/SSH/src/components/admin/ContentManagement.tsx` and API modules) ALREADY covers via Supabase:
- Dynamic Menus (`menu_items`), Social Media (`social_media_links`), Generic CMS Pages (`pages` / `LegalPageDisplay.tsx` at `/legal/:slug`), Home & About & Contact Settings (`page_settings`, `about_page_cms`, `contact_page_cms`), Media (`media_files`), Courses/Gurukuls (`courses`, `gurukuls`), Public Gurus (`gurus`), Live Schedule (`public_course_schedule_view`), and Public Policies (`policies_sops`).

Payload features **not yet represented in SSH's Supabase CMS / Public UI** (must be designed & added during Phase 2 before cutting over `/` from Payload):
1. **Wisdom Hub / Blog & Authors** (`Posts`, `Categories`, `Users` -> `/hinduism`, `/hinduism/[slug]`, `/hinduism/page/[pageNumber]`, `/author/[slug]`)
2. **FAQs** (`Faq`, `CategoriesFaq` -> `/faq`, `/faq/[slug]`)
3. **Public Membership Application & Dynamic Forms** (`Membership`, `FormLinks`, `form-builder` -> `/membership`, `/forms`)
4. **Public Donation Checkout & Automated Receipts** (`Donation` global / Module 2 -> `/donation`, Stripe/SumUp checkout + webhook + PDF receipt reusing `receiptGenerator.ts` / `receipts` bucket)
5. **URL Redirects, Site Search & Dynamic XML Sitemaps** (`redirects`, `/search`, `/sitemap.xml`, `/pages-sitemap.xml`, `/posts-sitemap.xml`)
6. **eYogi Main Home / About / Mission Public Parity** (deciding per page whether the migrated public site preserves Payload's `/`, `/about`, etc. look via CMS blocks or SSH's existing CMS pages — note: user explicitly mandates preserving all **SSH-App look and feel** during the Vite-to-Next.js migration!).

### 2.6 Hardcoded `/ssh-app` Paths & Vite-Only Construct Audit

- **`basename="/ssh-app"` (`src/SSH/src/main.tsx` line 94)** & Vite `base: '/ssh-app/'` (`vite.config.ts` line 11) -> Root Next.js serves at `/`; add Next.js `redirects()` from `/ssh-app/:path*` to `/:path*` (301/308 permanent redirects after cutover) so old bookmarks and emails continue working!
- **`30` files containing `/ssh-app` (`src/SSH/src/`):**
  - Static images: `/ssh-app/Images/SSH_Logo.png`, `/ssh-app/Images/Logo.png`, `/ssh-app/Images/itwala.png` (and `/Images/...` refs in `index.html`) -> relocate `src/SSH/public/Images/*` and favicons to root `public/` (`/Images/*`) and rewrite paths.
  - Email templates (`parent-child-email.ts`, `enrollment-email.ts`, `activation-email.ts`, root `emailService.ts`, `graphEmailService.ts`): update `https://eyogigurukul.com/ssh-app/...` CTA URLs and logo `<img>` URLs to `/Images/SSH_Logo.png` and root `/dashboard` / `/` routes.
  - `CompleteCertificateEditor.tsx` line 21: `pdfjsLib.GlobalWorkerOptions.workerSrc = '/ssh-app/assets/pdf.worker.min.mjs'` -> standardize worker URL (matching `SecureMaterialViewer.tsx` CDN or copied static `/pdf.worker.min.mjs` under `public/`).
  - `AuthContext.tsx` (`window.location.href = '/ssh-app'`), `WebsiteAuthContext.tsx` (`/ssh-app/`, `/ssh-app/login`), `GlossyHeader.tsx` (`replace(/^\/ssh-app/, '')`), `ContentManagement.tsx`, `EnterpriseDocumentLibrary.tsx`, `PolicyManagement.tsx`, `GuruManagement.tsx`, `ReceiptTemplateEditorModal.tsx` -> clean to root `/...` paths.
- **`import.meta.env` (`14` files in `src/SSH/src/`):**
  - Must migrate all `VITE_*` client env references (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_ENCRYPTION_KEY`, `VITE_WHATSAPP_NUMBER`, `VITE_STRIPE_PUBLISHABLE_KEY`, `VITE_GA_MEASUREMENT_ID`, `VITE_ENABLE_*`, `VITE_CACHE_*`, `VITE_APP_URL`, etc.) to `NEXT_PUBLIC_*` (keeping fallback support in `encryption.ts` and `config.ts` during transition), and convert `import.meta.env.DEV` / `import.meta.env.PROD` to `process.env.NODE_ENV === 'development'` / `'production'`.
  - **CRITICAL Encryption Key Warning (`encryption.ts`):** `VITE_ENCRYPTION_KEY` -> `NEXT_PUBLIC_ENCRYPTION_KEY` MUST keep the exact same AES secret value in `.env` / Vercel, otherwise previously encrypted PII fields (`U2FsdGVkX1...`) in `profiles` cannot decrypt!

---

## 3. Critical Decisions & Compatibility Resolution Before Coding

1. **Package Manager & React Version Strategy:**
   - Standardize exclusively on root **`yarn`** (retire `src/SSH/package-lock.json` and `npm install` in `build:ssh`).
   - Replace `react-quill@2.0.0` (which relies on `ReactDOM.findDOMNode`, removed in React 19) inside `SafeReactQuill.tsx` (and `RichTextEditor.tsx` / `PolicyManagement.tsx` / `LegalDocumentBuilder.tsx` / `CourseMaterialManagement.tsx`) with a React 19-compatible WYSIWYG adapter (`react-quill-new` or TipTap) while preserving `.ql-editor` classes and Quill snow styling.
   - Replace `react-helmet-async` (`SEOHead.tsx`) with Next.js `generateMetadata` + client `<script type="application/ld+json">` so there is no React 19 peer dependency clash.
   - Verify `@react-pdf/renderer`, `pdfjs-dist@5.x`, `jspdf@4.x`, `html2canvas`, `@headlessui/react`, `@heroicons/react`, `recharts`, `lucide-react`, `framer-motion`, `sonner`, `react-hot-toast`, `zustand`, `@tanstack/react-query`, and `@hookform/resolvers@^5.9.2` + `zod@^4.6.7` in Next.js 15 / React 19 client boundaries.
2. **Tailwind CSS v4 Coexistence / Cutover:**
   - SSH-App relies heavily on Tailwind v4 utilities (`@import "tailwindcss";`) and 1,130 lines of custom CSS (`sunrise-bg`, `glossy-header`, `rolling-text-container`, `btn-glow`, `.ql-editor` fixes, mobile select/touch rules). During root consolidation, unify root styling onto Tailwind v4 (`@tailwindcss/postcss`) importing SSH's CSS tokens and custom classes verbatim after removing Payload's Bootstrap/Lexical/shadcn overrides that could alter SSH spacing or colors.
3. **Browser-Only Modules & SSR Guardrails:**
   - `pdfjs-dist` (`DOMMatrix`), `jspdf`, `html2canvas`, `react-quill`, and `localStorage`/`window` consumers MUST be isolated inside `'use client'` modules and loaded lazily/dynamically (`dynamic(() => import(...), { ssr: false })` or inside `useEffect`) so Next.js Server Component pre-rendering / SSR never throws `window is not defined` or `DOMMatrix is not defined`.
4. **Security Boundaries:**
   - Never expose `SUPABASE_SECRET_KEY` / `SUPABASE_SERVICE_ROLE_KEY` via `NEXT_PUBLIC_*`.
   - Maintain `/api/ssh/auth/login`, `/api/ssh/auth/permissions`, `/api/ssh/permissions/flags`, `/api/ssh/public-stats`, `/api/admin/send-email`, `/api/watermark/preview`, and `/api/admin/storage-*` as server-only Next.js Route Handlers with Zod validation and auth checks.
   - Preserve PII encryption (`encryption.ts`) for student/parent data and keep private Supabase Storage buckets (`documents-secure`, `certificates`, `receipts`) signed/authenticated.

---

## 4. Stage A Implementation Plan (Executed BEFORE Stage B: Vite -> Next.js Migration)

> **Why Stage A runs BEFORE Stage B (`Vite-to-NextJS-Root-Migration-PRD.md`):**
> 1. Removing Payload `3.92`, `withPayload(...)`, `ensureMediaSchema`, `@payloadcms/db-postgres`, Tailwind v3 overrides (`postcss.config.js`, `custom.scss`), and `src/app/(frontend)` first gives Stage B a **clean, Payload-free Next.js 15 slate** with zero Payload build/CSS/React-plugin interference.
> 2. Building Supabase CMS parity pages (`/hinduism`, `/faq`, `/forms`, `/membership`, `/donation`, `/search`) directly in `src/SSH/` during Stage A prevents double-building throwaway root `(frontend)` React components only to overwrite them during Stage B.
> 3. Using a lightweight root Next.js rewrite (`/` -> `/ssh-app/index.html`) at the end of Stage A guarantees **zero downtime** between Stage A and Stage B while Neon, Payload, and UploadThing are already completely removed.

### Phase A0 — Contract Freeze & Parity Baseline
1. Confirm the Payload-to-Supabase content & URL mapping (`/`, `/about`, `/hinduism/*`, `/author/*`, `/faq/*`, `/forms`, `/membership`, `/donation`, `/privacy-policy`, `/search`).
2. Confirm temporary Stage A root routing strategy: keep `/api/*` (`ssh`, `auth`, `admin/send-email`, `send`, etc.) on root Next.js, build remaining public CMS pages inside `src/SSH/`, and point root non-API routes temporarily to `public/ssh-app/index.html` until Stage B converts them to native Next.js App Router pages.
3. Snapshot baseline counts across all Payload collections, Neon tables, UploadThing files, and SSH Vitest (`16` files, `60` tests).

### Phase A1 — Data, Media & Secret Inventory + Backups
1. Export read-only backup of Neon PostgreSQL (Payload `pages`, `posts`, `media`, `categories`, `faq`, `categories_faq`, `membership`, `form_links`, `users`, `about_us`, `privacy_policy`, `donation`, `header_menu`, `footer_menu`, `redirects`).
2. Inventory every UploadThing file (`utfs.io` / `uploadthing.com` URLs & keys) across Payload `media`, lexical JSON, SSH `media_files`, `courses`, `gurukuls`, and `page_settings`.
3. Provision Supabase env vars cleanly at root (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `NEXT_PUBLIC_ENCRYPTION_KEY`, Microsoft Graph / SMTP vars) while keeping `src/SSH/.env` working until Stage B completes.

### Phase A2 — Supabase CMS Parity & Public Pages (Inside `src/SSH` + Supabase)
1. Author & apply versioned Supabase SQL migration(s) for Payload-only content types not yet in SSH CMS (`blog_posts`, `blog_categories`, `faqs`, `faq_categories`, `form_links`, `membership_tiers`/`applications`, `redirects`) with RLS and Module 12 permission flags.
2. **Single Unified Admin Rule (Mandatory):** Extend the **existing** SSH Custom Admin (`src/SSH/src/components/admin/ContentManagement.tsx` at `/admin/content` alongside existing `/admin/media`, `/admin/donations`, `/admin/members`, `/admin/policies`, `/admin/permissions`) for Blog/Wisdom Hub, FAQ, Forms, Membership, Public Donation Checkout, and Redirects authoring. **Never create a second or separate Admin panel** for Stage A; Stage B then carries this exact same `/admin/*` UI directly into root Next.js.
3. Implement the migrated public routes inside `src/SSH/src/pages/` (`BlogPage`, `FaqPage`, `FormsPage`, `MembershipPage`, `DonationPage`, `SearchPage`) + `App.tsx` so SSH + eYogi public content is 100% self-contained in Supabase before Payload is deleted.
4. Remove Payload-unused UploadThing wrappers (`src/SSH/src/lib/uploadthing.ts`, `src/SSH/src/lib/upload.ts`, `src/SSH/src/lib/cachedApiExamples-uploadthing.ts`, `src/SSH/src/pages/api/uploadthing.ts`, `src/SSH/src/server/*`, UploadThing handlers in `src/SSH/server.mjs`) and rename/keep `storage-client.ts` strictly on Supabase Storage (`uploadFilesToStorage`).

### Phase A3 — Payload Data & UploadThing Media Migration + Staging Parity
1. Run an idempotent migration script transferring all UploadThing assets into Supabase Storage (`media` bucket), recording checksums and old-URL -> new-URL mapping.
2. Run an idempotent migration script transforming Payload pages, posts, categories, FAQs, forms, memberships, and globals into Supabase CMS tables and rewriting all `utfs.io`/`uploadthing.com` URLs to Supabase Storage URLs.
3. Verify row counts, image rendering, rich-text blocks, blog/FAQ/donation/form flows, and `public/ssh-app/` build parity before touching production root files.

### Phase A4 — Remove Payload, Neon, and UploadThing Completely (Stage A Cutover)
Only after Phase A3 parity & backup verification pass:
1. **Replace Root `(frontend)` & `(payload)` Safely With Bridge Rewrites:**
   - Delete `src/payload.config.ts`, `src/payload-types.ts`, `src/app/(payload)/`, `src/app/(frontend)/`, `src/collections/`, `src/globals/`, `src/plugins/`, `src/access/`, `src/fields/`, `src/search/`, `src/blocks/`, `src/heros/`, `src/Header/`, `src/Footer/`, Payload-coupled `src/components/{AboutUs,AdminBar,BeforeDashboard,BeforeLogin,Blogs,Card,CollectionArchive,Faq,Hero,Link,LivePreviewListener,MainCard,Media,Membership,PageRange,Pagination,PayloadRedirects,RichText,SlideIn,SlideInSection,WhatWeOffer}/`, and Payload utilities (`ensureSchema.ts`, `getDocument.ts`, `getGlobals.ts`, `getMeUser.ts`, `getRedirects.ts`, `generateMeta.ts`, `formatAuthors.ts`).
   - Delete `src/app/api/uploadthing/`, `src/lib/uploadthing.ts`, `src/app/api/migrate-schema/`, `src/app/api/cleanup/broken-references/`.
   - **Critical Intermediate `/` Bridge (Until Stage B):** Update `next.config.js` (remove `withPayload(...)`, remove `uploadthing` remotePatterns, keep standalone + `src/app/api/*`) and add root/SSH rewrites (`/`, `/:path((?!api|_next|ssh-app|.*\\..*).*)`, `/ssh-app`, `/ssh-app/:path*`) -> `/ssh-app/index.html` cleanly (plus `vercel.json` matching rewrites) AND retain a minimal `src/app/layout.tsx` / `src/app/not-found.tsx` so `next build` succeeds with zero `(frontend)` Payload files! *(Note: In Stage B, these temporary `/ -> /ssh-app/index.html` rewrites are replaced by native Next.js App Router pages and converted to `/ssh-app/:path*` -> `/:path*` 301 redirects.)*
2. **Clean Root Manifest & Secrets:**
   - Remove `@payloadcms/*`, `payload`, `payload-admin-bar`, `uploadthing`, `@uploadthing/react`, `@payloadcms/storage-uploadthing`, `@payloadcms/db-postgres`, and `graphql` from root `package.json`; remove `uploadthing` & `@uploadthing/react` from `src/SSH/package.json`; regenerate lockfiles cleanly.
   - Remove `PAYLOAD_SECRET`, `DATABASE_URI`, `UPLOADTHING_TOKEN`, `UPLOADTHING_SECRET`, and `VITE_UPLOADTHING_*` from active app configuration and deployment settings (retaining Neon DB backup separately for retention window).
3. **Verify End of Stage A:**
   - `grep` confirms zero `@payloadcms`, `DATABASE_URI`, or `uploadthing` references in tracked runtime code.
   - `yarn build` (`next build && yarn build:ssh`) passes cleanly with zero Neon/Payload env vars, `/` serves live Supabase CMS + SSH app via `public/ssh-app/`, and all `/api/ssh/*`, `/api/auth/*`, `/api/admin/send-email`, and SSH tests pass.
   - **Stage A Handoff Gate -> Proceed to Stage B ([Vite-to-NextJS-Root-Migration-PRD.md](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/Vite-to-NextJS-Root-Migration-PRD.md))** to eliminate Vite, Express (`server.mjs`), `src/SSH/`, and `public/ssh-app/`, turning the clean Next.js root into full native App Router SSR/client architecture while preserving 100% of SSH-App's look and feel.

### Phase A4.5 — Mandatory Zero-Assumption Unused File Validation Before Deletion
> **Strict Rule for AI Agents:** Never delete any file, folder, image, API route, script, or dependency on assumption alone (e.g., assuming a file in `src/lib/` or `src/components/ui/` was Payload-only when shared by surviving APIs like `/api/auth/*`, `/api/send`, or `/api/admin/send-email`).
1. **Explicit Reference & Call-Site Audit Before Deleting Any Candidate:**
   - Check static imports, re-exports, dynamic `import()`, JSX/CSS `src=` / `url()`, Next.js `config`/`redirects`/`rewrites`, `vercel.json`, `package.json` scripts, and email templates (`src/lib/email/*`) across the entire repository.
   - Verify surviving root files (`src/app/api/ssh/*`, `src/app/api/auth/*`, `src/app/api/admin/send-email`, `src/app/api/certificate-issued`, `src/app/api/enrollments/confirm`, `src/app/api/send`, `src/lib/email/*`, `src/lib/utils.ts`, `scripts/migrate-supabase-rls.mjs`, `public/*` assets used by emails/SSH) have **zero** dependencies on the candidate before queuing it for removal.
2. **Evidence-Based Quarantine & Immediate Verification:**
   - Delete only files/packages verified to have **zero** live callers after Phase A3 cutover (`0` matches in `grep` across code, config, tests, scripts, and email templates).
   - After deleting each batch, immediately run:
     - `npx tsc --noEmit` (must show 0 missing-module / broken-import errors)
     - `yarn lint`
     - `cd src/SSH && npx vitest run` + `node --test scripts/migrate-supabase-rls.test.mjs`
     - `yarn build` (`next build && yarn build:ssh`) and HTTP smoke checks across `/`, `/ssh-app`, `/api/ssh/public-stats`, `/api/ssh/permissions/flags`, and email endpoints.
   - If ANY check fails, restore the wrongly deleted file immediately before proceeding.

### Phase A5 — Post-Cutover Backup Retention (Parallel with/After Stage B)
1. Retain Neon DB and UploadThing snapshots through the agreed rollback window, then decommission both external accounts separately.

---

## 5. Stage A Acceptance Criteria

- Zero active dependencies, routes, configs, or imports for PayloadCMS (`@payloadcms/*`, `payload.config.ts`), Neon (`DATABASE_URI`), or UploadThing (`utfs.io` assets moved to Supabase Storage).
- Root `next build && yarn build:ssh` succeeds without Neon/Payload env vars; `/` and `/ssh-app/*` render all public eYogi & SSH pages seamlessly from Supabase via the temporary bridge rewrite until Stage B completes.
- All surviving server APIs (`/api/ssh/*`, `/api/auth/*`, `/api/admin/send-email`, `/api/send`, `/api/enrollments/confirm`, `/api/certificate-issued`) operate normally.
- Codebase is cleanly prepared for **Stage B ([Vite-to-NextJS-Root-Migration-PRD.md](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/Vite-to-NextJS-Root-Migration-PRD.md))** to relocate `src/SSH/` into root Next.js App Router and retire Vite/Express without touching any Payload/Neon code.
