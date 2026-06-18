import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { cookies } from 'next/headers'

export async function GET() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const state = crypto.randomUUID()
  const isProduction = process.env.NEXT_PUBLIC_APP_URL?.startsWith('https')

  cookies().set('oura_oauth_state', state, {
    httpOnly: true, secure: isProduction, sameSite: 'lax', maxAge: 600, path: '/',
  })

  const params = new URLSearchParams({
    client_id:     process.env.OURA_CLIENT_ID!,
    redirect_uri:  `${process.env.NEXT_PUBLIC_APP_URL}/api/oura/callback`,
    response_type: 'code',
    scope:         'daily personal',
    state,
  })

  return NextResponse.redirect(`https://cloud.ouraring.com/oauth/authorize?${params}`)
}
