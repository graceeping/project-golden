'use client'

import { useState } from 'react'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import { US_STATES } from '@/lib/utils'
import type { OnboardingData } from './types'

type Props = {
  data: OnboardingData
  onUpdate: (patch: Partial<OnboardingData>) => void
  onNext: () => void
  onBack: () => void
}

export default function StepCounselorInfo({ data, onUpdate, onNext, onBack }: Props) {
  const [errors, setErrors] = useState<Record<string, string>>({})
  const bioLength = data.bio.length

  function validate() {
    const e: Record<string, string> = {}
    if (!data.full_name.trim()) e.full_name = 'Required'
    if (!data.college_team.trim()) e.college_team = 'Required'
    if (!data.hometown.trim()) e.hometown = 'Required'
    if (data.bio.length > 300) e.bio = 'Must be 300 characters or fewer'
    return e
  }

  function handleNext() {
    const e = validate()
    if (Object.keys(e).length) { setErrors(e); return }
    onNext()
  }

  return (
    <div>
      <h2 className="text-xl font-bold text-black mb-1">Tell us about yourself</h2>
      <p className="text-tan-600 text-sm mb-6">Help campers get to know you.</p>

      <div className="space-y-4">
        <Input
          id="full_name"
          label="Full name"
          value={data.full_name}
          onChange={(e) => onUpdate({ full_name: e.target.value })}
          error={errors.full_name}
          placeholder="Alex Johnson"
        />

        <Input
          id="college_team"
          label="Current college / team"
          value={data.college_team}
          onChange={(e) => onUpdate({ college_team: e.target.value })}
          error={errors.college_team}
          placeholder="Northern Arizona University"
        />

        <Input
          id="hometown"
          label="Hometown"
          value={data.hometown}
          onChange={(e) => onUpdate({ hometown: e.target.value })}
          error={errors.hometown}
          placeholder="Flagstaff, AZ"
        />

        <Select
          id="state"
          label="Home state"
          value={data.state}
          onChange={(e) => onUpdate({ state: e.target.value })}
        >
          <option value="">Select state</option>
          {US_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
        </Select>

        <div className="space-y-1">
          <label htmlFor="bio" className="block text-sm font-medium text-black">
            Short bio <span className="text-tan-500 font-normal">(optional)</span>
          </label>
          <textarea
            id="bio"
            rows={3}
            maxLength={300}
            value={data.bio}
            onChange={(e) => onUpdate({ bio: e.target.value })}
            placeholder="Tell campers a bit about your running journey and what you love about camp."
            className={`w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-gold focus:border-transparent resize-none transition-colors ${
              errors.bio ? 'border-red-400 bg-red-50' : 'border-tan-300'
            }`}
          />
          <div className="flex justify-between items-center">
            {errors.bio
              ? <p className="text-xs text-red-600">{errors.bio}</p>
              : <span />
            }
            <span className={`text-xs ${bioLength > 280 ? 'text-red-500' : 'text-tan-400'}`}>
              {bioLength}/300
            </span>
          </div>
        </div>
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
          Continue
        </button>
      </div>
    </div>
  )
}
