import React from 'react'
import { useLocation } from 'react-router-dom'
import FeatureGate from '../common/FeatureGate'

const DEFAULT_WHATSAPP_NUMBER = '353894378148'

export const WhatsAppStickyButton: React.FC = () => {
  const location = useLocation()
  const isDashboard = location.pathname.startsWith('/dashboard')
  const rawNumber = (
    import.meta.env.VITE_WHATSAPP_NUMBER || DEFAULT_WHATSAPP_NUMBER
  ).replace(/[^\d]/g, '')

  const whatsappUrl = `https://wa.me/${rawNumber}?text=${encodeURIComponent(
    'Namaste! I would like to inquire about eYogi Gurukul courses and activities.',
  )}`

  return (
    <FeatureGate featureKey="whatsapp_support" hideWhenDisabled>
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with us on WhatsApp"
        title="Chat with us on WhatsApp (+353 89 4378148)"
        className={`fixed right-6 z-50 group flex items-center justify-center w-14 h-14 rounded-full bg-[#25D366] text-white shadow-lg hover:shadow-xl hover:scale-105 transition-all duration-200 focus:outline-none focus:ring-4 focus:ring-green-300 ${
          isDashboard ? 'bottom-24 sm:bottom-20 sm:right-4' : 'bottom-6'
        }`}
      >
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full bg-[#25D366] opacity-40 animate-ping"
        />
        <svg
          viewBox="0 0 32 32"
          className="relative w-7 h-7 fill-current"
          aria-hidden="true"
          focusable="false"
        >
          <path d="M16.01 3.2c-7.07 0-12.8 5.73-12.8 12.8 0 2.25.59 4.45 1.71 6.39L3.1 29l6.79-1.78a12.76 12.76 0 0 0 6.12 1.56h.01c7.06 0 12.8-5.74 12.8-12.8 0-3.42-1.33-6.64-3.75-9.05A12.72 12.72 0 0 0 16.01 3.2zm0 23.43h-.01a10.6 10.6 0 0 1-5.41-1.48l-.39-.23-4.03 1.06 1.08-3.93-.25-.4a10.62 10.62 0 0 1-1.63-5.65c0-5.87 4.77-10.64 10.64-10.64 2.84 0 5.51 1.11 7.52 3.12a10.57 10.57 0 0 1 3.11 7.52c0 5.87-4.78 10.63-10.63 10.63zm5.84-7.97c-.32-.16-1.89-.93-2.18-1.04-.29-.11-.51-.16-.72.16-.21.32-.83 1.04-1.01 1.25-.19.21-.37.24-.69.08-.32-.16-1.35-.5-2.58-1.59-.95-.85-1.6-1.9-1.79-2.22-.19-.32-.02-.49.14-.65.14-.14.32-.37.48-.56.16-.19.21-.32.32-.53.11-.21.05-.4-.03-.56-.08-.16-.72-1.73-.99-2.37-.26-.62-.53-.54-.72-.55h-.61c-.21 0-.56.08-.85.4-.29.32-1.12 1.09-1.12 2.66 0 1.57 1.15 3.09 1.31 3.3.16.21 2.26 3.45 5.47 4.84.76.33 1.36.53 1.82.67.77.24 1.46.21 2.01.13.61-.09 1.89-.77 2.16-1.52.27-.75.27-1.39.19-1.52-.08-.13-.29-.21-.61-.37z" />
        </svg>
      </a>
    </FeatureGate>
  )
}

export default WhatsAppStickyButton
