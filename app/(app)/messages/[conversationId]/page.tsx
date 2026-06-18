import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import ConversationView from './ConversationView'
import type { CallWithParticipants, MessageWithSender, Activity } from '@/types/database'

export default async function ConversationPage({ params }: { params: { conversationId: string } }) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: conv } = await supabase
    .from('conversations')
    .select('*')
    .eq('id', params.conversationId)
    .single()

  if (!conv) notFound()
  if (conv.participant_one_id !== user.id && conv.participant_two_id !== user.id) notFound()

  const otherId = conv.participant_one_id === user.id
    ? conv.participant_two_id
    : conv.participant_one_id

  const [{ data: currentProfile }, { data: otherProfile }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).single(),
    supabase.from('profiles').select('*').eq('id', otherId).single(),
  ])

  if (!currentProfile || !otherProfile) notFound()

  // Load messages with sender — also pull activity_id
  const { data: rawMessages } = await supabase
    .from('messages')
    .select('*, sender:sender_id(id, full_name, avatar_url, role)')
    .eq('conversation_id', params.conversationId)
    .order('created_at', { ascending: true })
    .limit(100)

  const messages = (rawMessages ?? []) as unknown as (MessageWithSender & { activity_id?: string | null })[]

  // Collect activity IDs referenced by card messages
  const activityIds = [...new Set(
    messages.map((m) => m.activity_id).filter(Boolean) as string[]
  )]

  // Hydrate activities and reactions in parallel
  const [activitiesResult, reactionsResult] = await Promise.all([
    activityIds.length
      ? supabase.from('activities').select('*').in('id', activityIds)
      : Promise.resolve({ data: [] }),
    activityIds.length
      ? supabase
          .from('activity_reactions')
          .select('activity_id, user_id, emoji')
          .in('activity_id', activityIds)
      : Promise.resolve({ data: [] }),
  ])

  const activityMap = Object.fromEntries(
    (activitiesResult.data ?? []).map((a: Activity) => [a.id, a])
  )

  const reactionMap: Record<string, { emoji: string; userId: string }[]> = {}
  for (const r of reactionsResult.data ?? []) {
    const rr = r as { activity_id: string; user_id: string; emoji: string }
    if (!reactionMap[rr.activity_id]) reactionMap[rr.activity_id] = []
    reactionMap[rr.activity_id].push({ emoji: rr.emoji, userId: rr.user_id })
  }

  // Attach activity + reactions to messages
  const hydratedMessages = messages.map((m) => ({
    ...m,
    activity: m.activity_id ? (activityMap[m.activity_id] ?? null) : null,
    reactions: m.activity_id ? (reactionMap[m.activity_id] ?? []) : [],
  }))

  // Counselor / camper pairing for scheduling
  let counselorProfile = null
  let camperProfile = null
  const roles = [currentProfile.role, otherProfile.role].sort()
  if (roles.includes('counselor') && roles.includes('camper')) {
    counselorProfile = currentProfile.role === 'counselor' ? currentProfile : otherProfile
    camperProfile    = currentProfile.role === 'camper'    ? currentProfile : otherProfile
  }

  // Upcoming call
  let upcomingCall: CallWithParticipants | null = null
  if (counselorProfile && camperProfile) {
    const { data: call } = await supabase
      .from('calls')
      .select('*, counselor:counselor_id(id, full_name, avatar_url), camper:camper_id(id, full_name, avatar_url)')
      .eq('conversation_id', params.conversationId)
      .eq('status', 'scheduled')
      .order('scheduled_at', { ascending: true })
      .limit(1)
      .single()
    upcomingCall = (call ?? null) as unknown as CallWithParticipants | null
  }

  // Mark unread messages as read
  const unreadIds = messages
    .filter((m) => m.sender_id !== user.id && !m.read_at)
    .map((m) => m.id)
  if (unreadIds.length) {
    await supabase
      .from('messages')
      .update({ read_at: new Date().toISOString() })
      .in('id', unreadIds)
  }

  return (
    <ConversationView
      conversationId={params.conversationId}
      currentUser={{ id: user.id, role: currentProfile.role }}
      otherParticipant={otherProfile}
      initialMessages={hydratedMessages as any}
      upcomingCall={upcomingCall}
      counselorProfile={counselorProfile}
      camperProfile={camperProfile}
    />
  )
}
