import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { cookies } from 'next/headers'

const APP_URL = process.env.NEXT_PUBLIC_APP_URL!

async function backfillOuraData(supabase: any, userId: string, accessToken: string) {
  const startDate = new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10)
  const endDate   = new Date().toISOString().slice(0, 10)

  // Fetch readiness, sleep, and heart rate in parallel
  const [readinessRes, sleepRes, hrRes] = await Promise.all([
    fetch(`https://api.ouraring.com/v2/usercollection/daily_readiness?start_date=${startDate}&end_date=${endDate}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),
    fetch(`https://api.ouraring.com/v2/usercollection/daily_sleep?start_date=${startDate}&end_date=${endDate}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),
    fetch(`https://api.ouraring.com/v2/usercollection/daily_cardiovascular_age?start_date=${startDate}&end_date=${endDate}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),
  ])

  const readinessData = readinessRes.ok ? await readinessRes.json() : { data: [] }
  const sleepData     = sleepRes.ok     ? await sleepRes.json()     : { data: [] }

  // Build a map by date
  const byDate: Record<string, any> = {}

  for (const r of (readinessData.data ?? [])) {
    byDate[r.day] = { ...byDate[r.day], readiness_score: r.score, hrv_ms: r.contributors?.hrv_balance ?? null }
  }

  for (const s of (sleepData.data ?? [])) {
    byDate[s.day] = {
      ...byDate[s.day],
      sleep_score:      s.score,
      total_sleep_sec:  s.contributors?.total_sleep ?? null,
      deep_sleep_sec:   s.contributors?.deep_sleep ?? null,
      rem_sleep_sec:    s.contributors?.rem_sleep ?? null,
      sleep_efficiency: s.contributors?.efficiency ?? null,
      resting_hr:       s.contributors?.resting_heart_rate ?? null,
    }
  }

  const rows = Object.entries(byDate).map(([date, vals]) => ({
    user_id: userId,
    date,
    ...vals,
  }))

  if (rows.length === 0) return

  const { error } = await supabase
    .from('oura_daily')
    .upsert(rows, { onConflict: 'user_id,date', ignoreDuplicates: false })

  if (error) console.error('Oura backfill upsert failed:', error)
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const code  = searchParams.get('code')
  const state = searchParams.get('state')
  const error = searchParams.get('error')

  if (error || !code || !state) {
    return NextResponse.redirect(`${APP_URL}/settings?oura_error=access_denied`)
  }

  const cookieStore = cookies()
  const storedState = cookieStore.get('oura_oauth_state')?.value

  if (!storedState || state !== storedState) {
    return NextResponse.redirect(`${APP_URL}/settings?oura_error=invalid_state`)
  }

  cookieStore.delete('oura_oauth_state')

  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.redirect(`${APP_URL}/login`)

  // Exchange code for tokens
  const tokenRes = await fetch('https://api.ouraring.com/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id:     process.env.OURA_CLIENT_ID!,
      client_secret: process.env.OURA_CLIENT_SECRET!,
      code,
      grant_type:    'authorization_code',
      redirect_uri:  `${APP_URL}/api/oura/callback`,
    }),
  })

  if (!tokenRes.ok) {
    console.error('Oura token exchange failed:', await tokenRes.text())
    return NextResponse.redirect(`${APP_URL}/settings?oura_error=token_exchange`)
  }

  const tokenData = await tokenRes.json()

  // Get Oura user ID
  const profileRes = await fetch('https://api.ouraring.com/v2/usercollection/personal_info', {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  })
  const profileData = profileRes.ok ? await profileRes.json() : {}

  const { error: dbErr } = await supabase
    .from('oura_connections')
    .upsert({
      user_id:       user.id,
      oura_user_id:  profileData.id ?? user.id,
      access_token:  tokenData.access_token,
      refresh_token: tokenData.refresh_token,
      expires_at:    new Date(Date.now() + (tokenData.expires_in ?? 86400) * 1000).toISOString(),
    }, { onConflict: 'user_id' })

  if (dbErr) {
    console.error('Oura connection upsert failed:', dbErr)
    return NextResponse.redirect(`${APP_URL}/settings?oura_error=db`)
  }

  await backfillOuraData(supabase, user.id, tokenData.access_token)

  return NextResponse.redirect(`${APP_URL}/settings?oura_connected=1`)
}
