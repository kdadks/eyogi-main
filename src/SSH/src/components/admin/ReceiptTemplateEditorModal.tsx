import React, { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { XMarkIcon, PhotoIcon, SwatchIcon } from '@heroicons/react/24/outline'
import { Button } from '../ui/Button'
import {
  createReceiptTemplate,
  DEFAULT_RECEIPT_TEMPLATE_DATA,
  updateReceiptTemplate,
} from '../../lib/api/receipts'
import type { ReceiptLayout, ReceiptTemplate, ReceiptTemplateData } from '../../types/finance'

interface ReceiptTemplateEditorModalProps {
  isOpen: boolean
  template?: ReceiptTemplate | null
  onClose: () => void
  onSaved: (template: ReceiptTemplate) => void
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('Failed to read image file'))
    reader.readAsDataURL(file)
  })
}

export const ReceiptTemplateEditorModal: React.FC<ReceiptTemplateEditorModalProps> = ({
  isOpen,
  template,
  onClose,
  onSaved,
}) => {
  const [name, setName] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [data, setData] = useState<ReceiptTemplateData>(DEFAULT_RECEIPT_TEMPLATE_DATA)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    if (template) {
      setName(template.name)
      setIsActive(template.is_active)
      setData({ ...DEFAULT_RECEIPT_TEMPLATE_DATA, ...(template.template_data || {}) })
    } else {
      setName('Default Official Receipt Template')
      setIsActive(true)
      setData(DEFAULT_RECEIPT_TEMPLATE_DATA)
    }
  }, [isOpen, template])

  if (!isOpen) return null

  const handleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'logo_url' | 'secondary_logo_url' | 'signature_url',
  ) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const dataUrl = await readFileAsDataUrl(file)
      setData((prev) => ({ ...prev, [field]: dataUrl }))
      toast.success('Asset loaded into template')
    } catch {
      toast.error('Could not load image')
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      toast.error('Template name is required')
      return
    }
    setSaving(true)
    try {
      const saved = template
        ? await updateReceiptTemplate(template.id, {
            name,
            is_active: isActive,
            template_data: data,
          })
        : await createReceiptTemplate({
            name,
            is_active: isActive,
            template_data: data,
          })
      toast.success(template ? 'Receipt template updated' : 'Receipt template created')
      onSaved(saved)
      onClose()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save template')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-5xl w-full max-h-[92vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b bg-gray-50">
          <div className="flex items-center gap-2">
            <SwatchIcon className="h-5 w-5 text-orange-600" />
            <h2 className="text-lg font-bold text-gray-900">
              {template ? 'Edit Receipt Template' : 'Create Receipt Template'}
            </h2>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600">
            <XMarkIcon className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left: Controls */}
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Template Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Layout Style</label>
                  <select
                    value={data.layout}
                    onChange={(e) =>
                      setData({ ...data, layout: e.target.value as ReceiptLayout })
                    }
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
                  >
                    <option value="classic">Classic Banner</option>
                    <option value="modern">Modern Accent</option>
                    <option value="minimal">Minimal Line</option>
                  </select>
                </div>

                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="rounded text-orange-600"
                    />
                    <span>Active Template</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Organization Name
                </label>
                <input
                  type="text"
                  value={data.organization_name}
                  onChange={(e) => setData({ ...data, organization_name: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Organization Address
                  </label>
                  <input
                    type="text"
                    value={data.organization_address}
                    onChange={(e) => setData({ ...data, organization_address: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Charity / Registration No.
                  </label>
                  <input
                    type="text"
                    value={data.charity_number || ''}
                    onChange={(e) => setData({ ...data, charity_number: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Header Title</label>
                <input
                  type="text"
                  value={data.header_title}
                  onChange={(e) => setData({ ...data, header_title: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Header Subtitle
                </label>
                <input
                  type="text"
                  value={data.header_subtitle || ''}
                  onChange={(e) => setData({ ...data, header_subtitle: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Footer Text</label>
                <textarea
                  rows={2}
                  value={data.footer_text}
                  onChange={(e) => setData({ ...data, footer_text: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Primary Color
                  </label>
                  <input
                    type="color"
                    value={data.primary_color}
                    onChange={(e) => setData({ ...data, primary_color: e.target.value })}
                    className="w-full h-9 rounded border border-gray-300 cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Accent Color
                  </label>
                  <input
                    type="color"
                    value={data.accent_color}
                    onChange={(e) => setData({ ...data, accent_color: e.target.value })}
                    className="w-full h-9 rounded border border-gray-300 cursor-pointer"
                  />
                </div>
              </div>

              {/* Logos & Signature */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Primary Logo URL / Upload
                  </label>
                  <input
                    type="text"
                    value={data.logo_url || ''}
                    onChange={(e) => setData({ ...data, logo_url: e.target.value })}
                    placeholder="/eyogiLogo.png"
                    className="w-full border border-gray-300 rounded-lg px-2.5 py-1.5 text-xs mb-1"
                  />
                  <label className="inline-flex items-center gap-1 text-xs text-orange-600 cursor-pointer hover:underline">
                    <PhotoIcon className="h-3.5 w-3.5" />
                    <span>Upload Logo</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleImageUpload(e, 'logo_url')}
                    />
                  </label>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Secondary Logo URL / Upload
                  </label>
                  <input
                    type="text"
                    value={data.secondary_logo_url || ''}
                    onChange={(e) => setData({ ...data, secondary_logo_url: e.target.value })}
                    placeholder="/ssh-app/Images/Logo.png"
                    className="w-full border border-gray-300 rounded-lg px-2.5 py-1.5 text-xs mb-1"
                  />
                  <label className="inline-flex items-center gap-1 text-xs text-orange-600 cursor-pointer hover:underline">
                    <PhotoIcon className="h-3.5 w-3.5" />
                    <span>Upload Secondary Logo</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleImageUpload(e, 'secondary_logo_url')}
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Signatory Name
                  </label>
                  <input
                    type="text"
                    value={data.signature_name || ''}
                    onChange={(e) => setData({ ...data, signature_name: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Signatory Title
                  </label>
                  <input
                    type="text"
                    value={data.signature_title || ''}
                    onChange={(e) => setData({ ...data, signature_title: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Signature Image
                  </label>
                  <label className="inline-flex items-center gap-1 text-xs text-orange-600 cursor-pointer hover:underline pt-1.5">
                    <PhotoIcon className="h-3.5 w-3.5" />
                    <span>{data.signature_url ? 'Replace Signature' : 'Upload Signature'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleImageUpload(e, 'signature_url')}
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Right: Live Preview */}
            <div className="bg-gray-100 rounded-xl p-4 flex flex-col">
              <p className="text-xs font-semibold text-gray-500 uppercase mb-3">
                Live Receipt Preview ({data.layout})
              </p>
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden flex-1 flex flex-col justify-between">
                <div>
                  <div
                    className="p-5 flex items-center justify-between gap-3"
                    style={{
                      backgroundColor: data.layout === 'minimal' ? '#ffffff' : data.primary_color,
                      color: data.layout === 'minimal' ? data.accent_color : '#ffffff',
                      borderBottom:
                        data.layout === 'minimal' ? `3px solid ${data.primary_color}` : 'none',
                    }}
                  >
                    {data.logo_url ? (
                      <img src={data.logo_url} alt="Logo" className="h-10 w-10 object-contain" />
                    ) : (
                      <div className="h-10 w-10" />
                    )}
                    <div className="text-center flex-1">
                      <div className="font-bold text-sm">{data.organization_name}</div>
                      <div className="text-[11px] opacity-90">{data.header_title}</div>
                      <div className="text-[10px] opacity-75">
                        {[data.organization_address, data.charity_number]
                          .filter(Boolean)
                          .join(' • ')}
                      </div>
                    </div>
                    {data.secondary_logo_url ? (
                      <img
                        src={data.secondary_logo_url}
                        alt="Secondary Logo"
                        className="h-10 w-10 object-contain"
                      />
                    ) : (
                      <div className="h-10 w-10" />
                    )}
                  </div>

                  <div className="p-5 space-y-4 text-xs">
                    <div className="bg-gray-50 rounded-lg p-3 flex justify-between">
                      <div>
                        <div className="font-bold text-gray-800">Receipt: EYGI/REC/2026/12/0001</div>
                        <div className="text-gray-500">Date: 2026-12-04</div>
                      </div>
                      <div className="text-right text-gray-600">
                        <div>Status: Issued</div>
                        <div>Method: Bank Transfer</div>
                      </div>
                    </div>

                    <div>
                      <div className="font-semibold text-gray-700 mb-1">Received From</div>
                      <div className="text-gray-600">Sample Donor</div>
                      <div className="text-gray-500">donor@example.com</div>
                    </div>

                    <div className="border-t pt-3 flex justify-between items-center">
                      <span className="font-medium text-gray-700">Membership Dues</span>
                      <span className="font-extrabold text-base" style={{ color: data.primary_color }}>
                        EUR 50.00
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-5 pt-2 space-y-3">
                  <div className="flex justify-end">
                    <div className="text-center w-40">
                      {data.signature_url && (
                        <img
                          src={data.signature_url}
                          alt="Signature"
                          className="h-8 mx-auto object-contain mb-1"
                        />
                      )}
                      <div className="border-t border-gray-300 pt-1 text-[11px] font-semibold text-gray-800">
                        {data.signature_name || 'Authorized Signatory'}
                      </div>
                      <div className="text-[10px] text-gray-500">{data.signature_title}</div>
                    </div>
                  </div>
                  <div className="border-t pt-2 text-center text-[10px] text-gray-500">
                    {data.footer_text}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-5 mt-5 border-t">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving Template...' : template ? 'Update Template' : 'Save Template'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default ReceiptTemplateEditorModal
