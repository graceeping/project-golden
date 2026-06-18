'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

type OuraConnection = {
  oura_user_id: string
  connected_at: string
  last_synced_at: string | null
} | null

type Props = { connection: OuraConnection }

export default function OuraSection({ connection }: Props) {
  const router = useRouter()
  const searchParams = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : new URLSearchParams()
  const [disconnecting, setDisconnecting] = useState(false)

  const justConnected = searchParams.get('oura_connected') === '1'
  const connectError  = searchParams.get('oura_error')

  const errorMessages: Record<string, string> = {
    access_denied:  'You declined the Oura authorization.',
    invalid_state:  'Authentication flow was interrupted. Please try again.',
    token_exchange: 'Oura returned an error. Please try again.',
    db:             'Failed to save Oura connection. Please try again.',
  }

  async function disconnect() {
    setDisconnecting(true)
    const res = await fetch('/api/oura/disconnect', { method: 'POST' })
    if (res.ok || res.redirected) router.refresh()
    else setDisconnecting(false)
  }

  return (
    <div className="border border-tan-200 rounded-2xl p-6">
      <div className="flex items-center gap-3 mb-5">
        <div className="w-9 h-9 rounded-xl bg-[#1D1D1D] flex items-center justify-center flex-shrink-0">
          {/* Oura ring icon */}
          <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" xmlns="http://www.w3.org/2000/svg">
            <circle cx="12" cy="12" r="7" stroke="white" strokeWidth="2.5" fill="none" />
            <circle cx="12" cy="12" r="3" fill="white" />
          </svg>
        </div>
        <div>
          <h2 className="font-semibold text-black text-sm">Oura Ring</h2>
          <p className="text-tan-500 text-xs">Sleep, readiness, and HRV</p>
        </div>
      </div>

      {justConnected && (
        <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-xl text-green-700 text-sm">
          Oura Ring connected. Your last 90 days of data have been imported.
        </div>
      )}

      {connectError && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
          {errorMessages[connectError] ?? 'Something went wrong. Please try again.'}
        </div>
      )}

      {connection ? (
        <div>
          <div className="flex items-center gap-3 mb-4 p-3 bg-tan-50 rounded-xl">
            <div className="w-10 h-10 rounded-full bg-black flex items-center justify-center flex-shrink-0">
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none">
                <circle cx="12" cy="12" r="7" stroke="white" strokeWidth="2.5" fill="none" />
                <circle cx="12" cy="12" r="3" fill="white" />
              </svg>
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-black text-sm">Oura Ring</p>
              <p className="text-tan-500 text-xs">
                Connected {new Date(connection.connected_at).toLocaleDateString('en-US', {
                  month: 'short', day: 'numeric', year: 'numeric',
                })}
              </p>
            </div>
            <span className="ml-auto flex-shrink-0 text-xs font-medium bg-green-50 text-green-700 border border-green-200 px-2 py-1 rounded-full">
              Connected
            </span>
          </div>

          <p className="text-tan-500 text-xs mb-4">
            Readiness, sleep scores, and HRV appear on your dashboard daily.
          </p>

          <button
            onClick={disconnect}
            disabled={disconnecting}
            className="w-full py-2 border border-red-200 text-red-600 font-medium text-sm rounded-xl hover:bg-red-50 transition-colors disabled:opacity-50"
          >
            {disconnecting ? 'Disconnecting…' : 'Disconnect Oura'}
          </button>
        </div>
      ) : (
        <div>
          <p className="text-tan-600 text-sm mb-5">
            Connect your Oura Ring to track readiness, sleep quality, and HRV alongside your training.
          </p>
          <a
            href="/api/oura/connect"
            className="flex items-center justify-center gap-2 w-full py-2.5 bg-black text-white font-semibold text-sm rounded-xl hover:bg-neutral-800 transition-colors"
          >
            Connect Oura Ring
          </a>
        </div>
      )}
    </div>
  )
}
