'use client'

import Link from 'next/link'
import Avatar from '@/components/ui/Avatar'
import type { ConversationWithParticipant } from '@/types/database'

type Props = {
  conversation: ConversationWithParticipant
  activeId?: string
}

function formatTime(iso: string) {
  const d = new Date(iso)
  const now = new Date()
  const diffDays = Math.floor((now.getTime() - d.getTime()) / 86400000)
  if (diffDays === 0) return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  if (diffDays === 1) return 'Yesterday'
  if (diffDays < 7) return d.toLocaleDateString([], { weekday: 'short' })
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' })
}

export default function ConversationListItem({ conversation, activeId }: Props) {
  const { other_participant: p, last_message: last, unread_count } = conversation
  const isActive = activeId === conversation.id
  const hasUnread = unread_count > 0

  return (
    <Link
      href={`/messages/${conversation.id}`}
      className={`flex items-center gap-3 px-3 py-3 rounded-xl transition-colors ${
        isActive ? 'bg-gold/20' : 'hover:bg-tan-50'
      }`}
    >
      <div className="relative">
        <Avatar src={p.avatar_url} name={p.full_name} size="md" />
        {hasUnread && (
          <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-black text-white text-[10px] font-bold rounded-full flex items-center justify-center">
            {unread_count > 9 ? '9+' : unread_count}
          </span>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex justify-between items-baseline gap-1">
          <span className={`text-sm truncate ${hasUnread ? 'font-semibold text-black' : 'font-medium text-black'}`}>
            {p.full_name ?? p.email}
          </span>
          {last && (
            <span className="text-[11px] text-tan-400 flex-shrink-0">
              {formatTime(last.created_at)}
            </span>
          )}
        </div>
        <p className={`text-xs truncate mt-0.5 ${hasUnread ? 'text-black font-medium' : 'text-tan-500'}`}>
          {last
            ? last.is_system
              ? <span className="italic">{last.content}</span>
              : last.content
            : 'No messages yet'
          }
        </p>
      </div>
    </Link>
  )
}
