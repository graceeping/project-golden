'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

type StravaConnection = {
  strava_athlete_id: number
  athlete_name: string | null
  athlete_avatar: string | null
  connected_at: string
  last_synced_at: string | null
} | null

type Props = { connection: StravaConnection }

export default function StravaSection({ connection }: Props) {
  const router = useRouter()
  const searchParams = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : new URLSearchParams()
  const [disconnecting, setDisconnecting] = useState(false)

  const justConnected = searchParams.get('strava_connected') === '1'
  const connectError  = searchParams.get('strava_error')

  const errorMessages: Record<string, string> = {
    access_denied:   'You declined the Strava authorization.',
    invalid_state:   'Authentication flow was interrupted. Please try again.',
    token_exchange:  'Strava returned an error exchanging the authorization code.',
    db:              'Failed to save Strava connection. Please try again.',
  }

  async function disconnect() {
    setDisconnecting(true)
    const res = await fetch('/api/strava/disconnect', { method: 'POST' })
    if (res.ok) {
      router.refresh()
    } else {
      setDisconnecting(false)
    }
  }

  return (
    <div className="border border-tan-200 rounded-2xl p-6">
      {/* Strava orange wordmark */}
      <div className="flex items-center gap-3 mb-5">
        <div className="w-9 h-9 rounded-xl bg-[#FC4C02] flex items-center justify-center flex-shrink-0">
          <svg viewBox="0 0 24 24" className="w-5 h-5 fill-white" xmlns="http://www.w3.org/2000/svg">
            <path d="M15.387 17.944l-2.089-4.116h-3.065L15.387 24l5.15-10.172h-3.066m-7.008-5.599l2.836 5.599h4.172L10.463 0 5 13.828h4.167" />
          </svg>
        </div>
        <div>
          <h2 className="font-semibold text-black text-sm">Strava</h2>
          <p className="text-tan-500 text-xs">Sync your runs automatically</p>
        </div>
      </div>

      {justConnected && (
        <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-xl text-green-700 text-sm">
          Strava connected successfully. Your runs will sync automatically.
        </div>
      )}

      {connectError && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
          {errorMessages[connectError] ?? 'Something went wrong. Please try again.'}
        </div>
      )}

      {connection ? (
        /* Connected state */
        <div>
          <div className="flex items-center gap-3 mb-4 p-3 bg-tan-50 rounded-xl">
            {connection.athlete_avatar && (
              <img
                src={connection.athlete_avatar}
                alt={connection.athlete_name ?? ''}
                className="w-10 h-10 rounded-full object-cover flex-shrink-0"
              />
            )}
            <div className="min-w-0">
              <p className="font-semibold text-black text-sm truncate">
                {connection.athlete_name ?? `Athlete #${connection.strava_athlete_id}`}
              </p>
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
            <span className="ml-auto flex-shrink-0 text-xs font-medium bg-green-50 text-green-700 border border-green-200 px-2 py-1 rounded-full">
              Connected
            </span>
          </div>

          <p className="text-tan-500 text-xs mb-4">
            New runs logged on Strava will appear in your Training tab automatically. You can share any activity with your mentor from there.
          </p>

          <button
            onClick={disconnect}
            disabled={disconnecting}
            className="w-full py-2 border border-red-200 text-red-600 font-medium text-sm rounded-xl hover:bg-red-50 transition-colors disabled:opacity-50"
          >
            {disconnecting ? 'Disconnecting…' : 'Disconnect Strava'}
          </button>
        </div>
      ) : (
        /* Disconnected state */
        <div>
          <p className="text-tan-600 text-sm mb-5">
            Connect Strava to automatically import your runs. New activities sync within seconds of completion — no manual logging needed.
          </p>
          <a
            href="/api/strava/connect"
            className="flex items-center justify-center gap-2 w-full py-2.5 bg-[#FC4C02] text-white font-semibold text-sm rounded-xl hover:bg-[#e04500] transition-colors"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 fill-white" xmlns="http://www.w3.org/2000/svg">
              <path d="M15.387 17.944l-2.089-4.116h-3.065L15.387 24l5.15-10.172h-3.066m-7.008-5.599l2.836 5.599h4.172L10.463 0 5 13.828h4.167" />
            </svg>
            Connect with Strava
          </a>
        </div>
      )}
    </div>
  )
}
