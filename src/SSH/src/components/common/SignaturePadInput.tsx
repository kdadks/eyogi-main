import React, { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { PencilIcon, PhotoIcon, TrashIcon } from '@heroicons/react/24/outline'

interface SignaturePadInputProps {
  label?: string
  value: string
  onChange: (dataUrl: string) => void
  signerRoleLabel?: string
  compact?: boolean
}

export const SignaturePadInput: React.FC<SignaturePadInputProps> = ({
  label = 'Signature (Draw or Upload)',
  value,
  onChange,
  signerRoleLabel = 'Authorized Signatory',
  compact = false,
}) => {
  const [mode, setMode] = useState<'draw' | 'upload'>('draw')
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [isDrawing, setIsDrawing] = useState(false)
  const [hasInk, setHasInk] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.lineWidth = 2.2
    ctx.strokeStyle = '#0f172a'
  }, [mode])

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return { x: 0, y: 0 }
    const rect = canvas.getBoundingClientRect()
    const scaleX = canvas.width / (rect.width || 1)
    const scaleY = canvas.height / (rect.height || 1)
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    }
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    canvas.setPointerCapture(e.pointerId)
    const { x, y } = getCoords(e)
    ctx.beginPath()
    ctx.moveTo(x, y)
    setIsDrawing(true)
    setHasInk(true)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const { x, y } = getCoords(e)
    ctx.lineTo(x, y)
    ctx.stroke()
  }

  const finishStroke = (e?: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return
    const canvas = canvasRef.current
    if (canvas && e) {
      try {
        canvas.releasePointerCapture(e.pointerId)
      } catch {
        // pointer already released
      }
    }
    setIsDrawing(false)
    if (canvas) {
      onChange(canvas.toDataURL('image/png'))
    }
  }

  const clearCanvas = () => {
    const canvas = canvasRef.current
    if (canvas) {
      const ctx = canvas.getContext('2d')
      ctx?.clearRect(0, 0, canvas.width, canvas.height)
    }
    setHasInk(false)
    onChange('')
  }

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(file.type)) {
      toast.error('Please upload a PNG, JPG, or WebP signature image')
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Signature image must be 2MB or smaller')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChange(reader.result)
      }
    }
    reader.readAsDataURL(file)
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="block text-xs font-semibold text-gray-700">{label}</label>
        <div className="inline-flex rounded-lg border border-gray-200 bg-gray-50 p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => setMode('draw')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
              mode === 'draw' ? 'bg-white text-orange-700 shadow-sm' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <PencilIcon className="h-3 w-3" />
            Draw
          </button>
          <button
            type="button"
            onClick={() => setMode('upload')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
              mode === 'upload' ? 'bg-white text-orange-700 shadow-sm' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <PhotoIcon className="h-3 w-3" />
            Upload Image
          </button>
        </div>
      </div>

      {mode === 'draw' ? (
        <div className="space-y-1.5">
          <div className="relative rounded-xl border border-dashed border-gray-300 bg-white overflow-hidden">
            <canvas
              ref={canvasRef}
              width={480}
              height={compact ? 96 : 120}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={finishStroke}
              onPointerCancel={finishStroke}
              className={`w-full ${compact ? 'h-24' : 'h-28'} touch-none cursor-crosshair block bg-white`}
              aria-label={`${signerRoleLabel} signature canvas`}
            />
            {!hasInk && !value && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-gray-400">
                Sign here with mouse or touch ({signerRoleLabel})
              </div>
            )}
          </div>
          <div className="flex items-center justify-between text-[11px] text-gray-500">
            <span>Captured automatically as transparent PNG for branded PDFs</span>
            <button
              type="button"
              onClick={clearCanvas}
              className="inline-flex items-center gap-1 text-red-600 hover:underline cursor-pointer"
            >
              <TrashIcon className="h-3 w-3" />
              Clear
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-gray-300 bg-gray-50/70 p-3">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-gray-300 text-xs font-medium text-gray-700 hover:bg-gray-50 shadow-sm cursor-pointer"
          >
            <PhotoIcon className="h-4 w-4 text-orange-600" />
            {value ? 'Replace Signature Image' : 'Choose Signature Image'}
          </button>
          <span className="text-[11px] text-gray-500">PNG / JPG / WebP (max 2MB)</span>
        </div>
      )}

      {value && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-2">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={value}
              alt={`${signerRoleLabel} signature preview`}
              className="h-10 max-w-[160px] object-contain bg-white rounded border border-emerald-100 px-2 py-0.5"
            />
            <span className="text-[11px] font-medium text-emerald-800 truncate">
              Signature ready for preview &amp; PDF export
            </span>
          </div>
          <button
            type="button"
            onClick={clearCanvas}
            className="text-xs text-red-600 hover:underline shrink-0 cursor-pointer"
          >
            Remove
          </button>
        </div>
      )}
    </div>
  )
}

export default SignaturePadInput
