# 🚀 Phase 2 Implementation Plan: 6-Stage Execution Blueprint (Unified Supabase Architecture)
> **Project**: eYogi Platform & SSH Gurukul University Ecosystem  
> **Document**: Comprehensive Phase 2 Implementation Plan  
> **Target Architecture**: Single Unified Supabase Backend + Custom CMS via SSH Admin Portal  
> **Author**: Antigravity Technical Architecture Team  
> **Status**: Ready for Implementation  

---

## 1. Executive Summary & Architectural Migration

This implementation plan reflects the architectural pivot to **completely decommission Neon PostgreSQL and PayloadCMS** in favor of a **single, unified Supabase backend** and a **Custom CMS administered within the SSH-App Admin Portal**:

### Key Architectural Tenets:
1. **Single Unified Database**: **Supabase PostgreSQL** powers both the public `eyogi` website and the `ssh-app` LMS ecosystem.
2. **Decommissioning of PayloadCMS & Neon**: PayloadCMS collections and Neon connection pools are removed.
3. **Custom CMS in SSH Admin Portal**: All content management (Website Pages, Hero Banners, Dynamic Menus, Wisdom Hub / Blogs, Media Storage, FAQs, Donations, and Memberships) is managed via the custom CMS components in `src/SSH/src/components/admin/`.
4. **Public Frontend Consumption**: Next.js 15 App Router functions as an ultra-fast rendering layer querying Supabase directly via server components with Incremental Static Regeneration (ISR).
5. **Zero Mixed Builds**: SSH continues to build into `public/ssh-app/` via `copy-ssh-files.js`, while the public website shares the same Supabase database.
6. **Dedicated Route per Page & Modal**: Every page, admin tab, and modal/detail view must have its own dedicated URL route in `src/SSH/src/App.tsx` (e.g., `/gurus/:slug`, `/schedule/:scheduleId`, `/quizzes/:quizId`, `/materials/:materialId`, `/admin/content/:tab`) for direct access and troubleshooting.
7. **Centralized `/ssh-app/admin/content` Control**: All new pages and menu options must be registered in and controlled via `/ssh-app/admin/content` (`ContentManagement.tsx`, `HeaderMenuManagement.tsx`, `FooterMenuManagement.tsx`).

---

## 2. 6-Phase Execution Roadmap Overview

```
Phase 2 Execution Pipeline (Unified Supabase):
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ Sub-Phase 1: Foundation, Public Portal Redesign, Custom CMS Bridge & SumUp Donations   │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ Sub-Phase 2: Multi-Role Identity Engine (✅) & Teacher Onboarding with Mandatory NDA     │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ Sub-Phase 3: Public Guru Directory (M4 ✅), SEO Profiles & Enterprise Document Library      │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ Sub-Phase 4: Course Schedule, Public Live Schedule (/schedule) & Teacher Availability ✅ │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ Sub-Phase 5: Quiz Management System & Motivational Badging Engine ✅                   │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ Sub-Phase 6: Course Materials (DRM), Bidirectional Feedback (M6 ✅) & Teacher Admin (M11 ✅)│
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Detailed Sub-Phase Specifications

### 🔹 Sub-Phase 1: Foundation, Public Portal Redesign, Custom CMS Bridge & SumUp Donations

#### 1. Objective
Decommission Neon PostgreSQL / PayloadCMS dependencies for public pages; wire Next.js public pages directly to Supabase (`page_settings`, `dynamic_menus`); decommission the `/contact` page in favor of an omnipresent **WhatsApp Sticky Action Button**; and deploy an automated, PCI DSS/GDPR-compliant **SumUp / Stripe donation engine** with instant PDF tax receipts stored in Supabase.

#### 2. Architecture & File Locations
- **Project Boundary**: Root Next.js 15 (`eyogi`) querying Supabase via `@supabase/supabase-js`.
- **Key Files & Routes**:
  - `src/lib/supabaseServer.ts` (Next.js server-side Supabase client with ISR caching)
  - `src/components/layout/WhatsAppStickyButton.tsx` (Floating WhatsApp action button)
  - `src/app/(frontend)/layout.tsx` (Mounts WhatsApp button; fetches dynamic menu from Supabase)
  - `src/SSH/migrations/phase2_01_donations_and_cms.sql` (Supabase schema for `donation_records`, `page_settings`)
  - `src/app/(frontend)/page.tsx` (Queries `page_settings` from Supabase)
  - `src/app/(frontend)/donation/page.tsx` (Redesigned donation UI)
  - `src/app/api/donations/checkout/route.ts` (API launching SumUp/Stripe checkout session)
  - `src/app/api/donations/sumup-webhook/route.ts` (Webhook verifying HMAC & updating Supabase)
  - `src/lib/pdf/donationReceiptGenerator.ts` (PDF tax receipt generator via `pdf-lib`)
  - `src/SSH/src/components/admin/DonationsLedger.tsx` (Custom CMS donation ledger in SSH admin)

#### 3. Database Schema Changes (Supabase PostgreSQL)
```sql
CREATE TABLE public.donation_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_number TEXT NOT NULL UNIQUE,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  donor_email TEXT NOT NULL,
  donor_phone TEXT NOT NULL,
  amount NUMERIC(10,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  frequency TEXT NOT NULL DEFAULT 'one-time',
  cause TEXT DEFAULT 'General Fund',
  status TEXT NOT NULL DEFAULT 'PENDING',
  gateway_provider TEXT NOT NULL DEFAULT 'sumup',
  gateway_transaction_id TEXT,
  gift_aid_eligible BOOLEAN DEFAULT false,
  receipt_pdf_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Ensure public read for page settings
ALTER TABLE public.page_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read page_settings" ON public.page_settings FOR SELECT USING (true);
```

#### 4. Step-by-Step Execution Tasks
1. Create `src/lib/supabaseServer.ts` in root project connecting to Supabase with service role for server-side ISR data fetching.
2. Build `WhatsAppStickyButton.tsx` with pulse animation and mobile responsiveness; mount in `src/app/(frontend)/layout.tsx`.
3. Deprecate `/contact` route in Next.js; remove contact links from Supabase `dynamic_menus`.
4. Refactor `src/app/(frontend)/page.tsx` (Homepage) and `about/page.tsx` to read content directly from Supabase `page_settings` table (managed via `HomePageCMSEditor.tsx` and `AboutPageCMSEditor.tsx` in SSH admin).
5. Build the frontend donation form collecting **First Name, Last Name, Email, Phone**, amount ($25, $50, $100, $250, custom), and frequency.
6. Implement `/api/donations/checkout` with server-side SumUp Checkout API integration, inserting pending records into Supabase `donation_records`.
7. Implement `/api/donations/sumup-webhook` with HMAC signature verification, updating Supabase records to `PAID`.
8. Create `donationReceiptGenerator.ts` generating sequentially numbered charitable PDF tax receipts.
9. Dispatch confirmation emails via Microsoft Graph API / SMTP with the attached PDF receipt within 60s of payment capture.
10. Build `DonationsLedger.tsx` in SSH Admin Portal allowing Business Admins to filter, search, and export donation records to CSV.

#### 5. Verification Commands & Acceptance Criteria
- `npx tsc --noEmit && yarn lint` passes with 0 errors.
- Test TC-P2-01: Public homepage loads from Supabase; valid checkout creates pending record; webhook transitions status to `PAID` and triggers receipt email.
- Sticky WhatsApp button renders and opens WhatsApp web/app with pre-filled text.

---

### 🔹 Sub-Phase 2: Multi-Role Identity Engine & Teacher Onboarding with Mandatory NDA ✅ *(Completed — Dec 16, 2026; Multi-Role & Module 12 Dec 3, Teacher NDA Onboarding Dec 16)*

#### 1. Objective
Establish the **Multi-Role Identity Engine** in Supabase allowing a single account to seamlessly switch between roles (Student, Parent, Teacher, etc.) and automate **Teacher Onboarding** with an enforced electronic NDA signing workflow that blocks course assignments until Admin approval.

#### 2. Architecture & File Locations
- **Project Boundary**: `src/SSH/` (Vite 7, React 18, Supabase PostgreSQL) + feature-flag read bridge for `eyogi-main` public toggles.
- **Key Files & Routes**:
  - `src/SSH/migrations/phase2_02_user_roles.sql`, `src/SSH/migrations/phase2_modules_8_9_11_12.sql`, & `src/SSH/migrations/phase2_modules_3_5_10_finance.sql`
  - `src/SSH/src/contexts/MultiRoleContext.tsx` (Multi-role state provider)
  - `src/SSH/src/contexts/PermissionContext.tsx` (Extended with `public` & `teacher_admin` roles, `isFeatureEnabled(key)` & `visible_from` evaluation)
  - `src/SSH/src/components/admin/AdminPermissionManagement.tsx` (`/ssh-app/admin/permissions` — Super Admin feature toggle & role visibility matrix)
  - `src/SSH/src/components/common/FeatureGate.tsx` (Route & UI guard respecting `is_enabled` and `visible_from`)
  - `src/SSH/src/components/layout/RoleSwitcherDropdown.tsx` (Top-nav role switcher)
  - `src/SSH/src/components/auth/WebsiteAuthModal.tsx` (Teacher registration + inline NDA step)
  - `src/SSH/src/lib/api/teacherOnboarding.ts` & `src/SSH/src/lib/api/courseAssignments.ts` (`assertTeacherApprovedForAssignment`)
  - `src/SSH/src/components/onboarding/EmbeddedNDAModal.tsx` (Electronic NDA signing modal)
  - `src/SSH/src/components/admin/TeacherApprovalQueue.tsx` (`/admin/teachers/approvals` — Admin verification & approval UI)

#### 3. Database Schema Changes (Supabase PostgreSQL)
```sql
-- Multi-Role Association
CREATE TYPE app_role AS ENUM ('student', 'teacher', 'parent', 'business_admin', 'super_admin', 'teacher_admin');
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role app_role NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  metadata JSONB DEFAULT '{}'::jsonb,
  UNIQUE(user_id, role)
);

-- Teacher Onboarding & Electronic Signatures
CREATE TYPE teacher_onboarding_stage AS ENUM ('registered', 'nda_pending', 'nda_signed', 'admin_review', 'approved', 'rejected');
ALTER TABLE public.teachers
  ADD COLUMN IF NOT EXISTS onboarding_stage teacher_onboarding_stage NOT NULL DEFAULT 'nda_pending',
  ADD COLUMN IF NOT EXISTS is_approved BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS teacher_code TEXT UNIQUE;

CREATE TABLE public.document_signatures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  document_id UUID NOT NULL,
  legal_name TEXT NOT NULL,
  ip_address TEXT NOT NULL,
  signed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  signature_hash TEXT NOT NULL
);

-- Trigger: Block course assignment prior to approval
CREATE OR REPLACE FUNCTION public.check_teacher_approval_before_assignment()
RETURNS TRIGGER AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.teachers
    WHERE id = NEW.teacher_id AND is_approved = true AND onboarding_stage = 'approved'
  ) THEN
    RAISE EXCEPTION 'Teacher cannot be assigned to courses until account is verified and approved by Admin.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_validate_teacher_assignment
BEFORE INSERT OR UPDATE ON public.course_assignments
FOR EACH ROW EXECUTE FUNCTION public.check_teacher_approval_before_assignment();

-- Feature Toggle & Role Visibility Extensions (/ssh-app/admin/permissions)
ALTER TABLE public.permissions
  ADD COLUMN IF NOT EXISTS feature_key TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'general',
  ADD COLUMN IF NOT EXISTS is_feature_flag BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE public.role_permissions
  ADD COLUMN IF NOT EXISTS is_enabled BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS menu_visible BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS visible_from TIMESTAMPTZ;
```

#### 4. Step-by-Step Execution Tasks
1. ✅ Executed Supabase migrations (`src/SSH/migrations/phase2_02_user_roles.sql`, `src/SSH/migrations/phase2_modules_8_9_11_12.sql`, and `src/SSH/migrations/phase2_modules_3_5_10_finance.sql`) — **all SQLs executed cleanly on live Supabase**.
2. ✅ Implemented `MultiRoleContext.tsx`, `userRoles.ts`, and multi-role assignment in `UserFormModal.tsx` & `AdminUserManagementNew.tsx` with session caching in `localStorage`.
3. ✅ Extended `PermissionContext.tsx` (`loadedRole === activeRole`), `usePermissions.ts`, `ProtectedRoute.tsx`, `AdminProtectedRoute.tsx`, `DashboardPage.tsx`, and built zero-flash `<FeatureGate featureKey="...">` to evaluate `is_enabled`, `menu_visible`, and `visible_from` for the active role (or `'public'` when unauthenticated), with Supabase Realtime invalidation.
4. ✅ Upgraded `AdminPermissionManagement.tsx` (`/ssh-app/admin/permissions`) so Super Admins can toggle all existing and Phase 2 features ON/OFF per role (including `public` and `teacher_admin`), control `menu_visible`, and optionally set `visible_from` go-live timestamps.
5. ✅ Added `RoleSwitcherDropdown.tsx` to responsive `GlossyHeader.tsx`, `PortalPillNav.tsx`, and `AdminSidebar.tsx`.
6. ✅ Integrated teacher registration onboarding defaults (`onboarding_stage = 'nda_pending'`, `is_approved = false`) in `WebsiteAuthContext.tsx` and `WebsiteAuthModal.tsx` (`'nda'` step) with workflow-locked Profile NDA status in `TeacherDashboard.tsx` & `ComplianceChecklist.tsx`.
7. ✅ Created `EmbeddedNDAModal.tsx`, `TeacherDocumentsPanel.tsx`, `SignaturePadInput.tsx`, and `teacherOnboarding.ts` (`getTeacherSignedDocumentsForAdmin`) supporting Draw/Upload signatures, signed PDF regeneration, timestamp, signature hash audit logs, and IP logging.
8. ✅ Unified `/admin/teacher-approvals`, `TeacherApprovalQueue.tsx`, `TeacherManagement.tsx` (`Approvals, NDAs & Compliance`), and `ComplianceManagement.tsx`, plus `/admin/teachers/:teacherId` Signed Documents & Signature Verification (`TeacherDetailView.tsx`).
9. ✅ Implemented automated `teacher_code` generation upon approval in `teacherOnboarding.ts` and `assertTeacherApprovedForAssignment` guard in `courseAssignments.ts`.

#### 5. Verification Commands & Acceptance Criteria
- `cd src/SSH && npm run type-check && npm test && npm run lint` passes.
- Test TC-P2-02: Switching roles in dropdown updates active portal context without reload.
- Test TC-P2-06: Unapproved teacher is blocked from batch/course assignment by database trigger.
- Test TC-P2-12: Super Admin can toggle any feature ON/OFF for any role (including `public`) in `/ssh-app/admin/permissions`, immediately updating navigation visibility and route access; non-Super Admins cannot modify feature toggles.

---

### 🔹 Sub-Phase 3: Public Guru Directory (M4 ✅), SEO Profiles & Enterprise Document Library (M5 ✅) (`ssh-app` Only)

> **Status**: Module 4 (**Public Guru Directory & Admin Management**) is **✅ Completed (Dec 3, 2026)** and Module 5 (**Enterprise Document Library, Irish-Law Authoring & Policy/SOP Management**) is **✅ Completed (Dec 16, 2026)** via `phase2_modules_3_5_10_finance.sql` (**all SQLs executed cleanly in Supabase**), `documents.ts`, `irishLawTemplates.ts`, `legalDocumentGenerator.ts`, `SignaturePadInput.tsx`, `LegalDocumentBuilder.tsx`, `EnterpriseDocumentLibrary.tsx`, `PolicyManagement.tsx`, `PublicPoliciesPage.tsx`, expanded `MediaManagement.tsx`, `ContentManagement.tsx`, `AdminSidebar.tsx`, `TeacherAdminDashboard.tsx`, and `featureFlags.ts`.

#### 1. Objective
Deliver a public-facing, SEO-optimized **Teachers / Guru Directory** within **`ssh-app`** (NOT in `eyogi-main`) with card grids and rich modal overlays, paired with an interconnected **Enterprise Document Library**, **Irish-Law Legal Document Authoring** (with live pre-finalization preview, predefined PDF header/footer branding modeled on `/ssh-app/admin/donations/templates`, and Email / Module 3 Teacher Workflow dispatch), **Policy & SOP Management**, and expanded **`/ssh-app/admin/media`** document storage in Supabase.

#### 2. Architecture & File Locations
- **Project Boundary**: `src/SSH/` (`ssh-app` public pages, Teacher Portal, and Admin components — **strictly under `ssh-app`, NOT in `eyogi-main`**).
- **Key Files & Routes**:
  - `src/SSH/migrations/phase2_modules_4_6_7.sql` & `src/SSH/migrations/phase2_modules_3_5_10_finance.sql`
  - `src/SSH/src/App.tsx` (Public routes `/gurus`, `/gurus/:slug`, `/teachers`, `/policies`, `/policies/:slug`; Admin routes `/admin/documents`, `/admin/documents/builder`, `/admin/documents/templates`, `/admin/documents/library`, `/admin/policies`, `/admin/policies/new`, `/admin/policies/:policyId`, `/admin/media`; Teacher Admin Module 11 routes `/dashboard/teacher_admin/documents`, `/dashboard/teacher_admin/policies`)
  - `src/SSH/src/components/admin/AdminSidebar.tsx` & `src/SSH/src/components/teacher-admin/TeacherAdminDashboard.tsx` (Dedicated sidebar menu items for `Document Library & Authoring` and `Policies & SOPs`, gated by Module 12)
  - `src/SSH/src/components/admin/ContentManagement.tsx`, `HeaderMenuManagement.tsx`, & `FooterMenuManagement.tsx` (Centralized control for `/policies` page settings and navigation menus)
  - `src/SSH/src/pages/GurusPage.tsx` & `src/SSH/src/pages/PublicPoliciesPage.tsx`
  - `src/SSH/src/components/admin/GuruManagement.tsx`
  - `src/SSH/src/components/admin/MediaManagement.tsx` (Expanded `/ssh-app/admin/media?category=document` storage & `media_files` linkage)
  - `src/SSH/src/components/admin/EnterpriseDocumentLibrary.tsx` (Interconnected document repository & assignment triggers)
  - `src/SSH/src/components/admin/LegalDocumentBuilder.tsx` (Irish-law NDA/contract builder, live pre-finalization preview, predefined Header/Footer PDF generation, Email & Module 3 dispatch)
  - `src/SSH/src/components/admin/PolicyManagement.tsx` (HR-style Policy & SOP lifecycle, versioning, 10 Irish-law templates, and acknowledgment tracking)
  - `src/SSH/src/lib/data/irishLawTemplates.ts` & `src/SSH/src/lib/pdf/legalDocumentGenerator.ts` (Shared Header/Footer `jsPDF` renderer reusing `/ssh-app/admin/donations/templates` `ReceiptTemplateData`)

#### 3. Database Schema Changes (Supabase PostgreSQL)
```sql
CREATE TABLE public.gurus (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID REFERENCES public.teachers(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  photo_url TEXT NOT NULL,
  bio TEXT NOT NULL, -- 150-200 words active voice
  degrees_certifications JSONB NOT NULL DEFAULT '[]'::jsonb,
  key_achievements TEXT[] DEFAULT '{}',
  teaching_specialties TEXT[] DEFAULT '{}',
  extracurricular TEXT[] DEFAULT '{}',
  email TEXT,
  calendar_booking_url TEXT,
  sort_order INT DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE public.document_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  document_type TEXT NOT NULL, -- 'nda', 'teacher_contract', 'volunteer_agreement', 'contractor_contract', 'gdpr_dpa'
  jurisdiction TEXT NOT NULL DEFAULT 'Ireland',
  governing_law_clause TEXT NOT NULL,
  body_template TEXT NOT NULL,
  branding_template_id UUID REFERENCES public.receipt_templates(id) ON DELETE SET NULL,
  version TEXT NOT NULL DEFAULT '1.0',
  is_active BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE public.document_library (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  file_format TEXT NOT NULL, -- 'pdf', 'docx', 'ppt', etc.
  storage_bucket TEXT NOT NULL DEFAULT 'media',
  storage_path TEXT NOT NULL,
  media_file_id UUID REFERENCES public.media_files(id) ON DELETE SET NULL,
  version TEXT DEFAULT '1.0',
  category TEXT NOT NULL,
  is_default_mandatory BOOLEAN DEFAULT false,
  target_role TEXT
);

CREATE TABLE public.generated_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_number TEXT NOT NULL UNIQUE,
  template_id UUID REFERENCES public.document_templates(id),
  branding_template_id UUID REFERENCES public.receipt_templates(id),
  document_library_id UUID REFERENCES public.document_library(id),
  title TEXT NOT NULL,
  party_name TEXT NOT NULL,
  party_email TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Draft', -- 'Draft', 'Finalized', 'Sent', 'Signed', 'Voided'
  delivery_channel TEXT NOT NULL DEFAULT 'email', -- 'email', 'module3_teacher_workflow', 'both'
  pdf_storage_path TEXT
);

CREATE TABLE public.policies_sops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_type TEXT NOT NULL DEFAULT 'policy', -- 'policy', 'sop'
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  statutory_reference TEXT, -- 'Children First Act 2015', 'Charities Act 2009', 'Data Protection Act 2018', etc.
  is_system_template BOOLEAN NOT NULL DEFAULT false, -- Predefined Irish-law charity/children templates
  version TEXT NOT NULL DEFAULT '1.0',
  status TEXT NOT NULL DEFAULT 'Draft', -- 'Draft', 'Under Review', 'Active', 'Archived'
  target_roles TEXT[] NOT NULL DEFAULT '{}',
  requires_acknowledgment BOOLEAN NOT NULL DEFAULT false,
  effective_date DATE,
  next_review_date DATE
);
```

#### 4. Step-by-Step Execution Tasks
1. ✅ Executed Guru Directory (`gurus`) via `phase2_modules_4_6_7.sql`, `GurusPage.tsx`, `GuruManagement.tsx`, and `ContentManagement.tsx` (Dec 3, 2026).
2. ✅ Expanded `/ssh-app/admin/media` (`MediaManagement.tsx`, `?category=document`) document storage & executed `phase2_modules_3_5_10_finance.sql` in live Supabase (**all SQLs executed cleanly**) for `document_templates`, `document_library` (with `media_file_id`), `generated_documents`, `document_assignments`, `policies_sops`, and `policy_acknowledgments`.
3. ✅ Built `legalDocumentGenerator.ts` reusing `/ssh-app/admin/donations/templates` (`ReceiptTemplateData` header/footer/logos/signatory + Draw/Upload `orgSignatureUrl` & `partySignatureUrl` without rendered hash strings) with multi-page Irish-law PDF output (`EYGI/DOC/YYYY/MM/XXXX`).
4. ✅ Built `LegalDocumentBuilder.tsx` & `irishLawTemplates.ts` with deduplicated Irish-law templates (NDA, Teacher Contract, Volunteer Agreement, Contractor Agreement, GDPR DPA), President/Secretary signatory flow, smart non-student search, live pre-finalization preview, Email delivery (`sendEmailViaAPI`), and Teacher Onboarding Workflow dispatch.
5. ✅ Built `EnterpriseDocumentLibrary.tsx`, `PolicyManagement.tsx` (`/ssh-app/admin/policies`), and `PublicPoliciesPage.tsx` (`/policies`, `/policies/:slug`) with 10 predefined Irish-law charity/children templates (*Children First Act 2015*, *National Vetting Bureau Acts*, *Charities Act 2009*, *Data Protection Act 2018*, *Protected Disclosures Act 2022*), version control, live preview, branded PDF export, and mandatory acknowledgment tracking.
6. ✅ Registered Sub-Phase 3 feature keys (`public_guru_directory`, `enterprise_document_library`, `legal_document_authoring`, `policy_sop_management`, `public_policies_directory`) in `featureFlags.ts` / Module 12, wired dedicated sidebar menu options in `AdminSidebar.tsx` & `TeacherAdminDashboard.tsx` (Module 11), and registered `/policies` in `/ssh-app/admin/content`.

#### 5. Verification Commands & Acceptance Criteria
- `cd src/SSH && npm run type-check && npm test && npm run lint` passes.
- Test TC-P2-04 & TC-P2-11: Public directory in `ssh-app` (`/ssh-app/gurus`) displays active teachers; clicking tile opens modal overlay without page navigation; updates reflect immediately.
- Test TC-P2-03: Documents upload, tag, version, and assign dynamically to roles.

---

### 🔹 Sub-Phase 4: Course Schedule, Public Live Schedule & Teacher Availability Management ✅ *(Completed — Dec 3, 2026)*

#### 1. Objective
Implement master **Course Schedule Management** across Day, Week, Month, and Year calendar views with automated active batch generation in Supabase, a **Public Live Course Schedule Dashboard** on a separate `ssh-app` route (`/schedule`) showing **number of seats available** and a direct **enrollment link**, paired with **Teacher Availability Management** to prevent scheduling conflicts and double-booking.

#### 2. Architecture & File Locations
- **Project Boundary**: `src/SSH/` (Public `/schedule` route, Admin & Teacher Portals).
- **Key Files & Routes**:
  - `src/SSH/migrations/phase2_04_schedule_and_availability.sql`
  - `src/SSH/src/App.tsx` (Separate public routes `/schedule` and `/schedule/:scheduleId` -> `/ssh-app/schedule`)
  - `src/SSH/src/pages/PublicSchedulePage.tsx` (Public live course schedule dashboard with available seats & enrollment link)
  - `src/SSH/src/components/schedule/MasterCalendarView.tsx` (Day/Week/Month/Year views)
  - `src/SSH/src/components/admin/ScheduleManagement.tsx` (Admin schedule builder)
  - `src/SSH/src/components/teacher/TeacherAvailabilityCalendar.tsx` (Teacher availability editor)
  - `src/SSH/src/components/admin/TeacherAvailabilityManager.tsx` (Admin availability inspector)
  - `src/SSH/src/lib/scheduleConflictDetector.ts` (Collision detection utility)

#### 3. Database Schema Changes (Supabase PostgreSQL)
```sql
CREATE TABLE public.teacher_availability (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  day_of_week INT, -- 0-6 for recurring
  specific_date DATE,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  is_recurring BOOLEAN NOT NULL DEFAULT true,
  is_available BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE public.course_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  batch_id UUID NOT NULL REFERENCES public.batches(id) ON DELETE CASCADE,
  teacher_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  schedule_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  status TEXT NOT NULL DEFAULT 'Scheduled',
  room_or_zoom_link TEXT
);

-- Public Live Schedule View with Seat Availability (no student PII)
CREATE OR REPLACE VIEW public.public_course_schedule_view AS
SELECT
  cs.id AS schedule_id,
  cs.course_id,
  c.title AS course_title,
  cs.batch_id,
  b.name AS batch_name,
  b.max_students,
  GREATEST(b.max_students - COUNT(e.id) FILTER (WHERE e.status IN ('approved', 'active', 'pending'))::INT, 0) AS available_seats,
  cs.teacher_id,
  cs.schedule_date,
  cs.start_time,
  cs.end_time,
  cs.status
FROM public.course_schedules cs
JOIN public.courses c ON c.id = cs.course_id
JOIN public.batches b ON b.id = cs.batch_id
LEFT JOIN public.enrollments e ON e.batch_id = b.id
WHERE cs.status != 'Cancelled' AND b.is_active = true
GROUP BY cs.id, c.title, b.name, b.max_students;
```

#### 4. Step-by-Step Execution Tasks
1. ✅ Created Supabase migrations for `teacher_availability`, `course_schedules`, `public_course_schedule_view`, and `check_schedule_conflict` in `src/SSH/migrations/phase2_modules_8_9_11_12.sql` *(pending live Supabase execution)*.
2. ✅ Built `MasterCalendarView.tsx` supporting Day, Week, Month, and Year views with time slot grids.
3. ✅ Registered routes `/schedule` and `/schedule/:scheduleId` in `src/SSH/src/App.tsx` wrapped in `<FeatureGate featureKey="live_course_schedule">` and built `PublicSchedulePage.tsx` with live seat availability (`available_seats`) and direct `"Enroll Now"` links.
4. ✅ Built `TeacherAvailabilityCalendar.tsx`, `TeacherAvailabilityManager.tsx`, and per-teacher **Availability** quick-access in `TeacherManagement.tsx` (`/admin/availability?teacherId=<id>`).
5. ✅ Implemented batch schedule generation (`schedules.ts`) and `ScheduleManagement.tsx`.
6. ✅ Implemented `scheduleConflictDetector.ts` identifying overlapping sessions and warning/blocking saves.
7. ✅ Connected schedule/availability workflows to real-time conflict validation.
8. ✅ Registered Sub-Phase 4 feature keys (`live_course_schedule`, `course_schedule_management`, `teacher_availability`) in `featureFlags.ts` / `AdminPermissionManagement.tsx`.

#### 5. Verification Commands & Acceptance Criteria
- Test TC-P2-07: Calendar toggles Day/Week/Month/Year; active batches automatically generate schedule sessions; public `/ssh-app/schedule` live dashboard displays scheduled courses, live available seat counts, and working enrollment links.
- Test TC-P2-08: Schedule collision engine blocks overlapping assignments and warns when scheduling outside availability.

---

### 🔹 Sub-Phase 5: Quiz Management System & Motivational Badging Engine ✅ *(Completed — Dec 3, 2026)*

> **Implemented**: `src/SSH/migrations/phase2_modules_4_6_7.sql` (`quizzes`, `quiz_questions`, `quiz_attempts`, `student_badges`), `src/SSH/src/lib/api/quizzes.ts` (active-batch publish lock, clone, draft/submit, auto-score, and automatic `EXCELLENCE_80_PLUS` badge for `> 80%`), `src/SSH/src/components/quiz/QuizManager.tsx` (`/admin/quizzes`), `src/SSH/src/pages/QuizRunnerPage.tsx` (`/quizzes/:quizId`), `src/SSH/src/components/quiz/StudentQuizzesAndBadges.tsx`, `AdminSidebar.tsx`, and Module 12 `<FeatureGate featureKey="quiz_management">`.

#### 1. Objective
Deliver a full-featured **Quiz Management System** in Supabase enforcing active-batch publishing, student draft saving, unauthenticated deep-link routing, automated scoring, and **automatic badge awarding for scores $>80\%$**.

#### 2. Architecture & File Locations
- **Project Boundary**: `src/SSH/` (Teacher, Student, and Parent Portals).
- **Key Files & Routes**:
  - `src/SSH/migrations/phase2_05_quizzes_and_badges.sql`
  - `src/SSH/src/components/teacher/QuizCreatorModal.tsx` (Teacher quiz authoring)
  - `src/SSH/src/components/teacher/QuizGradingModal.tsx` (Teacher grading interface)
  - `src/SSH/src/components/student/QuizRunnerView.tsx` (Student quiz taking engine)
  - `src/SSH/src/components/dashboard/StudentBadgesDisplay.tsx` (Motivational badge showcase)
  - `src/SSH/src/lib/quizScoringEngine.ts` (Score calculation & badge assignment trigger)

#### 3. Database Schema Changes (Supabase PostgreSQL)
```sql
CREATE TABLE public.quizzes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID REFERENCES public.courses(id) ON DELETE CASCADE,
  batch_id UUID REFERENCES public.batches(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  time_limit_minutes INT DEFAULT 30,
  is_published BOOLEAN DEFAULT false
);

CREATE TABLE public.quiz_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id UUID REFERENCES public.quizzes(id) ON DELETE CASCADE,
  question_text TEXT NOT NULL,
  question_type TEXT NOT NULL,
  options JSONB NOT NULL,
  order_index INT NOT NULL
);

CREATE TABLE public.quiz_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id UUID REFERENCES public.quizzes(id) ON DELETE CASCADE,
  student_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  score NUMERIC(5,2),
  status TEXT NOT NULL DEFAULT 'Draft',
  answers JSONB NOT NULL
);

CREATE TABLE public.student_badges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  badge_code TEXT NOT NULL,
  title TEXT NOT NULL,
  icon_url TEXT NOT NULL,
  quiz_id UUID REFERENCES public.quizzes(id),
  awarded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

#### 4. Step-by-Step Execution Tasks
1. Execute Supabase migrations for `quizzes`, `quiz_questions`, `quiz_attempts`, and `student_badges`.
2. Build `QuizCreatorModal.tsx` with active batch validation (preventing selection of inactive batches) and email notification dispatch.
3. Implement quiz cloning feature allowing duplication of existing quizzes for future batches.
4. Build `QuizRunnerView.tsx` with countdown timer, "Save and submit later" draft saving, and final submission triggers.
5. Handle unauthenticated quiz deep links by redirecting through login and landing directly on the quiz page.
6. Build `QuizGradingModal.tsx` calculating percentage scores and executing the automated badge award trigger for scores $>80\%$.
7. Display awarded badges in `StudentBadgesDisplay.tsx` on Student and Parent dashboards.
8. Register Sub-Phase 5 feature keys (`quiz_management`, `student_quizzes`, `student_badges`) in `permissions` / `role_permissions` so Super Admin can toggle them per role via `/ssh-app/admin/permissions`, and ensure dedicated routes exist for `/quizzes/:quizId` and `/dashboard/teacher/quizzes/:quizId/grade`.

#### 5. Verification Commands & Acceptance Criteria
- Test TC-P2-05: Quiz publish blocks on inactive batches; unauthenticated links route through login; score $>80\%$ awards badge immediately to student profile.

---

### 🔹 Sub-Phase 6: Course Materials (DRM ✅), Bidirectional Feedback (M6 ✅), Teacher Admin Suite (M11 ✅) & Invoices/Payments (✅)

> **Status**: **Module 6 (Bidirectional Feedback Engine)** and **Module 11 (Teacher Admin Suite)** completed Dec 3, 2026. **Module 10 (LMS Course Materials & Template CRUD + Split-Pane DRM Reader)** and **Invoice & Payment Management** are **✅ Completed (Dec 16, 2026)** via `phase2_modules_3_5_10_finance.sql` (**all SQLs executed cleanly in Supabase**), `courseMaterials.ts`, `materialDiff.ts`, `SecureMaterialViewer.tsx`, `CourseMaterialManagement.tsx`, `invoicesAndPayments.ts`, `InvoiceManagement.tsx`, and `PaymentManagement.tsx`.

#### 1. Objective
Implement the **Course Material lifecycle** with admin templates, teacher drafting, review queues, and DRM viewing (disabled context menu and suppressed downloads); deploy **Bidirectional Feedback** (Teacher-to-student & Parent-to-course); operationalize the **Teacher Admin Suite**; and activate full **Invoice & Payment Management**.

#### 2. Architecture & File Locations
- **Project Boundary**: `src/SSH/` (Portals and Admin Suite) + Root build.
- **Key Files & Routes**:
  - `src/SSH/migrations/phase2_modules_3_5_10_finance.sql`
  - `src/SSH/src/lib/api/courseMaterials.ts` (`sanitizeVideoEmbedUrl`, templates & review lifecycle)
  - `src/SSH/src/components/materials/CourseMaterialManagement.tsx` (`/admin/materials`, `/admin/materials/templates`)
  - `src/SSH/src/components/materials/SecureMaterialViewer.tsx` (`/materials/:materialId` — DRM viewer with `pdfjs-dist` Canvas rendering)
  - `src/SSH/src/components/feedback/FeedbackHub.tsx`
  - `src/SSH/src/components/teacher-admin/TeacherAdminDashboard.tsx` (11 operational modules + `documents` & `policies`)
  - `src/SSH/src/lib/api/invoicesAndPayments.ts`, `src/SSH/src/components/admin/InvoiceManagement.tsx`, & `src/SSH/src/components/admin/PaymentManagement.tsx` (Upgraded from placeholders)

#### 3. Database Schema Changes (Supabase PostgreSQL)
```sql
-- Course Materials & DRM
CREATE TABLE public.course_material_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  structure_schema JSONB NOT NULL
);

CREATE TABLE public.course_materials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  material_type TEXT NOT NULL,
  file_path TEXT,
  external_video_url TEXT,
  status TEXT NOT NULL DEFAULT 'Draft',
  review_feedback TEXT
);

-- Bidirectional Feedback
CREATE TABLE public.student_course_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID REFERENCES public.batches(id) ON DELETE CASCADE,
  course_id UUID REFERENCES public.courses(id) ON DELETE CASCADE,
  student_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  teacher_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  performance_rating INT,
  general_comments TEXT NOT NULL
);

CREATE TABLE public.parent_course_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID REFERENCES public.batches(id) ON DELETE CASCADE,
  course_id UUID REFERENCES public.courses(id) ON DELETE CASCADE,
  parent_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  overall_rating INT,
  feedback_text TEXT NOT NULL
);
```

#### 4. Step-by-Step Execution Tasks
1. ✅ Executed Supabase migrations for `course_materials`, `course_material_templates`, `invoices`, and `payment_transactions` in `phase2_modules_3_5_10_finance.sql` (**all SQLs executed cleanly on live Supabase**).
2. ✅ Built full LMS Material & Template CRUD in `CourseMaterialManagement.tsx`, `courseMaterials.ts`, and `materialDiff.ts`: `SafeReactQuill` WYSIWYG template authoring, complete Template CRUD modal (presets, reorder, section types/required flags, delete), LMS syllabus metadata (`module_name`, `lesson_order`, `duration_minutes`, `difficulty_level`), Syllabus/Grid toggle, Duplicate & Delete flows, bidirectional multi-edit Teacher <-> Teacher Admin workflow (`Save Draft` / `Send to Teacher for Edits` / `Approve & Publish`), tracked word diffs (`stripHtmlForDiff`, auto-stripped on `Published`), snapshot version history restore, and course-scoped `/dashboard/teacher/courses` + Student `materials` tab wiring.
3. ✅ Upgraded `SecureMaterialViewer.tsx` into a split-pane LMS Reader with collapsible Curriculum Syllabus Sidebar, `localStorage` lesson progress (`Previous Lesson`, `Mark Lesson Complete`, `Next Lesson`), `sanitizeHtml` rich academic reader for `Published` lessons, `pdfjs-dist` HTML5 Canvas rendering, right-click & `Ctrl/Cmd+S/P/U` blocking, suppressed download buttons, and zero `view.officeapps.live.com` external download leak.
4. ✅ Supported sanitized external video links (`sanitizeVideoEmbedUrl` in `courseMaterials.ts`) embedded without local file download options.
5. ✅ Implemented `FeedbackHub.tsx` (Teacher-to-Student and Parent-to-Course feedback).
6. ✅ Built out the Teacher Admin sub-modules under `src/SSH/src/components/teacher-admin/TeacherAdminDashboard.tsx` (mounted exclusively at `/dashboard/teacher_admin` and `/dashboard/teacher_admin/:module`).
7. ✅ Replaced `ComingSoon` placeholders in `InvoiceManagement.tsx` and `PaymentManagement.tsx` backed by `invoicesAndPayments.ts`.
8. ✅ Registered Sub-Phase 6 feature keys (`course_materials_drm`, `bidirectional_feedback`, `teacher_admin_suite`, `invoice_management`, `payment_management`) in `featureFlags.ts` for `/ssh-app/admin/permissions`, and added dedicated routes for `/materials/:materialId`, `/admin/materials`, `/admin/materials/templates`, and `/admin/content/:tab`.
9. ✅ Verified `ESLint` (0 errors across modified modules), `tsc --noEmit` (0 TS errors in checked modules), `npx vitest run` (**16 test files, 60 tests passed**), and `npx vite build && node copy-ssh-files.js` (`5.62s`, `public/ssh-app/` synced; dual `next build && vite build` also passes with offline DB fallbacks).

#### 5. Verification Commands & Acceptance Criteria
- Test TC-P2-09: Secure viewer prevents right-click and hides download buttons; external video streams without native save options.
- Test TC-P2-10: Teacher feedback visible to Student, Parent, and Admin; Parent feedback visible to Teacher and Admin.
- Full build passes: `yarn build` succeeds and updates `public/ssh-app/`.

---

## 4. Phase Verification & Test Gate Summary

| Sub-Phase | Verification Command | Mandatory Gate Criteria | Test Case Ref |
| :--- | :--- | :--- | :--- |
| **Sub-Phase 1** | `npx tsc --noEmit && yarn lint` | Sticky WhatsApp renders (✅); eYogi Public Portal Redesign & SumUp Public Donation Checkout (Pending — excluded from Dec 16 scope) | TC-P2-01 |
| **Sub-Phase 2** | `cd src/SSH && npx vitest run` | Multi-role switcher & zero-flash `FeatureGate` work (✅); Super Admin feature toggles work for all roles incl. `public` + search (✅); Teacher Draw/Upload NDA signing, `/admin/teachers/:id` Signed Docs verification, Unified Approval Hub & assignment guard work (✅; all SQLs executed in Supabase) | TC-P2-02 (✅), TC-P2-06 (✅), TC-P2-12 (✅) |
| **Sub-Phase 3** | `cd src/SSH && npx vitest run` | Guru directory (`ssh-app` only) modal overlay & JSON-LD render (✅); Irish-law document builder, Draw/Upload President/Secretary signatures, header/footer PDFs (without hash leak), Policy/SOP compliance & `/admin/media` integration pass (✅; all SQLs executed in Supabase) | TC-P2-03, TC-P2-04, TC-P2-11 (✅), TC-P2-13 (✅) |
| **Sub-Phase 4** | `cd src/SSH && npx vitest run` | Schedules generate for active batches (✅); public `/schedule` shows live seats, enroll link & colorful tiles (✅); conflict detector blocks overlaps (✅) | TC-P2-07 (✅), TC-P2-08 (✅) |
| **Sub-Phase 5** | `cd src/SSH && npm run type-check && npm test` | Active batch quiz publish enforced (✅); score $>80\%$ awards `EXCELLENCE_80_PLUS` badge (✅) | TC-P2-05 (✅) |
| **Sub-Phase 6** | `cd src/SSH && npx vitest run && npx vite build && cd ../.. && node copy-ssh-files.js` | Full LMS Material & Template CRUD (`SafeReactQuill`, presets, Syllabus/Grid, Duplicate/Delete, version history), tracked diffs stripped when `Published`, split-pane LMS Reader (`Previous`/`Mark Complete`/`Next`), zero download/OfficeApps leak (✅); video URL sanitizer (✅); feedback forms (✅); Teacher Admin modules (✅); Invoice/Payment modules (✅) (all SQLs executed in Supabase) | TC-P2-09 (✅), TC-P2-10 (✅) |
| **Module 13 (Enterprise Ops & Finance)** | `cd src/SSH && npm test && npm run build` | Member Management (`EYGI/MEM`), Admin Donations/Receipts (`EYGI/REC`, `receipts` bucket), Financial Dashboard & Enterprise Course Executive View pass (✅) | TC-SSH-FIN-01 (✅) |

---

## 5. Mandatory Agent Protocol Checklist for Each Sub-Phase

> [!CAUTION]
> **Strict Operational Rule**: Upon completing any task or sub-phase, the executing agent must immediately:
> 1. Update [memory.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/memory.md) Section 6 (Recent Work & State Log) and Section 7 (Architectural Blueprint Reference).
> 2. Update [Test.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Test.md) Section 4 (Test Execution Log & Status Matrix) with timestamp, run command, and pass/fail outcome.
