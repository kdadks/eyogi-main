# 📋 Product Requirements Document (PRD): Automated Student Enrollment Workflow
> **Project**: SSH Gurukul University LMS (`src/SSH` / `/ssh-app/`)  
> **Feature**: Automated Student Enrollment Post-Registration  
> **Author**: Antigravity Product & Technical Architecture Team  
> **Date**: December 3, 2026  
> **Status**: Draft for Review & Implementation  

---

## 1. Executive Summary & Strategic Objective

### 1.1 Problem Statement
In the current `ssh-app` (`src/SSH/`) implementation, **every student course enrollment requires manual administrative (or teacher) approval** before the enrollment becomes active (`status: 'approved'`):
1. **Signup-Time Enrollments** (`requestEnrollmentAtSignup` in `WebsiteAuthModal.tsx`) create `enrollments` rows with `status: 'pending'`.
2. **Post-Login Enrollments** (`enrollInCourse` and `enrollInCourseWithoutPrerequisites` across `CourseDetailPage.tsx`, `StudentDashboard.tsx`, and `ParentsDashboard.tsx`) also create `enrollments` rows with `status: 'pending'`, even after the student's or child's account has already been verified and activated (`profiles.status = 'active'`).
3. As a result, admins must perform a **two-step manual approval**: first approving the user registration (`AdminUserManagementNew.tsx`), and then separately approving every course enrollment (`EnrollmentManagement.tsx` or `TeacherStudentManagement.tsx`). This creates unnecessary administrative overhead and delays student access to courses.

### 1.2 Objective
Automate the student enrollment approval workflow so that **once a student (or parent-managed child) registration is successfully approved/active, course enrollments are automatically approved (`status: 'approved'`)** without requiring manual admin intervention in `EnrollmentManagement.tsx`.

### 1.3 Non-Goals & Unchanged Workflows
Per product requirements, **all remaining workflows remain unchanged**:
- **Registration & Account Verification**: New registrations (`WebsiteAuthContext.tsx` `signUp`, `createChild` in `children.ts`, `recordConsent`) continue to follow the existing registration, ID generation, field encryption, consent capture, and account activation workflow (`pending_verification` $\rightarrow$ `active` via `AdminUserManagementNew.tsx`).
- **Email Notifications**: All existing email triggers, templates, and delivery endpoints (`/api/auth/welcome`, `/api/auth/register`, `sendActivationEmail`, `sendChildAddedNotifications`, `sendChildActivationNotificationToParent`, `sendParentEnrollmentConfirmation`, `sendEnrollmentStatusEmail`, `sendAdminEnrollmentNotification`) remain intact, with enrollment confirmation emails reflecting immediate approval rather than a pending review state.
- **Course Prerequisites & Duplicate Guards**: Prerequisite checks (`checkCoursePrerequisites`) and duplicate enrollment prevention (`pending` / `approved` / `completed`) continue to be enforced.
- **Admin/Teacher Visibility & Overrides**: `EnrollmentManagement.tsx` and `TeacherStudentManagement.tsx` remain available for viewing all enrollments, handling rejections/cancellations, or managing exceptions.

---

## 2. Current State Audit (`src/SSH/` Codebase Scan)

A scan of `src/SSH/src/` identified the following active registration, activation, and enrollment touchpoints:

| Area | File & Symbol | Current Behavior | Gap / Change Needed |
| :--- | :--- | :--- | :--- |
| **User Signup** | [WebsiteAuthContext.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/contexts/WebsiteAuthContext.tsx) (`signUp`) | Inserts `profiles` with `status: 'pending_verification'`, sends `/api/auth/welcome` and `/api/auth/register` emails. | **Keep unchanged.** |
| **Signup Wizard (Child & Course)** | [WebsiteAuthModal.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/auth/WebsiteAuthModal.tsx) (`handleChildSubmit`, `handleCourseEnroll`) | Parent adds child via `createChild()` + `recordConsent()`. Step 3 calls `requestEnrollmentAtSignup(courseId, studentId)`. | Keep wizard & consent unchanged; update completion copy if auto-approved or pending account activation. |
| **Signup-Time Enrollment API** | [enrollments.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/enrollments.ts) (`requestEnrollmentAtSignup`) | Inserts `enrollments` with `status: 'pending'` and sends `sendAdminEnrollmentNotification`. | Must auto-approve once registration is active (either on activation if account is `pending_verification`, or immediately if account is already `active`). |
| **Standard Enrollment API** | [enrollments.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/enrollments.ts) (`enrollInCourse`, `enrollInCourseWithoutPrerequisites`) | Checks `profiles.status === 'active'` and `checkCoursePrerequisites()`, then inserts `enrollments` with `status: 'pending'`. Sends `sendParentEnrollmentConfirmation` or `sendEnrollmentSubmissionEmail`, plus `sendAdminEnrollmentNotification`. | Change inserted `status` from `'pending'` to **`'approved'`** and trigger approval/confirmation email (`sendEnrollmentStatusEmail(id, 'approved')` / parent confirmation) instead of "pending submission" copy. |
| **Teacher Enrollment API** | [enrollments.ts](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/lib/api/enrollments.ts) (`enrollStudentByTeacher`) | Already inserts `enrollments` with `status: 'approved'`. | **Keep unchanged** (reference pattern). |
| **Account Activation (Admin)** | [AdminUserManagementNew.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/AdminUserManagementNew.tsx) (`handleActivateUser`) | Updates `profiles.status = 'active'` and calls `sendActivationEmail(userId)`. Does **not** touch `enrollments`. | When a student/child account transitions to `'active'`, automatically transition any `pending` signup enrollments for that student to `'approved'` and send enrollment confirmation email(s). |
| **Course Detail Page** | [CourseDetailPage.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/CourseDetailPage.tsx) (`handleEnroll`, `handleChildSelection`) | Calls `enrollInCourse()`. Student toast says *"Enrollment request submitted! You will receive confirmation once approved."* | Update toast message to reflect immediate enrollment confirmation. |
| **Student Dashboard** | [StudentDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/dashboard/StudentDashboard.tsx) (`handleEnrollment`) | Checks `user.status === 'active'`, calls `enrollInCourse()`, shows toast *"Successfully enrolled! Your enrollment is pending teacher approval."* | Update toast message to reflect immediate approved enrollment. |
| **Parent Dashboard** | [ParentsDashboard.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/dashboard/parents/ParentsDashboard.tsx) (`handleEnrollChild`) | Checks `selectedChild.status === 'active'`, calls `enrollInCourse()`, shows toast *"has been enrolled"*. | **Keep flow**; receives auto-approved enrollment from `enrollInCourse()`. |
| **Public Live Schedule** | [PublicSchedulePage.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/pages/PublicSchedulePage.tsx) | Links to `/courses/:courseId?batch=:batchId&action=enroll` and subscribes to `enrollments` Realtime changes. | **Keep unchanged**; Realtime `available_seats` will reflect approved enrollments immediately. |
| **Admin & Teacher Enrollment UI** | [EnrollmentManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/admin/EnrollmentManagement.tsx), [TeacherStudentManagement.tsx](file:///Users/prashant/Documents/Application%20directory/eyogi-main/src/SSH/src/components/teacher/TeacherStudentManagement.tsx) | Lists enrollments, filters by `pending`/`approved`/`rejected`/`completed`, allows manual approve/reject. | **Keep** for audit, manual overrides, rejection/cancellation, and legacy pending records. |

---

## 3. Target Workflow Architecture

```
Scenario A: Post-Registration Enrollment (Active Student / Active Child)
┌─────────────────────────────────────────────────────────────────────────┐
│ 1. Active Student or Parent initiates enrollment                        │
│    (CourseDetailPage / StudentDashboard / ParentsDashboard)             │
│                                                                         │
│ 2. Automated Guardrails (enrollInCourse):                               │
│    ├─ Verify profiles.status === 'active'                               │
│    ├─ Verify checkCoursePrerequisites() (no duplicate & prereqs met)    │
│    └─ (Optional/Recommended) Verify batch seat availability if batch set│
│                                                                         │
│ 3. Auto-Approval:                                                       │
│    └─ Insert enrollments row with status = 'approved'                   │
│                                                                         │
│ 4. Notifications (Preserved):                                           │
│    ├─ Send approved confirmation email to Student (or Parent if child)  │
│    └─ Send admin notification email (informational, no action needed)   │
└─────────────────────────────────────────────────────────────────────────┘

Scenario B: Signup-Time Enrollment (New Registration)
┌─────────────────────────────────────────────────────────────────────────┐
│ 1. New Student/Parent signs up via WebsiteAuthModal                     │
│    ├─ profiles created with status = 'pending_verification'             │
│    ├─ Welcome & Admin registration emails sent (unchanged)              │
│    └─ Step 3 course selection calls requestEnrollmentAtSignup()         │
│       └─ Inserts enrollments with status = 'pending'                    │
│                                                                         │
│ 2. Admin Approves Registration (AdminUserManagementNew.handleActivateUser)│
│    ├─ Updates profiles.status = 'active'                                │
│    ├─ Sends sendActivationEmail(userId) (unchanged)                     │
│    └─ NEW: Auto-approves all 'pending' enrollments for userId           │
│       ├─ Checks prerequisites (if any) & updates status = 'approved'    │
│       └─ Sends enrollment approval/confirmation email(s)                │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 4. Detailed Functional Requirements

### FR-1: Auto-Approve Standard Course Enrollments (`enrollInCourse` & `enrollInCourseWithoutPrerequisites`)
- **FR-1.1**: When `enrollInCourse(courseId, studentId)` or `enrollInCourseWithoutPrerequisites(courseId, studentId)` is called for an active student (`profiles.status === 'active'`), the `enrollments` record **must** be inserted with `status: 'approved'` instead of `'pending'`.
- **FR-1.2**: `enrollInCourse` **must** continue to enforce:
  1. `student.status === 'active'` (blocking `pending_verification`, `inactive`, or `suspended` accounts).
  2. `checkCoursePrerequisites(courseId, studentId)` (blocking duplicate active/pending/completed enrollments and unmet prerequisite courses/levels).
- **FR-1.3**: Cache invalidation (`queryCache.invalidatePattern('enrollments:.*')`) must execute immediately so `StudentDashboard`, `ParentsDashboard`, `EnrollmentManagement`, and `PublicSchedulePage` reflect the approved state.

### FR-2: Auto-Approve Signup-Time Enrollments Upon Account Activation
- **FR-2.1**: During registration in `WebsiteAuthModal.tsx`, `requestEnrollmentAtSignup(courseId, studentId)` continues to record the student's selected courses while `profiles.status === 'pending_verification'`.
- **FR-2.2**: When an admin activates a user in `AdminUserManagementNew.tsx` (`handleActivateUser`), after `profiles.status` is updated to `'active'`:
  - Any `pending` rows in `enrollments` where `student_id = userId` **must** be automatically updated to `status: 'approved'` (and `updated_at = now()`), provided `checkCoursePrerequisites` passes (or if no prerequisites block it).
  - If the activated user is a **Parent** who added child profiles during signup, or when a **Child** profile is activated, the corresponding child's `pending` enrollments are auto-approved upon that child's activation.
- **FR-2.3**: If `requestEnrollmentAtSignup` is ever called for a student whose `profiles.status` is already `'active'`, it should insert `status: 'approved'` directly.

### FR-3: Email Notification Continuity
- **FR-3.1**: All existing registration emails (`/api/auth/welcome`, `/api/auth/register`, `sendChildAddedNotifications`, `sendActivationEmail`, `sendChildActivationNotificationToParent`) **must** remain unchanged.
- **FR-3.2**: For auto-approved enrollments:
  - **Direct Student**: Send the approved enrollment confirmation email (`sendEnrollmentStatusEmail(enrollmentId, 'approved')` via `enrollment-email.ts`) instead of the "pending review" submission email (`sendEnrollmentSubmissionEmail`).
  - **Parent-Initiated / Child Enrollment**: Send confirmation to the parent (`sendParentEnrollmentConfirmation` and/or `sendEnrollmentStatusEmail(enrollmentId, 'approved')`, which already routes to `parent.email` when `student.parent_id` is set).
  - **Admin Notification**: Continue calling `sendAdminEnrollmentNotification(enrollmentId)` as an informational alert so admins remain aware of new enrollments without needing to approve them.
- **FR-3.3**: Email failures **must remain non-blocking** (logged as warnings/errors without rolling back the approved enrollment).

### FR-4: Frontend UI & Toast Messaging Alignment
- **FR-4.1**: Update user-facing confirmation messages so they no longer tell active students to wait for teacher/admin enrollment approval:
  - `CourseDetailPage.tsx`: Update *"Enrollment request submitted! You will receive confirmation once approved."* $\rightarrow$ *"Successfully enrolled! Your enrollment is confirmed."*
  - `StudentDashboard.tsx`: Update *"Successfully enrolled! Your enrollment is pending teacher approval."* $\rightarrow$ *"Successfully enrolled in the course!"*
- **FR-4.2**: Keep `EnrollmentManagement.tsx` and `TeacherStudentManagement.tsx` functional so admins and teachers can still view enrolled students, filter by status, or manually reject/cancel an enrollment if needed.

### FR-5: Auditability & Concurrency Guardrails
- **FR-5.1**: Auto-approved enrollments must record `enrolled_at`, `created_at`, and `updated_at` timestamps cleanly.
- **FR-5.2**: Duplicate clicks or concurrent calls to `enrollInCourse` must remain protected by `checkCoursePrerequisites` (and database uniqueness/idempotency where applicable) so a student cannot be double-enrolled in the same course.
- **FR-5.3**: When a course is linked to a specific batch with a `max_students` cap (e.g., via `PublicSchedulePage.tsx` / `batches`), enrollment must not exceed available seats if batch assignment is part of the flow.

---

## 5. Non-Functional Requirements

- **Security & RLS**: All `enrollments` inserts and updates must comply with existing Supabase RLS policies (`20261124_publishable_secret_rls.sql`) and field-level encryption (`encryption.ts`) for student/parent PII in emails.
- **Performance**: Auto-approval adds zero extra round-trips for post-registration enrollments (single `INSERT` with `status: 'approved'`). Account activation adds at most one batched `UPDATE` for pending enrollments of the activated student.
- **Backward Compatibility**: Existing `pending` enrollments created prior to this release remain visible in `EnrollmentManagement.tsx` and can still be bulk-approved or individually updated.

---

## 6. Acceptance Criteria (Gherkin Scenarios)

```gherkin
Feature: Automated Student Enrollment Post-Registration

  Scenario 1: Active student enrolls in a course with met prerequisites
    Given a student is logged in with profiles.status = "active"
    And the student meets all prerequisites for "Sanskrit Level 1"
    When the student clicks "Enroll" on CourseDetailPage or StudentDashboard
    Then a new enrollment record is created with status = "approved"
    And the student sees an immediate enrollment confirmation toast
    And the student receives the approved enrollment confirmation email
    And the admin receives an informational enrollment notification email

  Scenario 2: Parent enrolls an active child in a course
    Given a parent is logged in and selects a child with profiles.status = "active"
    And the child meets all prerequisites for the selected course
    When the parent confirms enrollment from ParentsDashboard or CourseDetailPage
    Then a new enrollment record is created with status = "approved"
    And the parent receives the enrollment confirmation email
    And the admin receives an informational enrollment notification email

  Scenario 3: New student registers and selects a course during signup
    Given a new student completes WebsiteAuthModal with a selected course
    Then profiles.status is set to "pending_verification"
    And enrollments.status is initially set to "pending"
    And welcome and admin registration emails are sent as before
    When an admin activates the student in AdminUserManagementNew
    Then profiles.status becomes "active"
    And the student's pending enrollment automatically transitions to status = "approved"
    And the student receives both the account activation email and enrollment approval email

  Scenario 4: Unactivated student attempts post-signup enrollment
    Given a student has profiles.status = "pending_verification"
    When the student attempts to call enrollInCourse via StudentDashboard or API
    Then the enrollment is blocked with an account verification required error
    And no enrollment record is created
```

---

## 7. Implementation & Verification Checklist

### Files Targeted for Implementation (Next Phase)
1. `src/SSH/src/lib/api/enrollments.ts`:
   - Update `enrollInCourse` & `enrollInCourseWithoutPrerequisites` to insert `status: 'approved'` and send approval confirmation email.
   - Add helper `autoApprovePendingEnrollmentsForStudent(studentId: string)` for use during account activation.
2. `src/SSH/src/components/admin/AdminUserManagementNew.tsx`:
   - Call `autoApprovePendingEnrollmentsForStudent(userId)` inside `handleActivateUser` after setting `profiles.status = 'active'`.
3. `src/SSH/src/pages/CourseDetailPage.tsx` & `src/SSH/src/pages/dashboard/StudentDashboard.tsx`:
   - Update success toast copy from "pending approval" to "confirmed/enrolled".
4. `src/SSH/src/lib/enrollment-email.ts` & `src/SSH/src/lib/parent-child-email.ts`:
   - Verify email copy/subject alignment (no structural changes to email transport).

### Verification Gates
- `cd src/SSH && npm run type-check && npm test && npm run lint`
- `yarn build:ssh` (syncing updated bundle to `public/ssh-app/`)
- End-to-end manual/automated verification of Scenarios 1–4 in local dev.
