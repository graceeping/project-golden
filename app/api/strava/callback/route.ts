import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { cookies } from 'next/headers'

const APP_URL = process.env.NEXT_PUBLIC_APP_URL!

const ACTIVITY_TYPE_MAP: Record<string, string> = {
  // Running types only — everything else defaults to cross_train
  Run: 'easy_run', VirtualRun: 'easy_run', TrailRun: 'easy_run',
  Workout: 'workout', Race: 'race',
}

function stravaToRow(a: any, userId: string) {
  return {
    user_id:            userId,
    type:               ACTIVITY_TYPE_MAP[a.type] ?? 'cross_train',
    title:              a.name ?? null,
    distance_mi:        a.distance ? Math.round((a.distance / 1609.34) * 100) / 100 : null,
    duration_sec:       a.moving_time ?? null,
    activity_date:      a.start_date_local?.slice(0, 10) ?? new Date().toISOString().slice(0, 10),
    avg_heart_rate:     a.average_heartrate ? Math.round(a.average_heartrate) : null,
    max_heart_rate:     a.max_heartrate ? Math.round(a.max_heartrate) : null,
    elevation_gain_ft:  a.total_elevation_gain ? Math.round(a.total_elevation_gain * 3.28084 * 10) / 10 : null,
    source:             'strava',
    strava_activity_id: a.id,
  }
}

async function backfillStravaActivities(supabase: any, userId: string, accessToken: string) {
  const after = Math.floor((Date.now() - 2 * 365 * 86400000) / 1000) // 2 years back
  let page = 1
  let allRows: any[] = []

  while (true) {
    const res = await fetch(
      `https://www.strava.com/api/v3/athlete/activities?after=${after}&per_page=100&page=${page}`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    )
    if (!res.ok) {
      console.error('Strava activities fetch failed:', res.status)
      break
    }
    const batch = await res.json()
    if (!Array.isArray(batch) || batch.length === 0) break

    allRows = allRows.concat(batch.map((a: any) => stravaToRow(a, userId)))
    if (batch.length < 100) break
    page++
  }

  if (allRows.length === 0) return

  const { error } = await supabase
    .from('activities')
    .upsert(allRows, { onConflict: 'strava_activity_id', ignoreDuplicates: true })

  if (error) console.error('Strava backfill upsert failed:', error)
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const code      = searchParams.get('code')
  const state     = searchParams.get('state')
  const error     = searchParams.get('error')

  if (error || !code || !state) {
    return NextResponse.redirect(`${APP_URL}/settings?strava_error=access_denied`)
  }

  const cookieStore = cookies()
  const storedState    = cookieStore.get('strava_oauth_state')?.value
  const codeVerifier   = cookieStore.get('strava_pkce_verifier')?.value

  if (!storedState || state !== storedState || !codeVerifier) {
    return NextResponse.redirect(`${APP_URL}/settings?strava_error=invalid_state`)
  }

  cookieStore.delete('strava_oauth_state')
  cookieStore.delete('strava_pkce_verifier')

  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.redirect(`${APP_URL}/login`)

  // Exchange code for tokens
  const tokenRes = await fetch('https://www.strava.com/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id:     process.env.STRAVA_CLIENT_ID,
      client_secret: process.env.STRAVA_CLIENT_SECRET,
      code,
      grant_type:    'authorization_code',
      code_verifier: codeVerifier,
    }),
  })

  if (!tokenRes.ok) {
    console.error('Strava token exchange failed:', await tokenRes.text())
    return NextResponse.redirect(`${APP_URL}/settings?strava_error=token_exchange`)
  }

  const tokenData = await tokenRes.json()
  const athlete   = tokenData.athlete

  const { error: dbErr } = await supabase
    .from('strava_connections')
    .upsert({
      user_id:           user.id,
      strava_athlete_id: athlete.id,
      access_token:      tokenData.access_token,
      refresh_token:     tokenData.refresh_token,
      expires_at:        new Date(tokenData.expires_at * 1000).toISOString(),
      athlete_name:      `${athlete.firstname} ${athlete.lastname}`.trim(),
      athlete_avatar:    athlete.profile_medium ?? athlete.profile ?? null,
    }, { onConflict: 'user_id' })

  if (dbErr) {
    console.error('Strava connection upsert failed:', dbErr)
    return NextResponse.redirect(`${APP_URL}/settings?strava_error=db`)
  }

  await supabase
    .from('profiles')
    .update({ strava_athlete_id: String(athlete.id) })
    .eq('id', user.id)

  // Backfill — await it so runs are ready before landing on Settings
  await backfillStravaActivities(supabase, user.id, tokenData.access_token)

  return NextResponse.redirect(`${APP_URL}/settings?strava_connected=1`)
}
