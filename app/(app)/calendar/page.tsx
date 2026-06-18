import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import CalendarView from './CalendarView'
import type { SharedEvent, PersonalRace } from '@/types/database'

export default async function CalendarPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, full_name')
    .eq('id', user.id)
    .single()
  if (!profile) redirect('/login')

  // Fetch 3 months back → 6 months ahead for shared events
  const windowStart = new Date(Date.now() - 90  * 86400000).toISOString()
  const windowEnd   = new Date(Date.now() + 365 * 86400000).toISOString() // 1 year ahead — covers camp + season markers

  const [
    { data: sharedEvents },
    { data: personalRaces },
    { data: calls },
  ] = await Promise.all([
    supabase
      .from('shared_events')
      .select('*')
      .gte('starts_at', windowStart)
      .lte('starts_at', windowEnd)
      .order('starts_at', { ascending: true }),
    supabase
      .from('personal_races')
      .select('*')
      .eq('user_id', user.id)
      .order('race_date', { ascending: true }),
    supabase
      .from('calls')
      .select('*, counselor:counselor_id(id, full_name, avatar_url), camper:camper_id(id, full_name, avatar_url)')
      .or(`counselor_id.eq.${user.id},camper_id.eq.${user.id}`)
      .eq('status', 'scheduled')
      .gte('scheduled_at', windowStart)
      .order('scheduled_at', { ascending: true }),
  ])

  return (
    <CalendarView
      sharedEvents={(sharedEvents ?? []) as SharedEvent[]}
      personalRaces={(personalRaces ?? []) as PersonalRace[]}
      calls={(calls ?? []) as any[]}
      userId={user.id}
      userRole={profile.role}
    />
  )
}
