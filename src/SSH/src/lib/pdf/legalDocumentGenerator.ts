import jsPDF from 'jspdf'
import type { ReceiptTemplate, ReceiptTemplateData } from '../../types/finance'
import { DEFAULT_RECEIPT_TEMPLATE_DATA } from '../api/receipts'

export interface PrintableDocumentPayload {
  referenceNumber: string
  title: string
  subtitle?: string
  documentTypeLabel: string
  jurisdiction?: string
  effectiveDate: string
  version?: string
  partyName?: string
  partyEmail?: string
  partyRole?: string
  bodyText: string
  signedByName?: string
  signedAt?: string
  signatureHash?: string
  partySignatureUrl?: string
  orgSignatoryName?: string
  orgSignatoryTitle?: string
  orgSignatureUrl?: string
  orgSignedAt?: string
  orgSignatureHash?: string
}

export async function loadImageAsDataUrl(url: string): Promise<string | null> {
  if (!url) return null
  if (url.startsWith('data:')) return url
  if (typeof window === 'undefined' || typeof Image === 'undefined') return null
  if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)) return null
  return new Promise((resolve) => {
    let settled = false
    const finish = (result: string | null) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve(result)
    }
    const timer = setTimeout(() => finish(null), 2000)
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = img.width
        canvas.height = img.height
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          finish(null)
          return
        }
        ctx.drawImage(img, 0, 0)
        finish(canvas.toDataURL('image/png'))
      } catch {
        finish(null)
      }
    }
    img.onerror = () => finish(null)
    img.src = url
  })
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = (hex || '').replace('#', '')
  if (clean.length !== 6) return [234, 88, 12]
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  return [Number.isNaN(r) ? 234 : r, Number.isNaN(g) ? 88 : g, Number.isNaN(b) ? 12 : b]
}

export async function drawDocumentHeader(
  doc: jsPDF,
  t: ReceiptTemplateData,
  logoData: string | null,
  secData: string | null,
  headerLabel: string,
): Promise<void> {
  const [pr, pg, pb] = hexToRgb(t.primary_color || '#ea580c')
  const [ar, ag, ab] = hexToRgb(t.accent_color || '#1e293b')

  if (t.layout === 'minimal') {
    doc.setDrawColor(pr, pg, pb)
    doc.setLineWidth(1.0)
    doc.line(15, 34, 195, 34)
  } else {
    doc.setFillColor(pr, pg, pb)
    doc.rect(0, 0, 210, 36, 'F')
  }

  if (logoData) {
    doc.addImage(logoData, 'PNG', 14, 6, 22, 22)
  }
  if (secData) {
    doc.addImage(secData, 'PNG', 174, 6, 22, 22)
  }

  doc.setTextColor(
    t.layout === 'minimal' ? ar : 255,
    t.layout === 'minimal' ? ag : 255,
    t.layout === 'minimal' ? ab : 255,
  )
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.text(t.organization_name || 'eYogi Gurukul Foundation', 105, 14, { align: 'center' })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9.5)
  doc.text(headerLabel || t.header_title || 'OFFICIAL DOCUMENT', 105, 21, { align: 'center' })
  if (t.organization_address || t.charity_number) {
    doc.setFontSize(8)
    doc.text(
      [t.organization_address, t.charity_number ? `RCN: ${t.charity_number}` : '']
        .filter(Boolean)
        .join('  •  '),
      105,
      28,
      { align: 'center' },
    )
  }
}

export function drawDocumentFooter(
  doc: jsPDF,
  t: ReceiptTemplateData,
  pageNumber: number,
  totalPages: number,
  referenceNumber: string,
): void {
  doc.setDrawColor(226, 232, 240)
  doc.setLineWidth(0.3)
  doc.line(15, 272, 195, 272)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(100, 116, 139)
  const footerSummary = t.footer_text || 'Issued electronically by eYogi Gurukul Foundation.'
  doc.text(footerSummary, 15, 277, { maxWidth: 135 })
  doc.text(`Ref: ${referenceNumber}  |  Page ${pageNumber} of ${totalPages}`, 195, 277, {
    align: 'right',
  })
}

/**
 * Generates a branded multi-page A4 PDF using the predefined Header & Footer
 * configuration modeled on /ssh-app/admin/donations/templates.
 */
export async function generateBrandedDocumentPDF(
  payload: PrintableDocumentPayload,
  template?: ReceiptTemplate | null,
): Promise<jsPDF> {
  const t = template?.template_data || DEFAULT_RECEIPT_TEMPLATE_DATA
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const [pr, pg, pb] = hexToRgb(t.primary_color || '#ea580c')

  const resolvedSigUrl = payload.orgSignatureUrl || t.signature_url
  const [logoData, secData, sigData, partySigData] = await Promise.all([
    t.logo_url ? loadImageAsDataUrl(t.logo_url) : Promise.resolve(null),
    t.secondary_logo_url ? loadImageAsDataUrl(t.secondary_logo_url) : Promise.resolve(null),
    resolvedSigUrl ? loadImageAsDataUrl(resolvedSigUrl) : Promise.resolve(null),
    payload.partySignatureUrl ? loadImageAsDataUrl(payload.partySignatureUrl) : Promise.resolve(null),
  ])

  const headerTitle = payload.documentTypeLabel || t.header_title
  await drawDocumentHeader(doc, t, logoData, secData, headerTitle)

  // Metadata summary box on page 1
  doc.setFillColor(248, 250, 252)
  doc.roundedRect(15, 42, 180, payload.partyName ? 26 : 20, 2.5, 2.5, 'F')
  doc.setTextColor(30, 41, 59)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.text(payload.title, 20, 49, { maxWidth: 120 })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(71, 85, 105)
  doc.text(`Ref: ${payload.referenceNumber}`, 190, 49, { align: 'right' })
  doc.text(
    `Date: ${payload.effectiveDate}   |   Jurisdiction: ${payload.jurisdiction || 'Ireland'}${payload.version ? `   |   v${payload.version}` : ''}`,
    20,
    56,
  )
  if (payload.partyName) {
    doc.text(
      `Party: ${payload.partyName}${payload.partyEmail ? ` (${payload.partyEmail})` : ''}${payload.partyRole ? ` — ${payload.partyRole}` : ''}`,
      20,
      63,
    )
  }

  // Body content with clean pagination
  let y = payload.partyName ? 76 : 70
  const maxWidth = 180
  const lineHeight = 5.2
  const pageBottomLimit = 258

  const normalizedParagraphs = (payload.bodyText || '').replace(/\r\n/g, '\n').split('\n')

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9.5)
  doc.setTextColor(30, 41, 59)

  for (const para of normalizedParagraphs) {
    const trimmed = para.trim()
    if (!trimmed) {
      y += 3
      continue
    }

    const isHeading =
      /^\d+\.\s+[A-Z0-9\s&/()-]{3,}$/.test(trimmed) ||
      /^[A-Z][A-Z0-9\s&/()-]{6,}$/.test(trimmed)

    doc.setFont('helvetica', isHeading ? 'bold' : 'normal')
    doc.setFontSize(isHeading ? 10 : 9.5)
    if (isHeading) {
      doc.setTextColor(pr, pg, pb)
      y += 1.5
    } else {
      doc.setTextColor(30, 41, 59)
    }

    const wrapped = doc.splitTextToSize(trimmed, maxWidth) as string[]
    for (const line of wrapped) {
      if (y > pageBottomLimit) {
        doc.addPage()
        await drawDocumentHeader(doc, t, logoData, secData, headerTitle)
        y = 44
        doc.setFont('helvetica', isHeading ? 'bold' : 'normal')
        doc.setFontSize(isHeading ? 10 : 9.5)
        doc.setTextColor(isHeading ? pr : 30, isHeading ? pg : 41, isHeading ? pb : 59)
      }
      doc.text(line, 15, y)
      y += lineHeight
    }
  }

  // Signature block on final page
  if (y + 34 > pageBottomLimit) {
    doc.addPage()
    await drawDocumentHeader(doc, t, logoData, secData, headerTitle)
    y = 48
  } else {
    y += 10
  }

  doc.setDrawColor(203, 213, 225)
  doc.setLineWidth(0.3)
  doc.line(15, y, 195, y)
  y += 10

  // Organization signatory (right) — defaults to President / Secretary for legal & policy documents
  if (sigData) {
    const sigImgFormat = sigData.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG'
    doc.addImage(sigData, sigImgFormat, 140, y - 4, 42, 14)
  }
  const resolvedOrgTitle =
    payload.orgSignatoryTitle ||
    (t.signature_title && !/finance\s*director|treasurer/i.test(t.signature_title)
      ? t.signature_title
      : 'President')
  const resolvedOrgName =
    payload.orgSignatoryName ||
    (t.signature_name && t.signature_name !== 'Authorized Signatory'
      ? t.signature_name
      : resolvedOrgTitle)

  const orgSigY = y + 14
  doc.setDrawColor(148, 163, 184)
  doc.line(130, orgSigY, 195, orgSigY)
  doc.setTextColor(30, 41, 59)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.text(resolvedOrgName, 162.5, orgSigY + 5, { align: 'center' })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(100, 116, 139)
  doc.text(resolvedOrgTitle, 162.5, orgSigY + 9.5, { align: 'center' })
  if (payload.orgSignedAt) {
    doc.setFontSize(7)
    doc.text(`Signed: ${payload.orgSignedAt.slice(0, 19).replace('T', ' ')}`, 162.5, orgSigY + 13.5, {
      align: 'center',
    })
  }

  // Counterparty / Electronic Signature stamp (left)
  if (payload.signedByName) {
    if (partySigData) {
      const partyImgFormat = partySigData.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG'
      doc.addImage(partySigData, partyImgFormat, 20, y - 4, 42, 14)
    }
    doc.setDrawColor(148, 163, 184)
    doc.line(15, orgSigY, 95, orgSigY)
    doc.setTextColor(30, 41, 59)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    doc.text(`Electronically Signed: ${payload.signedByName}`, 15, orgSigY + 5)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(100, 116, 139)
    if (payload.signedAt) {
      doc.text(`Signed At: ${payload.signedAt}`, 15, orgSigY + 9.5)
    }
  }

  // Stamp footer + page count on every page
  const totalPages = doc.getNumberOfPages()
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p)
    drawDocumentFooter(doc, t, p, totalPages, payload.referenceNumber)
  }

  return doc
}

export async function generateBrandedDocumentBlob(
  payload: PrintableDocumentPayload,
  template?: ReceiptTemplate | null,
): Promise<Blob> {
  const doc = await generateBrandedDocumentPDF(payload, template)
  return doc.output('blob')
}

export async function downloadBrandedDocumentPDF(
  payload: PrintableDocumentPayload,
  template?: ReceiptTemplate | null,
): Promise<void> {
  const doc = await generateBrandedDocumentPDF(payload, template)
  const safeRef = payload.referenceNumber.replace(/[^a-zA-Z0-9-_]/g, '-')
  doc.save(`${safeRef}.pdf`)
}
