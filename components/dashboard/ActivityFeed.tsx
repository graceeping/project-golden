'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { FeedItem } from '@/types/database'

type Props = {
  initialItems: FeedItem[]
  conversationId: string | null
}

const feedIcon: Record<FeedItem['type'], string> = {
  message: '✉️',
  call_scheduled: '📅',
  activity_shared: '🏃',
  race_shared: '🏁',
}

const feedBg: Record<FeedItem['type'], string> = {
  message: 'bg-green-50',
  call_scheduled: 'bg-gold/20',
  activity_shared: 'bg-purple-50',
  race_shared: 'bg-blue-50',
}

function timeAgo(iso: string): string {
  const seconds = Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
  if (seconds < 60)    return 'just now'
  if (seconds < 3600)  return `${Math.floor(seconds / 60)}m ago`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export default function ActivityFeed({ initialItems, conversationId }: Props) {
  const [items, setItems] = useState<FeedItem[]>(initialItems)

  // Realtime: prepend new messages from the mentor DM thread
  useEffect(() => {
    if (!conversationId) return
    const supabase = createClient()

    const channel = supabase
      .channel('feed-messages')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` },
        async (payload) => {
          const msg = payload.new as { id: string; sender_id: string; content: string; is_system: boolean; created_at: string }
          if (msg.is_system) return

          const { data: sender } = await supabase
            .from('profiles')
            .select('full_name, avatar_url')
            .eq('id', msg.sender_id)
            .single()

          const item: FeedItem = {
            id: msg.id,
            type: 'message',
            timestamp: msg.created_at,
            actor_name: sender?.full_name ?? null,
            actor_avatar: sender?.avatar_url ?? null,
            content: msg.content,
            href: `/messages/${conversationId}`,
          }

          setItems((prev) => [item, ...prev].slice(0, 20))
        }
      )
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [conversationId])

  if (items.length === 0) {
    return (
      <div className="border border-tan-200 rounded-2xl p-5">
        <p className="text-[10px] font-bold tracking-widest text-tan-500 uppercase mb-4">Recent Activity</p>
        <p className="text-tan-400 text-sm text-center py-4">Activity from your mentor and team will show up here.</p>
      </div>
    )
  }

  return (
    <div className="border border-tan-200 rounded-2xl p-5">
      <p className="text-[10px] font-bold tracking-widest text-tan-500 uppercase mb-4">Recent Activity</p>
      <div className="space-y-0.5">
        {items.map((item, i) => (
          <a
            key={item.id}
            href={item.href ?? '#'}
            className={`flex items-start gap-3 py-3 group ${i < items.length - 1 ? 'border-b border-tan-100' : ''}`}
          >
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 text-base ${feedBg[item.type]}`}>
              {feedIcon[item.type]}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm text-black leading-snug">
                {item.actor_name && (
                  <span className="font-semibold">{item.actor_name.split(' ')[0]} </span>
                )}
                <span className="text-tan-600">{item.content}</span>
              </p>
              <p className="text-xs text-tan-400 mt-0.5">{timeAgo(item.timestamp)}</p>
            </div>
          </a>
        ))}
      </div>
    </div>
  )
}
