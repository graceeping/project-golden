'use client'

import { useState, useMemo, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import type { SharedEvent, PersonalRace } from '@/types/database'
import CountdownBanner from '@/components/calendar/CountdownBanner'
import EventDetailCard from '@/components/calendar/EventDetailCard'
import AddRaceForm from '@/components/calendar/AddRaceForm'
import { generateICS, downloadICS, sharedEventToICS, personalRaceToICS, callToICS } from '@/lib/ical'

// ── Unified internal event type ───────────────────────────────────────────────
type CalEvent = {
  id: string
  dayKey: string   // YYYY-MM-DD
  title: string
  time?: string    // HH:MM for display
  kind: 'shared' | 'race' | 'call'
  raw: { shared?: SharedEvent; race?: PersonalRace; call?: any }
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
]

function toLocalDayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`
}

function buildEvents(
  sharedEvents: SharedEvent[],
  personalRaces: PersonalRace[],
  calls: any[],
): CalEvent[] {
  const out: CalEvent[] = []

  for (const e of sharedEvents) {
    const d = new Date(e.starts_at)
    out.push({
      id: `s-${e.id}`,
      dayKey: toLocalDayKey(d),
      title: e.title,
      time: d.getHours() !== 0 || d.getMinutes() !== 0
        ? d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
        : undefined,
      kind: 'shared',
      raw: { shared: e },
    })
  }

  for (const r of personalRaces) {
    out.push({
      id: `r-${r.id}`,
      dayKey: r.race_date,
      title: r.event_name,
      kind: 'race',
      raw: { race: r },
    })
  }

  for (const c of calls) {
    const d = new Date(c.scheduled_at)
    out.push({
      id: `c-${c.id}`,
      dayKey: toLocalDayKey(d),
      title: `Call · ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`,
      time: d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
      kind: 'call',
      raw: { call: c },
    })
  }

  return out
}

function eventChipClass(kind: CalEvent['kind']): string {
  if (kind === 'shared') return 'bg-gold text-black'
  if (kind === 'race')   return 'bg-tan text-black'
  return 'bg-black text-white'
}

// ── Month grid ────────────────────────────────────────────────────────────────
function MonthGrid({
  year, month, events, today, onEventClick,
}: {
  year: number; month: number
  events: CalEvent[]
  today: string
  onEventClick: (e: CalEvent) => void
}) {
  const firstDay  = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const cells: (number | null)[] = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ]
  // Pad to full row
  while (cells.length % 7 !== 0) cells.push(null)

  const byDay = useMemo(() => {
    const map: Record<string, CalEvent[]> = {}
    for (const e of events) {
      const [ey, em] = e.dayKey.split('-').map(Number)
      if (ey === year && em - 1 === month) {
        if (!map[e.dayKey]) map[e.dayKey] = []
        map[e.dayKey].push(e)
      }
    }
    return map
  }, [events, year, month])

  return (
    <div className="border border-tan-200 rounded-2xl overflow-hidden">
      {/* Day headers */}
      <div className="grid grid-cols-7 border-b border-tan-200">
        {DAYS.map((d) => (
          <div key={d} className="py-2 text-center text-[10px] font-bold text-tan-400 uppercase tracking-widest">
            {d}
          </div>
        ))}
      </div>

      {/* Cells */}
      <div className="grid grid-cols-7">
        {cells.map((day, idx) => {
          if (!day) {
            return <div key={`empty-${idx}`} className="min-h-[80px] border-b border-r border-tan-100 last:border-r-0 bg-tan-50/40" />
          }
          const dayKey = `${year}-${String(month + 1).padStart(2,'0')}-${String(day).padStart(2,'0')}`
          const dayEvents = byDay[dayKey] ?? []
          const isToday   = dayKey === today
          const isPast    = dayKey < today
          const col       = idx % 7

          return (
            <div
              key={dayKey}
              className={`min-h-[80px] p-1 border-b border-tan-100 flex flex-col ${
                col < 6 ? 'border-r' : ''
              } ${isPast ? 'bg-tan-50/20' : 'bg-white'}`}
            >
              <span className={`text-xs font-semibold self-start w-6 h-6 flex items-center justify-center rounded-full mb-0.5 ${
                isToday ? 'bg-black text-white' : 'text-tan-600'
              }`}>
                {day}
              </span>

              <div className="space-y-0.5 flex-1 overflow-hidden">
                {dayEvents.slice(0, 3).map((e) => (
                  <button
                    key={e.id}
                    onClick={() => onEventClick(e)}
                    className={`w-full text-left text-[10px] font-medium px-1 py-0.5 rounded truncate leading-snug ${eventChipClass(e.kind)}`}
                  >
                    {e.title}
                  </button>
                ))}
                {dayEvents.length > 3 && (
                  <p className="text-[10px] text-tan-400 pl-1">+{dayEvents.length - 3} more</p>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ── Week grid ─────────────────────────────────────────────────────────────────
function WeekGrid({
  weekStart, events, today, onEventClick,
}: {
  weekStart: Date
  events: CalEvent[]
  today: string
  onEventClick: (e: CalEvent) => void
}) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart)
    d.setDate(d.getDate() + i)
    return d
  })

  const byDay = useMemo(() => {
    const map: Record<string, CalEvent[]> = {}
    for (const e of events) {
      if (!map[e.dayKey]) map[e.dayKey] = []
      map[e.dayKey].push(e)
    }
    return map
  }, [events])

  return (
    <div className="border border-tan-200 rounded-2xl overflow-hidden">
      <div className="grid grid-cols-7">
        {days.map((d, i) => {
          const key    = toLocalDayKey(d)
          const isToday = key === today
          const dayEvts = byDay[key] ?? []

          return (
            <div key={key} className={`border-r border-tan-100 last:border-r-0 ${i === 0 ? '' : ''}`}>
              {/* Day header */}
              <div className={`py-2 text-center border-b border-tan-200 ${isToday ? 'bg-gold' : 'bg-tan-50'}`}>
                <p className="text-[10px] font-bold text-tan-500 uppercase">{DAYS[d.getDay()]}</p>
                <p className={`text-sm font-bold mt-0.5 ${isToday ? 'text-black' : 'text-black'}`}>
                  {d.getDate()}
                </p>
              </div>

              {/* Events */}
              <div className="p-1.5 min-h-[160px] space-y-1">
                {dayEvts.map((e) => (
                  <button
                    key={e.id}
                    onClick={() => onEventClick(e)}
                    className={`w-full text-left text-[10px] font-medium px-1.5 py-1 rounded-lg leading-tight ${eventChipClass(e.kind)}`}
                  >
                    <span className="block truncate">{e.title}</span>
                    {e.time && <span className="opacity-70">{e.time}</span>}
                  </button>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ── Root component ────────────────────────────────────────────────────────────
type Props = {
  sharedEvents: SharedEvent[]
  personalRaces: PersonalRace[]
  calls: any[]
  userId: string
  userRole: string
}

export default function CalendarView({ sharedEvents, personalRaces, calls, userId, userRole }: Props) {
  const router = useRouter()
  const todayKey = toLocalDayKey(new Date())
  const now = new Date()

  const [view, setView]             = useState<'month' | 'week'>('month')
  const [curYear, setCurYear]       = useState(now.getFullYear())
  const [curMonth, setCurMonth]     = useState(now.getMonth())
  const [weekStart, setWeekStart]   = useState(() => {
    const d = new Date(now)
    d.setDate(d.getDate() - d.getDay())
    return d
  })
  const [selectedEvent, setSelectedEvent] = useState<CalEvent | null>(null)
  const [showAddRace, setShowAddRace]     = useState(false)

  const events = useMemo(
    () => buildEvents(sharedEvents, personalRaces, calls),
    [sharedEvents, personalRaces, calls],
  )

  // ── Navigation ──────────────────────────────────────────────────────────────
  function prevMonth() {
    if (curMonth === 0) { setCurYear(y => y - 1); setCurMonth(11) }
    else setCurMonth(m => m - 1)
  }
  function nextMonth() {
    if (curMonth === 11) { setCurYear(y => y + 1); setCurMonth(0) }
    else setCurMonth(m => m + 1)
  }
  function prevWeek() {
    setWeekStart(d => { const n = new Date(d); n.setDate(n.getDate() - 7); return n })
  }
  function nextWeek() {
    setWeekStart(d => { const n = new Date(d); n.setDate(n.getDate() + 7); return n })
  }

  // ── iCal export ─────────────────────────────────────────────────────────────
  function handleExport() {
    const icsEvents = [
      ...sharedEvents.map(sharedEventToICS),
      ...personalRaces.map(personalRaceToICS),
      ...calls.map(callToICS),
    ]
    const content = generateICS(icsEvents, 'Project Gold(en)')
    downloadICS('project-golden-calendar.ics', content)
  }

  // ── Week header label ────────────────────────────────────────────────────────
  const weekEnd = new Date(weekStart)
  weekEnd.setDate(weekEnd.getDate() + 6)
  const weekLabel =
    weekStart.getMonth() === weekEnd.getMonth()
      ? `${MONTHS[weekStart.getMonth()]} ${weekStart.getDate()}–${weekEnd.getDate()}, ${weekStart.getFullYear()}`
      : `${MONTHS[weekStart.getMonth()]} ${weekStart.getDate()} – ${MONTHS[weekEnd.getMonth()]} ${weekEnd.getDate()}, ${weekStart.getFullYear()}`

  return (
    <div>
      <CountdownBanner />

      {/* ── Header ── */}
      <div className="flex items-start justify-between gap-4 mb-5 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-black">Calendar</h1>
          <p className="text-tan-500 text-sm mt-0.5">Camp, races, and mentor calls in one place.</p>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={() => setShowAddRace(true)}
            className="px-3 py-2 bg-black text-white text-sm font-semibold rounded-xl hover:bg-neutral-800 transition-colors"
          >
            + Add race
          </button>
          <button
            onClick={handleExport}
            className="px-3 py-2 border border-tan-200 text-black text-sm font-medium rounded-xl hover:bg-tan-50 transition-colors"
          >
            Export .ics
          </button>
        </div>
      </div>

      {/* ── View toggle + nav ── */}
      <div className="flex items-center justify-between mb-4 gap-4">
        {/* Month/week toggle */}
        <div className="flex bg-tan-50 border border-tan-200 rounded-xl p-0.5 gap-0.5">
          {(['month', 'week'] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors capitalize ${
                view === v ? 'bg-black text-white' : 'text-tan-500 hover:text-black'
              }`}
            >
              {v}
            </button>
          ))}
        </div>

        {/* Month/week navigation */}
        <div className="flex items-center gap-3">
          <button
            onClick={view === 'month' ? prevMonth : prevWeek}
            className="w-8 h-8 flex items-center justify-center rounded-lg border border-tan-200 text-tan-500 hover:bg-tan-50 transition-colors text-sm"
          >
            ‹
          </button>
          <span className="text-sm font-semibold text-black min-w-[160px] text-center">
            {view === 'month' ? `${MONTHS[curMonth]} ${curYear}` : weekLabel}
          </span>
          <button
            onClick={view === 'month' ? nextMonth : nextWeek}
            className="w-8 h-8 flex items-center justify-center rounded-lg border border-tan-200 text-tan-500 hover:bg-tan-50 transition-colors text-sm"
          >
            ›
          </button>
        </div>

        {/* Today button */}
        <button
          onClick={() => {
            const t = new Date()
            setCurYear(t.getFullYear())
            setCurMonth(t.getMonth())
            const ws = new Date(t)
            ws.setDate(ws.getDate() - ws.getDay())
            setWeekStart(ws)
          }}
          className="text-xs font-medium text-tan-500 hover:text-black transition-colors underline-offset-2 hover:underline"
        >
          Today
        </button>
      </div>

      {/* ── Grid ── */}
      {view === 'month' ? (
        <MonthGrid
          year={curYear}
          month={curMonth}
          events={events}
          today={todayKey}
          onEventClick={setSelectedEvent}
        />
      ) : (
        <WeekGrid
          weekStart={weekStart}
          events={events}
          today={todayKey}
          onEventClick={setSelectedEvent}
        />
      )}

      {/* ── Legend ── */}
      <div className="flex items-center gap-4 mt-4">
        <LegendDot color="bg-gold" label="Camp & community" />
        <LegendDot color="bg-tan" label="My races" />
        <LegendDot color="bg-black" label="Mentor calls" />
      </div>

      {/* ── Upcoming races list ── */}
      {personalRaces.filter((r) => r.race_date >= todayKey).length > 0 && (
        <div className="mt-8">
          <p className="text-[10px] font-bold tracking-widest text-tan-500 uppercase mb-3">
            Upcoming races
          </p>
          <div className="space-y-2">
            {personalRaces
              .filter((r) => r.race_date >= todayKey)
              .map((r) => {
                const [y, m, d] = r.race_date.split('-').map(Number)
                const dateLabel = new Date(y, m - 1, d).toLocaleDateString('en-US', {
                  month: 'short', day: 'numeric', year: 'numeric',
                })
                const daysUntil = Math.ceil(
                  (new Date(y, m - 1, d).getTime() - new Date().setHours(0,0,0,0)) / 86400000
                )
                return (
                  <button
                    key={r.id}
                    onClick={() => setSelectedEvent({ id: `r-${r.id}`, dayKey: r.race_date, title: r.event_name, kind: 'race', raw: { race: r } })}
                    className="w-full text-left flex items-center gap-3 border border-tan-200 rounded-xl px-4 py-3 hover:bg-tan-50 transition-colors"
                  >
                    {r.is_goal_race && <span className="text-sm">⭐</span>}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-black truncate">{r.event_name}</p>
                      <p className="text-xs text-tan-500">
                        {dateLabel}
                        {r.location && ` · ${r.location}`}
                      </p>
                    </div>
                    <span className="text-xs font-medium text-tan-400 flex-shrink-0">
                      {daysUntil === 0 ? 'Today' : daysUntil === 1 ? 'Tomorrow' : `${daysUntil}d`}
                    </span>
                  </button>
                )
              })}
          </div>
        </div>
      )}

      {/* ── Modals ── */}
      {selectedEvent && (
        <EventDetailCard
          event={{ kind: selectedEvent.kind, ...selectedEvent.raw }}
          onClose={() => setSelectedEvent(null)}
          onRaceUpdated={() => router.refresh()}
        />
      )}

      {showAddRace && (
        <AddRaceForm
          userId={userId}
          onSaved={() => { setShowAddRace(false); router.refresh() }}
          onCancel={() => setShowAddRace(false)}
        />
      )}
    </div>
  )
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${color}`} />
      <span className="text-xs text-tan-500">{label}</span>
    </div>
  )
}
