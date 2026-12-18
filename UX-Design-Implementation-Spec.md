# eYogi Gurukul & SSH Unified UX Design & Implementation Specification

> **Document Purpose:** Authoritative visual, component, route-by-route UX, and frontend engineering specification for rebranding **eYogi Gurukul** (Root Main Public Site) and unifying the **SSH Gurukul University LMS (`ssh-app`)** onto a single cohesive theme.  
> **Approved Visual References:** [public/eyogi-gurukul-homepage-matched.html](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/public/eyogi-gurukul-homepage-matched.html) (Main Root Home) & [public/ssh-homepage-matched.html](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/public/ssh-homepage-matched.html) (`ssh-app` Home Preview, grounded in `public/eYogi Gurukul_ Wisdom for Tomorrow-1.png` + `GlossyHeader.tsx` Pill Navigation).  
> **Execution Alignment:** Designed strictly to execute in tandem with:
> 1. **Stage A:** [Payload-Neon-Removal-and-SSH-Root-Migration-Plan.md](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/Payload-Neon-Removal-and-SSH-Root-Migration-Plan.md) (Supabase CMS parity, UploadThing -> Supabase Storage, Payload/Neon removal)
> 2. **Stage B:** [Vite-to-NextJS-Root-Migration-PRD.md](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/Vite-to-NextJS-Root-Migration-PRD.md) (Vite `src/SSH` -> Root Next.js `15.5.x` App Router consolidation & unified single UX theme)
> **Date:** December 17, 2026

---

## 1. Strategic Rebrand & Visual Direction

### 1.1 Positioning for Non-Indian & Global Youth Audiences
- **Brand Identity Retained:** Official brand name **eYogi Gurukul** and circular emblem ([public/eyogiTextLess.png](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/public/eyogiTextLess.png)) — along with **SSH University** (`public/ssh-app/Images/SSH_Logo.png`) inside `ssh-app` — remain unchanged across headers, transactional emails, certificates, and PDFs.
- **Content Reframing (eYogi Main Public Pages):** Reframe public copy for root eYogi pages around **Indian Knowledge Systems (IKS), Holistic Wellbeing, Sanskrit & Philosophy, Character & Youth Leadership, and Global Citizenship** where requested.
- **Single Design Language Post-Stage B:** While `Vite-to-NextJS-Root-Migration-PRD.md` preserves `src/SSH` functionality during migration to Next.js App Router, post-migration `ssh-app` routes adopt the unified **Royal Navy + Warm Parchment + Golden Marigold + Liquid Glass** visual theme.

### 1.2 Mandatory `ssh-app` Preservation Contract (Look & Feel ONLY)
> **STRICT RESKIN RULE FOR `ssh-app`:** Applying this specification to `src/SSH` (and consolidated Stage B routes) changes **look and feel ONLY** — colors, typography tokens, Liquid Glass surfaces, border radii, shadows, animations, and layout polish. Implementation agents MUST **NOT** overwrite, remove, rename, or hardcode over:
> 1. **Menu Options & Order:** Every navigation menu continues reading dynamically from Supabase `menu_items` (`header`, `footer`, `footer-child`, `portal_*`), `PermissionContext` (`isPublicMenuVisible`, `canAccessResource`, `canShowInMenu`, `isFeatureEnabled`), `PortalPillNav` tab arrays, `AdminSidebar.tsx`, and `TeacherAdminDashboard.tsx`.
> 2. **Contents (Text & Images):** Preserve all Supabase CMS content (`page_settings`, `about_page_cms`, `contact_page_cms`, `pages`, `RollingText` ticker copy), logos (`SSH_Logo.png`, `eyogiTextLess.png`), and media URLs from Supabase Storage / existing `public/` directories.
> 3. **Functions & Logic:** Preserve all auth modals (`WebsiteAuthModal`, `RoleSwitcherDropdown`), APIs, hooks, RLS/encryption helpers (`encryption.ts`), `FeatureGate` / route guards, quiz/material/attendance/certificate/compliance/invoice/payment/donation PDF workflows, and URL paths.

---

## 2. Authoritative Design System Tokens

### 2.1 Color Palette (Exact Values & Semantic Tokens)

| Token Name | CSS Variable | Hex / Value | Usage |
| :--- | :--- | :--- | :--- |
| **Royal Navy (Primary)** | `--eyogi-navy` | `#102D50` | Top navbar (`GlossyHeader`), active primary outlines, H1/H2/H3 display ink, sidebar & stats text |
| **Royal Navy Hover / Deep** | `--eyogi-navy-2` / `--eyogi-navy-dark` | `#17395F` / `#142544` | Active pill text ink, secondary navy containers, dark card gradient stops |
| **Footer Deep Navy** | `--eyogi-footer` | `#0B223E` | Global dark footer background |
| **Golden Marigold** | `--eyogi-gold` | `#F4B638` | Active pill highlight, primary CTA fills (`btn-primary`, `nav-cta`), Mandala stats icons, focus rings |
| **Warm Saffron** | `--eyogi-saffron` | `#E99A25` / `#DF7928` | Active pill gradient end-stop, hero headline accent span, section-title hairline rules (`#DF8B26`) |
| **Warm Parchment** | `--eyogi-cream` | `#FFF8EC` | Hero canvas, *The Gurukul, Reimagined* canvas, highlight callouts, portal summary surfaces |
| **Warm Sand** | `--eyogi-cream-2` | `#F8EEDF` | 4-Pillar icon bar, alternating editorial panels, table striped headers |
| **Sage Mist** | `--eyogi-sage-mist` | `#F2F4DE` | *Beyond Academics* youth feature card base tint |
| **Parchment Border / Line** | `--eyogi-line` | `#E6CFAA` | Card hairlines, vertical pillar dividers, table borders |
| **Body Ink** | `--eyogi-ink` | `#172B46` | Primary body copy (WCAG AAA contrast on `#FFFFFF` and `#FFF8EC`) |
| **Muted Slate** | `--eyogi-muted` | `#53647A` | Captions, metadata timestamps, secondary helper text (WCAG AA compliant) |
| **Semantic Status** | `--eyogi-success` / `warning` / `danger` | `#15803D` / `#D97706` / `#DC2626` | Preserved for LMS attendance, quiz grading, conflict alerts, and financial status badges |

> **Accessibility Guardrail:** Never render `#F4B638` gold text directly on `#FFFFFF` or `#FFF8EC` backgrounds (insufficient contrast). Always use `#142544` navy text on gold pills, and `#B45309` / `#DF7928` / `#102D50` for accents on light surfaces.

### 2.2 Typography & Font Loading (`next/font/google`)
Configure in root `src/app/layout.tsx` (replacing `Anta`/`Great Vibes` and `League Spartan`-only declarations cleanly):
- **Display / Headings (`--font-serif`):** `Playfair Display` (`weights: ['500', '600', '700']`) — used for `h1`, `h2`, `h3`, `.section-title`, `.brand-name`, and key hero metric values (`1,000+`, `30+`, `Since 2018`).
- **UI & Body (`--font-sans`):** `DM Sans` (`weights: ['400', '500', '600', '700']`) — body copy, pill navigation labels, forms, data tables, and portal cards.
- **Dashboard Dense Numeric Transition (Optional Alias):** Retain `League Spartan` font variable (`--font-spartan`) only where legacy SSH badge/certificate SVG coordinates depend on exact glyph widths until converted to `--font-serif`/`--font-sans`.

### 2.3 Elevation, Liquid Glass, Radius & Motion Tokens
- **Liquid Glass Surface System (Mandatory for Pill Nav Capsule, All Buttons, Card Arrow Triggers & Modals):**
  - **Translucent Clear Glass (`.nav-links`, `.btn-outline`, `.amt-pill`):**
    - `background: linear-gradient(180deg, rgba(255,255,255,0.74) 0%, rgba(255,255,255,0.44) 100%)`
    - `backdrop-filter: blur(20px) saturate(180%); -webkit-backdrop-filter: blur(20px) saturate(180%)`
    - `border: 1px solid rgba(255,255,255,0.80)`
    - `box-shadow: inset 0 1.5px 1px rgba(255,255,255,0.92), inset 0 -1px 2px rgba(16,45,80,0.08), 0 8px 24px rgba(16,45,80,0.10)`
  - **Luminous Gold Liquid Glass (`Donate`, `Join Course →`, `.btn-primary`, `.footer-donate-btn`):**
    - `background: linear-gradient(180deg, rgba(255,222,122,0.90) 0%, rgba(244,182,56,0.82) 52%, rgba(233,154,37,0.90) 100%)`
    - `backdrop-filter: blur(18px) saturate(180%); color: #142544; border: 1px solid rgba(255,255,255,0.78)`
    - `box-shadow: inset 0 1.5px 1.5px rgba(255,255,255,0.92), inset 0 -1.5px 2px rgba(168,85,16,0.18), 0 8px 20px rgba(233,154,37,0.28)`
  - **Royal Navy Liquid Glass (`.nav-links a.active`, `.small-btn`, active filter/amount pills):**
    - `background: linear-gradient(180deg, rgba(32,71,120,0.88) 0%, rgba(16,45,80,0.95) 100%)`
    - `border: 1px solid rgba(255,255,255,0.30); color: #FFFFFF`
    - `box-shadow: inset 0 1.5px 1px rgba(255,255,255,0.35), 0 6px 16px rgba(16,45,80,0.22)`
- **Pill Radius (`9999px`):** Mandatory for header nav container, individual nav items, top CTA buttons (`Donate`, `Join Course →`, bundled `Sign In` + `Register Now` auth capsule), hero CTAs, filter bars, and badge chips.
- **Card Radius (`14px` – `20px`):** Pathway & Success Story tiles (`14px`), Spotlight panels & Donate cards (`16px`), Liquid Glass Modals (`20px`).
- **Shadow Elevation (`--eyogi-shadow`):** `0 10px 28px rgba(20, 40, 65, 0.13)` on elevated cards; `0 24px 64px rgba(11, 34, 62, 0.28)` on modals.
- **Hover Transitions:** Smooth `200ms ease` (`translateY(-2px)` on buttons; `scale(1.05)` over `350ms` on pathway/story card images inside `overflow: hidden`). Respect `@media (prefers-reduced-motion: reduce)`.

---

## 3. Global Shells & Pill Navigation Architecture

All consolidated root Next.js routes isolate chrome using the three Route Groups defined in [Vite-to-NextJS-Root-Migration-PRD.md §3.3](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/Vite-to-NextJS-Root-Migration-PRD.md#L63-L79), unified under the Royal Navy + Pill visual theme:

### 3.1 Shell A — `(site)` Public Layout + Pill Header (`GlossyHeader.tsx`)
Applies to `/`, `/about`, `/courses/**`, `/gurukuls/**`, `/gurus/**`, `/schedule/**`, `/policies/**`, `/legal/**`, `/certificates/**`, `/contact`, `/hinduism/**`, `/faq/**`, `/author/**`, `/membership`, `/forms`, `/donation`, `/privacy-policy`, `/search`, `/auth/**`.

1. **Floating Translucent Pill Header (`GlossyHeader.tsx` — Visual Reskin Preserving Exact `menu_items`):**
   - `position: fixed; top: 0; left: 0; right: 0; height: 76px;` (matches `h-16 lg:h-20`), transitioning on scroll (`> 20px`) to frosted `#FFF8EC/88` + `backdrop-filter: blur(20px)` + `#E6CFAA/60` bottom border.
   - **Left Brand Cluster (Preserved):** Renders `SSH_Logo.png` (fallback `Logo.png`) + `SSH University` / `eYogi Gurukul` (restyled from `from-orange-400 to-red-500` gradient text to Royal Navy `#102D50` `Playfair Display` + warm terracotta `#B95D10` subtitle; main root site uses `eyogiTextLess.png` + `eYogi gurukul`).
   - **Center Pill Navigation Bar (Driven Strictly by Supabase `menu_items` `menu = 'header'` + `PermissionContext` — Clean Labels, No Extra Chevrons):**
     - Translucent Liquid Glass capsule (`linear-gradient(180deg, rgba(255,255,255,0.74), rgba(255,255,255,0.44))`, `backdrop-filter: blur(22px) saturate(185%)`, specular top border) with **Royal Navy (`#102D50`) animated active pill** (`layoutId` / `.nav-glider`, `#FFFFFF` ink) replacing `from-orange-500 to-red-500`.
     - **Actual Live `ssh-app` Top-Level Menu Options (`menu = 'header'`, ordered by `sort_order`, NEVER hardcoded away):**
       - `Home` (`/`) · `About` (`/about`) · `Courses` (`/courses`) · `Gurukuls` (`/gurukuls`) · `Live Course Schedule` (`/schedule`, `builtInKey: 'live-schedule'`, gated by `isPublicMenuVisible('live_course_schedule')`) · `Contact` (`/contact`)
       - *(Conditional injection preserved: `Gurus` -> `/gurus` ONLY when `isPublicMenuVisible('public_guru_directory')` is true and no `menu_items` row hides it)*
       - **Built-in Main-Site Backlink Pill (`builtInKey: 'main-site'`):** `←Gurukul` / `← eYogi Gurukul` (`/` — slot deducted from `totalPillSlots` when `showMainSite` is enabled, styled as Clear/Navy tinted Liquid Glass pill instead of flat `bg-blue-50`).
     - **Responsive Priority+ Slot Cap (Preserved from `GlossyHeader.tsx`):**
       - `< 1200px`: `totalPillSlots = 4` (`3` links + `More` or `←Gurukul`) · `1200px–1439px`: `totalPillSlots = 5` · `>= 1440px`: `totalPillSlots = 7`
       - Overflow `More ▾` popover (`z-[120]`): Rounded `2xl` frosted parchment card (`bg-white/95 text-[#172B46] border border-[#E6CFAA] shadow-xl`).
   - **Right Auth / Account Action Capsule (Driven Strictly by `menu_items` `auth-signin` / `auth-signup` & `WebsiteAuthContext`):**
     - **Signed Out:** Single outer Liquid Glass pill capsule (`bg-white/76 backdrop-blur-xl border border-white/85 rounded-full p-1`) bundling **`Sign In`** (clear pill, invokes `onOpenAuthModal('signin')`) + **`Register Now`** (Royal Navy `#102D50` or Luminous Gold `#F4B638` Liquid Glass pill, invokes `onOpenAuthModal('signup')`). *(Main root eYogi pages may additionally surface a highlighted **`Donate`** pill leading to `/donation` without altering `ssh-app`'s DB-driven auth pills.)*
     - **Signed In:** Frosted pill capsule preserving `RoleSwitcherDropdown variant="header"` + `<FirstName> • Dashboard` (`/dashboard`, styled Navy/Gold Liquid Glass instead of orange-red) + `Sign Out` (`handleSignOut`).
   - **Announcement Ticker (`RollingText`):** Preserved for signed-out views (`!websiteUser`, preserving the existing dynamic/existing ticker string `"🕉️ University - Spirituality and Science of Hinduism - Discover Ancient Wisdom Through Modern Learning 🕉️"`), restyled smoothly to `#FFF8EC` / `#102D50` / `#E6CFAA` instead of harsh orange-red.
   - **Mobile Menu (`< lg`):** Hamburger button `☰` opens the existing slide-down mobile drawer (`mobile-menu-container`), restyled to frosted `#FFF8EC/95` preserving all `navLinks`, `← eYogi Gurukul`, and `Sign In` / `Register Now` (or `RoleSwitcherDropdown` / `View Dashboard` / `Sign Out`) controls with `minHeight: 44px`.
2. **Global Footer (`FooterDynamic.tsx` — Exact Dynamic `menu_items` Sections Preserved):**
   - Deep Navy `#0B223E` background (replacing `bg-gray-900`) with subtle gold accent dividers (`rgba(244, 182, 56, 0.30)`), preserving the **exact 5-column responsive grid (`lg:grid-cols-5`)**:
     1. **Brand Column:** Circular logo badge (`SSH_Logo.png` or `eyogiTextLess.png`) + existing `"SSH University"` / `"Connecting ancient Vedic wisdom with modern learning through comprehensive online education."` copy + dynamic `socialLinks` from `getSocialMediaLinksFromDB()` (`facebook`, `twitter`, `linkedin`, `youtube`, `instagram`).
     2–5. **4 Dynamic DB Menu Sections (`menu = 'footer'` + `'footer-child'`, keeping `isMenuVisible` permission filters intact):**
        - **Gurukuls:** `Hinduism Gurukul` (`/gurukuls/hinduism`), `Mantra Gurukul` (`/gurukuls/mantra`), `Itihasa Gurukul` (`/gurukuls/itihasa-gurukul`), `Sanskrit Gurukul` (`/gurukuls/sanskrit`), `Puranam Gurukul` (`/gurukuls/Puranam-gurukul`), `Yoga Gurukul` (`/gurukuls/yoga`), `Lectures & Workshop` (`/gurukuls/lecture-workshop`).
        - **Learning:** `All Courses` (`/courses`) (+ dynamic `Gurus` `/gurus` when `public_guru_directory` is active).
        - **Support:** `About Us` (`/about`), `Contact Us` (`/contact`).
        - **Legal:** `Child Safeguarding Statement` (`/legal/child-safeguarding-statement`), `Privacy Policy` (`/legal/privacy-policy`), `Terms of Service` (`/legal/terms-of-service`).
   - Preserves existing bottom copyright bar (`© {year} ...`) and WhatsApp Support (`WhatsAppStickyButton.tsx`).
3. **Sticky Support (`WhatsAppStickyButton.tsx`):**
   - Fixed bottom-right floating action button (`+353 89 4378148`), visible across public and non-admin portal views (`!isPortalShellRoute`) when enabled via `whatsapp_support`. Styled with accessible contrast and clear tooltip/ARIA label.

### 3.2 Shell B — `(portal)` User Dashboards Layout (`/dashboard/*`, `/materials/[id]`, `/quizzes/[id]`)
Applies to Student (`/dashboard/student`), Parent (`/dashboard/parent/**`), Teacher (`/dashboard/teacher/**`), Business Admin (`/dashboard/business_admin`).
- Inherits **Shell A `GlossyHeader`** (omitting `FooterDynamic` and `CookieConsentBanner` per `App.tsx` parity).
- Page background shifts from `#F9FAFB` / orange-tint to **Warm Ivory (`#FAF6F0`)** with crisp `#FFFFFF` cards bordered by `#E6CFAA` (`1px`).
- **`PortalPillNav.tsx` Re-Theming (Exact Existing Tabs & Permission Gates Preserved 1:1):**
  - Keeps existing responsive slot calculation (`4` mobile, `5` tablet/MacBook Air `compactMaxSlots={5}`, `7` desktop) and viewport-clamped `More ▾` dropdown.
  - Styling updated to unified theme: parchment Liquid Glass capsule (`bg-[#FFF8EC]/90 border border-[#E6CFAA] rounded-full p-1`) with **Royal Navy active tab pills** (`bg-[#102D50] text-white`) and golden icon/badge highlights (`#F4B638`).
  - **Actual Portal Tab Menus Preserved Verbatim (DO NOT add, remove, or rename):**
    - **Student Portal (`StudentDashboard.tsx` tabs, aligned to `PortalPillNav`):** `Dashboard` (`home`), `My Courses` (`courses`), `My Enrollments` (`enrollments`), `My Certificates` (`certificates`), `My Batches` (`batches`), `Attendance` (`attendance`), `Materials` (`materials`, gated `course_materials_drm`), `Quizzes` (`quizzes`, gated `quiz_management`), `Policies` (`policies`, gated `public_policies_directory`), `Profile` (`profile`), plus conditional `Analytics` (`analytics`).
    - **Parent Portal (`ParentsDashboard.tsx` `PortalPillNav`):** `Dashboard` (`home`), `My Children` (`children`), `Enrollments` (`enrollments`), `Progress Reports` (`progress`), `Attendance` (`attendance`), `Quizzes & Badges` (`quizzes`, gated `quiz_management`), `Feedback` (`feedback`, gated `bidirectional_feedback`), `Analytics` (`analytics`), `Profile` (`profile`).
    - **Teacher Portal (`TeacherDashboard.tsx` `PortalPillNav`):** `Dashboard` (`overview`), `My Courses` (`courses`), `Students` (`students`), `Certificates` (`certificates`), `Analytics` (`analytics`), `Batch Management` (`batches`), `Attendance` (`attendance`), `Availability` (`availability`, gated `teacher_availability`), `Quizzes` (`quizzes`, gated `quiz_management`), `Feedback` (`feedback`, gated `bidirectional_feedback`), `Documents & NDAs` (`documents`, gated `teacher_onboarding_nda` / `enterprise_document_library`), `Policies & SOPs` (`policies`, gated `policy_sop_management`), `Profile` (`settings`).
- **High-Contrast Modal Stack Preserved:** Keep explicit z-index hierarchy (`GlossyHeader` `z-[100]`, `More` dropdown `z-[120]`, `WebsiteAuthModal` & `ProfileEditModal` `z-[150]`, Teacher Course modals `z-[160]`, `CourseMaterialManagement` modals `z-[170]`).

### 3.3 Shell C — `(admin)` Unified Single Admin Shell (`/admin/*`, `/dashboard/teacher_admin/*`, `/dashboard/business_admin`)
Applies strictly to Admin, Business Admin, and Teacher Admin routes (`isPortalShellRoute === true` — suppresses public header, footer, ticker, cookie banner, WhatsApp button).
- **Fixed Left `AdminSidebar` & `TeacherAdminDashboard` Sidebar (`w-64` desktop, slide drawer mobile — Visual Theme Only):**
  - Background: `#102D50` (Royal Navy) replacing plain white/slate; text `rgba(255,255,255,0.88)`; collapsible group headers with muted gold uppercase tracking labels (`text-[#F4B638]/85`), keeping `SIDEBAR_COLLAPSED_STORAGE_KEY` state intact.
  - Active sidebar item: Luminous Gold Liquid Glass highlight (`bg-[#F4B638] text-[#142544] font-bold rounded-xl`) replacing `bg-blue-50 text-blue-700 border-blue-500`.
  - Bottom sticky footer: `RoleSwitcherDropdown variant="sidebar"` + Sign Out button + user email.
  - **Actual `AdminSidebar.tsx` Menu Structure Preserved Verbatim (Exact Permissions `canViewItem` / `adminOnly` Untouched):**
    - **Primary:** `Dashboard` (`/admin/dashboard`)
    - **People & Directory:** `Users` (`/admin/users`, `adminOnly`), `Students` (`/admin/students`), `Parent-Student Binding` (`/admin/parent-student-binding`, `adminOnly`), `Members` (`/admin/members`)
    - **Teacher Management:** `Teachers & Approvals` (`/admin/teachers`), `Course Assignments` (`/admin/course-assignments`), `Teacher Availability` (`/admin/availability`), `Guru Directory` (`/admin/gurus`)
    - **Academics & Learning:** `Gurukuls` (`/admin/gurukuls`), `Courses` (`/admin/courses`), `Batch Management` (`/admin/batches`), `Enrollments` (`/admin/enrollments`), `Certificates` (`/admin/certificates`), `Course Schedule` (`/admin/schedule`), `Quizzes & Badges` (`/admin/quizzes`), `Course Feedback` (`/admin/feedback`), `Course Materials (DRM)` (`/admin/materials`)
    - **Content & Media:** `CMS` (`/admin/content` — preserving all existing tabs: `header-menu`, `footer-menu`, `portal-menus`, `social-media`, `pages`, `home-cms`, `about-cms`, `contact-cms`, `schedule-cms` + Stage A parity tabs), `Media` (`/admin/media`)
    - **Finance & Billing:** `Invoice` (`/admin/invoice`, `adminOnly`), `Payment` (`/admin/payment`, `adminOnly`), `Donations & Receipts` (`/admin/donations`), `Financial Dashboard` (`/admin/finance`)
    - **Analytics & Reporting:** `Analytics` (`/admin/analytics`, `adminOnly`), `Reports` (`/admin/reports`), `Course Executive View` (`/admin/courses-overview`)
    - **Compliance & Security:** `Permissions` (`/admin/permissions`, `adminOnly`), `Compliance` (`/admin/compliance`, `adminOnly`), `Document Library & Authoring` (`/admin/documents`), `Policies & SOPs` (`/admin/policies`), `GDPR Requests` (`/admin/gdpr`, `adminOnly`), `Audit Trail` (`/admin/audit-trail`, `adminOnly`)
  - **Actual `TeacherAdminDashboard.tsx` Sidebar Categories Preserved Verbatim (`TEACHER_ADMIN_MODULES` 1–20):**
    - `Dashboard` (`1. Operational Dashboard`), `People & Directory` (`2. Student Directory`), `Teacher Management` (`3. Teachers & Approvals`, `5. Course Assignments`, `8. Teacher Availability`), `Academics & Learning` (`12. Gurukul Centers`, `4. Course Catalog`, `10. Batch Management`, `6. Enrollments`, `9. Certificates & Templates`, `7. Master Schedule`, `15. Quiz Management`, `16. Feedback Hub`, `20. Course Materials (DRM)`), `Analytics & Reporting` (`14. Analytics`, `13. Course Executive View`), `Compliance & Security` (`11. Compliance & Safeguarding`, `18. Document Library & Authoring`, `19. Policies & SOPs`).
- **Workspace Area (`<main className="p-6 bg-[#FAF6F0] min-h-screen">`):** White cards (`bg-white border border-[#E6CFAA] rounded-xl`), Royal Navy table headers (`bg-[#FFF8EC] text-[#102D50]`), Golden Marigold primary action buttons (`bg-[#F4B638] hover:bg-[#E99A25] text-[#142544] rounded-full font-bold`).

---

## 4. Detailed Page-by-Page UX & Implementation Blueprint (eYogi Main)

All public eYogi Main pages below are built in **`src/SSH` using Supabase CMS tables during Stage A**, styled identically with the Unified Design System, and ported 1:1 into Next.js App Router **`src/app/(site)/**` during Stage B**.

| # | Route (Stage B Root Path) | Legacy / Migration Source | Supabase Data Source & Admin Control |
| :--- | :--- | :--- | :--- |
| 1 | `/` | [eyogi-gurukul-homepage-matched.html](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/public/eyogi-gurukul-homepage-matched.html) + `HomePage.tsx` | `page_settings` (`home`), `/api/ssh/public-stats`, `/admin/content/home-cms` |
| 2 | `/about` | `src/app/(frontend)/about/page.tsx` + `AboutPage.tsx` | `page_settings` (`about`), `about_page_cms`, `/admin/content/about-cms` |
| 3 | `/hinduism`, `/hinduism/[slug]`, `/hinduism/page/[n]`, `/author/[slug]` | `src/app/(frontend)/hinduism/**` & `/author/[slug]` | New Stage A tables: `blog_posts`, `blog_categories`, `profiles`; `/admin/content/blog` |
| 4 | `/faq`, `/faq/[slug]` | `src/app/(frontend)/faq/**` | New Stage A tables: `faqs`, `faq_categories`; `/admin/content/faqs` |
| 5 | `/membership` | `src/app/(frontend)/membership/page.tsx` | New Stage A `membership_tiers` & `members` (`EYGI/MEM/...`); `/admin/members` + `/admin/content` |
| 6 | `/donation` | `src/app/(frontend)/donation/page.tsx` + Module 2 PRD | `donations_receipts`, `receipt_templates`, Stripe/SumUp webhook; `/admin/donations` |
| 7 | `/forms` | `src/app/(frontend)/forms/page.tsx` | New Stage A `form_links` / `forms_config`; `/admin/content/forms` |
| 8 | `/privacy-policy`, `/legal/[slug]` | `src/app/(frontend)/privacy-policy/page.tsx` & `LegalPageDisplay.tsx` | `pages`, `page_settings`; `/admin/content/pages` |
| 9 | `/search` | `src/app/(frontend)/search/page.tsx` | Unified Supabase search query across `courses`, `gurukuls`, `gurus`, `blog_posts`, `faqs`, `policies_sops` |
| 10 | `/contact` & `/[slug]` | `ContactPage.tsx` & Payload `[slug]` + `redirects` | `contact_page_cms`, Stage A `url_redirects` table (`301`/`308`), `/admin/content` |

### 4.1 Home Page (`/`) — Seamless Flowing Section Spec
> **Global Flow Rule:** Zero hard horizontal `1px` section border cuts between vertical bands; sections cross-fade continuously through warm cream -> sand -> ivory -> parchment gradients down to the dark navy footer.
1. **Stretched Hero Section (`48% / 52%` Split Desktop, Stacked Image-Bottom Mobile):**
   - Stretches flush to `y = 0` (`padding-top: 76px`) behind the floating pill header.
   - **Traditional Heritage Ornaments Using Project Icon Libraries (`.hero-ornaments`):** Low-opacity (`0.075–0.12`) vector watermark accents sourcing official project icon packages installed in `package.json`: symmetrical **`IconFlower`** (`@tabler/icons-react`) lotus mandala bloom, **`Flower2`** (`lucide-react`) blooming lotus stem, and soft geometric Mandala corner filigree behind the parchment hero canvas without lowering typography contrast.
   - **Strict 2-Row Display Headline:** `.hero-title-line` (`Rooted in Wisdom.`) strictly in primary **Royal Navy (`#102D50`)** on row 1, `.hero-title-accent` (`Ready for the World.`) in Warm Saffron (`#DF7928`) on row 2 (`clamp(30px, 3.25vw, 48px)`, `white-space: nowrap` above small phones), followed by 16.5px subheadline (`#243B57`) and dual Liquid Glass pill CTAs (`Explore Learning →` Gold Liquid Glass, `Discover Our Gurukul →` Clear Liquid Glass).
   - **Inline Unboxed Hero Stats (Integrated directly below CTAs inside `.hero-copy` — no standalone stats section or container box):** Three unboxed horizontal stat items separated by lightweight hairline rules on `#FFF8EC` featuring pure inline vector icons (`20px` `#DF7928` stroke icons — `GraduationCap`, `BookOpen`, `Calendar`), `Playfair Display` metrics (`1,000+`, `30+`, `Since 2018` pulled dynamically from `/api/ssh/public-stats` with error-safe non-zero fallback rules), and muted labels (`Learners`, `Courses`, `Learning Community`).
   - Right (`margin-top: -76px` full top-bleed): Hero photography (`images/matched/hero-youth.jpg` / CMS-editable via `HomePageCMSEditor`) melted on top, left, and bottom into `#FFF9EF` -> `#FFF8EC` -> `#FAF1E2` multi-stop gradients so it flows invisibly into the parchment canvas and lower pillar strip.
2. **Liquid Glass 4-Pillar Ribbon (`linear-gradient(180deg, #faf1e2 0%, #f8eedf 46%, #fdf9f2 100%)`):**
   - Rendered as a single rounded-`22px` **Liquid Glass Card Strip** (`.pillar-row`: `backdrop-filter: blur(22px) saturate(185%)`, ivory-sand translucent glass, white specular top border, elevated shadow), housing 4 `46x46px` Gold Liquid Glass circular icon medallions (`BookOpen`, `@tabler/icons-react` `IconFlower` / Lotus, `Users`, `Landmark`).
3. **Our Learning Pathways (`linear-gradient(180deg, #fdf9f2 0%, #ffffff 24%, #ffffff 76%, #fff8ec 100%)` — Liquid Glass Tiles & Reference Alignment):**
   - Outer 2-column `.path-layout` (`grid-template-columns: 1.85fr 1fr; align-items: stretch`):
   - **Left Column (`.path-left`):** Centered `── Our Learning Pathways ──` section heading sits directly **above the 4-card grid only**, followed by 4 image-fill `178px` rounded-`16px` **Liquid Glass tiles** (*Indian Knowledge Systems*, *Yoga & Mindfulness*, *Sanskrit & Sacred Texts*, *Itihasa & Stories*) with crisp white specular outer rim (`1.5px solid rgba(255,255,255,.82)`), frosted translucent blurred Navy caption dock strictly confined to the bottom `58px` (`left: 0; right: 0; bottom: 0; height: 58px; backdrop-filter: blur(8px) saturate(155%)`, `border-top: 1px solid rgba(255,255,255,.28)` so upper artwork & faces stay completely unblurred), subtle hover lift (`-4px`), and circular Liquid Glass `→` button.
   - **Right Column (`.youth-panel` — Full-Height 5th Liquid Glass Spotlight Tile):** Stretches from top of the `Our Learning Pathways` row down flush with the bottom baseline of the 4 cards (`height: 100%; min-height: 224px`) inside an elevated `rounded-[18px]` Liquid Glass frame (`backdrop-filter: blur(18px) saturate(175%)`, `1.5px` white specular border), naturally rising taller on top to anchor *Beyond Academics: Building Life Skills for Life*.
4. **The Gurukul, Reimagined (`linear-gradient(180deg, #fff8ec 0%, #fff8ec 76%, #ffffff 100%)` Split):**
   - Left column (`.gurukul-copy` aligned identically with `.hero-copy` via `padding-left: max(24px, calc((100vw - 1200px) / 2))`): Serif heading, concise explanation of blending ancient teacher-guided mentorship with modern online/in-person delivery, Clear Liquid Glass pill (`Be Part of Our Journey →` linking `/membership` or `/schedule`).
   - Right column: Mountain sunrise meditation artwork (`gurukul-reimagined.jpg`) cross-faded on top, left, AND bottom (`#FFF8EC` top/left, `#FFFFFF` bottom) for zero seam transition.
5. **Our Success Stories (`linear-gradient(180deg, #ffffff 0%, #fffcf7 65%, #fff8ec 100%)` — Mirrored Liquid Glass Layout):**
   - Mirrors the exact `.path-layout` (`grid-template-columns: 1.85fr 1fr; align-items: stretch`) from *Our Learning Pathways*:
   - **Left Column (`.path-left`):** Centered `── Our Success Stories ──` section heading directly above 4 image-fill `178px` rounded-`16px` **Liquid Glass story tiles** (*Confident Speaker · Aoife*, *Mindful Focus · Rohan*, *Rooted Values · Niamh*, *Youth Leadership · Cian*) featuring location Liquid Glass pills (`Dublin`, `Cork`, `Online`, `Galway`), translucent frosted Navy bottom caption dock, and circular Liquid Glass `→` triggers that open the **Success Story Liquid Glass Modal**.
   - **Right Column (`.stories-panel` — Full-Height 5th Liquid Glass Spotlight Tile):** Stretches full height alongside heading + tiles inside a frosted `rounded-[18px]` Liquid Glass frame (`backdrop-filter: blur(18px) saturate(175%)`), featuring *Real Voices: Transformations Beyond Grades* and Navy Liquid Glass `Read Story Highlights →` CTA opening the Story Highlights Modal.
6. **Charitable Support & Donation Band (`linear-gradient(180deg, #fff8ec 0%, #faf4e8 60%, #f3eadb 100%)`):**
   - Elevated Liquid Glass parchment card with Clear Liquid Glass preset pills (`€25`, `€50`, `€100`, `Custom` — Royal Navy Liquid Glass when `.active`) and luminous Gold Liquid Glass CTA (`Support with a Donation →` -> `/donation`), softening into the Deep Royal Navy footer (`#102D50 -> #08192E`).

### 4.2 About & Mission Page (`/about`)
- **Top Banner (`#FFF8EC`):** Eyebrow pill (`About eYogi Gurukul`), `Playfair Display` headline, short mission lead, right-side arched editorial frame showing mentorship in action.
- **Pedagogy 3-Card Row (`#FFFFFF`):** *Shravana* (Inquiry & Listening), *Manana* (Critical Reflection & Dialogue), *Nididhyasana* (Applied Daily Practice) styled as `#FAF6F0` cards with `#E6CFAA` borders and golden top icon badges.
- **Rebrand Context Block (`#F8EEDF`):** Clear narrative for global parents & educators explaining why IKS, ethics, mindfulness, and Sanskrit roots empower young learners regardless of cultural background.
- **Faculty & Governance CTA (`#102D50` Navy Band):** Direct link to `/gurus`, `/policies`, and `/gurukuls`.

### 4.3 Wisdom Hub / Knowledge Journal (`/hinduism`, `/hinduism/[slug]`, `/author/[slug]`)
> **Route Continuity:** Preserve `/hinduism` and `/hinduism/[slug]` URLs so indexed SEO links never 404 (optionally add permanent aliases/rewrites from `/wisdom` if desired).
- **Stage A CMS Schema Required:** `blog_categories` (`id`, `name`, `slug`, `description`), `blog_posts` (`id`, `title`, `slug`, `excerpt`, `content_html`, `featured_image_url`, `category_id`, `author_id`, `status`, `published_at`, `meta_title`, `meta_description`, `reading_time_mins`).
- **Index UI (`/hinduism`):**
  - Header band (`#FFF8EC`) with title *"Indian Knowledge Systems Journal"* + horizontal scrollable pill filter strip (`All Topics`, `Wellbeing & Yoga`, `Youth Character`, `Philosophy`, `Sanskrit`).
  - **Lead Featured Story Card:** Split 50/50 white card (`rounded-2xl shadow`), crisp 16:9 thumbnail, category pill (`#F8EEDF`), serif title, excerpt, author avatar + reading time + `Read Article →` Navy pill.
  - **Article Grid (`grid-cols-1 md:grid-cols-2 lg:grid-cols-3`):** Clean editorial cards with `#E6CFAA` border and pagination pills.
- **Article Detail (`/hinduism/[slug]`):** `max-w-3xl` editorial column (`17px/1.7` `DM Sans` body + `Playfair Display` headings + `.ql-editor` styled blockquotes tinted `#FFF8EC` with `4px` `#F4B638` left rule), Author card linking `/author/[slug]`, and related courses strip at bottom.

### 4.4 FAQs Hub (`/faq`, `/faq/[slug]`)
- **Stage A CMS Schema Required:** `faq_categories` (`id`, `title`, `slug`, `sort_order`), `faqs` (`id`, `question`, `slug`, `answer_html`, `category_id`, `is_published`, `sort_order`).
- **UX Layout:**
  - Compact `#102D50` Navy banner with rounded-full centered search box (`Search questions about courses, safeguarding, schedules...`).
  - Two-column desktop layout (`280px` sticky Category Pill Sidebar on `#FAF6F0` + Accordion Question Cards on `#FFFFFF` with smooth `+ / −` rotation and Gold active border).
  - `/faq/[slug]` renders focused canonical Q&A card with breadcrumb (`Home / FAQs / Category`), `FAQPage` JSON-LD schema, and "Still have questions? Chat on WhatsApp or view Live Schedule" bottom CTA.

### 4.5 Membership Application (`/membership`)
- **UX Flow:**
  1. **Tier Selection Cards:** 3 responsive cards (*Individual Learner*, *Family Circle* highlighted with Gold `#F4B638` border + *"Most Popular"* badge, *Community Patron*), clear annual/monthly fee pill switch, structured bullet checklist.
  2. **Unified Application Form (`#FFF8EC` Card Wrapper):** Selecting a tier scrolls/auto-fills the Zod-validated application (`full_name`, `email`, `phone`, `tier`, `city`, `country`, consent checkbox). Writes into `members` (`EYGI/MEM/YYYY/MM/[Increment]`), triggers email confirmation + receipt option, and renders a crisp Navy/Gold Membership Card confirmation summary.

### 4.6 Public Donations & Tax Receipts (`/donation`)
- **Aligned with Phase 2 Module 2 & existing Module 13 (`DonationReceiptManagement.tsx`):**
  - Left `5 cols`: Transparent impact storytelling (`1,000+ Youth`, Charity Governance badge, *Irish Charities Act / Revenue* clarity note), `#102D50` trust summary card.
  - Right `7 cols`: Elevated white donation widget (`shadow-[0_10px_28px_rgba(20,40,65,.13)] rounded-2xl border border-[#E6CFAA]`):
    - Frequency pill switcher (`One-Off` | `Monthly`)
    - Amount preset pills (`€25` | `€50` | `€100` | `€250` | `Custom`) with `#F4B638` selected state
    - Required donor fields: `First Name`, `Last Name`, `Email`, `Phone` + Tax Exemption checkbox
    - Primary Gold CTA Pill (`Complete Secure Donation →`) invoking Stripe/SumUp checkout route (`/api/donations/checkout`), transitioning on webhook completion to auto-generated sequential `EYGI/REC/YYYY/MM/XXXX` PDF receipt (`receiptGenerator.ts`) via email & instant download.

### 4.7 Dynamic Forms (`/forms`) & Search (`/search`) & Legal (`/privacy-policy`, `/legal/[slug]`)
- **`/forms`:** Card directory of active forms (*Volunteer Expression of Interest*, *School Workshop Enquiry*, *Youth Camp Registration*) opening either an inline clean white/parchment form drawer or dedicated route, validated with `zod` + `@hookform/resolvers@^5.9.2`.
- **`/search`:** Pill-shaped global search bar atop `#FFF8EC` hero; category filter pills (`All`, `Courses`, `Wisdom Hub`, `Gurus`, `FAQs`, `Policies`); clean list cards displaying resource badge pill, Playfair Display title, and highlighted match excerpt.
- **`/privacy-policy` & `/legal/[slug]`:** Split `Table of Contents` sticky rail (`hidden lg:block w-64`) + `max-w-3xl` serif-headed readable document body (`bg-white p-8 rounded-2xl border border-[#E6CFAA]`), version/effective-date Gold pill at top, plus optional print/PDF download button.

---

## 5. Unified Modal & Data Model Architecture (Matched Pattern)

Every overlay dialog (**UI Modals**) and structured content entity (**Data & CMS Models**) across eYogi Main and consolidated `ssh-app` MUST follow this matched Liquid Glass + Royal Navy + Warm Parchment specification.

### 5.1 UI Modal Architecture (All Interactive Dialogs)
All modals preserve `App.tsx` z-index layering while upgrading chrome to Liquid Glass:
- **Overlay Scrim:** `fixed inset-0 bg-[#0B223E]/55 backdrop-blur-md flex items-center justify-center p-4` (dismiss on backdrop click + `Escape` key handler + `aria-modal="true"`).
- **Modal Shell (`.eyogi-modal-card`):** `rounded-[20px] overflow-hidden bg-gradient-to-b from-[#FFFDF9]/95 to-[#FFF8EC]/92 backdrop-blur-2xl border border-white/85 ring-1 ring-[#E6CFAA] shadow-[inset_0_1.5px_1px_rgba(255,255,255,0.95),0_24px_64px_rgba(11,34,62,0.28)] max-h-[90vh] flex flex-col`.
- **Two Standard Header Variants:**
  1. **Editorial / Public Liquid Glass Header** (for `SuccessStoryModal`, `GurusPage` profile modal, `PublicSchedulePage` session detail modal, `WebsiteAuthModal`, `Forms` drawer): Frosted `#FFF8EC/85` with `Playfair Display` `#102D50` title, Saffron eyebrow badge (`#F8EEDF`), and circular clear-glass close button (`w-8 h-8 rounded-full bg-white/80 border border-[#E6CFAA]`).
  2. **Royal Navy Portal Header** (for `AddChildModal`, `ProfileEditModal`, `BatchModal`, `CourseManagement` Create/Edit Course, `CourseMaterialManagement` LMS template/lesson editor, `EmbeddedNDAModal`, `ReceiptTemplateEditorModal`): `bg-gradient-to-r from-[#102D50] to-[#17395F] text-white`, serif heading, `#F4B638` status pill, and translucent white-glass `×` button (`bg-white/15 border border-white/30`).
- **Body & Footer Bar:** Scrollable body (`overflow-y-auto px-6 py-5`, inputs using `#FFFFFF` fill + `#E6CFAA` border + `focus:ring-2 focus:ring-[#F4B638]`), pinned footer (`px-6 py-4 bg-[#FFF8EC]/70 border-t border-[#E6CFAA]/60 flex justify-end gap-3`) with **Clear Liquid Glass Cancel** + **Gold or Navy Liquid Glass Primary Action**.
- **Z-Index Contract (Preserved):** `GlossyHeader` (`z-[100]`) < `More` popover (`z-[120]`) < Public Story / Auth / Profile / NDA Modals (`z-[150]`) < Teacher Course Modals (`z-[160]`) < Course Material / Secure Reader Modals (`z-[170]`).

### 5.2 Matching TypeScript & Supabase CMS Data Models (Stage A -> Stage B)
Both Stage A Supabase tables and Stage B Next.js App Router props use unified typed schemas authored inside `src/SSH/src/types/` (migrated to `src/types/` in Stage B) and edited strictly through the single Admin CMS (`/admin/content/*`):

| Model / Supabase Table | Key Fields | Admin Route | UI Presentation Pattern |
| :--- | :--- | :--- | :--- |
| `LearningPathwayModel` (`page_settings` + `courses`) | `id`, `title`, `slug`, `category_slug`, `image_url`, `sort_order`, `is_featured` | `/admin/content/home-cms` | 4-tile grid (`175px` dark-scrim cards) + full-height `Beyond Academics` spotlight tile |
| `SuccessStoryModel` (`success_stories` — new Stage A table) | `id`, `learner_name`, `role_badge`, `age_label`, `location`, `headline`, `quote`, `full_story_html`, `image_url`, `is_featured`, `is_published`, `sort_order` | `/admin/content/stories` | 4-tile grid mirroring *Learning Pathways* + full-height `Real Voices` spotlight + **Liquid Glass Story Modal** |
| `BlogPostModel` (`blog_posts` + `blog_categories`) | `id`, `title`, `slug`, `excerpt`, `content_html`, `featured_image_url`, `category_id`, `author_id`, `status`, `published_at`, `reading_time_mins` | `/admin/content/blog` | Editorial serif cards + `68ch` article reader (`/hinduism/[slug]`) |
| `FaqItemModel` (`faqs` + `faq_categories`) | `id`, `question`, `slug`, `answer_html`, `category_id`, `sort_order`, `is_published` | `/admin/content/faqs` | Sticky category pill rail + accordion + canonical `/faq/[slug]` JSON-LD |
| `MembershipTierModel` (`membership_tiers` + `members`) | `id`, `name`, `annual_fee_eur`, `monthly_fee_eur`, `benefits[]`, `is_popular`, `member_number` (`EYGI/MEM/YYYY/MM/...`) | `/admin/members` & `/admin/content` | 3-tier comparison + `#FFF8EC` application card + Liquid Glass Confirmation Modal |
| `DonationCheckoutModel` (`donations_receipts` + `receipt_templates`) | `amount_eur`, `frequency` (`one_off`/`monthly`), `first_name`, `last_name`, `email`, `phone`, `tax_relief_opt_in`, `receipt_number` (`EYGI/REC/YYYY/MM/XXXX`) | `/admin/donations` | Pre-footer preset widget + `/donation` checkout card -> `receiptGenerator.ts` PDF |

---

## 6. Applying the Unified UX Theme to `ssh-app` Post-Migration (Stage B — Look & Feel Only)

Per your directive, once `src/SSH` is consolidated into root Next.js during Stage B, **every `ssh-app` route drops the temporary orange/red default gradients in favor of the unified Royal Navy + Golden Marigold + Warm Parchment Liquid Glass theme, while preserving 100% of `ssh-app`'s actual text/CMS content, images, functions, and menu options**:

- **Live `ssh-app` Content & Menu Preservation Rule:**
  - `HomePage.tsx` (`/` inside `ssh-app`) continues reading strictly from Supabase `page_settings` (`home_hero_*`, `home_features_box_*`, `home_gurukuls_*`, `home_testimonials`, `home_cta_*`), `getGurukulsWithStats()`, `getCourses()`, and `getStudentCount()`, keeping existing hero/section copy, icons, and photos untouched — only replacing orange-red/gray CSS classes with the Warm Parchment `#FFF8EC`, Royal Navy `#102D50`, Golden Marigold `#F4B638`, and Liquid Glass surfaces.
  - `AboutPage.tsx`, `ContactPage.tsx`, `GurukulPage.tsx`, `CoursesPage.tsx`, `CourseDetailPage.tsx`, `LegalPageDisplay.tsx` keep all existing CMS copy, images, and handlers verbatim inside the unified visual palette.
  - **Visual Prototype Reference Only ([public/ssh-homepage-matched.html](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/public/ssh-homepage-matched.html)):** Static HTML design preview demonstrating the Liquid Glass bundled `Sign In` + `Register Now` auth pill, 4-pillar ribbon, 4-card mosaic + spotlight layout, and Age-Based Learning card styling; actual production text, images, and menu items in React/Next.js remain DB/CMS-driven as listed in Sections 1.2 and 3.1–3.3.

### 6.1 Public `ssh-app` Catalog & Community Pages
- **`/courses` & `/courses/[id]`:**
  - Filter bar (`bg-[#FFF8EC] border-b border-[#E6CFAA]`): Search pill input + Gurukul/Age/Level pill selectors.
  - Course Cards: Adopt Pathway Card aesthetic (`rounded-[14px]`, 16:9 thumbnail, crisp serif title, age/duration metadata pills, Luminous Gold Liquid Glass `View & Enroll →` pill button).
  - `/courses/[id]`: Navy breadcrumb header band (`#102D50` hero header with white `Playfair Display` title + course badges), 2-column body with left syllabus accordion/prerequisites and right sticky Parchment enrollment box (`bg-[#FFF8EC] border border-[#E6CFAA]`).
- **`/gurukuls` & `/gurukuls/[slug]`:** Center directory grid using `#FAF6F0` cards, location/schedule pill tags, and regional cohort details.
- **`/gurus` & `/gurus/[slug]` (Respecting `public_guru_directory` Gate):**
  - Clean scholarly cards: Circular headshot framed with `#E6CFAA` ring, Navy serif name, Gold lineage pill, concise excerpt; clicking opens **Liquid Glass Guru Profile Modal** / dedicated `/gurus/[slug]` route with JSON-LD `Person` schema and 150–200 word bio (preserving zero exposed email/direct contact).
- **`/schedule` & `/schedule/[scheduleId]` (Respecting `live_course_schedule` Gate):**
  - `MasterCalendarView.tsx` themed with Royal Navy `#102D50` month/week/day pill toggles, `#FFF8EC` weekend shading, and readable pastel/saturated course tiles (`bg-[#FFF8EC] border-l-4 border-[#F4B638]`, soft indigo `#EEF2FF` / `#102D50`, soft sage `#ECFDF5` / `#065F46`, keeping red `#DC2626` conflict and gray cancelled semantics). Live `available_seats` badge + direct Gold Liquid Glass `Enroll Now →` Pill.
- **`/policies` & `/policies/[slug]`:** Categorized governance tiles (*Safeguarding*, *Data Protection*, *Charity Conduct*) framed in `#FFF8EC` with version badges and accessible reader modal/page.

### 6.2 Authenticated LMS Portals & Interactive Flows
- **Student, Parent & Teacher Dashboards (`/dashboard/student`, `/dashboard/parent`, `/dashboard/teacher`):**
  - Page canvas: `#FAF6F0` warm ivory (`min-h-screen`), removing harsh red-orange background wash.
  - KPI Hero Strip: Soft Royal Navy top header banner (`bg-[#102D50] text-white rounded-2xl p-6` with subtle golden radial glow) displaying welcome greeting, ID code pill (`ST-...` / `TR-...` / `PR-...`), and quick Liquid Glass action pills; paired with `PortalPillNav` directly beneath.
  - Tab Cards & Quick Actions: Crisp `#FFFFFF` cards (`border border-[#E6CFAA] rounded-xl`), Clear Liquid Glass buttons for secondary actions, Luminous Gold Liquid Glass buttons for primary CTAs (*Add Child*, *Enroll in Course*, *Create Quiz*).
- **`QuizRunnerPage` (`/quizzes/[quizId]`) & `SecureMaterialViewer` (`/materials/[materialId]`):**
  - Sticky top Navy progress bar showing quiz timer / lesson completion bar (`#F4B638` Gold fill).
  - Split-pane LMS Reader preserves its dark-protected DRM viewport + Collapsible Curriculum Sidebar (`bg-[#102D50]` sidebar rail paired with `#FFF8EC` sanitized lesson canvas for `Published` materials and inline tracked diff highlights during drafts).
- **Single Admin & Teacher Admin Shell (`/admin/*`, `/dashboard/teacher_admin/*`):**
  - `AdminSidebar`: `#102D50` Royal Navy sidebar with `#F4B638` active indicators, collapsible 7-category navigation cleanly housing **both** Website CMS (`/admin/content/*` with new tabs for Blog, FAQs, Forms, Stories, Redirects) and LMS/Finance operations (`/admin/courses`, `/admin/donations`, `/admin/policies`, `/admin/permissions`).

---

## 7. Stage A -> Stage B Phased Engineering Execution Guide

### Phase I — During Stage A ([Payload-Neon-Removal-and-SSH-Root-Migration-Plan.md](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/Payload-Neon-Removal-and-SSH-Root-Migration-Plan.md))
1. **CSS Variable Prep Without Breaking Existing SSH:** Define `--eyogi-*` custom properties and Liquid Glass surface classes in `src/SSH/src/index.css` alongside existing utilities so newly added public parity components (`HomePage.tsx` alignment, `BlogPage.tsx`, `FaqPage.tsx`, `MembershipPage.tsx`, `DonationPage.tsx`, `FormsPage.tsx`, `SearchPage.tsx`) immediately render in the unified Liquid Glass + Royal Navy / Gold / Parchment theme.
2. **Header Pill Theme Upgrade in `GlossyHeader.tsx` (Look & Feel Only — Menu Items Untouched):** Restyle `GlossyHeader.tsx` (`bg-white/74 backdrop-blur-[22px]` capsule with Royal Navy `#102D50` active pill replacing orange-red gradients) while strictly preserving DB-driven `menu_items` (`Home`, `About`, `Courses`, `Gurukuls`, `Live Course Schedule`, `Contact`, conditional `Gurus`), `←Gurukul` (`#main-site`), bundled `Sign In` + `Register Now` auth pills, signed-in `RoleSwitcherDropdown` / `Dashboard` / `Sign Out`, `totalPillSlots` (`4 / 5 / 7`) `More ▾` overflow logic, and `RollingText` ticker behavior.
3. **Supabase CMS Tables & Unified `/admin/content` Tabs:**
   - Migrate Neon/Payload `posts`, `categories`, `faq`, `categories_faq`, `form_links`, `membership`, `redirects`, plus new `success_stories` into Supabase and expose editors exclusively alongside `ContentManagement.tsx`'s existing tabs (`header-menu`, `footer-menu`, `portal-menus`, `social-media`, `pages`, `home-cms`, `about-cms`, `contact-cms`, `schedule-cms`) — strictly enforcing the Single Admin Panel rule without altering existing CMS tabs.
4. **Media & Images Preservation:** Keep all existing `SSH_Logo.png`, `eyogiTextLess.png`, and Supabase Storage `media` bucket assets intact; only consolidate Payload/UploadThing legacy assets from the main site into Supabase Storage (`media` bucket) for CMS-driven root pages.

### Phase II — During Stage B ([Vite-to-NextJS-Root-Migration-PRD.md](file:///Users/kumarprashant/Documents/App_dir/eyogi-main/Vite-to-NextJS-Root-Migration-PRD.md))
1. **Root Font & Tailwind v4 Theme (`src/app/globals.css` & `src/app/layout.tsx`):**
   - Load `Playfair_Display` + `DM_Sans` via `next/font/google`, attach CSS variables to `<html>`.
   - In `src/app/globals.css` (`@import "tailwindcss";`), expose `@theme` palette tokens (`brand-navy`, `brand-gold`, `brand-saffron`, `surface-cream`, `surface-sand`, `ink-navy`, `border-parchment`).
2. **Unified `Button.tsx`, `Card.tsx`, Modal Wrappers, `PortalPillNav.tsx`, `AdminSidebar.tsx` Reskin:**
   - Map `Button` `primary` -> Gold Liquid Glass (`#F4B638` -> `#E99A25` with white specular border on `#142544`), `secondary` -> Navy Liquid Glass (`#102D50` on white), `outline` -> Clear Liquid Glass (`rgba(255,255,255,.72)` on `#102D50`), keeping all size props, ripple clicks, and accessibility attributes intact.
   - Reskin `Modal` wrappers, `PortalPillNav.tsx`, and `AdminSidebar.tsx` to Liquid Glass + Navy + Gold + Parchment tokens while keeping `recomputeMenuPlacement` overflow clamping, `compactMaxSlots`, and high modal z-index invariants (`z-[150]`–`z-[170]`).
3. **Permanent Legacy Redirects (`next.config.js`):** Redirect `/ssh-app` -> `/` and `/ssh-app/:path*` -> `/:path*` (`permanent: true`), and serve Payload `url_redirects` rows cleanly in middleware/route handlers.
4. **Visual & Functional Parity Sign-Off (Before Final Cutover):**
   - Verify desktop (`1440px`, `1280px` laptop) and mobile (`390px`) renders across every route in Sections 4, 5, and 6: zero horizontal overflow in header pill navs, readable contrast on `#FFF8EC` & `#102D50`, functioning SSR-safe dynamic imports (`pdfjs-dist`, `jspdf`, `SafeReactQuill` React 19 replacement), `0` console/hydration errors, and full Vitest + `npx tsc --noEmit` + `yarn lint` + `yarn build` pass.
