'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import ProgressBar from '@/components/onboarding/ProgressBar'
import StepPhoto from '@/components/onboarding/StepPhoto'
import StepCamperInfo from '@/components/onboarding/StepCamperInfo'
import StepEvents from '@/components/onboarding/StepEvents'
import StepCounselorInfo from '@/components/onboarding/StepCounselorInfo'
import StepCounselorSpecialty from '@/components/onboarding/StepCounselorSpecialty'
import type { Profile } from '@/types/database'
import type { OnboardingData } from '@/components/onboarding/types'

type Props = {
  userId: string
  initialProfile: Profile
}

function buildInitialData(profile: Profile): OnboardingData {
  return {
    role: profile.role,
    full_name: profile.full_name ?? '',
    avatar_url: profile.avatar_url,
    state: profile.state ?? '',
    grad_year: profile.grad_year?.toString() ?? '',
    high_school: profile.high_school ?? '',
    camp_years: profile.camp_years ?? [],
    event_specialty: profile.event_specialty ?? [],
    prs: profile.prs ?? {},
    college_team: profile.college_team ?? '',
    hometown: profile.hometown ?? '',
    bio: profile.bio ?? '',
    specialty_areas: profile.specialty_areas ?? [],
    availability: profile.availability ?? {},
  }
}

// Step indices: 0 = photo, 1 = info, 2 = events, [3 = counselor specialty]
const CAMPER_STEPS = ['Photo', 'Your info', 'Events & PRs']
const COUNSELOR_STEPS = ['Photo', 'Your info', 'Events & PRs', 'Specialty']

export default function OnboardingFlow({ userId, initialProfile }: Props) {
  const router = useRouter()
  const [step, setStep] = useState(0)
  const [data, setData] = useState<OnboardingData>(() => buildInitialData(initialProfile))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isCounselor = data.role === 'counselor'
  const steps = isCounselor ? COUNSELOR_STEPS : CAMPER_STEPS
  const totalSteps = steps.length

  function update(patch: Partial<OnboardingData>) {
    setData((d) => ({ ...d, ...patch }))
  }

  async function finish() {
    setSaving(true)
    setError(null)
    const supabase = createClient()

    const update: Record<string, unknown> = {
      full_name: data.full_name,
      avatar_url: data.avatar_url,
      state: data.state,
      event_specialty: data.event_specialty,
      prs: data.prs,
      onboarding_complete: true,
    }

    if (isCounselor) {
      update.college_team = data.college_team
      update.hometown = data.hometown
      update.bio = data.bio || null
      update.specialty_areas = data.specialty_areas
      update.availability = data.availability
    } else {
      update.grad_year = data.grad_year ? parseInt(data.grad_year) : null
      update.high_school = data.high_school
      update.camp_years = data.camp_years
    }

    const { error: dbError } = await supabase
      .from('profiles')
      .update(update)
      .eq('id', userId)

    if (dbError) {
      setError('Failed to save profile. Please try again.')
      setSaving(false)
      return
    }

    router.push('/dashboard')
    router.refresh()
  }

  const isLastStep = step === totalSteps - 1

  function handleNext() {
    if (isLastStep) {
      finish()
    } else {
      setStep((s) => s + 1)
    }
  }

  function handleBack() {
    setStep((s) => Math.max(0, s - 1))
  }

  return (
    <div className="min-h-screen bg-black flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <span className="inline-block bg-gold text-black font-bold text-2xl tracking-tight px-4 py-1 rounded">
            Project Gold
          </span>
        </div>

        <div className="bg-white rounded-2xl p-8 shadow-xl">
          <ProgressBar current={step + 1} total={totalSteps} label={steps[step]} />

          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
              {error}
            </div>
          )}

          {step === 0 && (
            <StepPhoto userId={userId} data={data} onUpdate={update} onNext={handleNext} />
          )}

          {step === 1 && !isCounselor && (
            <StepCamperInfo
              data={data}
              team={initialProfile.team}
              onUpdate={update}
              onNext={handleNext}
              onBack={handleBack}
            />
          )}

          {step === 1 && isCounselor && (
            <StepCounselorInfo
              data={data}
              onUpdate={update}
              onNext={handleNext}
              onBack={handleBack}
            />
          )}

          {step === 2 && (
            <StepEvents
              data={data}
              onUpdate={update}
              onNext={isLastStep ? finish : handleNext}
              onBack={handleBack}
            />
          )}

          {step === 3 && isCounselor && (
            <StepCounselorSpecialty
              data={data}
              onUpdate={update}
              onNext={finish}
              onBack={handleBack}
            />
          )}

          {saving && (
            <div className="mt-4 text-center text-sm text-tan-500">Saving your profile...</div>
          )}
        </div>
      </div>
    </div>
  )
}
