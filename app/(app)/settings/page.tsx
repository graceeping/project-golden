import { redirect } from 'next/navigation'
import { Suspense } from 'react'
import { createClient } from '@/lib/supabase/server'
import StravaSection from './StravaSection'
import WhoopSection from './WhoopSection'
import OuraSection from './OuraSection'

export default async function SettingsPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [
    { data: profile },
    { data: stravaConn },
    { data: whoopConn },
    { data: ouraConn },
  ] = await Promise.all([
    supabase.from('profiles').select('share_recovery').eq('id', user.id).single(),
    // Never select access_token or refresh_token via client-facing queries
    supabase
      .from('strava_connections')
      .select('strava_athlete_id, athlete_name, athlete_avatar, connected_at, last_synced_at')
      .eq('user_id', user.id)
      .single(),
    supabase
      .from('whoop_connections')
      .select('whoop_user_id, connected_at, last_synced_at')
      .eq('user_id', user.id)
      .single(),
    supabase
      .from('oura_connections')
      .select('oura_user_id, connected_at, last_synced_at')
      .eq('user_id', user.id)
      .single(),
  ])

  return (
    <div className="max-w-xl">
      <h1 className="text-2xl font-bold text-black mb-1">Settings</h1>
      <p className="text-tan-500 text-sm mb-8">Manage your account and integrations.</p>

      <div className="space-y-6">
        <Suspense fallback={null}>
          <StravaSection connection={stravaConn ?? null} />
        </Suspense>
        <Suspense fallback={null}>
          <WhoopSection
            connection={whoopConn ?? null}
            shareRecovery={profile?.share_recovery ?? true}
            userId={user.id}
          />
        </Suspense>
        <Suspense fallback={null}>
          <OuraSection connection={ouraConn ?? null} />
        </Suspense>
      </div>
    </div>
  )
}
