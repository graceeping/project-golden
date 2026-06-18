'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'

const COMMON_DISTANCES = [
  '800m', 'Mile', '3000m', '3200m', '5K', '8K', '10K',
  '15K', 'Half Marathon', 'Marathon',
]

type Props = {
  userId: string
  onSaved: () => void
  onCancel: () => void
}

export default function AddRaceForm({ userId, onSaved, onCancel }: Props) {
  const [eventName, setEventName]         = useState('')
  const [distance, setDistance]           = useState('5K')
  const [customDistance, setCustomDistance] = useState('')
  const [distanceUnit, setDistanceUnit]   = useState<'miles' | 'kilometers' | 'meters'>('miles')
  const [raceDate, setRaceDate]           = useState('')
  const [location, setLocation]           = useState('')
  const [goalH, setGoalH]                 = useState('')
  const [goalM, setGoalM]                 = useState('')
  const [goalS, setGoalS]                 = useState('')
  const [isGoal, setIsGoal]               = useState(false)
  const [saving, setSaving]               = useState(false)
  const [error, setError]                 = useState<string | null>(null)

  const isCustom = distance === '__custom__'
  const finalDistance = isCustom ? customDistance : distance

  function goalTimeSeconds(): number | null {
    const h = parseInt(goalH) || 0
    const m = parseInt(goalM) || 0
    const s = parseInt(goalS) || 0
    if (h === 0 && m === 0 && s === 0) return null
    return h * 3600 + m * 60 + s
  }

  async function handleSave() {
    if (!eventName.trim()) { setError('Event name is required.'); return }
    if (!finalDistance.trim()) { setError('Distance is required.'); return }
    if (!raceDate) { setError('Race date is required.'); return }
    setError(null)
    setSaving(true)

    const supabase = createClient()
    const { error: dbErr } = await supabase.from('personal_races').insert({
      user_id:           userId,
      event_name:        eventName.trim(),
      distance:          finalDistance.trim(),
      distance_unit:     isCustom ? distanceUnit : 'miles',
      race_date:         raceDate,
      location:          location.trim() || null,
      goal_time_seconds: goalTimeSeconds(),
      is_goal_race:      isGoal,
    })

    setSaving(false)
    if (dbErr) { setError('Failed to save. Please try again.'); return }
    onSaved()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={onCancel}>
      <div className="absolute inset-0 bg-black/40" />
      <div
        className="relative bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl w-full max-w-md p-6 pb-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-black">Add a Race</h2>
          <button onClick={onCancel} className="text-tan-400 hover:text-black text-lg">✕</button>
        </div>

        {error && (
          <p className="mb-4 text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
            {error}
          </p>
        )}

        <div className="space-y-4">
          {/* Event name */}
          <div>
            <label className="block text-xs font-semibold text-tan-500 mb-1">Event name</label>
            <input
              type="text"
              value={eventName}
              onChange={(e) => setEventName(e.target.value)}
              placeholder="e.g. Twilight 5K Invitational"
              className="w-full border border-tan-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-black"
            />
          </div>

          {/* Distance */}
          <div>
            <label className="block text-xs font-semibold text-tan-500 mb-1">Distance</label>
            <select
              value={distance}
              onChange={(e) => setDistance(e.target.value)}
              className="w-full border border-tan-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-black bg-white"
            >
              {COMMON_DISTANCES.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
              <option value="__custom__">Custom…</option>
            </select>
            {isCustom && (
              <div className="flex gap-2 mt-2">
                <input
                  type="text"
                  value={customDistance}
                  onChange={(e) => setCustomDistance(e.target.value)}
                  placeholder="e.g. 2 miles"
                  className="flex-1 border border-tan-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-black"
                />
                <select
                  value={distanceUnit}
                  onChange={(e) => setDistanceUnit(e.target.value as any)}
                  className="border border-tan-200 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-black"
                >
                  <option value="miles">mi</option>
                  <option value="kilometers">km</option>
                  <option value="meters">m</option>
                </select>
              </div>
            )}
          </div>

          {/* Date */}
          <div>
            <label className="block text-xs font-semibold text-tan-500 mb-1">Race date</label>
            <input
              type="date"
              value={raceDate}
              onChange={(e) => setRaceDate(e.target.value)}
              className="w-full border border-tan-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-black"
            />
          </div>

          {/* Location */}
          <div>
            <label className="block text-xs font-semibold text-tan-500 mb-1">Location (optional)</label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="City, State"
              className="w-full border border-tan-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-black"
            />
          </div>

          {/* Goal time */}
          <div>
            <label className="block text-xs font-semibold text-tan-500 mb-1">Goal time (optional)</label>
            <div className="flex items-center gap-1.5">
              <input
                type="number" min="0" max="23"
                value={goalH} onChange={(e) => setGoalH(e.target.value)}
                placeholder="h"
                className="w-14 border border-tan-200 rounded-xl px-2 py-2.5 text-sm text-center focus:outline-none focus:ring-2 focus:ring-black"
              />
              <span className="text-tan-400 font-bold">:</span>
              <input
                type="number" min="0" max="59"
                value={goalM} onChange={(e) => setGoalM(e.target.value)}
                placeholder="mm"
                className="w-14 border border-tan-200 rounded-xl px-2 py-2.5 text-sm text-center focus:outline-none focus:ring-2 focus:ring-black"
              />
              <span className="text-tan-400 font-bold">:</span>
              <input
                type="number" min="0" max="59"
                value={goalS} onChange={(e) => setGoalS(e.target.value)}
                placeholder="ss"
                className="w-14 border border-tan-200 rounded-xl px-2 py-2.5 text-sm text-center focus:outline-none focus:ring-2 focus:ring-black"
              />
            </div>
          </div>

          {/* Goal race toggle */}
          <div className="flex items-center justify-between border border-tan-200 rounded-xl px-3.5 py-3">
            <div>
              <p className="text-sm font-medium text-black">Goal race</p>
              <p className="text-xs text-tan-400">Pin this to the top of your Training tab</p>
            </div>
            <button
              role="switch"
              aria-checked={isGoal}
              onClick={() => setIsGoal(!isGoal)}
              className={`relative flex-shrink-0 w-11 h-6 rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-black focus:ring-offset-2 ${
                isGoal ? 'bg-black' : 'bg-tan-300'
              }`}
            >
              <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200 ${isGoal ? 'translate-x-5' : 'translate-x-0'}`} />
            </button>
          </div>
        </div>

        <button
          onClick={handleSave}
          disabled={saving}
          className="mt-6 w-full py-3 bg-black text-white font-semibold text-sm rounded-xl hover:bg-neutral-800 transition-colors disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Add race'}
        </button>
      </div>
    </div>
  )
}
