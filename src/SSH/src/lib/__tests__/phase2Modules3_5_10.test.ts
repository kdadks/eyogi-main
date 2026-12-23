// @vitest-environment jsdom
import React from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect, vi, beforeEach } from 'vitest'

const { mockFrom, mockStorageFrom } = vi.hoisted(() => {
  return {
    mockFrom: vi.fn(),
    mockStorageFrom: vi.fn(),
  }
})

vi.mock('../supabase', () => ({
  supabase: {
    from: mockFrom,
    storage: { from: mockStorageFrom },
    auth: { getSession: vi.fn(async () => ({ data: { session: null } })), getUser: vi.fn(async () => ({ data: { user: null } })) },
  },
  supabaseAdmin: {
    from: mockFrom,
    storage: { from: mockStorageFrom },
    auth: { getSession: vi.fn(async () => ({ data: { session: null } })), getUser: vi.fn(async () => ({ data: { user: null } })) },
  },
}))

vi.mock('pdfjs-dist', () => ({
  version: '4.0.0',
  GlobalWorkerOptions: { workerSrc: '' },
  getDocument: vi.fn(() => ({ promise: Promise.resolve({ numPages: 1, getPage: vi.fn() }) })),
}))

import {
  DEFAULT_IRISH_LAW_LEGAL_TEMPLATES,
  DEFAULT_IRISH_LAW_POLICY_TEMPLATES,
  resolveMergePlaceholders,
} from '../data/irishLawTemplates'
import { generateBrandedDocumentPDF } from '../pdf/legalDocumentGenerator'
import {
  computeCourseOverviewTotals,
  generateEnterpriseCourseOverviewPDF,
} from '../pdf/courseOverviewPdf'
import { validateDocumentFile, getDocumentTemplates, stripTemplateJurisdictionSuffix } from '../api/documents'
import {
  deleteCourseMaterial,
  deleteCourseMaterialTemplate,
  duplicateCourseMaterial,
  extractLmsMeta,
  reviewCourseMaterial,
  saveCourseMaterial,
  sanitizeVideoEmbedUrl,
} from '../api/courseMaterials'
import { computeWordDiff, stripHtmlForDiff } from '../materialDiff'
import {
  assertTeacherApprovedForAssignment,
  getTeacherOnboardingQueue,
  getTeacherOnboardingState,
  getTeacherSignedDocumentsForAdmin,
} from '../api/teacherOnboarding'
import { validateStorageUploadFile } from '../storage-client'
import { escapeHtml, sanitizeHtml, sanitizePostgrestSearch } from '../../utils/sanitize'
import { DEFAULT_FEATURE_CATALOG } from '../featureFlags'
import SecureMaterialViewer from '../../components/materials/SecureMaterialViewer'
import TeacherAvailabilityCalendar from '../../components/teacher/TeacherAvailabilityCalendar'

describe('Phase 2 Modules 3, 5, 10 & Security Hardening', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('Module 3: blocks course assignment for unapproved teachers and allows approved teachers', async () => {
    mockFrom.mockReturnValueOnce({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: {
              id: 't-1',
              role: 'teacher',
              status: 'pending_verification',
              onboarding_stage: 'nda_signed',
              is_approved: false,
            },
            error: null,
          }),
        }),
      }),
    })

    await expect(assertTeacherApprovedForAssignment('t-1')).rejects.toThrow(
      'Teacher cannot be assigned to courses until account is verified and approved',
    )

    mockFrom.mockReturnValueOnce({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: {
              id: 't-2',
              role: 'teacher',
              status: 'active',
              onboarding_stage: 'approved',
              is_approved: true,
            },
            error: null,
          }),
        }),
      }),
    })

    await expect(assertTeacherApprovedForAssignment('t-2')).resolves.toBeUndefined()
  })

  it('Module 5: includes Irish-law legal templates without jurisdiction suffixes, deduplicates LOV rows, and resolves placeholders', async () => {
    expect(DEFAULT_IRISH_LAW_LEGAL_TEMPLATES.length).toBeGreaterThanOrEqual(5)
    expect(
      DEFAULT_IRISH_LAW_LEGAL_TEMPLATES.every(
        (t) =>
          t.jurisdiction === 'Ireland' &&
          t.governing_law_clause.includes('Ireland') &&
          !/\(Ireland/i.test(t.title),
      ),
    ).toBe(true)

    expect(stripTemplateJurisdictionSuffix('Teacher NDA (Ireland)')).toBe('Teacher NDA')
    expect(stripTemplateJurisdictionSuffix('GDPR DPA (Ireland / EU)')).toBe('GDPR DPA')

    mockFrom.mockReturnValueOnce({
      select: () => ({
        order: () => ({
          order: async () => ({
            data: [
              { id: '1', title: 'Teacher & Educator Non-Disclosure Agreement (Ireland)', is_system_template: true },
              { id: '2', title: 'Teacher & Educator Non-Disclosure Agreement', is_system_template: true },
              { id: '3', title: 'GDPR Data Processing Addendum (Ireland / EU)', is_system_template: true },
            ],
            error: null,
          }),
        }),
      }),
    })
    const deduped = await getDocumentTemplates()
    expect(deduped.map((t) => t.title)).toEqual([
      'Teacher & Educator Non-Disclosure Agreement',
      'GDPR Data Processing Addendum',
    ])

    expect(DEFAULT_IRISH_LAW_POLICY_TEMPLATES.length).toBeGreaterThanOrEqual(10)
    const statutes = DEFAULT_IRISH_LAW_POLICY_TEMPLATES.map((p) => p.statutory_reference).join(' ')
    expect(statutes).toContain('Children First Act 2015')
    expect(statutes).toContain('Charities Act 2009')
    expect(statutes).toContain('Data Protection Act 2018')
    expect(statutes).toContain('National Vetting Bureau')
    expect(statutes).toContain('Protected Disclosures')

    const resolved = resolveMergePlaceholders('Hello {{party_full_name}} ({{party_email}})', {
      party_full_name: 'Aoife Murphy',
      party_email: 'aoife@example.ie',
    })
    expect(resolved).toBe('Hello Aoife Murphy (aoife@example.ie)')
  })

  it('Module 5: generates multi-page branded PDF using predefined Header & Footer config', async () => {
    const longBody = Array.from({ length: 80 }, (_, idx) => `Clause ${idx + 1}: Governed by Irish law.`).join('\n')
    const pdf = await generateBrandedDocumentPDF({
      referenceNumber: 'EYGI/DOC/2026/12/0001',
      title: 'Teacher & Educator Non-Disclosure Agreement',
      documentTypeLabel: 'Teacher & Educator Non-Disclosure Agreement',
      jurisdiction: 'Ireland',
      effectiveDate: '2026-12-16',
      partyName: 'Aoife Murphy',
      partyEmail: 'aoife@example.ie',
      bodyText: longBody,
      signedByName: 'Aoife Murphy',
      signedAt: '2026-12-16T10:00:00Z',
      signatureHash: 'abcdef1234567890abcdef1234567890',
    })

    expect(pdf.getNumberOfPages()).toBeGreaterThanOrEqual(2)
  })

  it('Module 10: sanitizes video embed URLs, enforces rejection feedback, and renders DRM viewer without downloads', async () => {
    expect(sanitizeVideoEmbedUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&modestbranding=1',
    )
    expect(sanitizeVideoEmbedUrl('javascript:alert(1)')).toBeNull()
    expect(sanitizeVideoEmbedUrl('data:text/html,<script>alert(1)</script>')).toBeNull()

    await expect(
      reviewCourseMaterial('mat-1', 'admin-1', 'Changes Requested', '   '),
    ).rejects.toThrow('Mandatory feedback is required when requesting changes')

    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    act(() => {
      root.render(
        React.createElement(
          MemoryRouter,
          null,
          React.createElement(SecureMaterialViewer, {
            material: {
              id: 'mat-1',
              course_id: 'c-1',
              title: 'Vedic Chanting Intro',
              material_type: 'template_authored',
              content_data: { Objectives: 'Learn pronunciation' },
              status: 'Published',
              created_at: '2026-12-16T00:00:00Z',
              updated_at: '2026-12-16T00:00:00Z',
            },
          }),
        ),
      )
    })

    const viewer = container.querySelector('[data-testid="secure-drm-viewer"]') as HTMLElement
    expect(viewer).not.toBeNull()
    const ctxEvent = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    viewer.dispatchEvent(ctxEvent)
    expect(ctxEvent.defaultPrevented).toBe(true)
    expect(container.querySelectorAll('a[download]').length).toBe(0)
    expect(viewer.textContent).not.toContain('__meta')

    act(() => {
      root.unmount()
    })
    container.remove()
  })

  it('Module 3 & 5: surfaces Document Authoring agreements for active teachers in Teacher Portal state', async () => {
    mockFrom
      .mockReturnValueOnce({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: {
                id: 't-active',
                full_name: 'Teacher One',
                email: 'teacher1@example.ie',
                status: 'active',
                onboarding_stage: 'approved',
                is_approved: true,
              },
              error: null,
            }),
          }),
        }),
      })
      .mockReturnValueOnce({
        select: () => ({
          eq: () => ({
            order: async () => ({ data: [], error: null }),
          }),
        }),
      })
      .mockReturnValueOnce({
        select: () => ({
          eq: () => ({
            order: async () => ({ data: [], error: null }),
          }),
        }),
      })
      .mockReturnValueOnce({
        select: () => ({
          eq: () => ({
            eq: () => ({
              in: async () => ({ data: [], error: null }),
            }),
          }),
        }),
      })
      .mockReturnValueOnce({
        select: () => ({
          eq: () => ({
            neq: () => ({
              order: async () => ({
                data: [
                  {
                    id: 'gen-1',
                    reference_number: 'EYGI/DOC/2026/12/0002',
                    title: 'Teacher & Educator Non-Disclosure Agreement',
                    resolved_content: 'NDA Body Text',
                    party_name: 'Teacher One',
                    party_email: 'teacher1@example.ie',
                    status: 'Sent',
                    created_at: '2026-12-16T00:00:00Z',
                  },
                ],
                error: null,
              }),
            }),
          }),
        }),
      })

    const state = await getTeacherOnboardingState('t-active')
    expect(state.pendingDocuments.some((d) => d.generated_document_id === 'gen-1')).toBe(true)
    expect(state.allDocuments.some((d) => d.generated_document_id === 'gen-1')).toBe(true)
  })

  it('Module 12: registers all new Module 3, 5, and 10 feature flags', () => {
    const keys = new Set(DEFAULT_FEATURE_CATALOG.map((f) => f.feature_key))
    expect(keys.has('teacher_onboarding_nda')).toBe(true)
    expect(keys.has('enterprise_document_library')).toBe(true)
    expect(keys.has('legal_document_authoring')).toBe(true)
    expect(keys.has('policy_sop_management')).toBe(true)
    expect(keys.has('public_policies_directory')).toBe(true)
    expect(keys.has('course_materials_drm')).toBe(true)
    expect(keys.has('invoice_management')).toBe(true)
    expect(keys.has('payment_management')).toBe(true)
  })

  it('Security: blocks XSS payloads, PostgREST filter injection, and dangerous file uploads', () => {
    const xss = '<img src=x onerror="alert(1)"><script>alert(2)</script><p>Safe</p>'
    const clean = sanitizeHtml(xss)
    expect(clean).not.toContain('<script')
    expect(clean).not.toContain('onerror')
    expect(clean).toContain('<p>Safe</p>')

    expect(escapeHtml('<script>"test"</script>')).toBe('&lt;script&gt;&quot;test&quot;&lt;/script&gt;')
    expect(sanitizePostgrestSearch('yoga,id.eq.1,(admin)')).toBe('yoga id.eq.1 admin')

    const dangerousHtml = new File(['<script>alert(1)</script>'], 'evil.html', { type: 'text/html' })
    const dangerousSvg = new File(['<svg onload=alert(1)/>'], 'icon.svg', { type: 'image/svg+xml' })
    const validPdf = new File(['%PDF-1.4'], 'policy.pdf', { type: 'application/pdf' })

    expect(() => validateStorageUploadFile(dangerousHtml)).toThrow(/blocked/i)
    expect(() => validateStorageUploadFile(dangerousSvg)).toThrow(/blocked/i)
    expect(() => validateStorageUploadFile(validPdf)).not.toThrow()
    expect(() => validateDocumentFile(dangerousHtml)).toThrow(/Unsupported document format/i)
    expect(() => validateDocumentFile(validPdf)).not.toThrow()
  })

  it('Module 3 & 5: includes pending generated_documents in teacher approval queue & supports orgSignatureUrl in PDF', async () => {
    // Minimal 1x1 PNG data URL for President signature embedding test
    const sigDataUrl =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='

    const pdf = await generateBrandedDocumentPDF({
      referenceNumber: 'EYGI/DOC/2026/12/0099',
      title: 'Teacher & Educator Non-Disclosure Agreement',
      documentTypeLabel: 'Teacher & Educator Non-Disclosure Agreement',
      jurisdiction: 'Ireland',
      effectiveDate: '2026-12-16',
      partyName: 'Teacher Pending',
      partyEmail: 'pending@example.ie',
      bodyText: 'Clause 1: Confidentiality under Irish Law.',
      orgSignatoryTitle: 'President',
      orgSignatoryName: 'President Full Legal Name',
      orgSignatureUrl: sigDataUrl,
    })
    expect(pdf.getNumberOfPages()).toBe(1)

    mockFrom
      // profiles query for teachers
      .mockReturnValueOnce({
        select: () => ({
          eq: () => ({
            order: async () => ({
              data: [
                {
                  id: 't-queue-1',
                  email: 'pending@example.ie',
                  full_name: 'Teacher Pending',
                  status: 'active',
                  onboarding_stage: 'approved',
                  is_approved: true,
                  created_at: '2026-12-16T00:00:00Z',
                },
              ],
              error: null,
            }),
          }),
        }),
      })
      // document_signatures
      .mockReturnValueOnce({
        select: () => ({
          in: async () => ({ data: [], error: null }),
        }),
      })
      // document_assignments
      .mockReturnValueOnce({
        select: () => ({
          in: async () => ({ data: [], error: null }),
        }),
      })
      // generated_documents
      .mockReturnValueOnce({
        select: () => ({
          in: () => ({
            in: () => ({
              neq: async () => ({
                data: [
                  {
                    id: 'gen-queue-1',
                    party_user_id: 't-queue-1',
                    title: 'Teacher NDA Agreement',
                    document_type: 'nda',
                    status: 'Sent',
                  },
                ],
                error: null,
              }),
            }),
          }),
        }),
      })

    const queue = await getTeacherOnboardingQueue()
    expect(queue).toHaveLength(1)
    expect(queue[0].pendingAssignments).toEqual([
      expect.objectContaining({
        generated_document_id: 'gen-queue-1',
        title: 'Teacher NDA Agreement',
        status: 'pending',
      }),
    ])
  })

  it('PDF & Module 10: omits Hash text in generated PDF output & supports bidirectional Changes Requested edits', async () => {
    const pdf = await generateBrandedDocumentPDF({
      referenceNumber: 'EYGI/DOC/2026/12/0100',
      title: 'Teacher NDA Agreement',
      documentTypeLabel: 'Teacher NDA Agreement',
      jurisdiction: 'Ireland',
      effectiveDate: '2026-12-16',
      partyName: 'Teacher Two',
      partyEmail: 't2@example.ie',
      bodyText: 'Clause 1: Confidentiality.',
      signedByName: 'Teacher Two',
      signedAt: '2026-12-16T10:00:00Z',
      signatureHash: '7fa2154b4ba80f71fc2b999999',
      orgSignatoryTitle: 'President',
      orgSignatoryName: 'President Name',
      orgSignedAt: '2026-12-16T11:00:00Z',
      orgSignatureHash: '99ab2154b4ba80f71fc2b0000',
    })
    const rawPdf =
      pdf.output('datauristring') +
      JSON.stringify((pdf as unknown as { internal: { pages: string[] } }).internal.pages)
    expect(rawPdf).not.toContain('Hash:')
    expect(rawPdf).not.toContain('7fa2154b4ba8')
    expect(rawPdf).not.toContain('99ab2154b4ba8')

    const insertedPayloads: Array<Record<string, unknown>> = []
    mockFrom.mockReturnValueOnce({
      insert: (payload: Record<string, unknown>) => {
        insertedPayloads.push(payload)
        return {
          select: () => ({
            single: async () => ({
              data: { id: 'mat-1', ...payload },
              error: null,
            }),
          }),
        }
      },
    })

    const saved = await saveCourseMaterial({
      course_id: 'course-1',
      title: 'Lesson 1 Slides',
      material_type: 'template_authored',
      content_data: { Objectives: 'Intro' },
      status: 'Changes Requested',
      author_id: 'teacher-1',
      actor_id: 'teacher-admin-1',
      review_feedback: 'Please expand reflection prompts',
      action_label: 'Changes Requested',
    })

    expect(saved.status).toBe('Changes Requested')
    expect(insertedPayloads[0].review_feedback).toBe('Please expand reflection prompts')
    const meta = (
      insertedPayloads[0].content_data as { __meta: { review_history: Array<{ action: string }> } }
    ).__meta
    expect(meta.review_history[0].action).toBe('Changes Requested')
  })

  it('Module 10 & Module 3: highlights tracked edits in review, strips color coding when Published, and surfaces signed teacher documents with signature images', async () => {
    const diffs = computeWordDiff('Original Vedic lesson', 'Updated Vedic lesson summary')
    expect(diffs.some((d) => d.type === 'removed' && d.text.includes('Original'))).toBe(true)
    expect(diffs.some((d) => d.type === 'added' && d.text.includes('Updated'))).toBe(true)
    expect(diffs.some((d) => d.type === 'added' && d.text.includes('summary'))).toBe(true)

    const baseContent = {
      Objectives: 'Updated Vedic lesson summary',
      __meta: {
        revision: 2,
        published_snapshot: {
          version: 1,
          title: 'Lesson 1',
          description: '',
          sections: { Objectives: 'Original Vedic lesson' },
          published_at: '2026-12-16T00:00:00Z',
        },
        version_history: [
          {
            version: 1,
            status: 'Published',
            title: 'Lesson 1',
            description: '',
            sections: { Objectives: 'Original Vedic lesson' },
            created_at: '2026-12-16T00:00:00Z',
          },
          {
            version: 2,
            status: 'Pending Approval',
            title: 'Lesson 1',
            description: '',
            sections: { Objectives: 'Updated Vedic lesson summary' },
            created_at: '2026-12-16T01:00:00Z',
          },
        ],
      },
    }

    const { createRoot } = await import('react-dom/client')
    const { MemoryRouter } = await import('react-router-dom')
    const React = await import('react')
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)

    try {
      await act(async () => {
        root.render(
          React.createElement(
            MemoryRouter,
            null,
            React.createElement(SecureMaterialViewer, {
              material: {
                id: 'mat-diff-1',
                course_id: 'c-1',
                title: 'Lesson 1',
                material_type: 'template_authored',
                content_data: baseContent,
                status: 'Pending Approval',
                created_at: '2026-12-16T00:00:00Z',
                updated_at: '2026-12-16T01:00:00Z',
              },
            }),
          ),
        )
      })
      expect(container.querySelectorAll('mark').length).toBeGreaterThan(0)
      expect(container.querySelectorAll('del').length).toBeGreaterThan(0)

      await act(async () => {
        root.render(
          React.createElement(
            MemoryRouter,
            null,
            React.createElement(SecureMaterialViewer, {
              material: {
                id: 'mat-diff-1',
                course_id: 'c-1',
                title: 'Lesson 1',
                material_type: 'template_authored',
                content_data: baseContent,
                status: 'Published',
                created_at: '2026-12-16T00:00:00Z',
                updated_at: '2026-12-16T02:00:00Z',
              },
            }),
          ),
        )
      })
      expect(container.querySelectorAll('mark')).toHaveLength(0)
      expect(container.querySelectorAll('del')).toHaveLength(0)
    } finally {
      act(() => root.unmount())
      container.remove()
    }

    // Teacher signed documents lookup for /admin/teachers/:id
    mockFrom
      .mockReturnValueOnce({
        select: () => ({
          eq: () => ({
            order: async () => ({
              data: [
                {
                  id: 'sig-9',
                  user_id: 't-9',
                  generated_document_id: 'gen-9',
                  document_title: 'Teacher NDA',
                  legal_name: 'Teacher Nine',
                  ip_address: 'portal',
                  user_agent: 'ua',
                  signed_at: '2026-12-16T09:00:00Z',
                  signature_hash: 'abc123',
                  signature_data_url: 'data:image/png;base64,AAA',
                  pdf_signed_url: 'https://cdn.example.com/signed.pdf',
                },
              ],
              error: null,
            }),
          }),
        }),
      })
      .mockReturnValueOnce({
        select: () => ({
          eq: () => ({
            order: async () => ({
              data: [
                {
                  id: 'gen-9',
                  title: 'Teacher NDA',
                  reference_number: 'EYGI/DOC/2026/12/0009',
                  resolved_content: 'NDA Body',
                  party_name: 'Teacher Nine',
                  status: 'Signed',
                  merge_values: {
                    org_signed_by_name: 'President One',
                    org_signed_by_role: 'President',
                  },
                },
              ],
              error: null,
            }),
          }),
        }),
      })

    const signedDocs = await getTeacherSignedDocumentsForAdmin('t-9')
    expect(signedDocs).toHaveLength(1)
    expect(signedDocs[0]).toMatchObject({
      title: 'Teacher NDA',
      legal_name: 'Teacher Nine',
      party_signature_url: 'data:image/png;base64,AAA',
      pdf_url: 'https://cdn.example.com/signed.pdf',
      org_signatory_name: 'President One',
    })
  })

  it('Module 10 LMS CRUD: extracts LMS metadata, strips rich HTML for diffs, duplicates & deletes materials/templates, and renders split-pane LMS Reader', async () => {
    expect(
      extractLmsMeta({
        content_data: {
          __meta: {
            lms: {
              module_name: 'Module 2: Sanskrit Phonetics',
              lesson_order: 3,
              duration_minutes: 25,
              difficulty_level: 'Intermediate',
            },
          },
        },
      }),
    ).toEqual({
      module_name: 'Module 2: Sanskrit Phonetics',
      lesson_order: 3,
      duration_minutes: 25,
      difficulty_level: 'Intermediate',
    })

    expect(
      stripHtmlForDiff('<p>Learn <strong>Sandhi</strong><br/>rules &amp; chanting</p><ul><li>One</li><li>Two</li></ul>'),
    ).toBe('Learn Sandhi\nrules & chanting\nOne\nTwo')

    mockFrom.mockReturnValueOnce({
      insert: () => ({
        select: () => ({
          single: async () => ({
            data: {
              id: 'mat-copy',
              course_id: 'c-1',
              title: 'Lesson 1 (Copy)',
              material_type: 'template_authored',
              status: 'Draft',
              content_data: {
                Body: '<p>Hello</p>',
                __meta: { lms: { lesson_order: 2 } },
              },
              created_at: '2026-12-16T00:00:00Z',
              updated_at: '2026-12-16T00:00:00Z',
            },
            error: null,
          }),
        }),
      }),
    })

    const copy = await duplicateCourseMaterial(
      {
        id: 'mat-1',
        course_id: 'c-1',
        title: 'Lesson 1',
        material_type: 'template_authored',
        content_data: { Body: '<p>Hello</p>', __meta: { lms: { lesson_order: 1 } } },
        status: 'Published',
        created_at: '2026-12-16T00:00:00Z',
        updated_at: '2026-12-16T00:00:00Z',
      },
      'teacher-1',
    )
    expect(copy.title).toBe('Lesson 1 (Copy)')
    expect(copy.status).toBe('Draft')

    mockFrom
      .mockReturnValueOnce({
        delete: () => ({
          eq: async () => ({ error: null }),
        }),
      })
      .mockReturnValueOnce({
        delete: () => ({
          eq: async () => ({ error: null }),
        }),
      })

    await expect(deleteCourseMaterial('mat-copy')).resolves.toBeUndefined()
    await expect(deleteCourseMaterialTemplate('tpl-1')).resolves.toBeUndefined()

    const lesson1 = {
      id: 'mat-1',
      course_id: 'c-lms',
      title: 'Lesson 1: Invocations',
      material_type: 'template_authored' as const,
      content_data: {
        Overview: '<p><strong>Chant</strong> clearly.</p><script>alert(1)</script>',
        __meta: {
          lms: {
            module_name: 'Module 1: Foundations',
            lesson_order: 1,
            duration_minutes: 15,
            difficulty_level: 'Beginner' as const,
          },
          published_snapshot: {
            version: 1,
            title: 'Lesson 1: Invocations',
            sections: { Overview: 'Old text' },
            published_at: '2026-12-16T00:00:00Z',
          },
        },
      },
      status: 'Published' as const,
      created_at: '2026-12-16T00:00:00Z',
      updated_at: '2026-12-16T00:00:00Z',
    }
    const lesson2 = {
      id: 'mat-2',
      course_id: 'c-lms',
      title: 'Lesson 2: Rhythm',
      material_type: 'template_authored' as const,
      content_data: {
        Overview: '<p>Meter practice.</p>',
        __meta: {
          lms: {
            module_name: 'Module 1: Foundations',
            lesson_order: 2,
            duration_minutes: 20,
            difficulty_level: 'Beginner' as const,
          },
        },
      },
      status: 'Published' as const,
      created_at: '2026-12-16T00:00:00Z',
      updated_at: '2026-12-16T00:00:00Z',
    }

    localStorage.clear()
    const onSelectMaterial = vi.fn()
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    act(() => {
      root.render(
        React.createElement(
          MemoryRouter,
          null,
          React.createElement(SecureMaterialViewer, {
            material: lesson1,
            playlist: [lesson1, lesson2],
            courseTitle: 'Vedic Chanting 101',
            onSelectMaterial,
          }),
        ),
      )
    })

    const viewer = container.querySelector('[data-testid="secure-drm-viewer"]') as HTMLElement
    expect(viewer.textContent).toContain('Curriculum')
    expect(viewer.textContent).toContain('Module 1: Foundations')
    expect(viewer.textContent).toContain('Lesson 2: Rhythm')
    expect(viewer.innerHTML).toContain('<strong>Chant</strong>')
    expect(viewer.innerHTML).not.toContain('<script>')
    expect(viewer.querySelectorAll('ins, del').length).toBe(0)

    const buttons = Array.from(viewer.querySelectorAll('button'))
    const markBtn = buttons.find((b) => b.textContent?.includes('Mark Lesson Complete'))
    expect(markBtn).toBeDefined()
    act(() => {
      markBtn?.click()
    })
    expect(localStorage.getItem('ssh_lms_completed_c-lms')).toContain('mat-1')

    const nextBtn = Array.from(viewer.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Next Lesson'),
    )
    expect(nextBtn).toBeDefined()
    act(() => {
      nextBtn?.click()
    })
    expect(onSelectMaterial).toHaveBeenCalledWith(lesson2)

    act(() => {
      root.unmount()
    })
    container.remove()
  })

  it('Module 9: renders TeacherAvailabilityCalendar inside Teacher Dashboard with recurring/specific slots and conflict detection', async () => {
    expect(DEFAULT_FEATURE_CATALOG.some((f) => f.feature_key === 'teacher_availability')).toBe(true)

    mockFrom
      .mockReturnValueOnce({
        select: () => ({
          order: () => ({
            order: () => ({
              order: () => ({
                order: () => ({
                  eq: async () => ({
                    data: [
                      {
                        id: 'avail-1',
                        teacher_id: 'teacher-1',
                        is_recurring: true,
                        day_of_week: 1,
                        start_time: '17:00:00',
                        end_time: '20:00:00',
                        is_available: true,
                        notes: 'Evening Vedic classes',
                        teacher: { id: 'teacher-1', full_name: 'Teacher One' },
                      },
                    ],
                    error: null,
                  }),
                }),
              }),
            }),
          }),
        }),
      })
      .mockReturnValueOnce({
        select: () => ({
          order: () => ({
            order: () => ({
              eq: async () => ({ data: [], error: null }),
            }),
          }),
        }),
      })

    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    await act(async () => {
      root.render(
        React.createElement(
          MemoryRouter,
          null,
          React.createElement(TeacherAvailabilityCalendar, { teacherId: 'teacher-1' }),
        ),
      )
    })

    expect(container.textContent).toContain('My Teaching Availability')
    expect(container.textContent).toContain('Every Monday')
    expect(container.textContent).toContain('17:00 – 20:00')
    expect(container.textContent).toContain('My Assigned Course Schedule')

    act(() => {
      root.unmount()
    })
    container.remove()
  })

  it('Module 6 / Courses Overview: computes executive totals and generates multi-page branded PDF using Receipt Management template', async () => {
    const sampleCourses = Array.from({ length: 28 }, (_, idx) => ({
      course_id: `course-${idx + 1}`,
      course_number: `C${1001 + idx}`,
      title: `Vedic Wisdom Course ${idx + 1}`,
      level: 'beginner',
      delivery_method: 'online',
      is_active: true,
      gurukul_name: idx % 2 === 0 ? 'Hinduism Gurukul' : 'Philosophy Gurukul',
      total_batches: 2,
      active_batches: 1,
      total_enrollments: 12,
      approved_enrollments: 10,
      total_capacity: 20,
      capacity_utilization: 50,
      total_classes: 8,
      completed_classes: 4,
      upcoming_classes: 4,
      attendance_sessions_marked: 10,
      attendance_present_count: 9,
      attendance_absent_count: 1,
      attendance_rate: 90,
      batches:
        idx < 2
          ? [
              {
                batch_id: `b-${idx + 1}`,
                batch_name: `Batch ${idx + 1}A`,
                status: 'in_progress',
                start_date: '2026-09-01',
                end_date: '2026-12-01',
                enrolled_count: 2,
                max_students: 15,
                classes_total: 8,
                classes_completed: 4,
                attendance_marked: 4,
                attendance_present: 4,
                attendance_rate: 100,
                students: [
                  {
                    student_id: `st-${idx + 1}-1`,
                    full_name: 'Aarav Sharma',
                    age: 11,
                    location: 'Dublin',
                    attendance_marked: 4,
                    attendance_present: 4,
                    attendance_rate: 100,
                  },
                ],
              },
            ]
          : [],
    }))

    const totals = computeCourseOverviewTotals(sampleCourses)
    expect(totals.totalCourses).toBe(28)
    expect(totals.activeBatches).toBe(28)
    expect(totals.totalBatches).toBe(56)
    expect(totals.totalEnrollments).toBe(280)
    expect(totals.overallAttendance).toBe(90)

    const mockReceiptTemplate = {
      id: 'tpl-receipt-1',
      name: 'Navy Official Branding',
      is_active: true,
      created_at: '2026-12-01T00:00:00Z',
      updated_at: '2026-12-01T00:00:00Z',
      template_data: {
        layout: 'modern' as const,
        organization_name: 'eYogi Gurukul Foundation',
        organization_address: 'Dublin, Ireland',
        charity_number: '20123456',
        header_title: 'OFFICIAL RECEIPT',
        footer_text:
          'This receipt is issued electronically by eYogi Gurukul Foundation. Please retain for your records.',
        primary_color: '#102D50',
        accent_color: '#1E293B',
        signature_name: 'Finance Director',
        signature_title: '',
      },
    }

    const snapshotPdf = await generateEnterpriseCourseOverviewPDF(
      sampleCourses,
      { viewMode: 'snapshot', statusFilter: 'active', searchQuery: '' },
      mockReceiptTemplate,
    )
    expect(snapshotPdf.getNumberOfPages()).toBeGreaterThanOrEqual(2)
    const snapshotText = snapshotPdf.output('datauristring')
    const decodedSnapshot = Buffer.from(snapshotText.split(',')[1] || '', 'base64').toString('latin1')
    expect(decodedSnapshot).not.toContain('Navy Official Branding')
    expect(decodedSnapshot).not.toContain('Template:')
    expect(decodedSnapshot).not.toContain('This receipt is issued electronically')
    expect(decodedSnapshot).not.toContain('retain for your records')
    expect(decodedSnapshot).not.toContain('Finance Director')
    expect(decodedSnapshot).toContain('Executive Course Report')
    expect(decodedSnapshot).toContain('Academic Administration')

    const detailedPdf = await generateEnterpriseCourseOverviewPDF(
      sampleCourses.slice(0, 4),
      { viewMode: 'detailed', statusFilter: 'all', searchQuery: 'Vedic' },
      mockReceiptTemplate,
    )
    expect(detailedPdf.getNumberOfPages()).toBeGreaterThanOrEqual(1)
  })
})
