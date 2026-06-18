import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { cookies } from 'next/headers'

const APP_URL = process.env.NEXT_PUBLIC_APP_URL!

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const code  = searchParams.get('code')
  const state = searchParams.get('state')
  const error = searchParams.get('error')

  if (error || !code || !state) {
    return NextResponse.redirect(`${APP_URL}/settings?whoop_error=access_denied`)
  }

  const storedState = cookies().get('whoop_oauth_state')?.value
  if (!storedState || state !== storedState) {
    return NextResponse.redirect(`${APP_URL}/settings?whoop_error=invalid_state`)
  }
  cookies().delete('whoop_oauth_state')

  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.redirect(`${APP_URL}/login`)

  // Exchange auth code for tokens
  const body = new URLSearchParams({
    grant_type:   'authorization_code',
    code,
    redirect_uri: `${APP_URL}/api/whoop/callback`,
    client_id:    process.env.WHOOP_CLIENT_ID!,
    client_secret: process.env.WHOOP_CLIENT_SECRET!,
  })

  const tokenRes = await fetch('https://api.prod.whoop.com/oauth/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  })

  if (!tokenRes.ok) {
    console.error('WHOOP token exchange failed:', await tokenRes.text())
    return NextResponse.redirect(`${APP_URL}/settings?whoop_error=token_exchange`)
  }

  const tokenData = await tokenRes.json()

  // Fetch WHOOP user profile to get their user_id
  const profileRes = await fetch('https://api.prod.whoop.com/developer/v1/user/profile/basic', {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  })

  let whoopUserId: string
  if (profileRes.ok) {
    const profile = await profileRes.json()
    whoopUserId = String(profile.user_id)
  } else {
    // Fallback: use the user_id from the token response if available
    whoopUserId = String(tokenData.user?.id ?? tokenData.user_id ?? `unknown-${user.id}`)
  }

  const expiresAt = new Date(Date.now() + tokenData.expires_in * 1000).toISOString()

  const { error: dbErr } = await supabase
    .from('whoop_connections')
    .upsert({
      user_id:       user.id,
      whoop_user_id: whoopUserId,
      access_token:  tokenData.access_token,
      refresh_token: tokenData.refresh_token,
      expires_at:    expiresAt,
    }, { onConflict: 'user_id' })

  if (dbErr) {
    console.error('WHOOP connection upsert failed:', dbErr)
    return NextResponse.redirect(`${APP_URL}/settings?whoop_error=db`)
  }

  // Record on profile for quick lookup in RLS / UI
  await supabase
    .from('profiles')
    .update({ whoop_user_id: whoopUserId })
    .eq('id', user.id)

  return NextResponse.redirect(`${APP_URL}/settings?whoop_connected=1`)
}
