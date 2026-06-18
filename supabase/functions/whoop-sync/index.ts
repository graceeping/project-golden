import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { getValidAccessToken, fetchLatestDailyData } from '../_shared/whoop.ts'

// Service-role client — bypasses RLS to read all whoop_connections
// and write whoop_daily rows on behalf of any user.
function getServiceClient() {
  return createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false } }
  )
}

Deno.serve(async (req: Request) => {
  // Accept both scheduled invocations and manual POST triggers for testing.
  // Reject everything else.
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 })
  }

  const supabase = getServiceClient()

  // Fetch all connected users in a single query
  const { data: connections, error: connErr } = await supabase
    .from('whoop_connections')
    .select('user_id')

  if (connErr) {
    console.error('Failed to load WHOOP connections:', connErr)
    return new Response('Error', { status: 500 })
  }

  if (!connections?.length) {
    console.log('No WHOOP connections to sync.')
    return Response.json({ synced: 0, skipped: 0, errors: 0 })
  }

  console.log(`Syncing ${connections.length} WHOOP connection(s)…`)

  let synced = 0
  let skipped = 0
  let errors = 0

  // Process users sequentially to stay well within WHOOP's rate limits.
  // WHOOP rate limit: 100 requests per minute per user.
  // Each user sync = 3 API calls (cycle + recovery + sleep).
  for (const { user_id } of connections) {
    try {
      const accessToken = await getValidAccessToken(supabase, user_id)
      const data = await fetchLatestDailyData(accessToken)

      // No scored data yet for today — skip gracefully, don't write null row
      if (!data) {
        console.log(`No scored data for user ${user_id} — skipping`)
        skipped++
        continue
      }

      const { error: upsertErr } = await supabase
        .from('whoop_daily')
        .upsert(
          { user_id, ...data, synced_at: new Date().toISOString() },
          { onConflict: 'user_id,date' }
        )

      if (upsertErr) {
        console.error(`Upsert failed for user ${user_id}:`, upsertErr)
        errors++
        continue
      }

      // Bump last_synced_at
      await supabase
        .from('whoop_connections')
        .update({ last_synced_at: new Date().toISOString() })
        .eq('user_id', user_id)

      console.log(`Synced user ${user_id}: recovery=${data.recovery_score} date=${data.date}`)
      synced++
    } catch (err) {
      console.error(`Error syncing user ${user_id}:`, err)
      errors++
    }
  }

  return Response.json({ synced, skipped, errors })
})
