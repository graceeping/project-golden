'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Avatar from '@/components/ui/Avatar'
import { createClient } from '@/lib/supabase/client'
import { getConnectionHealth, daysSinceContact } from '@/types/database'
import type { Profile, Message, ConnectionHealth } from '@/types/database'

type Props = {
  mentor: Profile
  conversationId: string | null
  lastContactAt: string | null
  pendingPrompt: Message | null  // latest unread message from mentor
  camperId: string
}

const healthConfig: Record<ConnectionHealth, { label: string; pill: string; dot: string }> = {
  active: {
    label: (d: number | null) => d === 0 ? 'Connected today' : `Connected ${d}d ago`,
    pill: 'bg-green-50 text-green-700 border-green-200',
    dot: 'bg-green-500',
  },
  amber: {
    label: (d: number | null) => `${d}d since last connection`,
    pill: 'bg-amber-50 text-amber-700 border-amber-200',
    dot: 'bg-amber-400',
  },
  red: {
    label: (d: number | null) => `${d}d since last connection`,
    pill: 'bg-red-50 text-red-700 border-red-200',
    dot: 'bg-red-500',
  },
  new: {
    label: () => 'Not yet connected',
    pill: 'bg-tan-50 text-tan-600 border-tan-200',
    dot: 'bg-tan-400',
  },
} as any // label overloaded below

function getHealthLabel(health: ConnectionHealth, days: number | null): string {
  if (health === 'new') return 'Not yet connected'
  if (health === 'active') return days === 0 ? 'Connected today' : `Connected ${days}d ago`
  return `${days}d since last connection`
}

export default function MentorCard({ mentor, conversationId, lastContactAt, pendingPrompt, camperId }: Props) {
  const router = useRouter()
  const health = getConnectionHealth(lastContactAt)
  const days = daysSinceContact(lastContactAt)
  const [replyText, setReplyText] = useState('')
  const [sending, setSending] = useState(false)

  const pillClass = {
    active: 'bg-green-50 text-green-700 border-green-200',
    amber: 'bg-amber-50 text-amber-700 border-amber-200',
    red: 'bg-red-50 text-red-700 border-red-200',
    new: 'bg-tan-50 text-tan-600 border-tan-200',
  }[health]

  const dotClass = {
    active: 'bg-green-500',
    amber: 'bg-amber-400',
    red: 'bg-red-500',
    new: 'bg-tan-400',
  }[health]

  async function sendReply() {
    if (!replyText.trim() || !conversationId) return
    setSending(true)
    const supabase = createClient()
    await supabase.from('messages').insert({
      conversation_id: conversationId,
      sender_id: camperId,
      content: replyText.trim(),
      is_system: false,
    })
    setReplyText('')
    setSending(false)
    router.push(`/messages/${conversationId}`)
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendReply() }
  }

  return (
    <div className="border-2 border-gold rounded-2xl bg-gold/5 p-5">
      <p className="text-[10px] font-bold tracking-widest text-tan-500 uppercase mb-3">My Mentor</p>

      <div className="flex items-start gap-4 mb-4">
        <div className="relative">
          <Avatar src={mentor.avatar_url} name={mentor.full_name} size="lg" />
          <span className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-white ${dotClass}`} />
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="font-bold text-black text-lg leading-tight">{mentor.full_name}</h2>
          <p className="text-tan-500 text-sm mb-2">
            {mentor.event_specialty?.slice(0, 2).join(' · ')}
            {mentor.college_team ? ` · ${mentor.college_team}` : ''}
          </p>
          <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border ${pillClass}`}>
            {getHealthLabel(health, days)}
          </span>
        </div>
      </div>

      {/* Pending prompt from mentor */}
      {pendingPrompt && (
        <div className="bg-white border border-gold/40 rounded-xl p-3.5 mb-4">
          <p className="text-xs font-semibold text-tan-500 mb-1">
            {mentor.full_name?.split(' ')[0]} asked:
          </p>
          <p className="text-sm text-black leading-relaxed mb-3">"{pendingPrompt.content}"</p>
          <div className="flex gap-2">
            <textarea
              rows={1}
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={`Reply to ${mentor.full_name?.split(' ')[0]}…`}
              className="flex-1 resize-none px-3 py-2 bg-tan-50 border border-tan-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-gold"
            />
            <button
              onClick={sendReply}
              disabled={!replyText.trim() || sending}
              className="px-3 py-2 bg-gold text-black font-semibold text-sm rounded-xl hover:bg-gold-500 transition-colors disabled:opacity-40"
            >
              {sending ? '…' : 'Send'}
            </button>
          </div>
        </div>
      )}

      {/* Quick actions */}
      <div className="flex gap-2">
        <a
          href={conversationId ? `/messages/${conversationId}` : '/messages'}
          className="flex-1 text-center py-2 bg-black text-white font-semibold text-sm rounded-xl hover:bg-tan-900 transition-colors"
        >
          Send a message
        </a>
        <a
          href={conversationId ? `/messages/${conversationId}` : '/messages'}
          className="flex-1 text-center py-2 bg-white border border-tan-300 text-black font-semibold text-sm rounded-xl hover:border-black transition-colors"
        >
          Schedule a call
        </a>
      </div>
    </div>
  )
}
