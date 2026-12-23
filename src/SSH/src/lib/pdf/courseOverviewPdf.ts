import jsPDF from 'jspdf'
import type { EnterpriseCourseSummary, ReceiptTemplate, ReceiptTemplateData } from '../../types/finance'
import { DEFAULT_RECEIPT_TEMPLATE_DATA } from '../api/receipts'
import {
  drawDocumentFooter,
  drawDocumentHeader,
  hexToRgb,
  loadImageAsDataUrl,
} from './legalDocumentGenerator'

export interface CourseOverviewPdfOptions {
  viewMode: 'snapshot' | 'detailed'
  statusFilter: 'all' | 'active' | 'inactive'
  searchQuery?: string
  generatedBy?: string
}

export interface CourseOverviewTotals {
  totalCourses: number
  totalBatches: number
  activeBatches: number
  totalEnrollments: number
  totalClasses: number
  completedClasses: number
  overallAttendance: number
}

const PAGE_BOTTOM_LIMIT = 262

/** Compute executive aggregate KPIs for a filtered course list. */
export function computeCourseOverviewTotals(courses: EnterpriseCourseSummary[]): CourseOverviewTotals {
  const totalCourses = courses.length
  const totalBatches = courses.reduce((s, c) => s + c.total_batches, 0)
  const activeBatches = courses.reduce((s, c) => s + c.active_batches, 0)
  const totalEnrollments = courses.reduce((s, c) => s + c.approved_enrollments, 0)
  const totalClasses = courses.reduce((s, c) => s + c.total_classes, 0)
  const completedClasses = courses.reduce((s, c) => s + c.completed_classes, 0)
  const totalMarked = courses.reduce((s, c) => s + c.attendance_sessions_marked, 0)
  const totalPresent = courses.reduce((s, c) => s + c.attendance_present_count, 0)
  const overallAttendance = totalMarked > 0 ? Math.round((totalPresent / totalMarked) * 100) : 0

  return {
    totalCourses,
    totalBatches,
    activeBatches,
    totalEnrollments,
    totalClasses,
    completedClasses,
    overallAttendance,
  }
}

async function ensureSpace(
  doc: jsPDF,
  currentY: number,
  neededHeight: number,
  templateData: ReceiptTemplateData,
  logoData: string | null,
  secData: string | null,
  headerLabel: string,
): Promise<number> {
  if (currentY + neededHeight <= PAGE_BOTTOM_LIMIT) {
    return currentY
  }
  doc.addPage()
  await drawDocumentHeader(doc, templateData, logoData, secData, headerLabel)
  return 44
}

function drawSnapshotTableHeader(
  doc: jsPDF,
  y: number,
  accentRgb: [number, number, number],
): number {
  const [ar, ag, ab] = accentRgb
  doc.setFillColor(ar, ag, ab)
  doc.rect(15, y, 180, 8, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.text('Code', 17, y + 5.4)
  doc.text('Course', 37, y + 5.4)
  doc.text('Gurukul', 90, y + 5.4)
  doc.text('Batches', 136, y + 5.4, { align: 'center' })
  doc.text('Enrollments', 158, y + 5.4, { align: 'center' })
  doc.text('Classes', 176, y + 5.4, { align: 'center' })
  doc.text('Attend.', 193, y + 5.4, { align: 'right' })
  return y + 8
}

/**
 * Generates an A4 multi-page Executive Course Overview PDF styled with the
 * active/selected Receipt Management template header, logos, palette, signature, and footer.
 */
export async function generateEnterpriseCourseOverviewPDF(
  courses: EnterpriseCourseSummary[],
  options: CourseOverviewPdfOptions,
  template?: ReceiptTemplate | null,
): Promise<jsPDF> {
  const t: ReceiptTemplateData = template?.template_data || DEFAULT_RECEIPT_TEMPLATE_DATA
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const primaryRgb = hexToRgb(t.primary_color || '#ea580c')
  const accentRgb = hexToRgb(t.accent_color || '#1e293b')
  const [pr, pg, pb] = primaryRgb
  const [ar, ag, ab] = accentRgb

  const [logoData, secData, sigData] = await Promise.all([
    t.logo_url ? loadImageAsDataUrl(t.logo_url) : Promise.resolve(null),
    t.secondary_logo_url ? loadImageAsDataUrl(t.secondary_logo_url) : Promise.resolve(null),
    t.signature_url ? loadImageAsDataUrl(t.signature_url) : Promise.resolve(null),
  ])

  const today = new Date().toISOString().slice(0, 10)
  const referenceNumber = `EYGI-CRS-${today.replace(/-/g, '')}`
  const headerTitle =
    options.viewMode === 'detailed'
      ? 'ENTERPRISE COURSE OVERVIEW — DETAILED BATCH & STUDENT REPORT'
      : 'ENTERPRISE COURSE EXECUTIVE SNAPSHOT'

  await drawDocumentHeader(doc, t, logoData, secData, headerTitle)

  // Metadata banner
  doc.setFillColor(248, 250, 252)
  doc.roundedRect(15, 42, 180, 18, 2.5, 2.5, 'F')
  doc.setTextColor(30, 41, 59)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10.5)
  doc.text('Courses, Batches, Enrollments & Attendance Summary', 20, 49)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.2)
  doc.setTextColor(71, 85, 105)
  doc.text(`Ref: ${referenceNumber}`, 190, 49, { align: 'right' })

  const filterParts = [
    `Generated: ${today}`,
    `Status: ${options.statusFilter === 'all' ? 'All' : options.statusFilter === 'active' ? 'Active Only' : 'Inactive Only'}`,
    options.searchQuery?.trim() ? `Search: "${options.searchQuery.trim()}"` : null,
  ].filter(Boolean)
  doc.text(filterParts.join('  •  '), 20, 55.5, { maxWidth: 170 })

  // Executive KPI cards
  const totals = computeCourseOverviewTotals(courses)
  const kpis: Array<{ label: string; value: string }> = [
    { label: 'Courses', value: String(totals.totalCourses) },
    { label: 'Active / Total Batches', value: `${totals.activeBatches} / ${totals.totalBatches}` },
    { label: 'Approved Enrollments', value: String(totals.totalEnrollments) },
    { label: 'Classes Done / Sched', value: `${totals.completedClasses} / ${totals.totalClasses}` },
    { label: 'Overall Attendance', value: `${totals.overallAttendance}%` },
  ]

  const cardWidth = 34.4
  const cardGap = 2
  let y = 64
  kpis.forEach((kpi, idx) => {
    const x = 15 + idx * (cardWidth + cardGap)
    doc.setFillColor(255, 255, 255)
    doc.setDrawColor(226, 232, 240)
    doc.setLineWidth(0.35)
    doc.roundedRect(x, y, cardWidth, 16, 2, 2, 'FD')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(6.8)
    doc.setTextColor(100, 116, 139)
    doc.text(kpi.label.toUpperCase(), x + 2.5, y + 5.2, { maxWidth: cardWidth - 5 })
    doc.setFontSize(11)
    doc.setTextColor(pr, pg, pb)
    doc.text(kpi.value, x + 2.5, y + 12.5)
  })
  y += 22

  if (courses.length === 0) {
    doc.setFont('helvetica', 'italic')
    doc.setFontSize(9.5)
    doc.setTextColor(100, 116, 139)
    doc.text('No courses matched the active filters.', 15, y + 6)
    y += 14
  } else if (options.viewMode === 'snapshot') {
    y = await ensureSpace(doc, y, 20, t, logoData, secData, headerTitle)
    y = drawSnapshotTableHeader(doc, y, accentRgb)

    for (let idx = 0; idx < courses.length; idx++) {
      const c = courses[idx]
      const titleLines = doc.splitTextToSize(`${c.title} (${c.level})`, 50) as string[]
      const gurukulLines = doc.splitTextToSize(c.gurukul_name || '—', 32) as string[]
      const rowLines = Math.max(titleLines.length, gurukulLines.length, 1)
      const rowHeight = Math.max(8, rowLines * 4 + 3.5)

      if (y + rowHeight > PAGE_BOTTOM_LIMIT) {
        doc.addPage()
        await drawDocumentHeader(doc, t, logoData, secData, headerTitle)
        y = drawSnapshotTableHeader(doc, 44, accentRgb)
      }

      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252)
        doc.rect(15, y, 180, rowHeight, 'F')
      }

      doc.setDrawColor(226, 232, 240)
      doc.setLineWidth(0.25)
      doc.line(15, y + rowHeight, 195, y + rowHeight)

      const textY = y + 4.8
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(7.8)
      doc.setTextColor(30, 41, 59)
      doc.text((c.course_number || '—').slice(0, 11), 17, textY)

      doc.setFont('helvetica', 'normal')
      doc.text(titleLines, 37, textY)
      doc.setTextColor(71, 85, 105)
      doc.text(gurukulLines, 90, textY)

      doc.setTextColor(30, 41, 59)
      doc.text(`${c.active_batches} / ${c.total_batches}`, 136, textY, { align: 'center' })
      const enrollLabel =
        c.total_capacity > 0
          ? `${c.approved_enrollments}/${c.total_capacity} (${c.capacity_utilization}%)`
          : String(c.approved_enrollments)
      doc.text(enrollLabel, 158, textY, { align: 'center' })
      doc.text(`${c.completed_classes} / ${c.total_classes}`, 176, textY, { align: 'center' })

      doc.setFont('helvetica', 'bold')
      doc.setTextColor(pr, pg, pb)
      doc.text(`${c.attendance_rate}%`, 193, textY, { align: 'right' })

      y += rowHeight
    }
  } else {
    // Detailed Batch & Student View
    for (const c of courses) {
      y = await ensureSpace(doc, y, 24, t, logoData, secData, headerTitle)

      // Course header block
      doc.setFillColor(241, 245, 249)
      doc.roundedRect(15, y, 180, 14, 2, 2, 'F')
      doc.setFillColor(pr, pg, pb)
      doc.rect(15, y, 2.2, 14, 'F')

      doc.setFont('helvetica', 'bold')
      doc.setFontSize(9.5)
      doc.setTextColor(ar, ag, ab)
      doc.text(`${c.course_number} · ${c.title}`, 20, y + 5.5, { maxWidth: 112 })
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7.8)
      doc.setTextColor(71, 85, 105)
      doc.text(
        `${c.gurukul_name}  •  ${c.level}  •  ${c.delivery_method}  •  ${c.is_active ? 'Active' : 'Inactive'}`,
        20,
        y + 10.8,
        { maxWidth: 112 },
      )
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(7.8)
      doc.setTextColor(30, 41, 59)
      doc.text(
        `Batches: ${c.active_batches}/${c.total_batches}  |  Enrolled: ${c.approved_enrollments}`,
        192,
        y + 5.5,
        { align: 'right' },
      )
      doc.setTextColor(pr, pg, pb)
      doc.text(
        `Classes: ${c.completed_classes}/${c.total_classes}  |  Att: ${c.attendance_rate}%`,
        192,
        y + 10.8,
        { align: 'right' },
      )
      y += 17

      if (c.batches.length === 0) {
        y = await ensureSpace(doc, y, 8, t, logoData, secData, headerTitle)
        doc.setFont('helvetica', 'italic')
        doc.setFontSize(8)
        doc.setTextColor(100, 116, 139)
        doc.text('No batches assigned to this course yet.', 20, y + 3)
        y += 8
        continue
      }

      for (const b of c.batches) {
        y = await ensureSpace(doc, y, 16, t, logoData, secData, headerTitle)
        doc.setFillColor(248, 250, 252)
        doc.setDrawColor(226, 232, 240)
        doc.setLineWidth(0.3)
        doc.roundedRect(18, y, 177, 10, 1.5, 1.5, 'FD')
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(8.2)
        doc.setTextColor(30, 41, 59)
        doc.text(`${b.batch_name} (${b.status})`, 21, y + 4.3)
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(7.5)
        doc.setTextColor(71, 85, 105)
        doc.text(
          `Dates: ${b.start_date || '—'} to ${b.end_date || '—'}  |  Students: ${b.enrolled_count}/${b.max_students}  |  Classes: ${b.classes_completed}/${b.classes_total}  |  Attendance: ${b.attendance_rate}% (${b.attendance_present}/${b.attendance_marked})`,
          21,
          y + 8.3,
          { maxWidth: 170 },
        )
        y += 12

        if (b.students.length === 0) {
          y = await ensureSpace(doc, y, 7, t, logoData, secData, headerTitle)
          doc.setFont('helvetica', 'italic')
          doc.setFontSize(7.5)
          doc.setTextColor(100, 116, 139)
          doc.text('No students assigned to this batch.', 22, y + 2.8)
          y += 6.5
          continue
        }

        // Student sub-table header
        y = await ensureSpace(doc, y, 13, t, logoData, secData, headerTitle)
        doc.setFillColor(ar, ag, ab)
        doc.rect(20, y, 175, 6.5, 'F')
        doc.setTextColor(255, 255, 255)
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(7.4)
        doc.text('Student Name', 23, y + 4.5)
        doc.text('Age', 98, y + 4.5)
        doc.text('Location', 118, y + 4.5)
        doc.text('Attendance', 192, y + 4.5, { align: 'right' })
        y += 6.5

        for (let sIdx = 0; sIdx < b.students.length; sIdx++) {
          const st = b.students[sIdx]
          if (y + 6.5 > PAGE_BOTTOM_LIMIT) {
            doc.addPage()
            await drawDocumentHeader(doc, t, logoData, secData, headerTitle)
            y = 44
            doc.setFillColor(ar, ag, ab)
            doc.rect(20, y, 175, 6.5, 'F')
            doc.setTextColor(255, 255, 255)
            doc.setFont('helvetica', 'bold')
            doc.setFontSize(7.4)
            doc.text(`${b.batch_name} — Students (cont.)`, 23, y + 4.5)
            doc.text('Attendance', 192, y + 4.5, { align: 'right' })
            y += 6.5
          }

          if (sIdx % 2 === 1) {
            doc.setFillColor(248, 250, 252)
            doc.rect(20, y, 175, 6.2, 'F')
          }
          doc.setDrawColor(226, 232, 240)
          doc.line(20, y + 6.2, 195, y + 6.2)

          doc.setFont('helvetica', 'normal')
          doc.setFontSize(7.5)
          doc.setTextColor(30, 41, 59)
          doc.text((st.full_name || 'Student').slice(0, 38), 23, y + 4.3)
          doc.text(st.age !== null ? `${st.age} yrs` : '—', 98, y + 4.3)
          doc.setTextColor(71, 85, 105)
          doc.text((st.location || '—').slice(0, 32), 118, y + 4.3)
          doc.setFont('helvetica', 'bold')
          doc.setTextColor(30, 41, 59)
          const stAtt =
            st.attendance_marked > 0
              ? `${st.attendance_rate}% (${st.attendance_present}/${st.attendance_marked})`
              : 'No records'
          doc.text(stAtt, 192, y + 4.3, { align: 'right' })
          y += 6.2
        }
        y += 3
      }
      y += 2
    }
  }

  // Signatory block (never use Finance Director / Treasurer receipt signatories on course executive reports)
  const financeSignatoryPattern = /finance\s*director|treasurer|trustee|finance\s*officer/i
  const isFinanceSignatory =
    financeSignatoryPattern.test(t.signature_title || '') ||
    financeSignatoryPattern.test(t.signature_name || '')
  const resolvedSigData = isFinanceSignatory ? null : sigData
  const resolvedSigName = isFinanceSignatory
    ? 'eYogi Gurukul Administration'
    : t.signature_name || 'Authorized Signatory'
  const resolvedSigTitle = isFinanceSignatory
    ? 'Academic Administration'
    : t.signature_title || 'Academic Administration'

  if (resolvedSigData || resolvedSigName) {
    y = await ensureSpace(doc, y, 30, t, logoData, secData, headerTitle)
    const sigLineY = Math.max(y + 16, y + 12)
    if (resolvedSigData) {
      const sigImgFormat = resolvedSigData.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG'
      doc.addImage(resolvedSigData, sigImgFormat, 145, sigLineY - 16, 42, 14)
    }
    doc.setDrawColor(148, 163, 184)
    doc.setLineWidth(0.35)
    doc.line(135, sigLineY, 195, sigLineY)
    doc.setTextColor(30, 41, 59)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8.5)
    doc.text(resolvedSigName, 165, sigLineY + 4.5, { align: 'center' })
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(100, 116, 139)
    doc.text(resolvedSigTitle, 165, sigLineY + 8.5, {
      align: 'center',
    })
  }

  // Replace receipt-specific footer wording with report-appropriate text
  const isReceiptFooter = /\breceipt\b|retain for your records/i.test(t.footer_text || '')
  const reportFooterData: ReceiptTemplateData = {
    ...t,
    footer_text:
      isReceiptFooter || !t.footer_text
        ? `Issued electronically by ${t.organization_name || 'eYogi Gurukul Foundation'} — Executive Course Report.`
        : t.footer_text,
  }

  // Stamp branded footer + page count on every page
  const totalPages = doc.getNumberOfPages()
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p)
    drawDocumentFooter(doc, reportFooterData, p, totalPages, referenceNumber)
  }

  return doc
}

export async function downloadEnterpriseCourseOverviewPDF(
  courses: EnterpriseCourseSummary[],
  options: CourseOverviewPdfOptions,
  template?: ReceiptTemplate | null,
): Promise<void> {
  const doc = await generateEnterpriseCourseOverviewPDF(courses, options, template)
  const datePart = new Date().toISOString().slice(0, 10)
  doc.save(`eyogi-courses-overview-${options.viewMode}-${datePart}.pdf`)
}
