import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  await supabase.from('oura_connections').delete().eq('user_id', user.id)
  await supabase.from('oura_daily').delete().eq('user_id', user.id)

  return NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL!}/settings?oura_disconnected=1`)
}
