'use client'

import { useState } from 'react'
import { SPECIALTY_AREAS, DAYS_OF_WEEK, TIME_OPTIONS } from '@/lib/utils'
import type { DayOfWeek, SpecialtyArea, TimeWindow } from '@/types/database'
import type { OnboardingData } from './types'

type Props = {
  data: OnboardingData
  onUpdate: (patch: Partial<OnboardingData>) => void
  onNext: () => void
  onBack: () => void
}

export default function StepCounselorSpecialty({ data, onUpdate, onNext, onBack }: Props) {
  const [error, setError] = useState<string | null>(null)

  function toggleSpecialty(area: SpecialtyArea) {
    const next = data.specialty_areas.includes(area)
      ? data.specialty_areas.filter((a) => a !== area)
      : [...data.specialty_areas, area]
    onUpdate({ specialty_areas: next })
  }

  function toggleDay(day: DayOfWeek) {
    const avail = { ...data.availability }
    if (avail[day]) {
      delete avail[day]
    } else {
      avail[day] = [{ start: '17:00', end: '19:00' }]
    }
    onUpdate({ availability: avail })
  }

  function updateWindow(day: DayOfWeek, idx: number, field: keyof TimeWindow, value: string) {
    const avail = { ...data.availability }
    const windows = [...(avail[day] ?? [])]
    windows[idx] = { ...windows[idx], [field]: value }
    avail[day] = windows
    onUpdate({ availability: avail })
  }

  function addWindow(day: DayOfWeek) {
    const avail = { ...data.availability }
    avail[day] = [...(avail[day] ?? []), { start: '17:00', end: '19:00' }]
    onUpdate({ availability: avail })
  }

  function removeWindow(day: DayOfWeek, idx: number) {
    const avail = { ...data.availability }
    const windows = (avail[day] ?? []).filter((_, i) => i !== idx)
    if (windows.length === 0) {
      delete avail[day]
    } else {
      avail[day] = windows
    }
    onUpdate({ availability: avail })
  }

  function handleNext() {
    if (data.specialty_areas.length === 0) {
      setError('Select at least one specialty area.')
      return
    }
    setError(null)
    onNext()
  }

  const activeDays = DAYS_OF_WEEK.filter((d) => data.availability[d.value as DayOfWeek])

  return (
    <div>
      <h2 className="text-xl font-bold text-black mb-1">Specialty &amp; availability</h2>
      <p className="text-tan-600 text-sm mb-6">Let campers know how you can help them.</p>

      <div className="mb-6">
        <label className="block text-sm font-medium text-black mb-2">Specialty areas</label>
        <div className="flex flex-wrap gap-2">
          {SPECIALTY_AREAS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              onClick={() => toggleSpecialty(value as SpecialtyArea)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ${
                data.specialty_areas.includes(value as SpecialtyArea)
                  ? 'bg-gold border-gold text-black'
                  : 'bg-white border-tan-300 text-tan-700 hover:border-gold'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
      </div>

      <div>
        <label className="block text-sm font-medium text-black mb-2">
          Availability for mentor calls <span className="text-tan-500 font-normal">(optional)</span>
        </label>
        <p className="text-xs text-tan-500 mb-3">Select days you&apos;re available and set time windows.</p>

        <div className="flex flex-wrap gap-2 mb-4">
          {DAYS_OF_WEEK.map(({ value, label }) => {
            const active = !!data.availability[value as DayOfWeek]
            return (
              <button
                key={value}
                type="button"
                onClick={() => toggleDay(value as DayOfWeek)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ${
                  active
                    ? 'bg-black border-black text-white'
                    : 'bg-white border-tan-300 text-tan-700 hover:border-black'
                }`}
              >
                {label}
              </button>
            )
          })}
        </div>

        {activeDays.length > 0 && (
          <div className="space-y-4 border border-tan-200 rounded-xl p-4">
            {activeDays.map(({ value, label }) => {
              const day = value as DayOfWeek
              const windows = data.availability[day] ?? []
              return (
                <div key={day}>
                  <p className="text-sm font-medium text-black mb-2">{label}</p>
                  {windows.map((w, idx) => (
                    <div key={idx} className="flex items-center gap-2 mb-2">
                      <select
                        value={w.start}
                        onChange={(e) => updateWindow(day, idx, 'start', e.target.value)}
                        className="flex-1 px-2 py-1.5 border border-tan-300 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-gold"
                      >
                        {TIME_OPTIONS.map((t) => (
                          <option key={t.value} value={t.value}>{t.label}</option>
                        ))}
                      </select>
                      <span className="text-tan-400 text-xs">to</span>
                      <select
                        value={w.end}
                        onChange={(e) => updateWindow(day, idx, 'end', e.target.value)}
                        className="flex-1 px-2 py-1.5 border border-tan-300 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-gold"
                      >
                        {TIME_OPTIONS.map((t) => (
                          <option key={t.value} value={t.value}>{t.label}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => removeWindow(day, idx)}
                        className="text-tan-400 hover:text-red-500 text-lg leading-none"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => addWindow(day)}
                    className="text-xs text-tan-600 hover:text-black underline"
                  >
                    + Add window
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <div className="flex gap-3 mt-8">
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2.5 rounded-lg text-sm font-medium border border-tan-300 text-tan-700 hover:border-black transition-colors"
        >
          Back
        </button>
        <button
          type="button"
          onClick={handleNext}
          className="flex-1 bg-gold text-black font-semibold py-2.5 rounded-lg text-sm hover:bg-gold-500 transition-colors"
        >
          Finish
        </button>
      </div>
    </div>
  )
}
