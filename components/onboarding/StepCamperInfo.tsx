'use client'

import { useState } from 'react'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import { US_STATES } from '@/lib/utils'
import type { OnboardingData } from './types'

type Props = {
  data: OnboardingData
  team: string | null
  onUpdate: (patch: Partial<OnboardingData>) => void
  onNext: () => void
  onBack: () => void
}

const CURRENT_YEAR = new Date().getFullYear()
const CAMP_YEAR_OPTIONS = Array.from({ length: 10 }, (_, i) => CURRENT_YEAR - i)

export default function StepCamperInfo({ data, team, onUpdate, onNext, onBack }: Props) {
  const [errors, setErrors] = useState<Record<string, string>>({})

  function validate() {
    const e: Record<string, string> = {}
    if (!data.full_name.trim()) e.full_name = 'Required'
    if (!data.state) e.state = 'Required'
    if (!data.grad_year) e.grad_year = 'Required'
    if (!data.high_school.trim()) e.high_school = 'Required'
    if (data.camp_years.length === 0) e.camp_years = 'Select at least one year'
    return e
  }

  function handleNext() {
    const e = validate()
    if (Object.keys(e).length) { setErrors(e); return }
    onNext()
  }

  function toggleCampYear(year: number) {
    const next = data.camp_years.includes(year)
      ? data.camp_years.filter((y) => y !== year)
      : [...data.camp_years, year]
    onUpdate({ camp_years: next })
  }

  return (
    <div>
      <h2 className="text-xl font-bold text-black mb-1">Tell us about yourself</h2>
      <p className="text-tan-600 text-sm mb-6">This helps your team know who you are.</p>

      <div className="space-y-4">
        <Input
          id="full_name"
          label="Full name"
          value={data.full_name}
          onChange={(e) => onUpdate({ full_name: e.target.value })}
          error={errors.full_name}
          placeholder="Grace Ping"
        />

        <Select
          id="grad_year"
          label="Graduation year"
          value={data.grad_year}
          onChange={(e) => onUpdate({ grad_year: e.target.value })}
          error={errors.grad_year}
        >
          <option value="">Select year</option>
          {Array.from({ length: 8 }, (_, i) => CURRENT_YEAR + 4 - i).map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </Select>

        <Select
          id="state"
          label="State"
          value={data.state}
          onChange={(e) => onUpdate({ state: e.target.value })}
          error={errors.state}
        >
          <option value="">Select state</option>
          {US_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
        </Select>

        <Input
          id="high_school"
          label="High school"
          value={data.high_school}
          onChange={(e) => onUpdate({ high_school: e.target.value })}
          error={errors.high_school}
          placeholder="Flagstaff High School"
        />

        <div>
          <label className="block text-sm font-medium text-black mb-2">
            Camp year(s) attended
          </label>
          <div className="flex flex-wrap gap-2">
            {CAMP_YEAR_OPTIONS.map((y) => (
              <button
                key={y}
                type="button"
                onClick={() => toggleCampYear(y)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ${
                  data.camp_years.includes(y)
                    ? 'bg-gold border-gold text-black'
                    : 'bg-white border-tan-300 text-tan-700 hover:border-gold'
                }`}
              >
                {y}
              </button>
            ))}
          </div>
          {errors.camp_years && <p className="text-xs text-red-600 mt-1">{errors.camp_years}</p>}
        </div>

        {team && (
          <div>
            <label className="block text-sm font-medium text-black mb-1">Team</label>
            <div className="px-3 py-2 bg-tan-50 border border-tan-200 rounded-lg text-sm text-tan-700">
              Team {team} <span className="text-tan-400 text-xs ml-1">(assigned by admin)</span>
            </div>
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
          Continue
        </button>
      </div>
    </div>
  )
}
