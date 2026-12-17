# 📋 Product Requirements Document (PRD): Phase 2 Enterprise Revamp
> **Project**: eYogi Platform & SSH Gurukul University Ecosystem  
> **Target Version**: Phase 2.0 (Enterprise Grade)  
> **Author**: Antigravity Technical Architecture & Product Team  
> **Date**: October 20, 2026  
> **Status**: Approved for Architecture & Implementation  

---

## 1. Executive Summary & Strategic Objectives

The eYogi Ecosystem is unified onto a **single, unified Supabase backend**:
1. **eYogi Main Web Platform** (Next.js 15.1.9, React 19) consuming content directly from Supabase via server components and ISR.
2. **SSH Gurukul University LMS & Custom CMS** (Vite 7.2.2, React 18, Supabase PostgreSQL, Realtime, Storage) housing all portal functionality and the consolidated Custom CMS in `/admin/*`.
*(Neon PostgreSQL and PayloadCMS are decommissioned).*

1. **eYogi Public Portal Redesign**:
   - Modernized public interface (Home, About, Donation, Blog, FAQs).
   - **Removal of separate Contact Us page** in favor of an omnipresent **WhatsApp Sticky Action Button** on the bottom right of the screen.
   - **Automated Donation Engine**: Mandatory collection of *First Name, Last Name, Email, and Phone* prior to initiating SumUp/Stripe checkout session, automated personalized welcome email with PDF tax receipt attachment, and PCI DSS/GDPR-compliant administrative ledger.
2. **Automated Teacher Onboarding & Mandatory NDA Workflow**:
   - Admin upload, template-based Irish-law authoring, and management of default mandatory documents (e.g. standard NDA, Safeguarding Policy, Teacher Agreements) and teacher-specific documents from the interconnected Module 5 Document Library.
   - Enforced pre-activation workflow: Registration data capture $\rightarrow$ electronic NDA/document signature $\rightarrow$ administrative verification & approval $\rightarrow$ automated unlock for course assignment.
3. **Public-Facing "Guru" / Teachers Directory & Profile System**:
   - Public Header Menu access to Teachers/Gurus directory.
   - Tile/grid listing with modal overlays for extended bio (150-200 words), credentials, key achievements, teaching specialty tags, extracurricular involvement, and contact options with JSON-LD Person schema.
   - Teacher self-service profile editor and Admin management with immediate database reflection.
4. **Enterprise Document Library, Irish-Law Document Authoring & Policy/SOP Management**:
   - Centralized repository expanding `/ssh-app/admin/media` (`media_files` & Supabase `media/documents/` storage + secure private/signed-URL tier) for DOCX, PPT, PDF, and image assets with version control, tagging, full-text search, and dynamic assignment to entities (Teachers, Volunteers, Members) as onboarding workflow triggers.
   - **Irish-Law Legal Document Builder**: Admin authoring of NDAs, contracts, volunteer/seva agreements, and legal letters from Irish law-compliant templates with live pre-finalization preview, predefined PDF header/footer branding (modeled on `/ssh-app/admin/donations/templates`), and dual dispatch via direct email or Module 3 Teacher Onboarding workflow.
   - **Policies & SOP Management**: Structured HR-style Policy & Standard Operating Procedure (SOP) lifecycle management (drafting, versioning, review cycles, publishing, and role-based mandatory acknowledgment tracking).
5. **Bidirectional Course & Student Feedback Loops**:
   - Teacher-to-student feedback per course/batch visible to Business Admin, Parent, and Student.
   - Post-completion parent-to-course feedback visible to Teachers and Business Admin.
6. **Comprehensive Quiz Management System**:
   - Teacher creation, batch assignment (active-only validation), cloning, grading, and automatic badge issuance for scores $>80\%$.
   - Student/parent quiz taking, save-and-submit-later drafts, authenticated direct link routing, and email triggers.
7. **Schedule & Availability Management (Admin, Teacher & Public Live Dashboard)**:
   - Calendar views (Day, Week, Month, Year) with automated batch session generation and real-time conflict identification.
   - Teacher availability management (specific & recurring slots, unavailabilities) with proactive batch assignment conflict prevention.
   - Live Course Schedule Dashboard on a dedicated `ssh-app` route (`/schedule`) visible to `public` and **all authenticated roles** (when permitted by Super Admin via Module 12 `/ssh-app/admin/permissions`), displaying live seat availability (`available_seats`) and direct enrollment links.
8. **Secure Course Material Authoring & Consumption**:
   - Admin template definition, teacher drafting and submission, admin review (Approve/Changes Requested).
   - Secure in-portal viewer with context menu (right-click) disabled, download/save controls suppressed, and embedded external video streaming.
9. **The Multi-Role Model & Teacher Admin Operations**:
   - Seamless role switching (Parent, Student, Teacher, Teacher Admin, Business Admin, Super Admin) under a single identity.
   - Dedicated 11-module operational suite for Teacher Admins.
10. **Super Admin Feature Toggle & Role Visibility Control (`/ssh-app/admin/permissions`)**:
   - Centralized feature-flag and permission matrix extending `/ssh-app/admin/permissions` so Super Admins can toggle **all** existing and Phase 2 capabilities ON/OFF per role—including **`public`** (unauthenticated visitors)—and optionally schedule when new features become visible.
11. **Dedicated Routing & Centralized `/ssh-app/admin/content` Control**:
   - **Route-per-Page & Route-per-Modal**: Every page, admin tab, and modal/detail view (e.g., `/gurus/:slug`, `/schedule`, `/quizzes/:quizId`, `/materials/:materialId`, `/onboarding/nda`, `/admin/content/:tab`, `/admin/documents`, `/admin/documents/templates`, `/admin/documents/create`, `/admin/documents/:id/preview`, `/admin/policies`, `/admin/policies/templates`, `/admin/policies/:policyId/preview`, `/policies`, `/policies/:slug`, `/admin/media`) must have its own dedicated URL route for direct access, bookmarking, and troubleshooting.
   - **Centralized Content & Menu Control**: All new public/portal pages and menu options (including `/policies`) must be registered in and controlled via `/ssh-app/admin/content` (`ContentManagement.tsx`, `HeaderMenuManagement.tsx`, `FooterMenuManagement.tsx`, `PortalMenuManagement.tsx`), while Admin & Teacher Admin navigation provides **dedicated sidebar menu options** for `Document Library & Authoring` (`/ssh-app/admin/documents`) and `Policies & SOPs` (`/ssh-app/admin/policies`), all strictly governed by **Module 12 (`/ssh-app/admin/permissions`)** and **Module 11 (Teacher Admin Suite)**.

---

## 2. User Personas & The Multi-Role Identity Architecture ✅ *(Completed — Dec 3, 2026)*

### 2.1 User Personas
| Persona | Description & Core Responsibilities |
| :--- | :--- |
| **Student** | Enrolled learner accessing course materials securely, taking quizzes, saving drafts, earning badges for $>80\%$ scores, and receiving teacher feedback. |
| **Parent** | Manages enrolled children, monitors attendance and grades, reviews teacher feedback, provides post-course feedback, executes COPPA/GDPR consents. |
| **Teacher (Guru)** | Manages public Guru profile, sets recurring availability, creates quizzes for active batches, grades submissions, authors course materials, gives student feedback. |
| **Teacher Admin** | Academic operational coordinator managing master schedules, teacher availability, course assignments, batch allocations, and compliance checks. |
| **Business Admin** | Oversees financial ledgers, SumUp payment reconciliation, automated invoices, donation records, course material approvals, and executive reports. |
| **Super Admin** | Root administrator controlling system configuration, document library templates, role provisioning, and audit trails. |
| **Member / Volunteer / AD** | Subscribes to membership tiers or applies for seva (volunteer) roles, executing mandatory agreements via embedded document modals. |

### 2.2 Multi-Role Engine Requirements
- **Unified Identity**: Single authentication account across `eyogi` and `ssh` backed by Supabase Auth and linked PostgreSQL records.
- **Concurrent Roles**: A user can simultaneously hold multiple roles (e.g., Parent + Teacher + Student).
- **Active Role Switching Context**: The navigation bar contains an interactive **Role Switcher Dropdown** whenever a user holds $>1$ role. Switching context immediately re-routes the dashboard view and updates permission boundaries without requiring re-authentication.

---

## 3. Detailed Functional Modules & User Stories

```
Phase 2 Functional Scope Breakdown:
├── Module 1: eYogi Public Portal Redesign & WhatsApp Sticky Action Button (WhatsApp Button ✅; Public Portal Redesign Pending — Excluded from Dec 16 scope)
├── Module 2: Automated SumUp / Stripe Public Donation Checkout Flow (Pending — Excluded from Dec 16 scope)
├── Module 3: Teacher Onboarding, Default Documents & Mandatory NDA Workflow ✅ Completed (Dec 16, 2026; SQL migration pending live apply)
├── Module 4: Public Guru / Teachers Directory & Profile Management ✅ Completed
├── Module 5: Enterprise Document Library, Irish-Law Document Authoring & Policy/SOP Management ✅ Completed (Dec 16, 2026; SQL migration pending live apply)
├── Module 6: Bidirectional Feedback Engine (Teacher-to-Student & Parent-to-Course) ✅ Completed
├── Module 7: Comprehensive Quiz Management (Teacher, Student & Parent Workflows) ✅ Completed
├── Module 8: Course Schedule Management (Admin, Teacher & Public Live Schedule) ✅ Completed
├── Module 9: Teacher Availability Management (Teacher & Admin Portals) ✅ Completed
├── Module 10: Course Material Lifecycle (Templates, Review, Secure Viewer) ✅ Completed (Dec 16, 2026; SQL migration pending live apply)
├── Module 11: Teacher Admin Operational Suite (11 Modules) ✅ Completed
├── Module 12: Super Admin Feature Toggle & Role Visibility Matrix (/ssh-app/admin/permissions) ✅ Completed
└── Module 13: Member Management, Admin Donations & Receipts, Financial Reporting & Enterprise Course Executive View ✅ Completed
```

---

### Module 1: eYogi Public Portal Redesign & WhatsApp Action Button

#### 1.1 Public Pages Overhaul
- **Home Page**: High-performance hero section, upcoming Satsangs ticker, Gurukul courses spotlight, and social proof.
- **About Us**: Guru Parampara (lineage) tree, educational mission, leadership bios, and physical center locations.
- **Blog & Wisdom Hub**: Lexical rich-text articles, search filters, category tags, and social share triggers.
- **FAQs**: Accordion-based categorized questions with live search.
- **Removal of Contact Us Page**:
  - The standalone `/contact` page is **deprecated and removed** from navigation menus.
  - An omnipresent **WhatsApp Sticky Floating Action Button** is positioned on the bottom right of all public screens (`bottom-6 right-6 z-50`).
  - Clicking the WhatsApp button opens a pre-configured chat with the official Gurukul support number (`https://wa.me/<number>?text=Namaste%20eYogi%20Gurukul...`).
  - Mobile-responsive, non-intrusive z-index overlay with accessible tooltip ("Chat with us on WhatsApp").

---

### Module 2: Automated SumUp / Stripe Donation Flow & Tax Receipts

#### 2.1 Donor Checkout Journey
1. **Amount Selection**:
   - Donor chooses from preset tier buttons ($25, $50, $100, $250, $500) or enters a Custom Amount.
   - Selects frequency (One-time or Monthly recurring).
2. **Mandatory Donor Data Collection**:
   - Before launching the payment gateway, the frontend form strictly validates and collects:
     * **First Name** (Required, min 2 chars)
     * **Last Name** (Required, min 2 chars)
     * **Email Address** (Required, RFC 5322 compliant)
     * **Phone Number** (Required, E.164 international format)
     * Optional: Cause / Dedication note (e.g. Annadana, Temple Preservation, Student Scholarship).
     * Optional: Gift Aid / Tax-exemption declaration checkbox.
3. **Gateway Session Launch**:
   - Submits payload to `/api/donations/checkout`.
   - Server registers pending donation record in Neon PostgreSQL (`donation-records` collection) and initiates checkout session (SumUp / Stripe).
   - Donor completes transaction via secure hosted modal or card widget supporting Apple Pay, Google Pay, and Credit/Debit cards.
4. **Post-Payment Automation**:
   - Gateway webhook confirms successful payment capture.
   - Server generates an official, sequentially numbered Charitable Tax Receipt PDF using `pdf-lib`.
   - Dispatches a personalized welcome & thank-you email with the attached PDF receipt containing: *Donor's Full Name, Amount, Currency, Date, and Gateway Transaction ID*.
5. **Administrative Donation Ledger**:
   - Secure Admin Dashboard at `/admin/donations` allowing Business Admins to search, filter by date/amount/cause, view details, and export records to CSV/Excel.
   - Full compliance with **PCI DSS** (no raw card data stored) and **GDPR**.

---

### Module 3: Teacher Onboarding, Default Documents & Mandatory NDA Workflow ✅ *(Completed — Dec 16, 2026)*

> **Implemented**: `src/SSH/migrations/phase2_modules_3_5_10_finance.sql` (✅ **all SQLs executed cleanly in Supabase** — `profiles` onboarding columns, `document_signatures` + `signature_data_url`, `trg_validate_teacher_assignment`), `src/SSH/src/lib/api/teacherOnboarding.ts` (`getTeacherSignedDocumentsForAdmin`), `src/SSH/src/components/common/SignaturePadInput.tsx` (Draw + Upload signature), `src/SSH/src/components/onboarding/EmbeddedNDAModal.tsx`, `src/SSH/src/components/teacher/TeacherDocumentsPanel.tsx`, `src/SSH/src/components/admin/TeacherApprovalQueue.tsx` (unified Onboarding, NDA & Compliance Approval Hub), `src/SSH/src/components/admin/TeacherDetailView.tsx` (Signed Documents & Signature Verification card), `src/SSH/src/components/auth/WebsiteAuthModal.tsx` (`'nda'` step), `src/SSH/src/contexts/WebsiteAuthContext.tsx`, `src/SSH/src/pages/dashboard/TeacherDashboard.tsx` (workflow-locked Profile `NDA Signed` status), `src/SSH/src/components/admin/TeacherManagement.tsx` (`/admin/teacher-approvals` -> `Approvals, NDAs & Compliance` tab), and `assertTeacherApprovedForAssignment` in `src/SSH/src/lib/api/courseAssignments.ts`.

#### 3.1 Document Upload, Irish-Law Authoring & Association by Admin (Interconnected with Module 5)
- Business Admin / Super Admin can upload **Default Documents** in the interconnected Module 5 Document Library (backed by expanded `/ssh-app/admin/media` document storage) or **generate Irish-law NDAs and Teacher Contracts** using Module 5's Irish-law template builder with predefined PDF header/footer branding, that must be acknowledged/signed by *all* newly registering teachers (e.g., Standard Non-Disclosure Agreement, Child Safeguarding Code of Conduct, Children First Act 2015 declaration).
- Admin can also author, preview, and assign **Specific Documents** (such as bespoke Teacher Service/Contractor Agreements or Addendum NDAs) directly from Module 5 into a teacher's Module 3 onboarding/compliance workflow.
- Signed PDFs and audit metadata (timestamp, IP address, signature hash) automatically archive back into the Module 5 Document Library linked to the teacher's profile.

#### 3.2 Mandatory NDA Signing Workflow (Gherkin Scenarios)

```gherkin
Feature: Automated Teacher Onboarding and Mandatory NDA Workflow

Scenario: Teacher completes initial registration and is prompted for NDA
  Given a new user initiates registration as a "Teacher"
  When the teacher submits their basic profile, credentials, and contact information
  Then the system should save the registration in a "Pending Verification" state
  And the system should immediately present the mandatory NDA document within an embedded signing modal
  And the teacher cannot access any teaching dashboards or course assignments

Scenario: Teacher electronically signs the NDA
  Given the teacher is viewing the mandatory NDA modal
  When the teacher reviews the agreement, enters their legal name, and confirms the electronic signature
  Then the system should store the signed NDA with timestamp and IP address
  And the teacher's status should update to "Pending Admin Approval"
  And the teacher portal should display a message stating "Your NDA has been received. Account is awaiting Admin verification."

Scenario: System blocks course assignment prior to Admin approval
  Given a teacher has signed the NDA but has not yet been approved by an Admin
  When a Business Admin or Teacher Admin attempts to assign this teacher to an active course or batch
  Then the system must prevent the assignment
  And display an alert: "Teacher cannot be assigned to courses until account is verified and approved"

Scenario: Admin reviews, verifies NDA, and approves Teacher account
  Given a Business Admin or Super Admin accesses Teacher Onboarding Approvals
  When the Admin verifies the submitted credentials and confirms the signed NDA document
  And the Admin clicks "Approve Teacher Account"
  Then the teacher's status must transition to "Active"
  And the system must automatically generate a unique "teacher_code"
  And the teacher should immediately become eligible for course and batch assignments across Gurukul platforms
  And an automated welcome email with login credentials should be dispatched to the teacher
```

---

### Module 4: Public Guru / Teachers Directory & Profile Management ✅ *(Completed — Dec 3, 2026)*

> **Implemented**: `src/SSH/migrations/phase2_modules_4_6_7.sql` (`gurus` linked via unique `profile_id` to `profiles`), `src/SSH/src/lib/api/gurus.ts` (`syncTeachersToGurus`, `normalizeGuruRow`, `generateGuruStructuredData`), `src/SSH/src/pages/GurusPage.tsx` (`/gurus`, `/gurus/:slug`, `/teachers` with JSON-LD `Person` schema and no public direct-contact CTA), `src/SSH/src/components/admin/GuruManagement.tsx` (`/admin/gurus` with Teacher profile sync and `MediaSelector` photo upload/selection), `GlossyHeader.tsx`, `FooterDynamic.tsx`, `HeaderMenuManagement.tsx`, `FooterMenuManagement.tsx`, and `ContentManagement.tsx`, gated by Module 12 `public_guru_directory`.

#### 4.1 Feature Specifications
- Hosted exclusively under **`ssh-app`** (`src/SSH/`), **not** in `eyogi-main` (root Next.js).
- Publicly accessible via the `ssh-app` Header Menu (`/ssh-app/gurus` or `/ssh-app/teachers`, routed as `/gurus` and `/teachers` inside `src/SSH/src/App.tsx`), with the page configuration and menu entry controlled via `/ssh-app/admin/content`.
- Fast client-side querying from Supabase PostgreSQL with indexed lookups on active status.
- Grid/tile view showing high-resolution professional headshot (with accessible alt-text) and full name.
- Clicking any tile launches a rich modal overlay **and** synchronizes the URL to its own dedicated route (`/ssh-app/gurus/:slug`) so any Guru profile modal can also be opened directly via URL for sharing and troubleshooting:
  * Engaging bio (150-200 words, active voice).
  * Bulleted summary of certifications, degrees, and licenses (with institutions and dates).
  * "Key Achievements" section (awards, publications, special projects).
  * Teaching specialties and grade/subject focus rendered as clickable filter tags.
  * Extracurricular involvement (clubs, mentorships, community seva).
  * Contact options (email link, optional calendar booking trigger).
  * JSON-LD Person structured schema markup for SEO.

#### 4.2 Gherkin Behavioral Scenarios

```gherkin
Feature: Public Teachers Directory and Profile Management

Scenario: Public user views the Teachers directory
  Given a public user navigates to the public "Teachers" page
  When the page loads successfully
  Then the user should see a list of active teachers displayed in a grid or tile format
  And each individual tile must display the respective teacher's profile picture and full name

Scenario: Public user views detailed teacher information
  Given a public user is viewing the tile list on the public "Teachers" page
  When the user clicks on a specific teacher's tile
  Then a modal overlay must appear on the screen without navigating away from the page
  And the modal must display the teacher's extended details, specifically their credentials and brief bio

Scenario: Teacher updates their own public profile details
  Given I am logged into the teacher portal
  And I navigate to my Profile Settings or Profile Management section
  When I upload a new profile picture or update my credentials and brief bio
  And I click the "Save" button
  Then my updated profile information must be saved to the database
  And an in-portal notification should confirm the update was successful
  And the changes must instantly reflect on my tile and modal on the public Teachers page

Scenario: Admin updates a teacher's public profile details
  Given I am logged into the Business Admin or Super Admin portal
  And I navigate to the Teacher Management section
  When I select a specific teacher's profile to edit
  And I update their profile picture, credentials, or brief bio on their behalf
  And I click the "Save" button
  Then the modified profile information for that teacher must be saved to the database
  And an in-portal notification should confirm the teacher's profile was successfully updated
  And the changes must instantly reflect on that specific teacher's tile and modal on the public Teachers page
```

---

### Module 5: Enterprise Document Library, Irish-Law Document Authoring & Policy/SOP Management ✅ *(Completed — Dec 16, 2026)*

> **Implemented**: `src/SSH/migrations/phase2_modules_3_5_10_finance.sql` (✅ **all SQLs executed cleanly in Supabase** — `documents-secure` bucket & RLS, `document_templates`, `document_library`, `generated_documents`, `document_assignments`, `policies_sops`, `policy_acknowledgments`), `src/SSH/src/lib/data/irishLawTemplates.ts`, `src/SSH/src/lib/pdf/legalDocumentGenerator.ts` (reusing `ReceiptTemplateData` header/footer templates, `orgSignatureUrl` & `partySignatureUrl` Draw/Upload signatures, clean signature blocks without rendered SHA-256 hash text), `src/SSH/src/components/common/SignaturePadInput.tsx`, `src/SSH/src/lib/api/documents.ts`, `src/SSH/src/components/admin/LegalDocumentBuilder.tsx` (President/Secretary signatory + smart non-student search), `src/SSH/src/components/admin/EnterpriseDocumentLibrary.tsx`, `src/SSH/src/components/admin/PolicyManagement.tsx` (shared PDF template & signatory workflow), `src/SSH/src/pages/PublicPoliciesPage.tsx`, expanded `src/SSH/src/components/admin/MediaManagement.tsx` (`?category=document`), `ContentManagement.tsx` / `HeaderMenuManagement.tsx` / `FooterMenuManagement.tsx` (`/policies`), `AdminSidebar.tsx`, `TeacherAdminDashboard.tsx` (Module 11), and `featureFlags.ts` (Module 12).

#### 5.1 Unified Storage Expansion (`/ssh-app/admin/media` Integration)
- **Expanding Existing Media Document Storage**: Rather than duplicating document storage, Module 5 directly extends `/ssh-app/admin/media` (`MediaManagement.tsx`, `src/SSH/src/lib/api/media.ts`, `src/SSH/src/lib/storage-client.ts`, and `media_files`), which already segregates `file_category = 'document'` under the `documents/` path in Supabase Storage.
- **Expanded Document Capabilities in `/ssh-app/admin/media` & `/ssh-app/admin/documents`**:
  - **File Format Support**: Full support for DOCX, PPT, PPTX, PDF, PNG, and JPEG alongside generated branded PDFs.
  - **Access & Security Tiers**: Public/reference documents stored in `media/documents/` vs. sensitive legal agreements, signed NDAs, and contracts stored in a private/signed-URL Supabase bucket tier (`documents-secure` / `onboarding-secure-docs`) with `media_files` metadata linkage (`media_file_id`).
  - **Organization & Metadata**: Structured categories (`Legal / NDA`, `Contracts & Agreements`, `Policies`, `SOPs`, `Safeguarding`, `Curriculum`, `Operations`), tags, semantic versioning (`v1.0`, `v1.1`), retention/review dates, full-text search, and granular role permissions.

#### 5.2 Irish-Law Legal Document Templates, Live Preview & PDF Branding
- **Irish-Law Document Creation**: Super Admin / Business Admin (and permitted Admin roles) can create required legal and operational documents—including **Non-Disclosure Agreements (NDAs)**, **Teacher / Instructor Agreements**, **Volunteer (Seva) Agreements**, **Contractor / Service Contracts**, **GDPR Data Processing Addenda**, and **Appointment / Compliance Letters**—from reusable **Irish-law templates**.
- **Irish Jurisdiction & Statutory Alignment**:
  - Templates include configurable Irish governing-law clauses (*Laws of Ireland & Courts of Ireland exclusive jurisdiction*), *Data Protection Act 2018 / EU GDPR* confidentiality & privacy provisions, *Children First Act 2015* safeguarding clauses (where applicable), *Electronic Commerce Act 2000* e-signature validity language, and Charities Regulator (`RCN`) entity details.
  - Merge placeholders (`{{party_full_name}}`, `{{party_email}}`, `{{party_address}}`, `{{party_role}}`, `{{effective_date}}`, `{{organization_name}}`, `{{charity_number}}`, `{{reference_number}}`, `{{compensation_or_terms}}`) auto-populate from existing Teacher, Member, or User records or manual party entry, with rich-text clause customization before finalization.
- **Predefined PDF Header & Footer Templates (Reference: `/ssh-app/admin/donations/templates`)**:
  - Generated PDFs (via `jsPDF` / PDF engine) **must** render using an Admin-configured predefined Header & Footer branding template modeled directly on `/ssh-app/admin/donations/templates` (`ReceiptTemplateEditorModal.tsx` & `receiptGenerator.ts`), supporting:
    * Layout variants (`classic`, `modern`, `minimal`).
    * Organization Name, Registered Address, Charity / Registration Number (`RCN`), Primary Logo (`logo_url`), Secondary Logo (`secondary_logo_url`), Primary & Accent colors.
    * Configurable Header Title / Subtitle and Footer Legal Text across pages (plus automatic `Page X of Y` and sequential document reference number `EYGI/DOC/YYYY/MM/XXXX`).
    * Authorized Signatory Name, Title, and Signature Image (`signature_url`).
- **Pre-Finalization Live Preview**:
  - Following the two-step preview pattern in `/ssh-app/admin/donations/issue`, before finalizing any document, the Admin **must** be able to inspect a **Live Document Preview** showing the fully resolved text, merge variables, header, footer, logos, signatory block, and page layout, and return to edit fields/clauses before clicking **Finalize & Issue**.
- **Dual Dispatch & Module 3 Interconnectivity**:
  - **Email Delivery to Parties**: Finalized document PDFs can be emailed directly to one or more external/internal parties via `sendEmailViaAPI` (Microsoft Graph / SMTP) with the branded PDF attached and optional secure acknowledgment link, tracking `email_sent`, `email_sent_at`, delivery status, Resend, and Edit & Reissue audit history.
  - **Module 3 Teacher Workflow Dispatch**: When the document is teacher-related (e.g., Teacher NDA, Teacher Contract, Safeguarding Agreement), Admin can dispatch it directly into the **Module 3 Teacher Onboarding & Compliance Workflow** (`document_assignments` -> `EmbeddedNDAModal` / Teacher Portal pending documents), enforcing the pre-activation/course-assignment lock (`trg_validate_teacher_assignment`) until the teacher electronically signs and Admin approves. Signed copies automatically store back in the Module 5 Document Library.

#### 5.3 Policies & Standard Operating Procedures (SOP) Management
- **HR Policy & SOP Governance Center (`/ssh-app/admin/policies`, Dedicated Sidebar Menu Option, UI/UX Pattern Reference: `https://github.com/kdadks/kdadks/blob/main/src/components/hr/PolicyManagement.tsx`)**:
  - **Predefined Irish-Law Policy & SOP Templates (Charity, Children & Statutory Compliance)**: Ships with ready-to-customize, Irish-law compliant Policy & SOP templates tailored for charities, educational institutions, and child-facing organizations:
    * **Child Safeguarding Statement & Children First Policy** (*Children First Act 2015* & Tusla guidance, Designated Liaison Person designation, mandatory reporting SOP).
    * **Garda Vetting / e-Vetting & Safer Recruitment Policy/SOP** (*National Vetting Bureau (Children and Vulnerable Persons) Acts 2012–2016*).
    * **Charities Governance Code & Trustee / Board Conflict of Interest Policy** (*Charities Act 2009* & Charities Regulator Governance Code).
    * **GDPR & Irish Data Protection, Child Consent & Retention SOP** (*Data Protection Act 2018* & EU GDPR, including minor/parental consent and breach notification SOP).
    * **Financial Controls, Anti-Bribery & Fundraising Transparency Policy** (Charities Regulator Fundraising Guidelines & RCN compliance).
    * **Volunteer (Seva) Management & Code of Conduct Policy**.
    * **Health, Safety & Welfare / Classroom & Online Safeguarding SOP** (*Safety, Health and Welfare at Work Act 2005*).
    * **Protected Disclosures (Whistleblowing) Policy** (*Protected Disclosures (Amendment) Act 2022*).
    * **Equality, Diversity & Inclusion (EDI) & Anti-Bullying Policy** (*Equal Status Acts 2000–2018*).
    * **Complaints, Grievance & Incident Escalation SOP**.
  - **Structured Authoring & Categorization**: Create from a predefined Irish-law template or blank, edit, clone, and archive institutional **Policies** and **Standard Operating Procedures (SOPs)** across categories (*Child Safeguarding & Vetting*, *Charity Governance*, *GDPR & Data Protection*, *HR & Teaching Staff*, *Finance & Fundraising*, *Health & Safety*, *Academic Operations*).
  - **Lifecycle & Version Control**: Status workflow (`Draft` $\rightarrow$ `Under Review` $\rightarrow$ `Active / Published` $\rightarrow$ `Archived`), semantic versioning (`v1.0`, `v1.1`, `v2.0`) with change-summary notes, `effective_date`, and scheduled `next_review_date` reminders.
  - **Live Preview & Branded PDF Export**: Policies and SOPs support pre-publish live preview and one-click PDF export using the predefined `/ssh-app/admin/donations/templates`-style Header & Footer branding templates and are indexed in the interconnected Document Library (`/ssh-app/admin/media` document storage).
  - **Target Audience & Mandatory Acknowledgment**: Assign policies/SOPs to specific roles (`teacher`, `teacher_admin`, `business_admin`, `parent`, `student`, `member`, `volunteer`, or `public` via `/ssh-app/policies` controlled by `/ssh-app/admin/content`), require mandatory electronic acknowledgment/re-acknowledgment on version bumps, and track completion percentages, overdue staff, timestamps, and IP audit logs (`ComplianceManagement.tsx` integration).

#### 5.4 Dedicated Routing, Dedicated Menu Options & Bindings to Module 11 & Module 12
- **Dedicated Menu Options**:
  - `AdminSidebar.tsx` exposes **separate, dedicated sidebar menu items** for **Document Library & Authoring** (`/ssh-app/admin/documents`) and **Policies & SOPs** (`/ssh-app/admin/policies`), alongside **Media** (`/ssh-app/admin/media`), each independently toggleable via Module 12 `menu_visible`.
  - Public/portal policy visibility (`/ssh-app/policies`, `/ssh-app/policies/:slug`) and navigation placement are centrally controlled via `/ssh-app/admin/content` (`ContentManagement.tsx`, `HeaderMenuManagement.tsx`, `FooterMenuManagement.tsx`, `PortalMenuManagement.tsx`).
- **Dedicated URL Routes (Item 11 Standard)**:
  - `/admin/documents`, `/admin/documents/templates`, `/admin/documents/create`, `/admin/documents/:id/preview`, `/admin/policies`, `/admin/policies/templates`, `/admin/policies/:policyId/preview`, `/policies`, `/policies/:slug`, and `/admin/media` (with document category filter).
- **Module 12 Binding (`/ssh-app/admin/permissions` — Mandatory Feature Gates)**:
  - Every Module 5 capability is registered as a Module 12 toggleable feature in `permissions` / `role_permissions` (`featureFlags.ts`):
    * `enterprise_document_library` (Document Library & expanded `/ssh-app/admin/media` document tier)
    * `legal_document_authoring` (Irish-law template authoring, pre-finalization preview, Header/Footer PDF generation, Email & Module 3 dispatch)
    * `policy_sop_management` (Admin Policy & SOP management, predefined Irish-law charity/children templates, acknowledgment tracking)
    * `public_policies_directory` (Public `/policies` & `/policies/:slug` visibility, toggleable for `public` and authenticated roles)
  - All routes, sidebar menu items, and portal tabs use `<FeatureGate>` / `usePermissions()` respecting `is_enabled`, `menu_visible`, and `visible_from` across `public`, `student`, `parent`, `teacher`, `teacher_admin`, `business_admin`, and `admin`.
- **Module 11 Binding (`TeacherAdminDashboard` — `/dashboard/teacher_admin/:module`)**:
  - `TeacherAdminDashboard.tsx` exposes dedicated sidebar options and routes (`/dashboard/teacher_admin/documents`, `/dashboard/teacher_admin/policies`, plus Module 11 item 10 *Compliance & Safeguarding*) strictly gated by Module 12 (`role = 'teacher_admin'`), enabling Teacher Admins (when permitted by Super Admin) to view/assign teacher documents, monitor Module 3 NDA/contract completion, and track teacher Policy/SOP acknowledgments.
- **Cross-Module Links & Audit Trails**:
  - **Module 3 (Teacher Onboarding)**: Default & teacher-specific Irish-law NDAs/contracts authored in Module 5 drive Module 3 signing gates.
  - **Module 13 (`/ssh-app/admin/donations/templates`)**: Shared/extended PDF Header & Footer branding template architecture ensures visual consistency across receipts, legal documents, policies, and SOPs.
  - **Audit Trails**: Immutable logging (`audit_logs` / `document_audit_logs`) of template creation, previews/finalizations, file uploads in `/ssh-app/admin/media`, email dispatches, viewings, policy acknowledgments, electronic signature timestamps, and IP addresses.

#### 5.5 Gherkin Behavioral Scenarios

```gherkin
Feature: Interconnected Document Library, Irish-Law Authoring, and Policy/SOP Management

Scenario: Admin creates, previews, and finalizes an Irish-law document with predefined Header & Footer
  Given I am logged in as a Super Admin or Business Admin in "/ssh-app/admin/documents"
  When I select an Irish-law template (e.g. "Teacher Non-Disclosure Agreement (Ireland)" or "Contractor Agreement")
  And I select an active Header & Footer branding template (configured like "/ssh-app/admin/donations/templates")
  And I fill in the party details, effective date, and custom clauses
  And I click "Preview Document"
  Then the system must render a full pre-finalization preview with resolved placeholders and the predefined header and footer
  When I confirm and click "Finalize Document"
  Then the system must generate a branded multi-page PDF stored in the expanded document storage ("/ssh-app/admin/media" / secure documents bucket)
  And assign a sequential reference number (e.g. "EYGI/DOC/YYYY/MM/XXXX")

Scenario: Admin dispatches a finalized document via Email or Module 3 Teacher Workflow
  Given a document has been previewed and finalized in Module 5
  When the Admin chooses "Send via Email" to an external or internal party
  Then the system must email the finalized branded PDF to the recipient and log the delivery timestamp
  When the document is teacher-related and the Admin chooses "Assign via Teacher Workflow (Module 3)"
  Then the system must create a pending signature assignment in the target teacher's Module 3 onboarding queue
  And block course assignments until the teacher electronically signs and Admin approves

Scenario: Admin publishes a versioned Policy or SOP from a predefined Irish-law template and tracks acknowledgments
  Given I am logged in as an Admin in "/ssh-app/admin/policies" (dedicated sidebar menu option)
  When I select a predefined Irish-law template (e.g. "Child Safeguarding Statement (Children First Act 2015)" or "Charities Governance Code Policy")
  And I customize the organization fields, select a Header & Footer branding template, set target role "teacher", and enable mandatory acknowledgment
  And I preview and publish the Policy/SOP
  Then the system must store its branded PDF in the interconnected Document Library
  And prompt all targeted users to read and acknowledge the updated version
  And display real-time acknowledgment completion metrics and pending users in Admin & Module 11 Teacher Admin compliance dashboards

Scenario: Module 12 and Dedicated Routing/CMS govern Module 5 & Policy visibility
  Given Super Admin toggles "policy_sop_management", "legal_document_authoring", or "public_policies_directory" in "/ssh-app/admin/permissions"
  Then dedicated sidebar menu options ("Document Library & Authoring", "Policies & SOPs") and routes ("/admin/documents", "/admin/policies", "/policies") must dynamically show/hide per role (including "public" and "teacher_admin" in Module 11)
  And public policy menu links and page settings must be controlled via "/ssh-app/admin/content"

Scenario: Document storage in /ssh-app/admin/media interconnects with Module 5
  Given an Admin uploads a reference PDF/DOCX in "/ssh-app/admin/media" under the "document" category or generates a legal/policy PDF in Module 5
  Then the asset must be searchable, taggable, versioned, and assignable across Module 5 workflows, Module 11 Teacher Admin checks, and Module 3 onboarding without duplicate storage silos
```

---

### Module 6: Bidirectional Feedback Engine ✅ *(Completed — Dec 3, 2026)*

> **Implemented**: `src/SSH/migrations/phase2_modules_4_6_7.sql` (`student_course_feedback`, `parent_course_feedback`), `src/SSH/src/lib/api/feedback.ts`, and `src/SSH/src/components/feedback/FeedbackHub.tsx` (`/admin/feedback` + Teacher/Student/Parent modes), gated by Module 12 `bidirectional_feedback`.

#### 6.1 Teacher-to-Student Course Feedback
- **Workflow**: For any active or completed course/batch, a Teacher can author detailed evaluative feedback for each enrolled student.
- **Visibility Matrix**:
  - **Student**: Visible on their Student Dashboard under course progress.
  - **Parent**: Visible on Parent Dashboard under the child's academic record.
  - **Business Admin / Teacher Admin**: Accessible via the Course Analytics & Student Records view.

#### 6.2 Parent-to-Course Feedback
- **Workflow**: Following batch completion, the parent receives an in-portal notification and email prompting feedback on the course, syllabus, and teacher effectiveness.
- **Visibility Matrix**:
  - **Assigned Teachers**: Can review aggregated ratings and constructive commentary.
  - **Business Admin & Super Admin**: Can view all ratings, instructor scores, and sentiment metrics for quality control.

---

### Module 7: Comprehensive Quiz Management ✅ *(Completed — Dec 3, 2026)*

> **Implemented**: `src/SSH/migrations/phase2_modules_4_6_7.sql` (`quizzes`, `quiz_questions`, `quiz_attempts`, `student_badges`), `src/SSH/src/lib/api/quizzes.ts` (active-batch-only publish lock, clone, draft/submit attempts, auto-score, and automatic `EXCELLENCE_80_PLUS` badge for scores `> 80%`), `src/SSH/src/components/quiz/QuizManager.tsx` (`/admin/quizzes`), `src/SSH/src/pages/QuizRunnerPage.tsx` (`/quizzes/:quizId`), and `src/SSH/src/components/quiz/StudentQuizzesAndBadges.tsx`, gated by Module 12 `quiz_management`.

#### 7.1 Teachers Workflow (Gherkin Scenarios)

```gherkin
Feature: Quiz Management - Teachers Workflow

Scenario: Teacher creates and publishes a quiz to an active batch
  Given I am logged into the teacher portal
  And I navigate to the Quiz Management section
  And I have selected an "Active" batch
  When I create a new quiz with questions and click on the "Publish" button
  Then the quiz metadata, questions, and "Published" status must be saved to the database
  And the quiz should be visible on the dashboards of all students and parents in that batch
  And an email notification with a link to the quiz should be sent to the registered email IDs

Scenario: Teacher attempts to publish a quiz to an inactive batch
  Given I am logged into the teacher portal
  When I attempt to select an "Inactive" batch to publish a new quiz
  Then the system should prevent the selection
  And display an error message stating "Quizzes can only be sent to active batches"
  And no publish record should be committed to the database

Scenario: Teacher grades the quiz and system auto-calculates score
  Given I am logged into the teacher portal
  And I open a student's submitted quiz
  When I mark answers as "Correct" or "Incorrect" (with optional correct answers provided)
  And I click "Save & Submit"
  Then the graded record and feedback must be saved to the database
  And the system must automatically calculate the student's percentage score based on the correct answers
  And the calculated final score and feedback must become visible on the student/parent portal

Scenario: System automatically assigns a badge for scores over 80%
  Given the system has just automatically calculated a graded quiz score
  When the calculated score is strictly greater than 80%
  Then the system must assign a motivational badge to the student's profile in the database
  And the new badge must be prominently displayed on the student and parent portal dashboards

Scenario: Teacher clones an existing quiz for a future batch
  Given I am logged into the teacher portal
  When I select an existing quiz and click "Clone"
  Then a new, duplicate draft of the quiz must be saved to the database with a unique ID
  And I should be able to edit the questions and assign this cloned quiz to a new "Active" batch
```

#### 7.2 Student and Parent Workflow (Gherkin Scenarios)

```gherkin
Feature: Quiz Management - Students and Parents Workflow

Scenario: Student/Parent clicks the quiz link from the email unauthenticated
  Given I am a student or parent who is not currently logged into the portal
  When I click the quiz link from my email notification
  Then I should be redirected to the login page
  When I successfully enter my credentials
  Then I should be directly routed to the specific quiz page

Scenario: Student/Parent saves the quiz to submit later
  Given I am logged into the student/parent portal
  And I am on an active quiz page
  When I enter answers for some or all of the questions
  And I click the "Save and submit later" button
  Then my current answers and a "Draft" status must be saved to the database
  And the teacher should not yet receive a notification

Scenario: Student/Parent submits the quiz
  Given I am logged into the student/parent portal
  And I have completed the quiz questions
  When I click the "Save & Submit" button
  Then the final answers and a "Submitted" status must be saved to the database
  And an email notification should be sent to the Teacher's registered email ID
  And the submitted quiz should appear in the Teacher's portal against that student's record
```

---

### Module 8: Course Schedule Management (Admin, Teacher & Public Live Schedule) ✅ *(Completed — Dec 3, 2026)*

#### 8.1 Admin Portal Capabilities (Gherkin Scenarios)

```gherkin
Feature: Course Schedule Management - Admin Portal

Scenario: View Course Schedule Calendar
  Given the Business Admin or Super Admin accesses Course Schedule Management
  When the user opens the calendar
  Then the system should display all scheduled course sessions in a calendar format
  And the calendar should provide a consolidated view of all scheduled activities
  And the user should be able to identify the course, batch, teacher, date, and time of each session

Scenario: View Schedule across Day, Week, Month, and Year Views
  Given the user is viewing the Course Schedule calendar
  When the user toggles between Day, Week, Month, or Year views
  Then the calendar should render sessions according to the selected granularity
  And overlapping sessions should be clearly identifiable
  And available and occupied teaching slots should be visibly distinguishable

Scenario: Automatically Include Active Batches and Generate Schedule Entries
  Given there are active batches available in the system
  When the schedule generation process is triggered
  Then the system should automatically generate relevant schedule entries for active batches
  And inactive or completed batches should not be available for schedule creation by default
  And generated sessions should immediately appear on the calendar and be visible to assigned teachers

Scenario: Identify Schedule Conflicts during Creation or Editing
  Given the Business Admin or Super Admin is creating or editing a course schedule
  When the selected teacher already has another scheduled session during the same time period
  Then the system should identify the scheduling conflict
  And notify the user before saving the schedule
```

#### 8.2 Teacher Portal Capabilities (Gherkin Scenarios)

```gherkin
Feature: Course Schedule Management - Teachers Workflow

Scenario: Teacher Views Assigned Schedule
  Given a teacher is logged into the system
  When the teacher accesses their schedule or calendar
  Then the system should display all course sessions assigned to that teacher
  And the teacher should only see schedules relevant to them
  And the teacher should be able to view the schedule in Day, Week, Month, and Year views

Scenario: Teacher Views Automatically Generated Batch Schedule
  Given a teacher is assigned to an active batch
  When schedules are automatically generated for that batch
  Then the generated sessions should automatically appear in the teacher's schedule
  And the teacher should not need to manually create the schedule

Scenario: Navigate and Filter Calendar
  Given the user is viewing the Course Schedule calendar
  When the user navigates between Previous, Next, or Today
  Or applies filters such as Course, Batch, Teacher, or Status
  Then the calendar should accurately display the matching scheduled sessions
```

#### 8.3 Live Course Schedule Dashboard (`ssh-app` Separate Route — Public & All Roles via Module 12)

- **Dedicated Route**: Hosted in `ssh-app` at `/schedule` (accessible at `/ssh-app/schedule`, with session/batch detail modals synced to `/ssh-app/schedule/:scheduleId`) and registered/controlled via `/ssh-app/admin/content` (page settings & header/footer menu options).
- **Module 12 Role Visibility**: Visible to **`public`** (unauthenticated visitors) **and all authenticated roles** (`student`, `parent`, `teacher`, `teacher_admin`, `business_admin`, `admin`) whenever the `live_course_schedule` feature permission is enabled for that role by Super Admin in `/ssh-app/admin/permissions` (Module 12).
- **Live Dashboard**: Real-time view of active and upcoming scheduled course sessions and batches, synchronized with Supabase (`course_schedules`, `batches`, `enrollments`).
- **Seat Availability Indicator**: Each scheduled course/batch clearly displays the **number of seats available** (`available_seats = max_students - enrolled_count`, e.g., `"5 of 20 seats available"` or `"Batch Full"` when `0` seats remain).
- **Direct Enrollment Link Option**: Each course/batch card or row includes an **"Enroll Now"** link/button navigating to the course enrollment flow (`/courses/:courseId` with batch pre-selection), allowing prospective students or parents to enroll immediately (or sign in/register first if unauthenticated).

```gherkin
Feature: Public Live Course Schedule Dashboard (ssh-app)

Scenario: Public user views the live course schedule dashboard
  Given a public user navigates to the dedicated "/schedule" route in ssh-app
  When the page loads
  Then the system should display a live dashboard of active and upcoming scheduled courses
  And each entry should show the course name, batch, assigned teacher, date, time, and number of seats available
  And the user should be able to filter by Course, Teacher, Gurukul, or Date view

Scenario: Live seat availability updates as enrollments change
  Given a public user is viewing the "/schedule" live dashboard
  And a batch has 20 total seats with 15 enrolled students
  Then the dashboard should display "5 seats available" for that batch
  When another student completes enrollment in that batch
  Then the live dashboard should update to display "4 seats available"

Scenario: Public user clicks the enrollment link from the live schedule
  Given a public user is viewing an available course session on "/schedule"
  When the user clicks the "Enroll Now" link option for that course/batch
  Then the system should route the user to the enrollment page for that course and batch
  And if all seats are filled (0 seats available), the enrollment option should indicate "Batch Full"

Scenario: Live Course Schedule visibility follows Module 12 role permissions
  Given Super Admin has enabled "Live Course Schedule Dashboard" for a role (e.g. "public", "student", "parent", "teacher", "teacher_admin", "business_admin", or "admin") in "/ssh-app/admin/permissions"
  When a user with that active role logs in (or browses unauthenticated for "public")
  Then the Live Course Schedule menu option and "/schedule" dashboard must be visible and accessible
  When Super Admin toggles OFF "Live Course Schedule Dashboard" for that role
  Then the menu option must be hidden and "/schedule" must be gated for that role
```

---

### Module 9: Teacher Availability Management ✅ *(Completed — Dec 3, 2026)*

#### 9.1 Teacher Portal Workflow (Gherkin Scenarios)

```gherkin
Feature: Availability Management - Teacher Portal

Scenario: Teacher Views Availability Calendar
  Given the teacher is logged into the Gurukul system
  When the teacher accesses the My Availability section
  Then the system should display the teacher's availability calendar
  And display available, unavailable, and already scheduled time slots

Scenario: Teacher Adds Specific or Recurring Availability
  Given the teacher is viewing the My Availability section
  When the teacher configures specific date/times or recurring weekly patterns
  (e.g., Monday 17:00-20:00, Wednesday 17:00-20:00, Saturday 10:00-14:00)
  Then the system should save the availability and make it visible to Admins for scheduling

Scenario: Teacher Marks Specific Date as Unavailable or Deletes Availability Slot
  Given the teacher has existing availability configured
  When the teacher marks a date as unavailable or deletes an availability slot
  Then the slot should be removed from future scheduling consideration
  And the system should notify Admins if an existing future session is now in conflict
```

#### 9.2 Admin Portal Workflow (Gherkin Scenarios)

```gherkin
Feature: Availability Management - Admin Portal

Scenario: Business Admin Views and Filters Teacher Availability
  Given the Business Admin or Super Admin accesses Teacher Availability Management
  When the user views the calendar filtered by Teacher, Course, Date, or Status
  Then the system should clearly identify available slots, unavailable slots, and conflicts

Scenario: Consider Teacher Availability While Creating a Batch or Schedule
  Given the Admin is assigning a teacher to a proposed batch or session schedule
  When the proposed time falls outside the teacher's configured availability
  Then the system should display an availability warning and prevent assignment without an authorized override

Scenario: Prevent Teacher Assignment on Existing Schedule Conflict
  Given a teacher already has a confirmed session at a specific date and time
  When an Admin attempts to assign the teacher to another batch during that time
  Then the system should block the assignment and prevent overlapping schedules
```

---

### Module 10: Course Material Creation & Secure Consumption ✅ *(Completed — Dec 16, 2026)*

> **Implemented**: `src/SSH/migrations/phase2_modules_3_5_10_finance.sql` (✅ **all SQLs executed cleanly in Supabase** — `course_material_templates`, `course_materials` with idempotent columns, status constraint & `(SELECT auth.uid())` RLS policies), `src/SSH/src/lib/api/courseMaterials.ts` (full template & material CRUD: `deleteCourseMaterialTemplate`, `deleteCourseMaterial`, `duplicateCourseMaterial`, `extractLmsMeta`, snapshot `version_history` & `published_snapshot`, collaborative multi-edit `Changes Requested` / `Pending Approval` / `Published`, `sanitizeVideoEmbedUrl`), `src/SSH/src/lib/materialDiff.ts` (`computeWordDiff`, `stripHtmlForDiff`), `src/SSH/src/components/materials/SecureMaterialViewer.tsx` (industry-standard split-pane LMS Reader with collapsible Curriculum Syllabus Sidebar, `localStorage` lesson progress, `Previous` / `Mark Lesson Complete` / `Next` navigation, `pdfjs-dist` Canvas viewer, sanitized rich HTML academic reader for `Published` lessons, color-coded tracked-change diffs during review, zero download controls & no OfficeApps external leak), and `src/SSH/src/components/materials/CourseMaterialManagement.tsx` (`SafeReactQuill` WYSIWYG template authoring, complete Template CRUD modal with presets/reorder/types, LMS syllabus metadata, Syllabus vs. Grid view, Duplicate/Delete, version history restore, course-scoped Teacher `/dashboard/teacher/courses` access, Teacher Admin `/dashboard/teacher_admin/materials` collaborative edits, `/admin/materials`, `/materials/:materialId`, and Student Portal `materials` tab readiness, gated by Module 12 `course_materials_drm`).

#### 10.1 Template Definition & Review Lifecycle (Gherkin Scenarios)

```gherkin
Feature: Course Material Template Definition and Approval Workflow

Scenario: Business Admin defines a course material template
  Given I am logged into the Business Admin portal
  And I navigate to the Course Settings section
  When I configure and save a UI-based course material template
  Then the template structure must be saved to the database
  And become available for assigned teachers when no course materials exist

Scenario: Teacher drafts and submits course material using the template
  Given I am logged into the teacher portal
  And I navigate to an assigned course with no uploaded materials
  When I initialize the material using the defined template and submit for review
  Then the material status must update to "Pending Approval"
  And an email notification and in-portal alert must be dispatched to Business and Super Admins

Scenario: Admin approves or rejects the submitted course material
  Given I am logged into the Admin portal reviewing a "Pending Approval" submission
  When I click "Approve"
  Then the material status must become "Published" and available for course delivery
  When I click "Reject" with mandatory feedback
  Then the material status must become "Changes Requested" and notify the teacher for resubmission
```

#### 10.2 Secure Material Consumption & DRM Controls (Gherkin Scenarios)

```gherkin
Feature: Secure Course Material Consumption

Scenario: Teacher views file-based course material securely
  Given I am logged into the teacher portal
  And I navigate to my assigned course
  When I select an uploaded course material (PDF, PowerPoint, or Image)
  Then the material must render directly within a viewer in the portal
  And the native browser context menu (right-click) should be disabled on the viewer
  And no "Download" or "Save As" buttons should be available or visible to the teacher

Scenario: Teacher accesses an external video link
  Given I am logged into the teacher portal
  And I navigate to my assigned course
  When I select a video course material sourced from an external link
  Then the video should play within an embedded frame or secure viewer within the portal
  And the portal must not provide any native controls or buttons to download the video locally

Scenario: Admin manages file-based uploads and external video links
  Given I am logged into the admin portal
  When I upload a supported file (PDF, PPT, Image), it must be securely stored in Supabase storage with database references
  When I provide an external video link (YouTube, OneDrive), it must save directly to the database without Supabase storage upload
```

---

### Module 11: The Teacher Admin Operational Suite ✅ *(Completed — Dec 3, 2026)*

The **Teacher Admin** role bridges academic instruction and administrative governance:
1. **Operational Dashboard**: Real-time batch metrics, teacher availability ratios, attendance alerts.
2. **Student Directory**: Student roster, enrollment approvals, batch transfers, and performance records.
3. **Teacher Management**: Teacher profiles, qualification records, availability tracking, and workload balancing.
4. **Curriculum & Courses**: Course catalogs, prerequisite trees, syllabus revisions.
5. **Course Assignment**: Drag-and-drop teacher-to-course and teacher-to-batch assignment matrix.
6. **Schedule Management**: Day/Week/Month/Year schedule generation, room/Zoom allocation.
7. **Availability Management**: Teacher shift tracking, recurring availability patterns, and substitute allocation.
8. **Certificates Queue**: Automated eligibility audits and bulk certificate approvals.
9. **Batch Management**: Batch creation, capacity capping, pricing tiers, and start/end timelines.
10. **Compliance & Safeguarding**: DBS/Garda vetting validity, safeguarding certifications, parental consent logs, plus Module 12-gated access to Module 5 Teacher Documents (`/dashboard/teacher_admin/documents`) and Policies & SOPs (`/dashboard/teacher_admin/policies`) including mandatory acknowledgment tracking.
11. **Gurukul Cluster Management**: Multi-center physical and virtual classroom allocations.

---

### Module 12: Super Admin Feature Toggle & Role Visibility Matrix (`/ssh-app/admin/permissions`) ✅ *(Completed — Dec 3, 2026)*

#### 12.1 Purpose & Scope
Extends the existing `/ssh-app/admin/permissions` (`AdminPermissionManagement.tsx`) into a unified **Feature Toggle & Role Visibility Control Center** exclusively managed by **Super Admin**. This allows the Super Admin to control whether and when any existing or new Phase 2 capability is visible across every role—including **`public`** (unauthenticated visitors).

- **Supported Target Roles**: `public` (anonymous visitors on `eyogi` and `ssh-app`), `student`, `parent`, `teacher`, `teacher_admin`, `business_admin`, and `admin` (`super_admin` always retains access to `/ssh-app/admin/permissions` to prevent self-lockout).
- **Complete Feature Coverage**: Every existing and Phase 2 capability must be registered as a toggleable feature, including:
  - *Public & Cross-Role Capabilities*: Guru / Teachers Directory (`/ssh-app/gurus`), Live Course Schedule Dashboard (`/ssh-app/schedule` — toggleable for `public` and every authenticated role), Public Policies Directory (`/ssh-app/policies`, `public_policies_directory`), Donation Engine & Tax Receipts, WhatsApp Sticky Button, Courses Catalog, Gurukuls, Blog, FAQs.
  - *LMS & Portal Capabilities*: Multi-Role Switcher, Teacher Onboarding & Mandatory NDA, Enterprise Document Library (`enterprise_document_library`), Irish-Law Legal Document Authoring (`legal_document_authoring`), Policy & SOP Management (`policy_sop_management`, including predefined Irish-law charity/children templates), `/ssh-app/admin/media` document storage integration, Bidirectional Feedback (Teacher-to-Student & Parent-to-Course), Quiz Management & Badges, Course Schedule Management, Teacher Availability Management, Course Materials & DRM Viewer, Teacher Admin 11-Module Suite (with gated Module 5 document/policy tabs), Invoice & Payment Management.
- **Granular Controls per Role**:
  - **Feature Enabled (`is_enabled`)**: Master ON/OFF toggle controlling route access, UI rendering, and feature availability.
  - **Menu Visibility (`menu_visible`)**: Controls whether the feature's navigation link appears in headers, sidebars, or portal menus.
  - **Scheduled Go-Live (`visible_from`)**: Optional UTC timestamp allowing Super Admin to pre-configure when a toggled-ON feature automatically becomes visible to that role.

#### 12.2 Gherkin Behavioral Scenarios

```gherkin
Feature: Super Admin Feature Toggle & Role Visibility Control

Scenario: Super Admin toggles a new feature OFF for Public users
  Given I am logged in as a Super Admin on "/ssh-app/admin/permissions"
  When I select the "public" role tab
  And I toggle OFF the "Public Live Course Schedule" or "Public Guru Directory" feature
  And I save the changes
  Then the navigation link for that feature must immediately disappear for unauthenticated visitors
  And direct navigation to that public route must render a feature-unavailable notice or redirect safely

Scenario: Super Admin enables a new capability for a specific role only (staged rollout)
  Given I am logged in as a Super Admin on "/ssh-app/admin/permissions"
  When I toggle ON "Quiz Management" for "teacher" and leave it OFF for "student" and "parent"
  Then teachers should see Quiz Management in their portal and navigation
  And students and parents should not see Quiz Management until Super Admin toggles it ON for their roles

Scenario: Super Admin schedules a future go-live date for a feature
  Given I am logged in as a Super Admin on "/ssh-app/admin/permissions"
  When I enable a feature for "student" and set "visible_from" to a future date and time
  Then students should not see the feature before that timestamp
  And the feature should automatically become visible once the current time reaches "visible_from"

Scenario: Non-Super Admin cannot access or modify feature toggles
  Given I am logged in as a Business Admin, Teacher Admin, or Teacher
  When I attempt to modify feature toggles in "/ssh-app/admin/permissions"
  Then the system must deny write access and restrict feature toggle controls to Super Admin only
```

---

## 4. Grounding in Active Codebase & Database Architecture

Every requirement in this PRD is mapped to the existing project structures, databases, and dependencies without breaking backwards compatibility:

### 4.1 Project 1 Context: eyogi (Next.js 15 App Router Frontend on Unified Supabase)
- **Supabase-Driven Public Pages**: Public pages in `src/app/(frontend)/` fetch content directly from Supabase (`page_settings`, `dynamic_menus`, `blog_posts`, `faqs`) using server components and ISR.
- **Decommissioned Dependencies**: Neon PostgreSQL (`DATABASE_URI`) and PayloadCMS (`@payloadcms/*`) are removed, simplifying the architecture.
- **Active Routing & Layout**: Public pages live in `src/app/(frontend)/`. The deprecated `/contact` page is removed and replaced by `WhatsAppStickyButton.tsx` in `src/app/(frontend)/layout.tsx`.
- **Donation Processing**: Next.js API `/api/donations/*` handles SumUp/Stripe checkout and webhooks, writing transactions directly into Supabase `donation_records`.


### 4.2 Project 2 Context: ssh (`src/SSH` Vite 7 + React 18 + Supabase PostgreSQL)
- **Active Tables & Schemas Utilized**:
  - `public.teachers`, `public.courses`, `public.batches`, `public.course_assignments`, `public.enrollments`, `public.attendance`, `public.parent_children`, `public.profiles`.
  - Field encryption via `src/SSH/src/lib/encryption.ts` for all minor student and parent data.
- **Active Navigation & Components Extended**:
  - `ContentManagement.tsx` (`/ssh-app/admin/content`): Single control plane for all new public/CMS pages and header/footer menu options, with dedicated sub-routes (`/admin/content/:tab`) for direct access and troubleshooting.
  - `MediaManagement.tsx` (`/ssh-app/admin/media`) & `media.ts`: Already separates `file_category = 'document'` (`documents/` path in Supabase `media` bucket via `storage-client.ts`); Module 5 expands this document storage and `media_files` metadata layer alongside a private/signed-URL tier for legal agreements and policies.
  - `ReceiptTemplateEditorModal.tsx` & `receiptGenerator.ts` (`/ssh-app/admin/donations/templates`): Provides the configurable PDF Header & Footer branding template architecture (layouts, logos, charity registration, colors, signatory block) reused/extended by Module 5 for Irish-law documents, policies, and SOPs.
  - `AdminSidebar.tsx`: Grouped into 7 collapsible categories (`People & Directory`, `Teacher Management`, `Academics & Learning`, `Content & Media`, `Finance & Billing`, `Analytics & Reporting`, `Compliance & Security`) and filtered dynamically by role permissions and feature toggles.
  - `AdminPermissionManagement.tsx` & `PermissionContext.tsx`: Extended to support `public` and `teacher_admin` roles, full Phase 1 & Phase 2 feature toggles (`is_enabled`, `menu_visible`, `visible_from`), and Super Admin-only write enforcement.
  - `InvoiceManagement.tsx` & `PaymentManagement.tsx`: Upgraded from `ComingSoon` placeholders to fully functional modules.
  - `src/SSH/src/contexts/AuthContext.tsx`: Extended to `MultiRoleContext.tsx` supporting concurrent role switching.

---

## 5. Phase 2 Implementation Roadmap (6 Structured Sub-Phases)

To ensure enterprise-grade delivery, zero downtime, and systematic quality assurance, implementation is structured into **6 discrete Sub-Phases**:

```mermaid
graph TD
    P1[Sub-Phase 1: Foundation, Public UI & SumUp Donations] --> P2[Sub-Phase 2: Multi-Role Engine & Teacher Onboarding NDA]
    P2 --> P3[Sub-Phase 3: Public Guru Directory & Document Library]
    P3 --> P4[Sub-Phase 4: Course Schedule & Teacher Availability]
    P4 --> P5[Sub-Phase 5: Quiz Management & Motivational Badging]
    P5 --> P6[Sub-Phase 6: Course Materials DRM, Feedback & Teacher Admin]
```

### Sub-Phase 1: Foundation, Public Portal Redesign & Automated SumUp Donations
- **Scope**:
  - Public UI overhaul (Home, About, Blog, FAQs).
  - Deprecate `/contact`; implement fixed `WhatsAppStickyButton.tsx` on bottom right.
  - Create PayloadCMS collection `DonationRecords` in Neon PostgreSQL.
  - Frontend donation form collecting *First Name, Last Name, Email, Phone*, amount, and dedication.
  - Next.js API `/api/donations/checkout` launching SumUp/Stripe session.
  - Webhook listener `/api/donations/sumup-webhook` with HMAC signature verification.
  - Automated PDF tax receipt generator (`pdf-lib`) and email delivery worker.
  - Admin donation ledger with CSV/Excel export.

### Sub-Phase 2: Multi-Role Identity Engine & Teacher Onboarding with Mandatory NDA ✅ *(Completed — Dec 16, 2026; Multi-Role & Module 12 Dec 3, Teacher NDA Onboarding Dec 16)*
- **Scope**:
  - ✅ Supabase schema migrations applied cleanly in live Supabase (`src/SSH/migrations/phase2_02_user_roles.sql`, `src/SSH/migrations/phase2_modules_8_9_11_12.sql`, & `src/SSH/migrations/phase2_modules_3_5_10_finance.sql` — ✅ **all SQLs executed cleanly**): `user_roles`, `profiles` onboarding columns, `document_signatures` (with `signature_data_url`), and `trg_validate_teacher_assignment`.
  - ✅ `MultiRoleContext.tsx`, `userRoles.ts`, and `RoleSwitcherDropdown.tsx` (in responsive MacBook Air/compact `GlossyHeader.tsx`, `PortalPillNav.tsx`, & `AdminSidebar.tsx`) for seamless context switching without logout, with `PermissionContext.tsx` (`loadedRole === activeRole` zero-flash readiness), `usePermissions.ts`, `ProtectedRoute.tsx`, `AdminProtectedRoute.tsx`, and `DashboardPage.tsx` evaluating `activeRole`.
  - ✅ **Super Admin Feature Toggle Matrix (`/ssh-app/admin/permissions`)**: Extended `permissions` and `role_permissions` (`src/SSH/migrations/phase2_modules_8_9_11_12.sql`) to support `public` and `teacher_admin` roles, `is_enabled` / `menu_visible` / `visible_from` controls, and zero-flash `<FeatureGate>` enforcement across `ssh-app`.
  - ✅ Default & teacher-specific document management in interconnected `document_library` (`EnterpriseDocumentLibrary.tsx`, `LegalDocumentBuilder.tsx`).
  - ✅ Teacher registration & signing flow (`WebsiteAuthContext.tsx`, `WebsiteAuthModal.tsx` `'nda'` step, `TeacherDocumentsPanel.tsx`) with Draw/Upload signature capture (`SignaturePadInput.tsx`), embedded electronic NDA signing (`EmbeddedNDAModal.tsx`), signed PDF regeneration, and locked profile NDA indicator (`TeacherDashboard.tsx`, `ComplianceChecklist.tsx`).
  - ✅ Database trigger `trg_validate_teacher_assignment` and API guard (`assertTeacherApprovedForAssignment` in `courseAssignments.ts`) preventing unapproved teachers from course assignment.
  - ✅ Unified Admin & Teacher Admin Onboarding/NDA/Compliance Hub (`TeacherApprovalQueue.tsx` mounted under `/ssh-app/admin/teacher-approvals` & `/admin/teachers` `Approvals, NDAs & Compliance` tab, plus **Signed Documents & Signature Verification** view inside `/admin/teachers/:teacherId` `TeacherDetailView.tsx`).
  *(Note: Sub-Phases 3–6 register all new features in `/ssh-app/admin/permissions` so Super Admin can toggle every capability ON/OFF per role, including `public`.)*

### Sub-Phase 3: Public Guru Directory, SEO Profiles & Enterprise Document Library (`ssh-app` Only) ✅ *(Completed — Dec 16, 2026; Module 4 Dec 3, Module 5 Dec 16)*
- **Scope**:
  - ✅ Hosted strictly under **`ssh-app`** (`src/SSH/`), **not** in `eyogi-main` (root Next.js).
  - ✅ Public `/gurus` and `/teachers` directory (`/ssh-app/gurus`, `/ssh-app/gurus/:slug`, `/ssh-app/teachers`) with tile grid, rich modal overlay, and `JSON-LD Person` structured data schema (`GurusPage.tsx`, `gurus.ts`).
  - ✅ Admin CRUD (`GuruManagement.tsx` at `/ssh-app/admin/gurus`) linked to `profiles` (`role = 'teacher'`), Header/Footer menu integration, and `public_guru_directory` feature toggle.
  - ✅ Expanded `/ssh-app/admin/media` (`MediaManagement.tsx` `?category=document` + private `documents-secure` bucket tier) and executed `phase2_modules_3_5_10_finance.sql` in live Supabase (✅ **all SQLs executed cleanly**) for `document_templates`, `document_library`, `generated_documents`, `document_assignments`, `policies_sops`, and `policy_acknowledgments`.
  - ✅ Implemented Admin Irish-law document builder (`LegalDocumentBuilder.tsx`, `irishLawTemplates.ts`, `legalDocumentGenerator.ts`) with deduplicated clean templates, smart non-student party search, President/Secretary Draw & Upload signatures (`SignaturePadInput.tsx`), clean signature blocks (no visible hash string), live pre-finalization preview, predefined PDF header/footer branding modeled on `/ssh-app/admin/donations/templates`, and dual dispatch via Email (`sendEmailViaAPI`) or Teacher NDA Workflow (`TeacherDocumentsPanel.tsx`).
  - ✅ Implemented HR-style Policy & SOP Management (`PolicyManagement.tsx` at `/ssh-app/admin/policies`, `/policies`, `/policies/:slug` via `PublicPoliciesPage.tsx`) with 10 predefined Irish-law charity & children templates (*Children First Act 2015*, *National Vetting Bureau Acts*, *Charities Act 2009*, *Data Protection Act 2018*, *Protected Disclosures (Amendment) Act 2022*), versioning, review cycles, branded PDF export, and mandatory role-based acknowledgment tracking.
  - ✅ Bound all Module 5 capabilities (`enterprise_document_library`, `legal_document_authoring`, `policy_sop_management`, `public_policies_directory`) to **Module 12 (`/ssh-app/admin/permissions`)**, **Module 11 (`TeacherAdminDashboard.tsx`)**, dedicated routes, dedicated sidebar menu options, and centralized `/ssh-app/admin/content` page/menu control.

### Sub-Phase 4: Course Schedule, Public Live Schedule & Teacher Availability Management ✅ *(Completed — Dec 3, 2026)*
- **Scope**:
  - ✅ Supabase schemas (`src/SSH/migrations/phase2_modules_8_9_11_12.sql` — ✅ **all SQLs executed cleanly in Supabase**): `teacher_availability` (specific & recurring slots), `course_schedules`, and safe public schedule view (`public_course_schedule_view`) exposing seat counts without student PII.
  - ✅ **Public Live Course Schedule Dashboard** (`PublicSchedulePage.tsx` at `/ssh-app/schedule` & `/ssh-app/schedule/:scheduleId`): Live schedule view with real-time **number of seats available** per batch/session and a direct **"Enroll Now"** link option to `/courses/:courseId?batch=:batchId`.
  - ✅ Teacher Availability Portal (`TeacherAvailabilityCalendar.tsx`, `TeacherAvailabilityManager.tsx`, plus per-teacher **Availability** quick-access from `/ssh-app/admin/teachers`): Manage availability, mark dates unavailable, view assigned sessions alongside available slots.
  - ✅ Admin Master Schedule Calendar (`MasterCalendarView.tsx`, `ScheduleManagement.tsx`) across Day, Week, Month, and Year views.
  - ✅ Automated session generation for active batches (`schedules.ts`).
  - ✅ Real-time conflict detection engine (`scheduleConflictDetector.ts` & `check_schedule_conflict`) preventing teacher double-booking and checking availability during batch creation.

### Sub-Phase 5: Quiz Management System & Motivational Badging Engine ✅ *(Completed — Dec 3, 2026)*
- **Scope**:
  - ✅ Supabase schemas (`src/SSH/migrations/phase2_modules_4_6_7.sql`): `quizzes`, `quiz_questions`, `quiz_attempts`, `student_badges`.
  - ✅ Teacher & Admin Quiz Manager (`QuizManager.tsx` at `/ssh-app/admin/quizzes`): Active batch enforcement (`publishQuizToBatch` blocks inactive batches), quiz cloning, grading, and `quiz_management` feature toggle.
  - ✅ Student/Parent Quiz Runner (`QuizRunnerPage.tsx` at `/ssh-app/quizzes/:quizId`) & Student Badges (`StudentQuizzesAndBadges.tsx`): Draft saving, final submission, automatic score percentage calculation, and automated `EXCELLENCE_80_PLUS` badge awarding strictly for scores $>80\%$.

### Sub-Phase 6: Course Materials (DRM), Bidirectional Feedback & Teacher Admin Suite ✅ *(Completed — Dec 16, 2026; Modules 6 & 11 Dec 3, Module 10 DRM & Finance Dec 16)*
- **Scope**:
  - ✅ Industry-standard Course Material & Template CRUD (`CourseMaterialManagement.tsx`, `courseMaterials.ts`, `materialDiff.ts`): full template builder CRUD (presets, section reorder/type/required toggles, delete), `SafeReactQuill` WYSIWYG authoring with structured LMS syllabus metadata (`module_name`, `lesson_order`, `duration_minutes`, `difficulty_level`), Syllabus vs. Grid view, Duplicate & Delete flows, bidirectional multi-edit Teacher <-> Teacher Admin collaboration (`Draft` / `Send to Teacher for Edits` / `Approve & Publish`), color-coded tracked diffs (`stripHtmlForDiff` + `computeWordDiff`, stripped once `Published`), snapshot version history restore, course-scoped Teacher `/dashboard/teacher/courses` access, and Student Portal `materials` tab wiring.
  - ✅ Industry-standard Split-Pane LMS Reader (`SecureMaterialViewer.tsx`): collapsible Curriculum Syllabus Sidebar, `localStorage` lesson completion progress (`Previous Lesson`, `Mark Lesson Complete`, `Next Lesson`), sanitized rich HTML academic reader for `Published` lessons, `pdfjs-dist` Canvas viewer, disabled right-click context menu, `Ctrl/Cmd+S/P/U` blocking, no OfficeApps download leak, and sanitized external video streaming (`sanitizeVideoEmbedUrl`).
  - ✅ Bidirectional Feedback (`FeedbackHub.tsx` at `/ssh-app/admin/feedback`, `feedback.ts`): `student_course_feedback` (Teacher-to-Student) and `parent_course_feedback` (Parent-to-Course) with role-restricted visibility and `bidirectional_feedback` feature toggle.
  - ✅ Dedicated Teacher Admin Portal (`TeacherAdminDashboard.tsx`) with 11 operational modules (plus `documents` and `policies`) at `/dashboard/teacher_admin` and `/dashboard/teacher_admin/:module`.
  - ✅ Full implementation of `InvoiceManagement.tsx` and `PaymentManagement.tsx` (`invoicesAndPayments.ts`) replacing `ComingSoon` placeholders, gated by `invoice_management` and `payment_management`.

### Module 13: Member Management, Admin Donations & Receipts, Financial Reporting & Enterprise Course Executive View ✅ *(Completed — Dec 4, 2026)*
- **Scope**:
  - ✅ **Member Management (`/ssh-app/admin/members`)**: Full CRUD member directory (`MemberManagement.tsx`, `members.ts`) with automated `EYGI/MEM/YYYY/MM/[Increment]` ID generation, payment amount/frequency (`Monthly`/`Annually`), and `member_management` feature toggle.
  - ✅ **Donations & Receipt Generation (`/ssh-app/admin/donations`, `/donations/issue`, `/donations/:receiptId/reissue`, `/donations/templates`, `/donations/templates/new`, `/donations/templates/:templateId/edit`)**: `DonationReceiptManagement.tsx`, `ReceiptTemplateEditorModal.tsx`, `receipts.ts`, and `receiptGenerator.ts` supporting Membership Dues & One-Off Donations, `EYGI/REC/YYYY/MM/XXXX` 4-digit receipt numbering, pre-issue live receipt preview, PDF storage in dedicated `receipts` Supabase Storage bucket, automatic email delivery + resend + Edit & Reissue workflow, and `donation_receipt_management` feature toggle.
  - ✅ **Financial Dashboard & Audit Reporting (`/ssh-app/admin/finance`)**: `FinancialDashboard.tsx` with Board-ready Executive & Public Summary (Total Revenue, Membership Growth, Recurring vs. One-Off Ratio, Expenses & Net Health, 6-month trend) and Detailed Audit View (date/donor/method filters + CSV/PDF export), controlled via `financial_dashboard` feature toggle.
  - ✅ **Enterprise Course Executive Dashboard (`/ssh-app/admin/courses-overview`, `/ssh-app/admin/course-executive`, & `AdminDashboard.tsx`)**: `EnterpriseCourseDashboard.tsx` and `courseExecutive.ts` providing single-snapshot & detailed batch/student drill-down (batches via `batch_courses`, enrollments, completed classes, overall & per-student attendance, decrypted Name/Age/Location), optional Gurukul-filtered Course selector in `BatchModal.tsx`, and `enterprise_course_dashboard` feature toggle.
  - ✅ **Schedule Calendar & Permissions UX**: Thicker `font-extrabold` course titles and deterministic 8-theme gradient tiles in `/ssh-app/schedule` (`MasterCalendarView.tsx`), plus permission search filtering in `/ssh-app/admin/permissions` (`AdminPermissionManagement.tsx`).

