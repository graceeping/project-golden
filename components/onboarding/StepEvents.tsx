'use client'

import { useState } from 'react'
import Input from '@/components/ui/Input'
import { EVENTS } from '@/lib/utils'
import type { EventName, PRs } from '@/types/database'
import type { OnboardingData } from './types'

type Props = {
  data: OnboardingData
  onUpdate: (patch: Partial<OnboardingData>) => void
  onNext: () => void
  onBack: () => void
}

export default function StepEvents({ data, onUpdate, onNext, onBack }: Props) {
  const [error, setError] = useState<string | null>(null)

  function toggleEvent(event: EventName) {
    const next = data.event_specialty.includes(event)
      ? data.event_specialty.filter((e) => e !== event)
      : [...data.event_specialty, event]
    onUpdate({ event_specialty: next })
    // Remove PR for deselected events
    if (!next.includes(event)) {
      const prs = { ...data.prs }
      delete prs[event]
      onUpdate({ event_specialty: next, prs })
    }
  }

  function updatePR(event: EventName, value: string) {
    onUpdate({ prs: { ...data.prs, [event]: value } })
  }

  function handleNext() {
    if (data.event_specialty.length === 0) {
      setError('Select at least one event specialty.')
      return
    }
    setError(null)
    onNext()
  }

  return (
    <div>
      <h2 className="text-xl font-bold text-black mb-1">Events &amp; PRs</h2>
      <p className="text-tan-600 text-sm mb-6">
        Select your event specialty. Add PRs now or later.
      </p>

      <div className="mb-6">
        <label className="block text-sm font-medium text-black mb-2">Event specialty</label>
        <div className="flex flex-wrap gap-2">
          {EVENTS.map((event) => (
            <button
              key={event}
              type="button"
              onClick={() => toggleEvent(event as EventName)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ${
                data.event_specialty.includes(event as EventName)
                  ? 'bg-gold border-gold text-black'
                  : 'bg-white border-tan-300 text-tan-700 hover:border-gold'
              }`}
            >
              {event}
            </button>
          ))}
        </div>
        {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
      </div>

      {data.event_specialty.length > 0 && (
        <div className="space-y-3">
          <p className="text-sm font-medium text-black">Personal records <span className="text-tan-500 font-normal">(optional)</span></p>
          {data.event_specialty.map((event) => (
            <Input
              key={event}
              id={`pr-${event}`}
              label={event}
              value={(data.prs as PRs)[event as EventName] ?? ''}
              onChange={(e) => updatePR(event as EventName, e.target.value)}
              placeholder="e.g. 4:23.10"
              className="font-mono"
            />
          ))}
        </div>
      )}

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
          Continue
        </button>
      </div>
    </div>
  )
}
