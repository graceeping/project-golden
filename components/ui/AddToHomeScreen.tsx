'use client'

import { useState, useEffect } from 'react'

const STORAGE_KEY = 'pg_a2hs_dismissed'

export default function AddToHomeScreen() {
  const [show, setShow] = useState(false)

  useEffect(() => {
    // Only show if: not already dismissed, not already installed as PWA, on mobile
    const dismissed = localStorage.getItem(STORAGE_KEY)
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as any).standalone === true
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent)

    if (!dismissed && !isStandalone && isMobile) {
      // Delay slightly so it doesn't flash immediately on first load
      const t = setTimeout(() => setShow(true), 2500)
      return () => clearTimeout(t)
    }
  }, [])

  function dismiss() {
    localStorage.setItem(STORAGE_KEY, '1')
    setShow(false)
  }

  if (!show) return null

  const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent)

  return (
    <div className="fixed bottom-20 left-4 right-4 z-50 bg-black text-white rounded-2xl shadow-2xl p-4 flex items-start gap-3 animate-fade-in-up">
      <div className="w-10 h-10 rounded-xl bg-gold flex items-center justify-center flex-shrink-0">
        <span className="text-black font-black text-xs tracking-tight">PG</span>
      </div>

      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-white leading-snug">Add Project Gold(en) to your home screen</p>
        {isIOS ? (
          <p className="text-xs text-tan-400 mt-0.5">
            Tap the share icon <span className="font-bold">⎋</span> then &ldquo;Add to Home Screen&rdquo;
          </p>
        ) : (
          <p className="text-xs text-tan-400 mt-0.5">
            Tap the menu <span className="font-bold">⋮</span> then &ldquo;Add to Home Screen&rdquo;
          </p>
        )}
      </div>

      <button
        onClick={dismiss}
        className="text-tan-500 hover:text-white flex-shrink-0 text-lg leading-none mt-0.5"
        aria-label="Dismiss"
      >
        ✕
      </button>
    </div>
  )
}
