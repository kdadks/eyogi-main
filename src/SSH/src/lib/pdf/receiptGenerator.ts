import jsPDF from 'jspdf'
import type { DonationReceipt, ReceiptTemplate } from '../../types/finance'
import { DEFAULT_RECEIPT_TEMPLATE_DATA } from '../api/receipts'

async function loadImageAsDataUrl(url: string): Promise<string | null> {
  if (!url) return null
  if (url.startsWith('data:')) return url
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = img.width
        canvas.height = img.height
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(null)
          return
        }
        ctx.drawImage(img, 0, 0)
        resolve(canvas.toDataURL('image/png'))
      } catch {
        resolve(null)
      }
    }
    img.onerror = () => resolve(null)
    img.src = url
  })
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  if (clean.length !== 6) return [234, 88, 12]
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  return [r || 0, g || 0, b || 0]
}

export async function generateReceiptPDF(
  receipt: DonationReceipt,
  template?: ReceiptTemplate | null,
): Promise<jsPDF> {
  const t = template?.template_data || DEFAULT_RECEIPT_TEMPLATE_DATA
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const [pr, pg, pb] = hexToRgb(t.primary_color || '#ea580c')
  const [ar, ag, ab] = hexToRgb(t.accent_color || '#1e293b')

  // Header band
  if (t.layout === 'minimal') {
    doc.setDrawColor(pr, pg, pb)
    doc.setLineWidth(1.2)
    doc.line(15, 36, 195, 36)
  } else {
    doc.setFillColor(pr, pg, pb)
    doc.rect(0, 0, 210, 42, 'F')
  }

  // Logos
  if (t.logo_url) {
    const logoData = await loadImageAsDataUrl(t.logo_url)
    if (logoData) {
      doc.addImage(logoData, 'PNG', 15, 8, 24, 24)
    }
  }
  if (t.secondary_logo_url) {
    const secData = await loadImageAsDataUrl(t.secondary_logo_url)
    if (secData) {
      doc.addImage(secData, 'PNG', 171, 8, 24, 24)
    }
  }

  // Header text
  doc.setTextColor(t.layout === 'minimal' ? ar : 255, t.layout === 'minimal' ? ag : 255, t.layout === 'minimal' ? ab : 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text(t.organization_name || 'eYogi Gurukul Foundation', 105, 17, { align: 'center' })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text(t.header_title || 'OFFICIAL RECEIPT', 105, 25, { align: 'center' })
  if (t.organization_address || t.charity_number) {
    doc.setFontSize(8.5)
    doc.text(
      [t.organization_address, t.charity_number ? `Charity Reg: ${t.charity_number}` : '']
        .filter(Boolean)
        .join('  •  '),
      105,
      32,
      { align: 'center' },
    )
  }

  // Receipt metadata box
  doc.setTextColor(30, 41, 59)
  doc.setFillColor(248, 250, 252)
  doc.roundedRect(15, 52, 180, 28, 3, 3, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.text(`Receipt No: ${receipt.receipt_number}`, 22, 62)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text(`Date Issued: ${receipt.payment_date}`, 22, 70)
  doc.text(`Status: ${receipt.status}`, 188, 62, { align: 'right' })
  doc.text(`Payment Method: ${receipt.payment_method}`, 188, 70, { align: 'right' })

  // Donor details
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.text('Received From', 15, 94)
  doc.setDrawColor(226, 232, 240)
  doc.setLineWidth(0.4)
  doc.line(15, 97, 195, 97)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  let y = 105
  doc.text(`Name: ${receipt.donor_name}`, 15, y)
  y += 7
  doc.text(`Email: ${receipt.donor_email}`, 15, y)
  if (receipt.donor_phone) {
    y += 7
    doc.text(`Phone: ${receipt.donor_phone}`, 15, y)
  }
  if (receipt.donor_address) {
    y += 7
    doc.text(`Address: ${receipt.donor_address}`, 15, y)
  }

  // Payment summary table
  y += 14
  doc.setFillColor(ar, ag, ab)
  doc.rect(15, y, 180, 9, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.text('Description', 20, y + 6)
  doc.text('Amount', 190, y + 6, { align: 'right' })

  y += 16
  doc.setTextColor(30, 41, 59)
  doc.setFont('helvetica', 'normal')
  doc.text(receipt.donation_type, 20, y)
  const formattedAmount = new Intl.NumberFormat('en-IE', {
    style: 'currency',
    currency: receipt.currency || 'EUR',
  }).format(receipt.amount)
  doc.setFont('helvetica', 'bold')
  doc.text(formattedAmount, 190, y, { align: 'right' })

  if (receipt.notes) {
    y += 10
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9.5)
    doc.setTextColor(71, 85, 105)
    doc.text(`Notes: ${receipt.notes}`, 20, y, { maxWidth: 170 })
  }

  // Total highlight
  y += 18
  doc.setDrawColor(pr, pg, pb)
  doc.setLineWidth(0.7)
  doc.line(110, y, 195, y)
  y += 8
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.setTextColor(pr, pg, pb)
  doc.text('Total Received:', 112, y)
  doc.text(formattedAmount, 190, y, { align: 'right' })

  // Signature block
  const sigY = 225
  if (t.signature_url) {
    const sigData = await loadImageAsDataUrl(t.signature_url)
    if (sigData) {
      doc.addImage(sigData, 'PNG', 140, sigY - 18, 45, 16)
    }
  }
  doc.setDrawColor(148, 163, 184)
  doc.setLineWidth(0.4)
  doc.line(135, sigY, 195, sigY)
  doc.setTextColor(30, 41, 59)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9.5)
  doc.text(t.signature_name || 'Authorized Signatory', 165, sigY + 6, { align: 'center' })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(100, 116, 139)
  doc.text(t.signature_title || 'Treasurer / Trustee', 165, sigY + 11, { align: 'center' })

  // Footer
  doc.setDrawColor(226, 232, 240)
  doc.line(15, 265, 195, 265)
  doc.setFontSize(8.5)
  doc.setTextColor(100, 116, 139)
  doc.text(t.footer_text || '', 105, 272, { align: 'center', maxWidth: 175 })

  return doc
}

export async function generateReceiptPDFBlob(
  receipt: DonationReceipt,
  template?: ReceiptTemplate | null,
): Promise<Blob> {
  const doc = await generateReceiptPDF(receipt, template)
  return doc.output('blob')
}

export async function downloadReceiptPDF(
  receipt: DonationReceipt,
  template?: ReceiptTemplate | null,
): Promise<void> {
  const doc = await generateReceiptPDF(receipt, template)
  const safeName = receipt.receipt_number.replace(/\//g, '-')
  doc.save(`${safeName}.pdf`)
}

export function exportAuditReceiptsPDF(
  receipts: DonationReceipt[],
  filtersSummary: string,
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.text('eYogi Financial Audit — Issued Receipts & Donations', 14, 16)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9.5)
  doc.text(`Generated: ${new Date().toISOString().slice(0, 10)}  |  ${filtersSummary}`, 14, 23)

  let y = 34
  doc.setFillColor(30, 41, 59)
  doc.rect(14, y - 6, 269, 8, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8.5)
  doc.text('Receipt #', 16, y)
  doc.text('Date', 54, y)
  doc.text('Donor Name', 80, y)
  doc.text('Donor Type', 132, y)
  doc.text('Contribution', 160, y)
  doc.text('Method', 202, y)
  doc.text('Status', 234, y)
  doc.text('Amount', 280, y, { align: 'right' })

  y += 8
  doc.setTextColor(30, 41, 59)
  doc.setFont('helvetica', 'normal')

  let total = 0
  for (const r of receipts) {
    if (y > 192) {
      doc.addPage()
      y = 20
    }
    if (r.status === 'Issued') total += r.amount
    doc.text(r.receipt_number.slice(0, 22), 16, y)
    doc.text(r.payment_date, 54, y)
    doc.text(r.donor_name.slice(0, 26), 80, y)
    doc.text(r.donor_type, 132, y)
    doc.text(r.donation_type, 160, y)
    doc.text(r.payment_method, 202, y)
    doc.text(r.status, 234, y)
    doc.text(`EUR ${r.amount.toFixed(2)}`, 280, y, { align: 'right' })
    y += 7
  }

  y += 4
  doc.setFont('helvetica', 'bold')
  doc.text(`Total Issued Revenue: EUR ${total.toFixed(2)}`, 280, y, { align: 'right' })
  doc.save(`eyogi-financial-audit-${new Date().toISOString().slice(0, 10)}.pdf`)
}
