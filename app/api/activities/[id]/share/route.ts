import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // Verify the activity belongs to this user
  const { data: activity } = await supabase
    .from('activities')
    .select('*')
    .eq('id', params.id)
    .eq('user_id', user.id)
    .single()

  if (!activity) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (activity.shared_at) return NextResponse.json({ error: 'Already shared' }, { status: 409 })

  // Find this camper's assigned counselor for the current year
  const currentYear = new Date().getFullYear()
  const { data: assignment } = await supabase
    .from('mentor_assignments')
    .select('counselor_id')
    .eq('camper_id', user.id)
    .eq('camp_year', currentYear)
    .single()

  if (!assignment) {
    return NextResponse.json({ error: 'No mentor assigned' }, { status: 404 })
  }

  // Find or error if no DM thread exists yet
  const counselorId = assignment.counselor_id
  const [p1, p2] = [user.id, counselorId].sort()

  const { data: conv } = await supabase
    .from('conversations')
    .select('id')
    .eq('participant_one_id', p1)
    .eq('participant_two_id', p2)
    .single()

  if (!conv) {
    return NextResponse.json({ error: 'No DM thread with mentor yet' }, { status: 404 })
  }

  // Mark activity as shared and insert card message in one transaction-like sequence
  const sharedAt = new Date().toISOString()

  const { error: shareErr } = await supabase
    .from('activities')
    .update({ shared_at: sharedAt })
    .eq('id', params.id)

  if (shareErr) return NextResponse.json({ error: 'Failed to share' }, { status: 500 })

  // Build a human-readable summary for the message content (fallback for non-card renders)
  const label = activity.title ?? activity.type.replace('_', ' ')
  let summary = `shared a ${label}`
  if (activity.distance_mi) {
    summary += ` — ${activity.distance_mi} mi`
  }
  if (activity.duration_sec) {
    const m = Math.floor(activity.duration_sec / 60)
    const s = activity.duration_sec % 60
    summary += ` in ${m}:${s.toString().padStart(2, '0')}`
  }

  const { error: msgErr } = await supabase
    .from('messages')
    .insert({
      conversation_id: conv.id,
      sender_id:       user.id,
      content:         summary,
      is_system:       true,
      activity_id:     params.id,
    })

  if (msgErr) return NextResponse.json({ error: 'Failed to create card message' }, { status: 500 })

  return NextResponse.json({ ok: true, conversation_id: conv.id })
}
