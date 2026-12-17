# 🏗️ System Architecture & Technical Design Document: Phase 2 Revamp (Unified Supabase Architecture)
> **Project**: eYogi Platform & SSH Gurukul University Ecosystem  
> **Document**: Technical Design Document (TDD)  
> **Version**: 2.1 (Unified Supabase & Custom CMS Architecture)  
> **Author**: Antigravity Technical Architecture Team  
> **Date**: October 20, 2026  
> **Status**: Approved for Development  

---

## 1. System Topology & Unified Supabase Architecture

In Phase 2, the ecosystem is streamlined to use a **single, unified backend**:
- **Elimination of Neon PostgreSQL & PayloadCMS**: PayloadCMS and Neon PostgreSQL are completely decommissioned.
- **Unified Backend**: **Supabase (PostgreSQL, Auth, RLS, Storage, Realtime)** serves as the single source of truth for the entire ecosystem.
- **Unified Custom CMS**: All content management (website pages, dynamic menus, media, blogs, FAQs, donations, and memberships) is consolidated into the **Custom CMS** housed within the **SSH-App Admin Portal** (`/admin/*`).
- **Public Website (`eyogi` at Root)**: Next.js 15.1.9 App Router functions as a fast, high-performance public rendering layer querying Supabase via `@supabase/supabase-js` with server-side caching (ISR) and server components.

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                   CLIENT BROWSERS                                      │
└───────────────────────────┬────────────────────────────────────────┬───────────────────┘
                            │ (Route: /)                             │ (Route: /ssh-app/*)
                            ▼                                        ▼
┌─────────────────────────────────────────────────────────┐  ┌───────────────────────────┐
│              PROJECT 1: eyogi (Next.js 15)              │  │  PROJECT 2: ssh (Vite 7)  │
│ • Next.js 15.1.9 App Router + React 19                  │  │ • Vite 7.2.2 + React 18   │
│ • Reads content from Supabase (Server Components + ISR) │  │ • Unified Custom CMS & LMS│
│ • WhatsApp Floating Action Button (No /contact)         │  │ • Multi-Role Switcher     │
│ • SumUp / Stripe Donation API & Webhook Handler         │  │ • Schedule & Availability │
└───────────────────────────┬─────────────────────────────┘  └─────────────┬─────────────┘
                            │                                              │
                            │             ┌──────────────────┐             │
                            └────────────►│  SumUp / Stripe  │◄────────────┘
                                          │ • Hosted Checkout│
                                          │ • Card/Apple Pay │
                                          └────────┬─────────┘
                                                   │ Webhooks
                                                   ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                             UNIFIED SUPABASE BACKEND                                   │
│ • PostgreSQL Database with Row-Level Security (RLS)                                    │
│ • Supabase Auth (Single Sign-On for all roles)                                         │
│ • Storage Buckets: 'public-media', 'documents', 'onboarding-secure-docs'               │
│ • Supabase Realtime Subscriptions                                                      │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ Schemas & Data Tables:                                                                 │
│ 1. Website & CMS: page_settings, dynamic_menus, blog_posts, faqs, media_library        │
│ 2. Financials: donation_records, invoices, sumup_transactions                          │
│ 3. Identity: profiles, user_roles, parent_children, document_signatures                │
│ 4. Academics: courses, batches, course_schedules, teacher_availability, attendance     │
│ 5. Learning: quizzes, quiz_questions, quiz_attempts, student_badges, course_materials  │
│ 6. Governance: document_library, document_assignments, student_feedback, parent_feedback │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Public Portal Architecture & WhatsApp Action Component

### 2.1 Deprecation of Contact Us Page
- The standalone `/contact` route in Next.js is decommissioned.
- Navigation menus (managed via `dynamic_menus` in Supabase) remove `/contact`.

### 2.2 WhatsApp Floating Action Button
Implemented in `src/components/layout/WhatsAppStickyButton.tsx`:
- Positioned fixed: `bottom-6 right-6 z-50`.
- Includes pulse animation ring, official WhatsApp brand color (`#25D366`), accessible ARIA label, and tooltip on hover.
- Pre-filled query URL:
  ```typescript
  const whatsappUrl = `https://wa.me/${process.env.NEXT_PUBLIC_WHATSAPP_NUMBER}?text=${encodeURIComponent(
    'Namaste! I would like to inquire about eYogi Gurukul courses and activities.'
  )}`
  ```

### 2.3 Next.js Supabase Data Client
Public pages query Supabase directly via server components with Incremental Static Regeneration (ISR):
```typescript
import { createClient } from '@supabase/supabase-js'

// Server-only: the Secret key is privileged and bypasses RLS.
export const supabaseServer = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY!
)

// Example: Fetching homepage CMS settings from Supabase
export async function getHomePageSettings() {
  const { data, error } = await supabaseServer
    .from('page_settings')
    .select('*')
    .eq('page_slug', 'home')
    .single()
  return data
}
```

---

## 3. Automated Donation Engine & Tax Receipt Pipeline

### 3.1 Data Flow Sequence

```mermaid
sequenceDiagram
    autonumber
    actor Donor as Donor / User
    participant Frontend as eYogi Donation Form
    participant NextAPI as Next.js API (/api/donations/checkout)
    participant Gateway as SumUp / Stripe Checkout
    participant SupabaseDB as Supabase Database (donation_records)
    participant PDFWorker as PDF Generation (pdf-lib)
    participant EmailService as Microsoft Graph / SMTP

    Donor->>Frontend: Selects Amount ($25, $50, $100 or Custom)
    Donor->>Frontend: Inputs First Name, Last Name, Email, Phone
    Frontend->>NextAPI: POST /api/donations/checkout (validates fields)
    NextAPI->>Gateway: Create Checkout Session (amount, currency, customer info)
    Gateway-->>NextAPI: Returns checkout_id & checkout_url
    NextAPI->>SupabaseDB: Insert record (status='PENDING')
    NextAPI-->>Frontend: Redirect to hosted checkout / mount card widget
    Donor->>Gateway: Completes Card / Apple Pay Payment
    Gateway->>NextAPI: POST /api/donations/sumup-webhook (EVENT: CHECKOUT_COMPLETED)
    Note over NextAPI: Verify HMAC signature with secret key
    NextAPI->>SupabaseDB: Update record status='PAID', record transaction_id
    NextAPI->>PDFWorker: Generate Tax Receipt PDF (receipt_no, donor_name, amount, date)
    PDFWorker-->>NextAPI: Returns binary PDF buffer
    NextAPI->>EmailService: Send Welcome & Gratitude Email with PDF attachment
    EmailService-->>Donor: Email received in donor inbox within 60s
```

### 3.2 Supabase Schema: `donation_records`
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
  frequency TEXT NOT NULL DEFAULT 'one-time', -- 'one-time', 'monthly', 'annual'
  cause TEXT DEFAULT 'General Fund',
  status TEXT NOT NULL DEFAULT 'PENDING', -- 'PENDING', 'PAID', 'FAILED', 'REFUNDED'
  gateway_provider TEXT NOT NULL DEFAULT 'sumup', -- 'sumup', 'stripe'
  gateway_transaction_id TEXT,
  gift_aid_eligible BOOLEAN DEFAULT false,
  receipt_pdf_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX idx_donations_email ON public.donation_records(donor_email);
CREATE INDEX idx_donations_status ON public.donation_records(status);
```

---

## 4. Teacher Automated Onboarding & Mandatory NDA Workflow

### 4.1 Supabase Schema: Teacher Onboarding & Document Signing

```sql
-- 1. Teacher Onboarding Stage Enum
CREATE TYPE teacher_onboarding_stage AS ENUM (
  'registered',
  'nda_pending',
  'nda_signed',
  'admin_review',
  'approved',
  'rejected'
);

-- 2. Teacher Table Extensions
ALTER TABLE public.teachers
  ADD COLUMN IF NOT EXISTS onboarding_stage teacher_onboarding_stage NOT NULL DEFAULT 'nda_pending',
  ADD COLUMN IF NOT EXISTS is_approved BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS teacher_code TEXT UNIQUE;

-- 3. Electronic Signature Ledger
CREATE TABLE public.document_signatures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  document_id UUID NOT NULL REFERENCES public.document_library(id),
  legal_name TEXT NOT NULL,
  ip_address TEXT NOT NULL,
  user_agent TEXT NOT NULL,
  signed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  signature_hash TEXT NOT NULL,
  pdf_signed_url TEXT
);

-- 4. Constraint Trigger: Prevent Course/Batch Assignment for Unapproved Teachers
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
```

---

## 5. Public Guru / Teachers Directory & SEO Profile Architecture (`ssh-app` Only)

### 5.1 Public Architecture
- Hosted exclusively under **`ssh-app`** (`src/SSH/`), **not** in `eyogi-main` (root Next.js).
- Accessible in the `ssh-app` Header Menu: `/gurus` or `/teachers` (served at `/ssh-app/gurus` and `/ssh-app/teachers` via `src/SSH/src/App.tsx`), with page visibility and menu placement controlled from `/ssh-app/admin/content`.
- **Dedicated Modal Route**: Clicking a Guru tile opens `GuruDetailModal` and updates the URL to `/gurus/:slug` (and direct navigation to `/ssh-app/gurus/:slug` opens the directory with that Guru modal active) for direct access and troubleshooting.
- Fast Supabase query: `SELECT * FROM gurus WHERE is_active = true ORDER BY sort_order ASC`.
- Responsive tile grid rendering professional headshot, name, titles, and teaching specialty tags.
- Modal overlay loaded on click without page reload, containing tabbed navigation: *Overview, Credentials, Achievements, Involvement*.

### 5.2 JSON-LD Person Schema Generation
```typescript
export function generateGuruStructuredData(guru: GuruProfile) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: guru.fullName,
    jobTitle: guru.teachingSpecialties.join(', '),
    image: guru.photoUrl,
    description: guru.bio,
    alumniOf: guru.degreesCertifications.map(c => ({
      '@type': 'EducationalOrganization',
      name: c.institutionName,
    })),
    knowsAbout: guru.teachingSpecialties,
    email: guru.email,
  }
}
```

### 5.3 Admin CRUD & Guru Management (`GuruManagement.tsx`)
- Integrated into the SSH Admin Portal under Academics.
- Bulk CSV/JSON import and export of Guru records.
- Headshot image upload with client-side canvas crop & automated server-side resize ($800\times 800\text{px}$, WebP) stored in Supabase Storage.
- Role permissions: Business/Super Admin can Create, Edit, Reorder, Delete; Editors can Edit bio/content only.

---

## 6. Enterprise Document Library, Irish-Law Authoring & Policy/SOP Architecture

### 6.1 Unified Storage Expansion (`/ssh-app/admin/media` Integration)
- **Existing Document Storage**: `MediaManagement.tsx` (`/ssh-app/admin/media`), `media.ts`, and `storage-client.ts` already separate `file_category = 'document'` under the `documents/` prefix in Supabase `'media'` storage (`media_files` table).
- **Module 5 Expansion**:
  - Public/reference assets uploaded via `/ssh-app/admin/media` (`media/documents/`) link seamlessly into `document_library` via `media_file_id`.
  - Sensitive legal agreements, generated Irish-law contracts, signed NDAs, and internal SOP PDFs use a private Supabase bucket tier (`documents-secure` / `onboarding-secure-docs`) served strictly via short-lived signed URLs.

### 6.2 Shared PDF Header & Footer Branding (Reference: `/ssh-app/admin/donations/templates`)
- Reuses and extends the `receipt_templates` (`ReceiptTemplateData`) branding pattern from `ReceiptTemplateEditorModal.tsx` and `receiptGenerator.ts`:
  - Supports `layout` (`classic`, `modern`, `minimal`), `organization_name`, `organization_address`, `charity_number` (RCN), `header_title`, `header_subtitle`, `footer_text`, `logo_url`, `secondary_logo_url`, `signature_url`, `signature_name`, `signature_title`, `primary_color`, and `accent_color`.
  - Multi-page `jsPDF` document generator renders the predefined header on every page, sequential reference numbers (`EYGI/DOC/YYYY/MM/XXXX`), page numbers (`Page X of Y`), and the predefined legal footer.

### 6.3 Database Schema (Supabase)

```sql
-- 1. Irish-Law Legal Document Templates (NDA, Teacher Contract, Volunteer Agreement, GDPR DPA)
CREATE TABLE public.document_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  document_type TEXT NOT NULL, -- 'nda', 'teacher_contract', 'volunteer_agreement', 'contractor_contract', 'gdpr_dpa', 'appointment_letter'
  jurisdiction TEXT NOT NULL DEFAULT 'Ireland',
  governing_law_clause TEXT NOT NULL,
  body_template TEXT NOT NULL, -- HTML/Markdown with {{merge_fields}}
  merge_fields JSONB NOT NULL DEFAULT '[]'::jsonb,
  branding_template_id UUID REFERENCES public.receipt_templates(id) ON DELETE SET NULL,
  version TEXT NOT NULL DEFAULT '1.0',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Enterprise Document Library (Interconnected with media_files / /ssh-app/admin/media)
CREATE TABLE public.document_library (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  file_format TEXT NOT NULL, -- 'pdf', 'docx', 'ppt', 'pptx', 'png', 'jpg'
  storage_bucket TEXT NOT NULL DEFAULT 'media', -- 'media' or 'documents-secure'
  storage_path TEXT NOT NULL, -- Supabase Storage reference
  media_file_id UUID REFERENCES public.media_files(id) ON DELETE SET NULL,
  version TEXT NOT NULL DEFAULT '1.0',
  category TEXT NOT NULL, -- 'Legal/NDA', 'Contracts', 'Policies', 'SOPs', 'Safeguarding', 'Curriculum', 'Operations'
  tags TEXT[] DEFAULT '{}',
  is_default_mandatory BOOLEAN NOT NULL DEFAULT false,
  target_role TEXT, -- 'teacher', 'volunteer', 'member', 'student', 'parent', 'all'
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Admin-Generated Documents (Previewed, Finalized, Emailed or Dispatched to Module 3)
CREATE TABLE public.generated_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_number TEXT NOT NULL UNIQUE, -- 'EYGI/DOC/YYYY/MM/XXXX'
  template_id UUID REFERENCES public.document_templates(id) ON DELETE SET NULL,
  branding_template_id UUID REFERENCES public.receipt_templates(id) ON DELETE SET NULL,
  document_library_id UUID REFERENCES public.document_library(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  document_type TEXT NOT NULL,
  party_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  party_name TEXT NOT NULL,
  party_email TEXT NOT NULL,
  resolved_content TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Draft', -- 'Draft', 'Finalized', 'Sent', 'Signed', 'Voided'
  delivery_channel TEXT NOT NULL DEFAULT 'email', -- 'email', 'module3_teacher_workflow', 'both'
  pdf_storage_path TEXT,
  email_sent BOOLEAN NOT NULL DEFAULT false,
  email_sent_at TIMESTAMPTZ,
  finalized_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Dynamic Association of Documents to Entities & Module 3 Triggers
CREATE TABLE public.document_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES public.document_library(id) ON DELETE CASCADE,
  generated_document_id UUID REFERENCES public.generated_documents(id) ON DELETE SET NULL,
  entity_type TEXT NOT NULL, -- 'user', 'teacher', 'course', 'role'
  entity_id TEXT NOT NULL,
  workflow_trigger TEXT NOT NULL, -- 'on_signup', 'module3_onboarding', 'on_batch_assign', 'annual_compliance'
  requires_signature BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'pending', -- 'pending', 'signed', 'approved', 'rejected'
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. HR Policies & Standard Operating Procedures (SOPs) + Predefined Irish-Law Templates
CREATE TABLE public.policies_sops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_type TEXT NOT NULL DEFAULT 'policy', -- 'policy', 'sop'
  title TEXT NOT NULL,
  slug TEXT UNIQUE,
  category TEXT NOT NULL, -- 'Child Safeguarding & Vetting', 'Charity Governance', 'GDPR & Data Protection', 'HR & Teaching Staff', 'Finance & Fundraising', 'Health & Safety', 'Academic Operations'
  statutory_reference TEXT, -- e.g. 'Children First Act 2015', 'Charities Act 2009', 'Data Protection Act 2018', 'Protected Disclosures (Amendment) Act 2022'
  is_system_template BOOLEAN NOT NULL DEFAULT false, -- Predefined Irish-law charity/children/compliance templates
  version TEXT NOT NULL DEFAULT '1.0',
  status TEXT NOT NULL DEFAULT 'Draft', -- 'Draft', 'Under Review', 'Active', 'Archived'
  content TEXT NOT NULL,
  change_summary TEXT,
  target_roles TEXT[] NOT NULL DEFAULT '{}',
  requires_acknowledgment BOOLEAN NOT NULL DEFAULT false,
  effective_date DATE,
  next_review_date DATE,
  branding_template_id UUID REFERENCES public.receipt_templates(id) ON DELETE SET NULL,
  document_library_id UUID REFERENCES public.document_library(id) ON DELETE SET NULL,
  is_public BOOLEAN NOT NULL DEFAULT false,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.policy_acknowledgments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_id UUID NOT NULL REFERENCES public.policies_sops(id) ON DELETE CASCADE,
  policy_version TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  ip_address TEXT,
  acknowledged_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(policy_id, policy_version, user_id)
);
```

---

## 7. Bidirectional Feedback Engine

### 7.1 Database Schema (Supabase)

```sql
-- 1. Teacher-to-Student Feedback
CREATE TABLE public.student_course_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL REFERENCES public.batches(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  teacher_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  performance_rating INT CHECK (performance_rating BETWEEN 1 AND 5),
  strengths TEXT,
  areas_for_growth TEXT,
  general_comments TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- RLS: Visible to Business Admin, Assigned Teacher, Target Student, and Linked Parent
ALTER TABLE public.student_course_feedback ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Student and Parent view feedback" ON public.student_course_feedback
FOR SELECT USING (
  student_id = auth.uid() OR
  EXISTS (SELECT 1 FROM public.parent_children WHERE parent_id = auth.uid() AND child_id = student_course_feedback.student_id) OR
  teacher_id = auth.uid() OR
  EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role IN ('business_admin', 'super_admin'))
);

-- 2. Parent-to-Course Feedback
CREATE TABLE public.parent_course_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL REFERENCES public.batches(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  parent_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  overall_rating INT CHECK (overall_rating BETWEEN 1 AND 5),
  teacher_effectiveness INT CHECK (teacher_effectiveness BETWEEN 1 AND 5),
  curriculum_quality INT CHECK (curriculum_quality BETWEEN 1 AND 5),
  feedback_text TEXT NOT NULL,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- RLS: Visible to Assigned Teachers, Business Admin, Super Admin
ALTER TABLE public.parent_course_feedback ENABLE ROW LEVEL SECURITY;
```

---

## 8. Quiz Engine, Grading & Motivation Badge Architecture

### 8.1 Schema Extensions

```sql
-- Badges Schema
CREATE TABLE public.student_badges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  badge_code TEXT NOT NULL, -- 'EXCELLENCE_80_PLUS', 'VEDIC_SCHOLAR', 'PERFECT_SCORE'
  title TEXT NOT NULL,
  description TEXT,
  icon_url TEXT NOT NULL,
  quiz_id UUID REFERENCES public.quizzes(id),
  awarded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### 8.2 Badge Trigger Execution Logic
```typescript
export async function gradeAndScoreQuiz(attemptId: string, gradedAnswers: AnswerGrade[]) {
  const correctCount = gradedAnswers.filter(a => a.isCorrect).length
  const totalCount = gradedAnswers.length
  const percentage = Math.round((correctCount / totalCount) * 100)

  // 1. Commit graded attempt
  const { data: attempt, error } = await supabase
    .from('quiz_attempts')
    .update({
      score: percentage,
      passed: percentage >= 70,
      answers: gradedAnswers,
      status: 'Graded',
      graded_at: new Date().toISOString(),
    })
    .eq('id', attemptId)
    .select('student_id, quiz_id')
    .single()

  // 2. Automated Badge Assignment for Scores strictly > 80%
  if (percentage > 80) {
    await supabase.from('student_badges').insert({
      student_id: attempt.student_id,
      badge_code: 'EXCELLENCE_80_PLUS',
      title: 'High Achiever Badge',
      description: `Scored ${percentage}% in Quiz Assessment`,
      icon_url: '/badges/gold-scholar.svg',
      quiz_id: attempt.quiz_id,
    })
  }

  return { percentage }
}
```

---

## 9. Course Schedule & Teacher Availability Architecture

### 9.1 Database Schema (Supabase)

```sql
-- 1. Teacher Availability Slots
CREATE TABLE public.teacher_availability (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  day_of_week INT, -- 0 = Sunday, 1 = Monday ... 6 = Saturday (NULL if specific date)
  specific_date DATE,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  is_recurring BOOLEAN NOT NULL DEFAULT true,
  effective_start DATE NOT NULL DEFAULT CURRENT_DATE,
  effective_end DATE,
  is_available BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Master Course Schedules
CREATE TABLE public.course_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  batch_id UUID NOT NULL REFERENCES public.batches(id) ON DELETE CASCADE,
  teacher_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  schedule_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  duration_minutes INT GENERATED ALWAYS AS (EXTRACT(EPOCH FROM (end_time - start_time))/60) STORED,
  status TEXT NOT NULL DEFAULT 'Scheduled',
  room_or_zoom_link TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Conflict Detection Function
CREATE OR REPLACE FUNCTION public.check_schedule_conflict(
  p_teacher_id UUID,
  p_date DATE,
  p_start_time TIME,
  p_end_time TIME,
  p_exclude_id UUID DEFAULT NULL
)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.course_schedules
    WHERE teacher_id = p_teacher_id
      AND schedule_date = p_date
      AND status != 'Cancelled'
      AND (id != p_exclude_id OR p_exclude_id IS NULL)
      AND (
        (start_time <= p_start_time AND end_time > p_start_time) OR
        (start_time < p_end_time AND end_time >= p_end_time) OR
        (start_time >= p_start_time AND end_time <= p_end_time)
      )
  );
END;
$$ LANGUAGE plpgsql;

-- 4. Public Live Schedule View (Safe Seat Availability without Student PII)
CREATE OR REPLACE VIEW public.public_course_schedule_view AS
SELECT
  cs.id AS schedule_id,
  cs.course_id,
  c.title AS course_title,
  cs.batch_id,
  b.name AS batch_name,
  b.max_students,
  COUNT(e.id) FILTER (WHERE e.status IN ('approved', 'active', 'pending'))::INT AS enrolled_count,
  GREATEST(b.max_students - COUNT(e.id) FILTER (WHERE e.status IN ('approved', 'active', 'pending'))::INT, 0) AS available_seats,
  cs.teacher_id,
  cs.schedule_date,
  cs.start_time,
  cs.end_time,
  cs.duration_minutes,
  cs.status,
  cs.room_or_zoom_link
FROM public.course_schedules cs
JOIN public.courses c ON c.id = cs.course_id
JOIN public.batches b ON b.id = cs.batch_id
LEFT JOIN public.enrollments e ON e.batch_id = b.id
WHERE cs.status != 'Cancelled'
  AND b.is_active = true
GROUP BY cs.id, c.title, b.name, b.max_students;
```

### 9.2 Live Course Schedule Dashboard (`ssh-app` Route: `/schedule` — Public & All Roles via Module 12)
- **Separate Route**: Registered in `src/SSH/src/App.tsx` as `/schedule` and `/schedule/:scheduleId` (accessible at `/ssh-app/schedule`), linked in `ssh-app` navigation via `/ssh-app/admin/content`.
- **Module 12 Feature Gate**: Wrapped in `<FeatureGate featureKey="live_course_schedule">` so it is visible to **`public`** and **every authenticated role** (`student`, `parent`, `teacher`, `teacher_admin`, `business_admin`, `admin`) whenever Super Admin enables `live_course_schedule` for that role in `/ssh-app/admin/permissions`.
- **Component**: `src/SSH/src/pages/PublicSchedulePage.tsx` (read-only live dashboard; `public_course_schedule_view` grants `SELECT` to both `anon` and `authenticated` roles without exposing student PII).
- **Live Updates**: Queries `public_course_schedule_view` and subscribes to Supabase Realtime changes on `course_schedules` and `enrollments` so schedule slots and remaining seat counts update live without exposing individual student records.
- **Seat Availability Display**: Renders `available_seats` out of `max_students` per batch/session (e.g., `"5 of 20 seats available"` or `"Batch Full"` badge when `available_seats = 0`).
- **Direct Enrollment Link**: Each scheduled course/batch entry includes an **"Enroll Now"** link/button routing to `/courses/${course_id}?batch=${batch_id}` (within `ssh-app`), pre-selecting the batch in the enrollment flow (or prompting sign-in/registration if unauthenticated). Disabled/marked `"Batch Full"` when `available_seats <= 0`.

---

## 10. Course Material Creation & DRM Security Architecture

### 10.1 Template & Review Schemas

```sql
CREATE TABLE public.course_material_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  structure_schema JSONB NOT NULL,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.course_materials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  material_type TEXT NOT NULL, -- 'file_upload', 'external_video', 'template_authored'
  file_path TEXT, -- Supabase storage reference (null for external video)
  external_video_url TEXT, -- YouTube, OneDrive link
  content_data JSONB,
  status TEXT NOT NULL DEFAULT 'Draft',
  review_feedback TEXT,
  author_id UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### 10.2 DRM & Secure Consumption Controls
In `src/SSH/src/components/materials/SecureMaterialViewer.tsx`:
1. **Context Menu Prevention**:
   ```tsx
   <div onContextMenu={(e) => e.preventDefault()} className="select-none pointer-events-auto">
     <canvas ref={canvasRef} />
   </div>
   ```
2. **Download Prevention**:
   - Files are rendered directly to HTML5 Canvas via `pdfjs-dist`. Raw binary endpoints are never exposed to browser `<a>` tags.
   - For external videos (YouTube/OneDrive), players are embedded with `controlsList="nodownload"` and no download link options.

---

## 11. Custom CMS Consolidation in SSH Admin Portal (`/ssh-app/admin/content`)

With PayloadCMS and Neon decommissioned, the **Custom CMS** inside the SSH Admin Portal (`src/SSH/src/components/admin/ContentManagement.tsx` at `/ssh-app/admin/content`) is the single control plane for all website, institutional pages, and menu options via Supabase.

### 11.1 Mandatory CMS, Dedicated Sidebar Menus & Dedicated Routing Rules
1. **All New Pages & Menu Options Controlled via `/ssh-app/admin/content`**: Every new public/portal page (e.g., `/gurus`, `/teachers`, `/schedule`, `/policies`) and every header/footer/portal menu option must be registered in `ContentManagement.tsx` (`PageCMSEditor`, `HeaderMenuManagement`, `FooterMenuManagement`, `PortalMenuManagement`) and persisted in Supabase (`page_settings`, `pages`, `dynamic_menus`)—never hardcoded.
2. **Dedicated Sidebar Menu Options & Module 11/12 Bindings**: `AdminSidebar.tsx` and `TeacherAdminDashboard.tsx` (Module 11) expose separate dedicated sidebar entries for **Document Library & Authoring** (`/admin/documents` / `/dashboard/teacher_admin/documents`) and **Policies & SOPs** (`/admin/policies` / `/dashboard/teacher_admin/policies`), alongside **Media** (`/admin/media`), each gated by Module 12 (`/ssh-app/admin/permissions`: `enterprise_document_library`, `legal_document_authoring`, `policy_sop_management`, `public_policies_directory`).
3. **Dedicated Route per Page, Tab & Modal**: Every page, CMS editor tab, and modal/detail view must expose its own deterministic URL route in `src/SSH/src/App.tsx` for direct access, bookmarking, and troubleshooting:
   - Public pages & URL-synced modals: `/gurus`, `/gurus/:slug`, `/teachers`, `/schedule`, `/schedule/:scheduleId`, `/policies`, `/policies/:slug`, `/courses/:id`, `/quizzes/:quizId`, `/materials/:materialId`, `/onboarding/nda`
   - Admin CMS & module routes: `/admin/content`, `/admin/content/:tab` (`pages`, `home-cms`, `about-cms`, `header-menu`, `footer-menu`, `portal-menus`, `social-media`, `gurus`, `schedule`), `/admin/gurus`, `/admin/media`, `/admin/documents`, `/admin/documents/templates`, `/admin/documents/create`, `/admin/documents/:id/preview`, `/admin/policies`, `/admin/policies/templates`, `/admin/policies/:policyId/preview`, `/admin/donations`, `/admin/donations/templates`, `/admin/teacher-approvals`, `/admin/permissions`

| CMS Section in SSH Admin | Managed Supabase Table | Purpose on eYogi Main Website |
| :--- | :--- | :--- |
| **HomePageCMSEditor.tsx** | `page_settings` (`page_slug='home'`) | Hero banner, video backgrounds, featured courses, testimonials |
| **AboutPageCMSEditor.tsx** | `page_settings` (`page_slug='about'`) | Lineage tree, mission, board members, timeline |
| **HeaderMenuManagement.tsx** | `dynamic_menus` (`location='header'`) | Public header navigation links, badges, ordering |
| **FooterMenuManagement.tsx** | `dynamic_menus` (`location='footer'`) | Footer links, legal links, social links |
| **MediaManagement.tsx** | `media_library` + Supabase Storage | Central media library for images, PDFs, videos |
| **BlogCMSEditor.tsx** | `blog_posts` | Wisdom hub articles, categories, author profiles |
| **FAQCMSEditor.tsx** | `faqs` | Categorized questions and answers |
| **DonationsLedger.tsx** | `donation_records` | SumUp transactions, receipts, donor details, CSV export |
| **InvoiceManagement.tsx** | `invoices` | Automated invoice generation, payment tracking |
| **PaymentManagement.tsx** | `sumup_transactions` | SumUp gateway credentials, webhooks, transaction logs |

---

## 12. Super Admin Feature Toggle & Role Visibility Architecture (`/ssh-app/admin/permissions`)

### 12.1 Extending Existing Permissions Engine
The existing `/ssh-app/admin/permissions` module (`src/SSH/src/components/admin/AdminPermissionManagement.tsx`, `src/SSH/src/contexts/PermissionContext.tsx`, `src/SSH/src/lib/api/permissions.ts`) currently manages resource/action permissions and `menu_visible` flags for `admin`, `business_admin`, `teacher`, `student`, and `parent`. Phase 2 extends this engine into a **Super Admin Feature Toggle & Role Visibility Matrix** covering **all** Phase 1 and Phase 2 capabilities across every role, including **`public`** (unauthenticated visitors) and **`teacher_admin`**.

### 12.2 Database Schema Extensions (Supabase)

```sql
-- 1. Extend permissions table to act as the unified Feature & Permission Registry
ALTER TABLE public.permissions
  ADD COLUMN IF NOT EXISTS feature_key TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'general',
  ADD COLUMN IF NOT EXISTS is_feature_flag BOOLEAN NOT NULL DEFAULT true;

-- 2. Extend role_permissions to support feature ON/OFF toggles, menu visibility, and scheduled go-live
ALTER TABLE public.role_permissions
  ADD COLUMN IF NOT EXISTS is_enabled BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS menu_visible BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS visible_from TIMESTAMPTZ;

-- 3. RLS: Public/Anonymous read for 'public' role feature flags; write restricted to super_admin
CREATE POLICY "Public read public feature flags" ON public.role_permissions
  FOR SELECT USING (role = 'public');

CREATE POLICY "Super Admin manage role_permissions" ON public.role_permissions
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'super_admin'
    )
  );
```

### 12.3 Runtime Evaluation & `<FeatureGate>` Enforcement
- **Role Resolution**: Unauthenticated visitors resolve against `role = 'public'`; authenticated users resolve against their active role in `MultiRoleContext` (`student`, `parent`, `teacher`, `teacher_admin`, `business_admin`, `admin`, `super_admin`).
- **Evaluation Rule**: A feature `feature_key` is active for a role iff `is_enabled = true AND (visible_from IS NULL OR now() >= visible_from)`.
- **UI & Route Gating**:
  - `PermissionContext.tsx` exposes `isFeatureEnabled(featureKey)` and `isMenuVisible(featureKey)` with Supabase Realtime invalidation on `role_permissions` changes.
  - `<FeatureGate featureKey="...">` wraps routes and UI sections in `ssh-app` (and `eyogi-main` queries `role = 'public'` flags for public Next.js features such as Donations or WhatsApp button), hiding disabled navigation items and blocking direct route access.
  - `AdminPermissionManagement.tsx` (`/ssh-app/admin/permissions`) groups all features by category (`Public Portal`, `Academics & Schedule`, `Quizzes & Materials`, `Onboarding & Documents`, `Admin & Finance`) with role tabs including **Public** and **Teacher Admin**, ON/OFF switches, `menu_visible` toggles, and optional `visible_from` scheduling.

---

## 13. Sub-Phase Technical Mapping & Engineering Dependency Order

The implementation is mapped to [Phase 2 Implementation Plan.md](file:///Users/prashant/Documents/Application%20directory/eyogi-main/Phase%202%20Implementation%20Plan.md) across 6 sub-phases:

| Sub-Phase | Core Technical Scope | Database Targets (Supabase) | Key Component / Service Paths |
| :--- | :--- | :--- | :--- |
| **Sub-Phase 1** | WhatsApp button, SumUp donations, Custom CMS bridge | Supabase: `donation_records`, `page_settings` | `WhatsAppStickyButton.tsx`, `/api/donations/*`, `donationReceiptGenerator.ts` |
| **Sub-Phase 2** | Multi-Role identity engine, Teacher onboarding & NDA lock, Super Admin feature toggles (`public` + all roles) | Supabase: `user_roles`, `document_signatures`, `teachers` triggers, `permissions`, `role_permissions` | `MultiRoleContext.tsx`, `PermissionContext.tsx`, `AdminPermissionManagement.tsx`, `FeatureGate.tsx`, `EmbeddedNDAModal.tsx` |
| **Sub-Phase 3** | Public Guru directory (`ssh-app` only, not `eyogi-main`), SEO profiles, Interconnected Document Library (`/ssh-app/admin/media` storage expansion), Irish-law document authoring + preview + header/footer PDF, Policy & SOP Management | Supabase: `gurus`, `document_library`, `document_templates`, `generated_documents`, `document_assignments`, `policies_sops`, `policy_acknowledgments`, `media_files` | `GurusPage.tsx`, `GuruDetailModal.tsx`, `EnterpriseDocumentLibrary.tsx`, `LegalDocumentBuilder.tsx`, `PolicyManagement.tsx`, `MediaManagement.tsx` |
| **Sub-Phase 4** | Master schedule calendar, public `/schedule` live dashboard (seat count + enroll link), teacher availability, conflict engine | Supabase: `course_schedules`, `teacher_availability`, `public_course_schedule_view` | `PublicSchedulePage.tsx`, `MasterCalendarView.tsx`, `TeacherAvailabilityCalendar.tsx`, `scheduleConflictDetector.ts` |
| **Sub-Phase 5** | Quiz authoring, active batch lock, student runner, badges (>80%) | Supabase: `quizzes`, `quiz_questions`, `quiz_attempts`, `student_badges` | `QuizCreatorModal.tsx`, `QuizRunnerView.tsx`, `QuizGradingModal.tsx`, `StudentBadgesDisplay.tsx` |
| **Sub-Phase 6** | Course materials DRM, bidirectional feedback, Teacher Admin | Supabase: `course_materials`, `student_course_feedback`, `parent_course_feedback` | `SecureMaterialViewer.tsx`, `TeacherAdminDashboard.tsx`, `InvoiceManagement.tsx` |
