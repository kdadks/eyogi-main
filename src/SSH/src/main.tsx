import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { AuthProvider } from './contexts/AuthContext'
import { WebsiteAuthProvider } from './contexts/WebsiteAuthContext'
import { MultiRoleProvider } from './contexts/MultiRoleContext'
import { PermissionProvider } from './contexts/PermissionContext'
import { SessionManager } from './lib/sessionManager'
import './index.css'

// Suppress ReactQuill warnings and expected Supabase auth errors
if (import.meta.env.DEV) {
  const originalError = console.error
  const originalWarn = console.warn

  console.error = (...args) => {
    if (typeof args[0] === 'string' && args[0].includes('findDOMNode is deprecated')) {
      return
    }
    // Suppress expected Supabase auth errors when no session exists
    if (typeof args[0] === 'string' && args[0].includes('Invalid Refresh Token')) {
      return
    }
    // Also check for AuthApiError objects
    if (args[0]?.name === 'AuthApiError' && args[0]?.message?.includes('Refresh Token')) {
      return
    }
    originalError.call(console, ...args)
  }

  // Suppress react-quill passive event listener warnings
  // This is a known issue with react-quill v2.0.0 - the library adds touchstart listeners
  // See: https://github.com/zenoamaro/react-quill/issues/791
  console.warn = (...args) => {
    if (
      typeof args[0] === 'string' &&
      args[0].includes('[Violation] Added non-passive event listener')
    ) {
      return
    }
    originalWarn.call(console, ...args)
  }
}
// Initialize session management before rendering (only in production or when needed)
if (import.meta.env.PROD || import.meta.env.VITE_FORCE_SESSION_MANAGEMENT) {
  SessionManager.initializeSessionManagement()
    .then(() => {
      // Session management initialized
    })
    .catch(() => {
      // Session management initialization failed
    })
}
// Keep essential error handlers for production monitoring
window.addEventListener('error', (event) => {
  // Skip auth errors
  const errorMessage = event.error?.message || event.message || ''
  if (errorMessage.includes('Invalid Refresh Token') || errorMessage.includes('Refresh Token')) {
    return
  }

  console.error('Global error caught:', event.error || event.message)
  if (event.message.includes('prototype')) {
    // Prototype error detected
  }
  if (event.message.includes('createContext')) {
    console.error('React context error - possible duplicate React instance')
  }
})

window.addEventListener('unhandledrejection', (event) => {
  // Skip auth errors
  const reason = event.reason
  if (
    reason?.message?.includes('Invalid Refresh Token') ||
    reason?.message?.includes('Refresh Token')
  ) {
    return
  }

  console.error('Unhandled promise rejection:', event.reason)
})

const rootElement = document.getElementById('root')
if (!rootElement) {
  throw new Error('Failed to find the root element')
}

try {
  ReactDOM.createRoot(rootElement).render(
    <React.StrictMode>
      <BrowserRouter
        basename="/ssh-app"
        future={{
          v7_startTransition: true,
          v7_relativeSplatPath: true,
        }}
      >
        <AuthProvider>
          <WebsiteAuthProvider>
            <MultiRoleProvider>
              <PermissionProvider>
                <App />
              </PermissionProvider>
            </MultiRoleProvider>
          </WebsiteAuthProvider>
        </AuthProvider>
      </BrowserRouter>
    </React.StrictMode>,
  )
} catch (error) {
  console.error('Failed to render application:', error)
  rootElement.innerHTML = `
    <div style="display: flex; align-items: center; justify-content: center; min-height: 100vh; background: linear-gradient(to bottom right, #fff7ed, #ffffff, #fef2f2); font-family: system-ui, -apple-system, sans-serif;">
      <div style="text-align: center; padding: 2rem;">
        <h1 style="color: #dc2626; margin-bottom: 1rem;">Application Failed to Load</h1>
        <p style="color: #6b7280; margin-bottom: 1.5rem;">Please try refreshing the page. If the problem persists, contact support.</p>
        <button onclick="window.location.reload()" style="background: #ea580c; color: white; padding: 0.75rem 1.5rem; border: none; border-radius: 0.5rem; cursor: pointer; font-weight: 500;">
          Refresh Page
        </button>
      </div>
    </div>
  `
}
