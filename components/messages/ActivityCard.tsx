'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Activity, ActivityType } from '@/types/database'

type Props = {
  activity: Activity
  currentUserId: string
  currentUserRole: 'camper' | 'counselor' | 'admin'
  existingReactions: { emoji: string; userId: string }[]
  onReplyFocus?: () => void
}

const TYPE_CONFIG: Record<ActivityType, { icon: string; label: string; color: string }> = {
  easy_run:    { icon: '🏃', label: 'Easy run',    color: 'bg-green-50'  },
  long_run:    { icon: '🛣️', label: 'Long run',    color: 'bg-blue-50'   },
  workout:     { icon: '⚡', label: 'Workout',     color: 'bg-yellow-50' },
  race:        { icon: '🏁', label: 'Race',        color: 'bg-red-50'    },
  cross_train: { icon: '💪', label: 'Cross train', color: 'bg-purple-50' },
  rest:        { icon: '😴', label: 'Rest day',    color: 'bg-tan-50'    },
}

const REACTION_EMOJIS = ['🏆', '🔥', '💪', '❤️'] as const

function formatPace(secPerMile: number | null): string {
  if (!secPerMile) return ''
  const m = Math.floor(secPerMile / 60)
  const s = secPerMile % 60
  return `${m}:${s.toString().padStart(2, '0')} /mi`
}

function formatDuration(sec: number | null): string {
  if (!sec) return ''
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  if (h > 0) return `${h}h ${m}m`
  return `${m}:${s.toString().padStart(2, '0')}`
}

function formatDate(dateStr: string): string {
  return new Date(dateStr + 'T00:00:00').toLocaleDateString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric',
  })
}

export default function ActivityCard({
  activity,
  currentUserId,
  currentUserRole,
  existingReactions,
  onReplyFocus,
}: Props) {
  const cfg = TYPE_CONFIG[activity.type as ActivityType] ?? TYPE_CONFIG.easy_run
  const [reactions, setReactions] = useState(existingReactions)
  const [reacting, setReacting] = useState(false)

  const isCounselor = currentUserRole === 'counselor' || currentUserRole === 'admin'
  const myReaction  = reactions.find((r) => r.userId === currentUserId)?.emoji ?? null

  async function toggleReaction(emoji: string) {
    if (reacting) return
    setReacting(true)
    const supabase = createClient()

    if (myReaction === emoji) {
      // Remove reaction
      await supabase
        .from('activity_reactions')
        .delete()
        .eq('activity_id', activity.id)
        .eq('user_id', currentUserId)
      setReactions((r) => r.filter((x) => x.userId !== currentUserId))
    } else {
      // Upsert reaction
      await supabase
        .from('activity_reactions')
        .upsert({ activity_id: activity.id, user_id: currentUserId, emoji },
          { onConflict: 'activity_id,user_id' })
      setReactions((r) => [
        ...r.filter((x) => x.userId !== currentUserId),
        { emoji, userId: currentUserId },
      ])
    }
    setReacting(false)
  }

  // Group reactions by emoji for display
  const reactionCounts = REACTION_EMOJIS.reduce((acc, emoji) => {
    acc[emoji] = reactions.filter((r) => r.emoji === emoji).length
    return acc
  }, {} as Record<string, number>)

  return (
    <div className={`rounded-2xl border border-tan-200 overflow-hidden max-w-xs my-1 ${cfg.color}`}>
      {/* Header */}
      <div className="flex items-center gap-2.5 px-3.5 pt-3.5 pb-2">
        <span className="text-2xl">{cfg.icon}</span>
        <div>
          <p className="font-semibold text-black text-sm leading-tight">
            {activity.title ?? cfg.label}
          </p>
          <p className="text-xs text-tan-500">{formatDate(activity.activity_date)}</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-px bg-tan-100 border-t border-tan-100">
        {activity.distance_mi != null && (
          <Stat label="Distance" value={`${activity.distance_mi} mi`} />
        )}
        {activity.duration_sec != null && (
          <Stat label="Duration" value={formatDuration(activity.duration_sec)} />
        )}
        {activity.average_pace_sec_per_mi != null && (
          <Stat label="Pace" value={formatPace(activity.average_pace_sec_per_mi)} />
        )}
        {activity.elevation_ft != null && (
          <Stat label="Elevation" value={`${activity.elevation_ft} ft`} />
        )}
        {activity.effort_level != null && (
          <Stat label="Effort" value={`${activity.effort_level}/10`} />
        )}
      </div>

      {/* Notes */}
      {activity.notes && (
        <p className="px-3.5 py-2 text-xs text-tan-600 italic border-t border-tan-100">
          "{activity.notes}"
        </p>
      )}

      {/* Footer — reactions + actions */}
      <div className="px-3 pb-3 pt-2 flex items-center gap-2 flex-wrap border-t border-tan-100/60">
        {/* Existing reaction counts */}
        {REACTION_EMOJIS.filter((e) => reactionCounts[e] > 0).map((emoji) => (
          <button
            key={emoji}
            onClick={() => toggleReaction(emoji)}
            className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs border transition-colors ${
              myReaction === emoji
                ? 'bg-gold border-gold/60 font-semibold'
                : 'bg-white border-tan-200 hover:border-gold'
            }`}
          >
            {emoji} <span>{reactionCounts[emoji]}</span>
          </button>
        ))}

        {/* Counselor emoji picker */}
        {isCounselor && !myReaction && (
          <div className="flex gap-1">
            {REACTION_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                onClick={() => toggleReaction(emoji)}
                disabled={reacting}
                title={`React ${emoji}`}
                className="w-7 h-7 rounded-full bg-white border border-tan-200 text-sm hover:border-gold hover:bg-gold/10 transition-colors flex items-center justify-center disabled:opacity-40"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}

        <div className="ml-auto flex items-center gap-2">
          {activity.strava_activity_id && (
            <a
              href={`https://www.strava.com/activities/${activity.strava_activity_id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[10px] text-[#FC4C02] font-semibold hover:underline"
            >
              View on Strava ↗
            </a>
          )}
          {onReplyFocus && (
            <button
              onClick={onReplyFocus}
              className="text-[10px] text-tan-600 font-medium hover:text-black transition-colors"
            >
              Leave a note
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white/60 px-2.5 py-2 text-center">
      <p className="text-[10px] text-tan-400 uppercase tracking-wide leading-tight">{label}</p>
      <p className="text-sm font-semibold text-black leading-tight mt-0.5">{value}</p>
    </div>
  )
}
