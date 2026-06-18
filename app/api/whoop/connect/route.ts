import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { cookies } from 'next/headers'

export async function GET() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // CSRF state token — WHOOP does not support PKCE, so we use a state param
  const state = crypto.randomUUID()

  cookies().set('whoop_oauth_state', state, {
    httpOnly: true, secure: true, sameSite: 'lax', maxAge: 600, path: '/',
  })

  const params = new URLSearchParams({
    client_id:     process.env.WHOOP_CLIENT_ID!,
    redirect_uri:  `${process.env.NEXT_PUBLIC_APP_URL}/api/whoop/callback`,
    response_type: 'code',
    scope:         'read:recovery read:sleep read:workout read:cycle offline',
    state,
  })

  return NextResponse.redirect(
    `https://api.prod.whoop.com/oauth/oauth2/auth?${params}`
  )
}
