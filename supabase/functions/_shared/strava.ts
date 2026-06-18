import { createClient, SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2'

const STRAVA_TOKEN_URL = 'https://www.strava.com/oauth/token'
const STRAVA_API_BASE  = 'https://www.strava.com/api/v3'

// ─── Token management ────────────────────────────────────────────────────────

export async function getValidAccessToken(
  supabase: SupabaseClient,
  userId: string
): Promise<string> {
  const { data: conn, error } = await supabase
    .from('strava_connections')
    .select('access_token, refresh_token, expires_at')
    .eq('user_id', userId)
    .single()

  if (error || !conn) throw new Error(`No Strava connection for user ${userId}`)

  // Refresh proactively if token expires within 5 minutes
  const expiresAt = new Date(conn.expires_at).getTime()
  if (expiresAt - Date.now() < 5 * 60 * 1000) {
    return refreshAccessToken(supabase, userId, conn.refresh_token)
  }

  return conn.access_token
}

export async function getValidAccessTokenByAthleteId(
  supabase: SupabaseClient,
  stravaAthleteId: number
): Promise<{ accessToken: string; userId: string }> {
  const { data: conn, error } = await supabase
    .from('strava_connections')
    .select('user_id, access_token, refresh_token, expires_at')
    .eq('strava_athlete_id', stravaAthleteId)
    .single()

  if (error || !conn) throw new Error(`No connection for Strava athlete ${stravaAthleteId}`)

  const expiresAt = new Date(conn.expires_at).getTime()
  if (expiresAt - Date.now() < 5 * 60 * 1000) {
    const accessToken = await refreshAccessToken(supabase, conn.user_id, conn.refresh_token)
    return { accessToken, userId: conn.user_id }
  }

  return { accessToken: conn.access_token, userId: conn.user_id }
}

async function refreshAccessToken(
  supabase: SupabaseClient,
  userId: string,
  refreshToken: string
): Promise<string> {
  const res = await fetch(STRAVA_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id:     Deno.env.get('STRAVA_CLIENT_ID'),
      client_secret: Deno.env.get('STRAVA_CLIENT_SECRET'),
      grant_type:    'refresh_token',
      refresh_token: refreshToken,
    }),
  })

  if (!res.ok) {
    const body = await res.text()
    throw new Error(`Strava token refresh failed: ${res.status} ${body}`)
  }

  const data = await res.json()

  await supabase
    .from('strava_connections')
    .update({
      access_token:  data.access_token,
      refresh_token: data.refresh_token,
      expires_at:    new Date(data.expires_at * 1000).toISOString(),
    })
    .eq('user_id', userId)

  return data.access_token
}

// ─── Strava API fetch ─────────────────────────────────────────────────────────

export async function fetchStravaActivity(
  accessToken: string,
  activityId: number
): Promise<StravaActivity> {
  const res = await fetch(`${STRAVA_API_BASE}/activities/${activityId}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })

  if (!res.ok) {
    throw new Error(`Strava API error: ${res.status} for activity ${activityId}`)
  }

  return res.json()
}

// ─── Strava → our schema mapping ─────────────────────────────────────────────

export type StravaActivity = {
  id: number
  name: string
  sport_type: string
  workout_type: number | null
  distance: number         // meters
  moving_time: number      // seconds
  total_elevation_gain: number // meters
  average_speed: number    // m/s
  perceived_exertion: number | null
  start_date: string
}

const METERS_PER_MILE = 1609.344

export function mapStravaActivity(
  userId: string,
  raw: StravaActivity
) {
  const isRun = ['Run', 'TrailRun', 'VirtualRun'].includes(raw.sport_type)
  const distanceMi = raw.distance / METERS_PER_MILE
  const elevationFt = raw.total_elevation_gain * 3.28084

  // Derive our activity_type from Strava's workout_type
  let activityType: string
  if (!isRun) {
    activityType = 'cross_train'
  } else {
    switch (raw.workout_type) {
      case 1:  activityType = 'race';     break
      case 2:  activityType = 'long_run'; break
      case 3:  activityType = 'workout';  break
      default: activityType = 'easy_run'
    }
  }

  // Average pace in seconds per mile (only meaningful for runs)
  let paceSec: number | null = null
  if (isRun && raw.average_speed > 0) {
    paceSec = Math.round(METERS_PER_MILE / raw.average_speed)
  }

  return {
    user_id:                userId,
    type:                   activityType,
    title:                  raw.name,
    distance_mi:            Math.round(distanceMi * 100) / 100,
    duration_sec:           raw.moving_time,
    elevation_ft:           Math.round(elevationFt * 10) / 10,
    average_pace_sec_per_mi: paceSec,
    effort_level:           raw.perceived_exertion ?? null,
    activity_date:          raw.start_date.split('T')[0],
    source:                 'strava',
    strava_activity_id:     raw.id,
  }
}
