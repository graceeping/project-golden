'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

type Shoutout = {
  id: string
  message: string
  created_at: string
  author: { id: string; full_name: string | null } | null
  recipient: { id: string; full_name: string | null } | null
}

export default function ShoutoutFeed({
  shoutouts, userId, isAdmin,
}: {
  shoutouts: Shoutout[]
  userId: string
  isAdmin: boolean
}) {
  const router = useRouter()
  const [deleting, setDeleting] = useState<string | null>(null)

  async function deleteShoutout(id: string) {
    setDeleting(id)
    const supabase = createClient()
    await supabase.from('shoutouts').delete().eq('id', id)
    router.refresh()
  }

  if (shoutouts.length === 0) {
    return (
      <p className="text-tan-400 text-sm text-center py-8">
        No shoutouts yet — be the first!
      </p>
    )
  }

  return (
    <div className="space-y-3">
      {shoutouts.map((s) => {
        const canDelete = isAdmin || s.author?.id === userId
        const timeAgo   = formatTimeAgo(s.created_at)

        return (
          <div key={s.id} className="border border-tan-200 rounded-2xl p-4 bg-white">
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 min-w-0">
                <p className="text-sm text-black leading-relaxed">
                  {s.recipient && (
                    <span className="font-bold text-black">
                      🎉 {s.recipient.full_name ?? 'Someone'}{' '}
                    </span>
                  )}
                  {s.message}
                </p>
                <p className="text-xs text-tan-400 mt-2">
                  {s.author?.full_name ?? 'Someone'} · {timeAgo}
                </p>
              </div>
              {canDelete && (
                <button
                  onClick={() => deleteShoutout(s.id)}
                  disabled={deleting === s.id}
                  className="text-tan-300 hover:text-red-400 transition-colors text-xs flex-shrink-0 mt-0.5"
                >
                  {deleting === s.id ? '…' : '✕'}
                </button>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function formatTimeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const min  = Math.floor(diff / 60000)
  const hr   = Math.floor(diff / 3600000)
  const day  = Math.floor(diff / 86400000)
  if (min < 1)  return 'just now'
  if (min < 60) return `${min}m ago`
  if (hr < 24)  return `${hr}h ago`
  if (day < 7)  return `${day}d ago`
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}
