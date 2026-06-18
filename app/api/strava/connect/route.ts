import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { cookies } from 'next/headers'

// PKCE: generate a code_verifier and its S256 challenge
async function generatePKCE(): Promise<{ verifier: string; challenge: string }> {
  const array = new Uint8Array(48)
  crypto.getRandomValues(array)
  const verifier = Buffer.from(array).toString('base64url')

  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  const challenge = Buffer.from(digest).toString('base64url')

  return { verifier, challenge }
}

export async function GET() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { verifier, challenge } = await generatePKCE()
  const state = crypto.randomUUID()

  const cookieStore = cookies()
  // Store PKCE verifier + state server-side only; short TTL
  const isProduction = process.env.NEXT_PUBLIC_APP_URL?.startsWith('https')
  cookieStore.set('strava_pkce_verifier', verifier, {
    httpOnly: true, secure: isProduction, sameSite: 'lax', maxAge: 600, path: '/',
  })
  cookieStore.set('strava_oauth_state', state, {
    httpOnly: true, secure: isProduction, sameSite: 'lax', maxAge: 600, path: '/',
  })

  const params = new URLSearchParams({
    client_id:             process.env.STRAVA_CLIENT_ID!,
    redirect_uri:          `${process.env.NEXT_PUBLIC_APP_URL}/api/strava/callback`,
    response_type:         'code',
    approval_prompt:       'auto',
    scope:                 'activity:read_all',
    state,
    code_challenge:        challenge,
    code_challenge_method: 'S256',
  })

  return NextResponse.redirect(`https://www.strava.com/oauth/authorize?${params}`)
}
