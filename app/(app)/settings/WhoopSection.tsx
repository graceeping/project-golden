'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

type WhoopConnection = {
  whoop_user_id: string
  connected_at: string
  last_synced_at: string | null
} | null

type Props = {
  connection: WhoopConnection
  shareRecovery: boolean
  userId: string
}

const errorMessages: Record<string, string> = {
  access_denied:  'You declined the WHOOP authorization.',
  invalid_state:  'Authentication flow was interrupted. Please try again.',
  token_exchange: 'WHOOP returned an error exchanging the authorization code.',
  db:             'Failed to save WHOOP connection. Please try again.',
}

// WHOOP brand colors
const WHOOP_BLACK = '#000000'
const WHOOP_WHITE = '#FFFFFF'

export default function WhoopSection({ connection, shareRecovery: initialShare, userId }: Props) {
  const router = useRouter()
  const searchParams = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : new URLSearchParams()
  const [disconnecting, setDisconnecting] = useState(false)
  const [sharing, setSharing] = useState(initialShare)
  const [updatingShare, setUpdatingShare] = useState(false)

  const justConnected = searchParams.get('whoop_connected') === '1'
  const connectError  = searchParams.get('whoop_error')

  async function disconnect() {
    setDisconnecting(true)
    const res = await fetch('/api/whoop/disconnect', { method: 'POST' })
    if (res.ok) router.refresh()
    else setDisconnecting(false)
  }

  async function toggleShare(checked: boolean) {
    setUpdatingShare(true)
    setSharing(checked)
    const supabase = createClient()
    await supabase
      .from('profiles')
      .update({ share_recovery: checked })
      .eq('id', userId)
    setUpdatingShare(false)
  }

  return (
    <div className="border border-tan-200 rounded-2xl p-6">
      <div className="flex items-center gap-3 mb-5">
        {/* WHOOP wordmark */}
        <div className="w-9 h-9 rounded-xl bg-black flex items-center justify-center flex-shrink-0">
          <span className="text-white font-black text-xs tracking-widest">W</span>
        </div>
        <div>
          <h2 className="font-semibold text-black text-sm">WHOOP</h2>
          <p className="text-tan-500 text-xs">Sync recovery, HRV, and sleep data</p>
        </div>
      </div>

      {justConnected && (
        <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-xl text-green-700 text-sm">
          WHOOP connected. Your recovery data will sync daily at 6 AM UTC.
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
            <div className="w-9 h-9 rounded-full bg-black flex items-center justify-center flex-shrink-0">
              <span className="text-white font-black text-xs">W</span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-black text-sm">WHOOP User {connection.whoop_user_id}</p>
              <p className="text-tan-500 text-xs">
                Connected {new Date(connection.connected_at).toLocaleDateString('en-US', {
                  month: 'short', day: 'numeric', year: 'numeric',
                })}
              </p>
              {connection.last_synced_at && (
                <p className="text-tan-400 text-xs">
                  Last synced {new Date(connection.last_synced_at).toLocaleString('en-US', {
                    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
                  })}
                </p>
              )}
            </div>
            <span className="flex-shrink-0 text-xs font-medium bg-green-50 text-green-700 border border-green-200 px-2 py-1 rounded-full">
              Connected
            </span>
          </div>

          {/* Sharing toggle */}
          <div className="flex items-center justify-between p-3.5 border border-tan-200 rounded-xl mb-4">
            <div className="min-w-0 mr-4">
              <p className="text-sm font-medium text-black">Share recovery with mentor</p>
              <p className="text-xs text-tan-500 mt-0.5">
                Your counselor can see your daily recovery score, HRV, and sleep performance before your calls.
              </p>
            </div>
            <button
              role="switch"
              aria-checked={sharing}
              onClick={() => toggleShare(!sharing)}
              disabled={updatingShare}
              className={`relative flex-shrink-0 w-11 h-6 rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-gold focus:ring-offset-2 disabled:opacity-50 ${
                sharing ? 'bg-black' : 'bg-tan-300'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200 ${
                  sharing ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <p className="text-tan-500 text-xs mb-4">
            Recovery data syncs automatically once per day. Data shows on your dashboard and your mentor's view.
          </p>

          <button
            onClick={disconnect}
            disabled={disconnecting}
            className="w-full py-2 border border-red-200 text-red-600 font-medium text-sm rounded-xl hover:bg-red-50 transition-colors disabled:opacity-50"
          >
            {disconnecting ? 'Disconnecting…' : 'Disconnect WHOOP'}
          </button>
        </div>
      ) : (
        <div>
          <p className="text-tan-600 text-sm mb-5">
            Connect WHOOP to sync your recovery score, HRV, resting heart rate, and sleep data. Your mentor can see this context before your calls — helping them coach around your body, not just your paces.
          </p>
          <a
            href="/api/whoop/connect"
            className="flex items-center justify-center gap-2 w-full py-2.5 bg-black text-white font-semibold text-sm rounded-xl hover:bg-tan-900 transition-colors"
          >
            <span className="font-black tracking-widest text-xs">W</span>
            Connect with WHOOP
          </a>
        </div>
      )}
    </div>
  )
}
