import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // Delete the connection row — cascades via FK, clears tokens
  const { error } = await supabase
    .from('strava_connections')
    .delete()
    .eq('user_id', user.id)

  if (error) return NextResponse.json({ error: 'Failed to disconnect' }, { status: 500 })

  // Clear strava_athlete_id from profile
  await supabase
    .from('profiles')
    .update({ strava_athlete_id: null })
    .eq('id', user.id)

  return NextResponse.json({ ok: true })
}
