import type { Availability, EventName, PRs, SpecialtyArea, UserRole } from '@/types/database'

export type OnboardingData = {
  role: UserRole
  full_name: string
  avatar_url: string | null

  // camper
  state: string
  grad_year: string
  high_school: string
  camp_years: number[]
  event_specialty: EventName[]
  prs: PRs

  // counselor
  college_team: string
  hometown: string
  bio: string
  specialty_areas: SpecialtyArea[]
  availability: Availability
}
