'use client'

import type { SharedEvent, PersonalRace } from '@/types/database'
import { createClient } from '@/lib/supabase/client'
import { useState } from 'react'

type CalEvent = {
  kind: 'shared' | 'race' | 'call'
  shared?: SharedEvent
  race?: PersonalRace
  call?: any
}

type Props = {
  event: CalEvent
  onClose: () => void
  onRaceUpdated?: () => void
}

function formatDateTime(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
    hour: 'numeric', minute: '2-digit',
  })
}

function formatDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  })
}

function formatGoalTime(sec: number): string {
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}

const EVENT_TYPE_LABEL: Record<string, string> = {
  camp: 'Training Camp',
  community: 'Community Event',
  season_marker: 'Season Marker',
  meetup: 'Meetup',
  other: 'Event',
}

export default function EventDetailCard({ event, onClose, onRaceUpdated }: Props) {
  const [toggling, setToggling] = useState(false)

  async function toggleGoalRace() {
    if (!event.race) return
    setToggling(true)
    const supabase = createClient()
    await supabase
      .from('personal_races')
      .update({ is_goal_race: !event.race.is_goal_race })
      .eq('id', event.race.id)
    setToggling(false)
    onRaceUpdated?.()
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/40" />
      <div
        className="relative bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-tan-400 hover:text-black text-lg leading-none"
        >
          ✕
        </button>

        {/* ── Shared event ── */}
        {event.kind === 'shared' && event.shared && (
          <>
            <span className="text-[10px] font-bold tracking-widest uppercase text-tan-400">
              {EVENT_TYPE_LABEL[event.shared.event_type] ?? 'Event'}
            </span>
            <h2 className="text-lg font-bold text-black mt-1 pr-6">{event.shared.title}</h2>

            <div className="mt-4 space-y-2 text-sm text-tan-600">
              <Row icon="📅">
                {formatDateTime(event.shared.starts_at)}
                {event.shared.ends_at && (
                  <> — {formatDateTime(event.shared.ends_at)}</>
                )}
              </Row>
              {event.shared.location && <Row icon="📍">{event.shared.location}</Row>}
              {event.shared.description && (
                <p className="text-tan-500 text-sm mt-3 leading-relaxed">{event.shared.description}</p>
              )}
            </div>
          </>
        )}

        {/* ── Personal race ── */}
        {event.kind === 'race' && event.race && (
          <>
            <span className="text-[10px] font-bold tracking-widest uppercase text-tan-400">
              {event.race.is_goal_race ? '⭐ Goal Race' : 'Race'}
            </span>
            <h2 className="text-lg font-bold text-black mt-1 pr-6">{event.race.event_name}</h2>

            <div className="mt-4 space-y-2 text-sm text-tan-600">
              <Row icon="📅">{formatDate(event.race.race_date)}</Row>
              <Row icon="📏">{event.race.distance} {event.race.distance_unit}</Row>
              {event.race.location && <Row icon="📍">{event.race.location}</Row>}
              {event.race.goal_time_seconds != null && (
                <Row icon="🎯">Goal: {formatGoalTime(event.race.goal_time_seconds)}</Row>
              )}
            </div>

            <button
              onClick={toggleGoalRace}
              disabled={toggling}
              className={`mt-5 w-full py-2.5 text-sm font-semibold rounded-xl border transition-colors disabled:opacity-50 ${
                event.race.is_goal_race
                  ? 'border-tan-300 text-tan-600 hover:bg-tan-50'
                  : 'bg-black text-white border-black hover:bg-neutral-800'
              }`}
            >
              {event.race.is_goal_race ? 'Remove as goal race' : '⭐ Set as goal race'}
            </button>
          </>
        )}

        {/* ── Mentor call ── */}
        {event.kind === 'call' && event.call && (
          <>
            <span className="text-[10px] font-bold tracking-widest uppercase text-tan-400">Mentor Call</span>
            <h2 className="text-lg font-bold text-black mt-1 pr-6">
              {event.call.counselor?.full_name ?? 'Counselor'} &amp; {event.call.camper?.full_name ?? 'Camper'}
            </h2>

            <div className="mt-4 space-y-2 text-sm text-tan-600">
              <Row icon="📅">{formatDateTime(event.call.scheduled_at)}</Row>
              <Row icon="⏱">{event.call.duration_minutes} minutes</Row>
              {event.call.notes && <Row icon="📝">{event.call.notes}</Row>}
            </div>

            <a
              href={`/api/calls/${event.call.id}/ics`}
              download
              className="mt-5 flex items-center justify-center gap-2 w-full py-2.5 border border-tan-200 text-black font-semibold text-sm rounded-xl hover:bg-tan-50 transition-colors"
            >
              + Add to calendar
            </a>
          </>
        )}
      </div>
    </div>
  )
}

function Row({ icon, children }: { icon: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      <span className="flex-shrink-0 w-5">{icon}</span>
      <span>{children}</span>
    </div>
  )
}
