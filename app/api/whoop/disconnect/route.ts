import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { error } = await supabase
    .from('whoop_connections')
    .delete()
    .eq('user_id', user.id)

  if (error) return NextResponse.json({ error: 'Failed to disconnect' }, { status: 500 })

  await supabase
    .from('profiles')
    .update({ whoop_user_id: null })
    .eq('id', user.id)

  return NextResponse.json({ ok: true })
}
