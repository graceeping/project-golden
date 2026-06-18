'use client'

import { useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Availability, DayOfWeek, Profile } from '@/types/database'

type Props = {
  conversationId: string
  counselor: Pick<Profile, 'id' | 'full_name' | 'availability'>
  camperId: string
  currentUserId: string
  onScheduled: () => void
  onClose: () => void
}

const DAY_NAMES: DayOfWeek[] = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

// Generate the next 14 days that fall on an available day-of-week
function getAvailableDates(availability: Availability): { date: Date; day: DayOfWeek }[] {
  const results: { date: Date; day: DayOfWeek }[] = []
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  for (let i = 1; i <= 28 && results.length < 14; i++) {
    const d = new Date(today)
    d.setDate(today.getDate() + i)
    const dow = DAY_NAMES[d.getDay()]
    if (availability[dow]?.length) {
      results.push({ date: d, day: dow })
    }
  }
  return results
}

// Generate 30-min slots within a window
function generateSlots(start: string, end: string): string[] {
  const slots: string[] = []
  const [sh, sm] = start.split(':').map(Number)
  const [eh, em] = end.split(':').map(Number)
  let cur = sh * 60 + sm
  const endMin = eh * 60 + em
  while (cur + 30 <= endMin) {
    const h = Math.floor(cur / 60)
    const m = cur % 60
    const label = `${h > 12 ? h - 12 : h === 0 ? 12 : h}:${m.toString().padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`
    slots.push(label)
    cur += 30
  }
  return slots
}

// Turn "3:00 PM on 2024-07-15" into an ISO string
function toISO(date: Date, timeLabel: string): string {
  const [timePart, meridiem] = timeLabel.split(' ')
  let [h, m] = timePart.split(':').map(Number)
  if (meridiem === 'PM' && h !== 12) h += 12
  if (meridiem === 'AM' && h === 12) h = 0
  const d = new Date(date)
  d.setHours(h, m, 0, 0)
  return d.toISOString()
}

function formatDateLabel(date: Date): string {
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
}

export default function ScheduleCallModal({
  conversationId,
  counselor,
  camperId,
  currentUserId,
  onScheduled,
  onClose,
}: Props) {
  const availability = counselor.availability ?? {}
  const availableDates = useMemo(() => getAvailableDates(availability), [availability])

  const [selectedDate, setSelectedDate] = useState<{ date: Date; day: DayOfWeek } | null>(null)
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null)
  const [duration, setDuration] = useState(30)
  const [zoomLink, setZoomLink] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const slots = useMemo(() => {
    if (!selectedDate) return []
    const windows = availability[selectedDate.day] ?? []
    return windows.flatMap((w) => generateSlots(w.start, w.end))
  }, [selectedDate, availability])

  // Reset slot when date changes
  function selectDate(d: { date: Date; day: DayOfWeek }) {
    setSelectedDate(d)
    setSelectedSlot(null)
  }

  async function confirm() {
    if (!selectedDate || !selectedSlot) return
    setLoading(true)
    setError(null)
    const supabase = createClient()
    const scheduledAt = toISO(selectedDate.date, selectedSlot)

    const notesParts = [zoomLink.trim() ? `Zoom: ${zoomLink.trim()}` : null].filter(Boolean)

    const { data: call, error: callErr } = await supabase
      .from('calls')
      .insert({
        conversation_id: conversationId,
        counselor_id: counselor.id,
        camper_id: camperId,
        scheduled_at: scheduledAt,
        duration_minutes: duration,
        status: 'scheduled',
        notes: notesParts.length ? notesParts.join('\n') : null,
      })
      .select('id')
      .single()

    if (callErr || !call) {
      setError('Failed to schedule call. Please try again.')
      setLoading(false)
      return
    }

    const dateLabel = formatDateLabel(selectedDate.date)
    const zoomSuffix = zoomLink.trim() ? ` · ${zoomLink.trim()}` : ''
    const systemContent = `📅 Call scheduled for ${dateLabel} at ${selectedSlot} (${duration} min)${zoomSuffix}`

    await supabase.from('messages').insert({
      conversation_id: conversationId,
      sender_id: currentUserId,
      content: systemContent,
      is_system: true,
    })

    setLoading(false)
    onScheduled()
  }

  if (availableDates.length === 0) {
    return (
      <ModalShell onClose={onClose}>
        <h2 className="text-lg font-bold text-black mb-2">Schedule a call</h2>
        <p className="text-tan-600 text-sm">
          {counselor.full_name ?? 'This counselor'} hasn&apos;t set their availability yet. Check back later or ask them to update their profile.
        </p>
        <button onClick={onClose} className="mt-6 w-full py-2.5 rounded-lg bg-tan-100 text-sm font-medium hover:bg-tan-200 transition-colors">
          Close
        </button>
      </ModalShell>
    )
  }

  return (
    <ModalShell onClose={onClose}>
      <h2 className="text-lg font-bold text-black mb-1">Schedule a call</h2>
      <p className="text-tan-500 text-xs mb-5">
        with {counselor.full_name} — showing their available slots
      </p>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">{error}</div>
      )}

      {/* Step 1: Pick a date */}
      <p className="text-xs font-semibold text-tan-500 uppercase tracking-wide mb-2">Pick a date</p>
      <div className="grid grid-cols-3 gap-1.5 mb-5">
        {availableDates.map(({ date, day }) => {
          const isSelected = selectedDate?.date.toDateString() === date.toDateString()
          return (
            <button
              key={date.toISOString()}
              onClick={() => selectDate({ date, day })}
              className={`p-2 rounded-xl text-xs font-medium border transition-colors text-center ${
                isSelected
                  ? 'bg-gold border-gold text-black'
                  : 'bg-white border-tan-200 text-tan-700 hover:border-gold'
              }`}
            >
              <div className="font-semibold">{date.toLocaleDateString('en-US', { weekday: 'short' })}</div>
              <div>{date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</div>
            </button>
          )
        })}
      </div>

      {/* Step 2: Pick a time slot */}
      {selectedDate && (
        <>
          <p className="text-xs font-semibold text-tan-500 uppercase tracking-wide mb-2">Pick a time</p>
          {slots.length === 0
            ? <p className="text-sm text-tan-400 mb-5">No slots available this day.</p>
            : (
              <div className="flex flex-wrap gap-1.5 mb-5">
                {slots.map((slot) => (
                  <button
                    key={slot}
                    onClick={() => setSelectedSlot(slot)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      selectedSlot === slot
                        ? 'bg-black border-black text-white'
                        : 'bg-white border-tan-200 text-tan-700 hover:border-black'
                    }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            )
          }
        </>
      )}

      {/* Step 3: Duration */}
      {selectedSlot && (
        <>
          <p className="text-xs font-semibold text-tan-500 uppercase tracking-wide mb-2">Duration</p>
          <div className="flex gap-1.5 mb-5">
            {[15, 30, 45, 60].map((d) => (
              <button
                key={d}
                onClick={() => setDuration(d)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  duration === d
                    ? 'bg-black border-black text-white'
                    : 'bg-white border-tan-200 text-tan-700 hover:border-black'
                }`}
              >
                {d}m
              </button>
            ))}
          </div>

          <p className="text-xs font-semibold text-tan-500 uppercase tracking-wide mb-2">
            Zoom link <span className="font-normal normal-case">(optional)</span>
          </p>
          <input
            type="url"
            value={zoomLink}
            onChange={(e) => setZoomLink(e.target.value)}
            placeholder="https://zoom.us/j/..."
            className="w-full border border-tan-200 rounded-xl px-3 py-2.5 text-sm mb-6 focus:outline-none focus:ring-2 focus:ring-black"
          />
        </>
      )}

      <button
        onClick={confirm}
        disabled={!selectedDate || !selectedSlot || loading}
        className="w-full bg-gold text-black font-semibold py-2.5 rounded-xl text-sm hover:bg-gold-500 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
      >
        {loading ? 'Scheduling...' : 'Confirm call'}
      </button>
    </ModalShell>
  )
}

function ModalShell({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50">
      <div className="bg-white rounded-t-2xl sm:rounded-2xl w-full sm:max-w-md max-h-[90vh] overflow-y-auto shadow-2xl p-5">
        <div className="flex justify-between items-center mb-4">
          <span />
          <button onClick={onClose} className="text-tan-400 hover:text-black text-2xl leading-none">×</button>
        </div>
        {children}
      </div>
    </div>
  )
}
