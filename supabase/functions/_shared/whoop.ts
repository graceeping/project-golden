import { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2'

const WHOOP_TOKEN_URL = 'https://api.prod.whoop.com/oauth/oauth2/token'
const WHOOP_API_BASE  = 'https://api.prod.whoop.com/developer/v1'

// ─── Token management ────────────────────────────────────────────────────────

export async function getValidAccessToken(
  supabase: SupabaseClient,
  userId: string
): Promise<string> {
  const { data: conn, error } = await supabase
    .from('whoop_connections')
    .select('access_token, refresh_token, expires_at')
    .eq('user_id', userId)
    .single()

  if (error || !conn) throw new Error(`No WHOOP connection for user ${userId}`)

  // Refresh proactively if token expires within 5 minutes.
  // WHOOP tokens expire every 3600 seconds (1 hour).
  if (new Date(conn.expires_at).getTime() - Date.now() < 5 * 60 * 1000) {
    return refreshAccessToken(supabase, userId, conn.refresh_token)
  }

  return conn.access_token
}

async function refreshAccessToken(
  supabase: SupabaseClient,
  userId: string,
  refreshToken: string
): Promise<string> {
  const body = new URLSearchParams({
    grant_type:    'refresh_token',
    refresh_token: refreshToken,
    client_id:     Deno.env.get('WHOOP_CLIENT_ID')!,
    client_secret: Deno.env.get('WHOOP_CLIENT_SECRET')!,
  })

  const res = await fetch(WHOOP_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`WHOOP token refresh failed: ${res.status} ${text}`)
  }

  const data = await res.json()

  await supabase
    .from('whoop_connections')
    .update({
      access_token:  data.access_token,
      refresh_token: data.refresh_token,
      expires_at:    new Date(Date.now() + data.expires_in * 1000).toISOString(),
    })
    .eq('user_id', userId)

  return data.access_token
}

// ─── WHOOP API ────────────────────────────────────────────────────────────────

type WhoopCycle = {
  id: number
  start: string
  end: string | null
  score_state: string  // 'SCORED' | 'PENDING_SCORE' | 'UNSCORABLE'
  score: {
    strain: number
  } | null
}

type WhoopRecovery = {
  cycle_id: number
  score_state: string
  score: {
    recovery_score: number       // 0–100
    hrv_rmssd_milli: number      // HRV in ms
    resting_heart_rate: number   // BPM
    spo2_percentage: number
  } | null
}

type WhoopSleep = {
  id: number
  start: string
  end: string
  score_state: string
  score: {
    sleep_performance_percentage: number  // 0–100
  } | null
}

export type WhoopDailyData = {
  date: string              // YYYY-MM-DD
  recovery_score: number
  hrv_ms: number
  resting_hr: number
  sleep_performance: number
  strain_score: number | null
}

async function whoopGet<T>(accessToken: string, path: string): Promise<T> {
  const res = await fetch(`${WHOOP_API_BASE}${path}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`WHOOP API ${path} failed: ${res.status} ${text}`)
  }

  return res.json()
}

// Fetches the most recent day's data. Returns null if the device wasn't worn
// or if scores are still pending (don't write a null row).
export async function fetchLatestDailyData(
  accessToken: string
): Promise<WhoopDailyData | null> {
  // Get the most recent cycle
  const cycleRes = await whoopGet<{ records: WhoopCycle[] }>(
    accessToken,
    '/cycle?limit=1'
  )

  const cycle = cycleRes.records?.[0]
  if (!cycle || cycle.score_state !== 'SCORED' || !cycle.score) return null

  // Get recovery for this cycle
  let recovery: WhoopRecovery | null = null
  try {
    recovery = await whoopGet<WhoopRecovery>(
      accessToken,
      `/cycle/${cycle.id}/recovery`
    )
  } catch {
    // Recovery may not exist yet if the cycle just ended
    return null
  }

  if (!recovery || recovery.score_state !== 'SCORED' || !recovery.score) return null

  // Get most recent sleep
  const sleepRes = await whoopGet<{ records: WhoopSleep[] }>(
    accessToken,
    '/activity/sleep?limit=1'
  )
  const sleep = sleepRes.records?.[0]
  const sleepPerf = sleep?.score_state === 'SCORED' && sleep?.score
    ? sleep.score.sleep_performance_percentage
    : null

  if (sleepPerf === null) return null

  return {
    date:             cycle.start.split('T')[0],
    recovery_score:   Math.round(recovery.score.recovery_score),
    hrv_ms:           recovery.score.hrv_rmssd_milli,
    resting_hr:       recovery.score.resting_heart_rate,
    sleep_performance: Math.round(sleepPerf),
    strain_score:     cycle.score.strain,
  }
}
