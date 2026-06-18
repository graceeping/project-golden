import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import {
  getValidAccessTokenByAthleteId,
  fetchStravaActivity,
  mapStravaActivity,
} from '../_shared/strava.ts'

const VERIFY_TOKEN = Deno.env.get('STRAVA_WEBHOOK_VERIFY_TOKEN')!

// Service-role client — bypasses RLS so we can read strava_connections and
// upsert into activities on behalf of any user.
function getServiceClient() {
  return createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false } }
  )
}

Deno.serve(async (req: Request) => {
  // ── Strava webhook subscription validation (GET) ─────────────────────────
  if (req.method === 'GET') {
    const url    = new URL(req.url)
    const mode   = url.searchParams.get('hub.mode')
    const token  = url.searchParams.get('hub.verify_token')
    const challenge = url.searchParams.get('hub.challenge')

    if (mode !== 'subscribe' || token !== VERIFY_TOKEN || !challenge) {
      return new Response('Forbidden', { status: 403 })
    }

    return Response.json({ 'hub.challenge': challenge })
  }

  // ── Webhook event (POST) ─────────────────────────────────────────────────
  if (req.method === 'POST') {
    let body: {
      object_type: string
      aspect_type: string
      object_id: number
      owner_id: number   // Strava athlete ID
      updates?: Record<string, unknown>
    }

    try {
      body = await req.json()
    } catch {
      return new Response('Bad request', { status: 400 })
    }

    // We only handle new activity creates; ignore updates, deletes, athlete events
    if (body.object_type !== 'activity' || body.aspect_type !== 'create') {
      return new Response('OK', { status: 200 })
    }

    const supabase = getServiceClient()

    // Look up user from Strava athlete ID
    let accessToken: string
    let userId: string
    try {
      ;({ accessToken, userId } = await getValidAccessTokenByAthleteId(supabase, body.owner_id))
    } catch (err) {
      // Athlete not found in our system — not an error, just ignore
      console.warn('Unknown Strava athlete:', body.owner_id, err)
      return new Response('OK', { status: 200 })
    }

    // Fetch full activity details from Strava
    let rawActivity
    try {
      rawActivity = await fetchStravaActivity(accessToken, body.object_id)
    } catch (err) {
      console.error('Failed to fetch Strava activity:', err)
      return new Response('Error', { status: 500 })
    }

    // Map and upsert — `strava_activity_id` uniqueness prevents duplicates
    const mapped = mapStravaActivity(userId, rawActivity)

    const { error } = await supabase
      .from('activities')
      .upsert(mapped, { onConflict: 'strava_activity_id', ignoreDuplicates: false })

    if (error) {
      console.error('Upsert failed:', error)
      return new Response('Error', { status: 500 })
    }

    // Update last_synced_at
    await supabase
      .from('strava_connections')
      .update({ last_synced_at: new Date().toISOString() })
      .eq('strava_athlete_id', body.owner_id)

    return new Response('OK', { status: 200 })
  }

  return new Response('Method not allowed', { status: 405 })
})
