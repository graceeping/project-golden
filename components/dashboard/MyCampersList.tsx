'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import Avatar from '@/components/ui/Avatar'
import { getConnectionHealth, daysSinceContact } from '@/types/database'
import type { Profile, MentorAssignment, WhoopDaily } from '@/types/database'
import RecoveryDot from './RecoveryDot'

type CamperRow = {
  assignment: MentorAssignment
  profile: Profile
  conversationId: string | null
  hasSharedActivity: boolean
}

type Props = {
  campers: CamperRow[]
  counselorId: string
  recoveryMap?: Record<string, WhoopDaily[]>
}

const healthDot = {
  active: 'bg-green-500',
  amber: 'bg-amber-400',
  red: 'bg-red-500',
  new: 'bg-tan-300',
}

const healthBar = {
  active: ['bg-green-400', 'bg-green-400', 'bg-green-400', 'bg-green-400'],
  amber: ['bg-amber-400', 'bg-amber-400', 'bg-tan-200', 'bg-tan-200'],
  red:   ['bg-red-400', 'bg-tan-200', 'bg-tan-200', 'bg-tan-200'],
  new:   ['bg-tan-200', 'bg-tan-200', 'bg-tan-200', 'bg-tan-200'],
}

const healthPill = {
  active: 'bg-green-50 text-green-700 border-green-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  red: 'bg-red-50 text-red-700 border-red-200',
  new: 'bg-tan-50 text-tan-500 border-tan-200',
}

export default function MyCampersList({ campers, counselorId, recoveryMap = {} }: Props) {
  const router = useRouter()
  const [sendingCheckIn, setSendingCheckIn] = useState<string | null>(null)

  async function sendCheckIn(camper: CamperRow) {
    if (!camper.conversationId) return
    setSendingCheckIn(camper.profile.id)
    const supabase = createClient()
    const firstName = camper.profile.full_name?.split(' ')[0] ?? 'there'
    await supabase.from('messages').insert({
      conversation_id: camper.conversationId,
      sender_id: counselorId,
      content: `Hey ${firstName} — how's training going this week? Anything you want to talk through on our next call?`,
      is_system: false,
    })
    setSendingCheckIn(null)
    router.push(`/messages/${camper.conversationId}`)
  }

  return (
    <div className="border border-tan-200 rounded-2xl p-5">
      <div className="flex items-center justify-between mb-4">
        <p className="text-[10px] font-bold tracking-widest text-tan-500 uppercase">
          My Campers ({campers.length})
        </p>
        <p className="text-[10px] text-tan-400">sorted by: needs attention</p>
      </div>

      {campers.length === 0 && (
        <p className="text-tan-400 text-sm text-center py-4">No campers assigned yet.</p>
      )}

      <div className="divide-y divide-tan-100">
        {campers.map((row) => {
          const health = getConnectionHealth(row.assignment.last_contact_at)
          const days = daysSinceContact(row.assignment.last_contact_at)
          const bars = healthBar[health]
          const recoveryHistory = recoveryMap[row.profile.id] ?? []
          const todayStr = new Date().toISOString().split('T')[0]
          const recoveryToday = recoveryHistory.find((r) => r.date === todayStr) ?? null

          return (
            <div key={row.profile.id} className="py-3.5 flex items-center gap-3">
              <div className="relative flex-shrink-0">
                <Avatar src={row.profile.avatar_url} name={row.profile.full_name} size="md" />
                <span className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-white ${healthDot[health]}`} />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-sm font-semibold text-black truncate">
                    {row.profile.full_name}
                  </span>
                  {row.hasSharedActivity && (
                    <span className="text-[10px] bg-purple-50 text-purple-600 border border-purple-200 px-1.5 py-0.5 rounded-full font-medium flex-shrink-0">
                      shared activity
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full border ${healthPill[health]}`}>
                    {health === 'new'
                      ? 'Not yet connected'
                      : days === 0
                      ? 'Active today'
                      : `${days}d ago`}
                  </span>
                  <div className="flex gap-0.5">
                    {bars.map((cls, i) => (
                      <div key={i} className={`h-1.5 w-4 rounded-full ${cls}`} />
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-shrink-0">
                <RecoveryDot
                  today={recoveryToday}
                  history={recoveryHistory}
                  camperName={row.profile.full_name}
                />
                {row.conversationId && (
                  <>
                    <a
                      href={`/messages/${row.conversationId}`}
                      title="Open DM"
                      className="w-8 h-8 rounded-lg bg-tan-50 border border-tan-200 flex items-center justify-center text-sm hover:bg-gold hover:border-gold transition-colors"
                    >
                      ✉️
                    </a>
                    <a
                      href={`/messages/${row.conversationId}`}
                      title="Schedule call"
                      className="w-8 h-8 rounded-lg bg-tan-50 border border-tan-200 flex items-center justify-center text-sm hover:bg-gold hover:border-gold transition-colors"
                    >
                      📅
                    </a>
                    <button
                      onClick={() => sendCheckIn(row)}
                      disabled={sendingCheckIn === row.profile.id}
                      title="Send check-in"
                      className="w-8 h-8 rounded-lg bg-tan-50 border border-tan-200 flex items-center justify-center text-sm hover:bg-gold hover:border-gold transition-colors disabled:opacity-40"
                    >
                      {sendingCheckIn === row.profile.id ? '…' : '👋'}
                    </button>
                  </>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
