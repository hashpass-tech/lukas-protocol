"use client";

import { useEffect } from "react";
import { translator } from "@/lib/translator";
import { LEGACY_BRAND_TICKER_DISPLAY } from "@/lib/brand";

const appVersion = process.env.NEXT_PUBLIC_APP_VERSION ?? 'unknown';

export default function RootPage() {
  useEffect(() => {
    // Initialize translator and redirect
    if (typeof window !== 'undefined') {
      // Initialize translator with detected locale
      const detectedLocale = translator.detectBrowserLocale()
      translator.setLocale(detectedLocale)
      
      // Redirect to locale-specific route
      const newPath = `/${detectedLocale}`
      window.location.href = newPath
    }
  }, [])

  // Show loading state while redirecting
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-900 via-teal-800 to-cyan-900">
      <div className="text-center" role="status" aria-live="polite">
        <div className="relative mx-auto mb-5 h-14 w-14">
          <div aria-hidden="true" className="absolute inset-0 animate-spin rounded-full border-4 border-white/20 border-t-white"></div>
          <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center font-mono text-[9px] font-bold tracking-tight text-white/90">
            {LEGACY_BRAND_TICKER_DISPLAY}
          </span>
        </div>
        <p className="text-white/80 text-sm">Initializing...</p>
        <p className="text-white/60 text-xs mt-2">Setting up translations</p>
        <p className="text-white/40 text-[10px] font-mono mt-5">v{appVersion}</p>
      </div>
    </div>
  )
}
