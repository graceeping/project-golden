import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import MentorCard from '@/components/dashboard/MentorCard'
import TeamCard from '@/components/dashboard/TeamCard'
import UpcomingCallCard from '@/components/dashboard/UpcomingCallCard'
import ActivityFeed from '@/components/dashboard/ActivityFeed'
import MyCampersList from '@/components/dashboard/MyCampersList'
import PendingReactions from '@/components/dashboard/PendingReactions'
import { UpcomingCallsWidget } from '@/components/dashboard/UpcomingCallsWidget'
import RecoveryWidget from '@/components/dashboard/RecoveryWidget'
import type { CallWithParticipants, FeedItem, Message, Profile, MentorAssignment, WhoopDaily } from '@/types/database'

const CURRENT_CAMP_YEAR = new Date().getFullYear()

// ─── Camper dashboard data ───────────────────────────────────────────────────
async function getCamperData(userId: string) {
  const supabase = createClient()

  // Mentor assignment for this camp year
  const { data: assignment } = await supabase
    .from('mentor_assignments')
    .select('*')
    .eq('camper_id', userId)
    .eq('camp_year', CURRENT_CAMP_YEAR)
    .single()

  let mentor: Profile | null = null
  let mentorConversation: { id: string } | null = null
  let pendingPrompt: Message | null = null

  if (assignment) {
    const [{ data: mentorProfile }, { data: convs }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', assignment.counselor_id).single(),
      supabase
        .from('conversations')
        .select('id')
        .or(
          `and(participant_one_id.eq.${userId},participant_two_id.eq.${assignment.counselor_id}),` +
          `and(participant_one_id.eq.${assignment.counselor_id},participant_two_id.eq.${userId})`
        )
        .limit(1),
    ])

    mentor = mentorProfile ?? null
    mentorConversation = convs?.[0] ?? null

    // Pending prompt = most recent unread message FROM mentor
    if (mentorConversation) {
      const { data: msgs } = await supabase
        .from('messages')
        .select('*')
        .eq('conversation_id', mentorConversation.id)
        .eq('sender_id', assignment.counselor_id)
        .is('read_at', null)
        .eq('is_system', false)
        .order('created_at', { ascending: false })
        .limit(1)
      pendingPrompt = msgs?.[0] ?? null
    }
  }

  // Post-race prompt: most recent personal race that passed in the last 14 days, not yet logged
  const today = new Date().toISOString().split('T')[0]
  const twoWeeksAgo = new Date(Date.now() - 14 * 86400000).toISOString().split('T')[0]
  const { data: pastRaces } = await supabase
    .from('personal_races')
    .select('id, event_name, race_date')
    .eq('user_id', userId)
    .eq('result_logged', false)
    .lt('race_date', today)
    .gte('race_date', twoWeeksAgo)
    .order('race_date', { ascending: false })
    .limit(1)
  const promptRace = pastRaces?.[0] ?? null

  // WHOOP: today's recovery + whether connected
  const [{ data: whoopConn }, { data: whoopToday }] = await Promise.all([
    supabase
      .from('whoop_connections')
      .select('whoop_user_id')
      .eq('user_id', userId)
      .single(),
    supabase
      .from('whoop_daily')
      .select('*')
      .eq('user_id', userId)
      .eq('date', today)
      .single(),
  ])

  // Upcoming call with mentor
  let upcomingCall: CallWithParticipants | null = null
  if (assignment) {
    const { data: call } = await supabase
      .from('calls')
      .select('*, counselor:counselor_id(id, full_name, avatar_url), camper:camper_id(id, full_name, avatar_url)')
      .eq('camper_id', userId)
      .eq('counselor_id', assignment.counselor_id)
      .eq('status', 'scheduled')
      .gte('scheduled_at', new Date().toISOString())
      .order('scheduled_at', { ascending: true })
      .limit(1)
      .single()
    upcomingCall = (call ?? null) as unknown as CallWithParticipants | null
  }

  // Activity feed: last 15 items from messages + calls, sorted by timestamp
  const feedItems: FeedItem[] = []

  if (mentorConversation) {
    const { data: recentMessages } = await supabase
      .from('messages')
      .select('*, sender:sender_id(id, full_name, avatar_url)')
      .eq('conversation_id', mentorConversation.id)
      .eq('is_system', false)
      .order('created_at', { ascending: false })
      .limit(8)

    for (const m of recentMessages ?? []) {
      const msg = m as any
      feedItems.push({
        id: m.id,
        type: 'message',
        timestamp: m.created_at,
        actor_name: msg.sender?.full_name ?? null,
        actor_avatar: msg.sender?.avatar_url ?? null,
        content: m.content.length > 80 ? m.content.slice(0, 77) + '…' : m.content,
        href: `/messages/${mentorConversation.id}`,
      })
    }
  }

  // Shared activities/races
  const [{ data: sharedActivities }, { data: sharedRaces }] = await Promise.all([
    supabase
      .from('activities')
      .select('*')
      .eq('user_id', userId)
      .not('shared_at', 'is', null)
      .order('shared_at', { ascending: false })
      .limit(5),
    supabase
      .from('races')
      .select('*')
      .eq('user_id', userId)
      .not('shared_at', 'is', null)
      .order('shared_at', { ascending: false })
      .limit(5),
  ])

  for (const a of sharedActivities ?? []) {
    feedItems.push({
      id: a.id,
      type: 'activity_shared',
      timestamp: a.shared_at!,
      actor_name: null,
      actor_avatar: null,
      content: `shared ${a.title ?? a.type.replace('_', ' ')}${a.distance_mi ? ` — ${a.distance_mi} mi` : ''}`,
      href: '/training',
    })
  }

  for (const r of sharedRaces ?? []) {
    feedItems.push({
      id: r.id,
      type: 'race_shared',
      timestamp: r.shared_at!,
      actor_name: null,
      actor_avatar: null,
      content: `shared ${r.event} race — ${r.finish_time}`,
      href: '/training',
    })
  }

  feedItems.sort((a, b) => b.timestamp.localeCompare(a.timestamp))

  return {
    mentor,
    assignment: assignment ?? null,
    mentorConversationId: mentorConversation?.id ?? null,
    pendingPrompt,
    upcomingCall,
    feedItems: feedItems.slice(0, 15),
    whoopConnected: !!whoopConn,
    whoopToday: (whoopToday ?? null) as WhoopDaily | null,
    promptRace: promptRace ?? null,
  }
}

// ─── Counselor dashboard data ─────────────────────────────────────────────────
async function getCounselorData(userId: string) {
  const supabase = createClient()

  const { data: assignments } = await supabase
    .from('mentor_assignments')
    .select('*')
    .eq('counselor_id', userId)
    .eq('camp_year', CURRENT_CAMP_YEAR)
    .order('last_contact_at', { ascending: true, nullsFirst: true })

  const camperIds = (assignments ?? []).map((a) => a.camper_id)
  if (!camperIds.length) {
    return { campers: [], upcomingCalls: [], pendingItems: [] }
  }

  const { data: camperProfiles } = await supabase
    .from('profiles')
    .select('*')
    .in('id', camperIds)

  const profileMap = Object.fromEntries((camperProfiles ?? []).map((p) => [p.id, p]))

  // Conversations with each camper
  const { data: allConvs } = await supabase
    .from('conversations')
    .select('id, participant_one_id, participant_two_id')
    .or(
      camperIds.map((cid) =>
        `and(participant_one_id.eq.${userId},participant_two_id.eq.${cid}),` +
        `and(participant_one_id.eq.${cid},participant_two_id.eq.${userId})`
      ).join(',')
    )

  const convMap: Record<string, string> = {}
  for (const c of allConvs ?? []) {
    const otherId = c.participant_one_id === userId ? c.participant_two_id : c.participant_one_id
    convMap[otherId] = c.id
  }

  // Shared activities/races needing a response
  const [{ data: pendingActivities }, { data: pendingRaces }] = await Promise.all([
    supabase
      .from('activities')
      .select('*')
      .in('user_id', camperIds)
      .not('shared_at', 'is', null)
      .order('shared_at', { ascending: false })
      .limit(10),
    supabase
      .from('races')
      .select('*')
      .in('user_id', camperIds)
      .not('shared_at', 'is', null)
      .order('shared_at', { ascending: false })
      .limit(10),
  ])

  const pendingItems = [
    ...(pendingActivities ?? []).map((a) => ({
      kind: 'activity' as const,
      data: {
        ...a,
        camper: profileMap[a.user_id] as Profile,
        conversationId: convMap[a.user_id] ?? '',
      },
    })),
    ...(pendingRaces ?? []).map((r) => ({
      kind: 'race' as const,
      data: {
        ...r,
        camper: profileMap[r.user_id] as Profile,
        conversationId: convMap[r.user_id] ?? '',
      },
    })),
  ].filter((i) => i.data.conversationId)
   .sort((a, b) => {
     const aTime = a.kind === 'activity' ? a.data.shared_at! : a.data.shared_at!
     const bTime = b.kind === 'activity' ? b.data.shared_at! : b.data.shared_at!
     return bTime.localeCompare(aTime)
   })

  const campers = (assignments ?? []).map((assignment) => ({
    assignment: assignment as MentorAssignment,
    profile: profileMap[assignment.camper_id] as Profile,
    conversationId: convMap[assignment.camper_id] ?? null,
    hasSharedActivity: pendingItems.some((i) => i.data.camper?.id === assignment.camper_id),
  }))

  // WHOOP recovery for all campers (RLS enforces share_recovery + assignment)
  const sevenDaysAgo = new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0]
  const { data: whoopRows } = await supabase
    .from('whoop_daily')
    .select('*')
    .in('user_id', camperIds)
    .gte('date', sevenDaysAgo)
    .order('date', { ascending: true })

  // Group recovery rows by camper_id
  const recoveryMap: Record<string, WhoopDaily[]> = {}
  for (const row of whoopRows ?? []) {
    if (!recoveryMap[row.user_id]) recoveryMap[row.user_id] = []
    recoveryMap[row.user_id].push(row as WhoopDaily)
  }

  // Upcoming calls
  const { data: rawCalls } = await supabase
    .from('calls')
    .select('*, counselor:counselor_id(id, full_name, avatar_url), camper:camper_id(id, full_name, avatar_url)')
    .eq('counselor_id', userId)
    .eq('status', 'scheduled')
    .gte('scheduled_at', new Date().toISOString())
    .order('scheduled_at', { ascending: true })
    .limit(5)

  return {
    campers,
    upcomingCalls: (rawCalls ?? []) as unknown as CallWithParticipants[],
    pendingItems,
    recoveryMap,
  }
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default async function DashboardPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  if (!profile) redirect('/login')

  const firstName = profile.full_name?.split(' ')[0] ?? null

  // ── Camper view ─────────────────────────────────────────────────────────────
  if (profile.role === 'camper') {
    const { mentor, assignment, mentorConversationId, pendingPrompt, upcomingCall, feedItems,
            whoopConnected, whoopToday, promptRace } =
      await getCamperData(user.id)

    return (
      <div>
        {promptRace && (
          <a
            href="/training"
            className="flex items-center gap-3 mb-5 bg-gold rounded-2xl px-4 py-3 group"
          >
            <span className="text-xl">🏁</span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-black">
                How did {promptRace.event_name} go?
              </p>
              <p className="text-xs text-black/60">Tap to log your result</p>
            </div>
            <span className="text-black/40 group-hover:text-black transition-colors">›</span>
          </a>
        )}

        <h1 className="text-2xl font-bold text-black mb-0.5">
          {firstName ? `Hey, ${firstName}` : 'Welcome back'}
        </h1>
        <p className="text-tan-500 text-sm mb-6">Your community is waiting.</p>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Left column — mentor-first */}
          <div className="lg:col-span-2 space-y-5">
            {mentor && assignment ? (
              <MentorCard
                mentor={mentor}
                conversationId={mentorConversationId}
                lastContactAt={assignment.last_contact_at}
                pendingPrompt={pendingPrompt}
                camperId={user.id}
              />
            ) : (
              <div className="border-2 border-dashed border-tan-200 rounded-2xl p-8 text-center">
                <p className="text-tan-400 text-sm">Your mentor assignment is coming soon.</p>
                <p className="text-tan-300 text-xs mt-1">An admin will pair you with a counselor.</p>
              </div>
            )}

            <RecoveryWidget today={whoopToday} isConnected={whoopConnected} />

            <ActivityFeed initialItems={feedItems} conversationId={mentorConversationId} />
          </div>

          {/* Right column */}
          <div className="space-y-5">
            <UpcomingCallCard
              call={upcomingCall}
              currentRole="camper"
              mentorConversationId={mentorConversationId}
            />

            {profile.team && (
              <TeamCard
                teamId={profile.team}
                teamName={`Team ${profile.team}`}
                unreadPostCount={0}
                latestPostPreview={null}
                latestPostAuthor={null}
              />
            )}
          </div>
        </div>
      </div>
    )
  }

  // ── Counselor / Admin view ──────────────────────────────────────────────────
  const { campers, upcomingCalls, pendingItems, recoveryMap } = await getCounselorData(user.id)

  return (
    <div>
      <h1 className="text-2xl font-bold text-black mb-0.5">
        {firstName ? `Hey, ${firstName}` : 'Welcome back'}
      </h1>
      <p className="text-tan-500 text-sm mb-6">
        {campers.length > 0
          ? `You have ${campers.length} assigned ${campers.length === 1 ? 'camper' : 'campers'} this year.`
          : 'No camper assignments yet.'}
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <MyCampersList campers={campers} counselorId={user.id} recoveryMap={recoveryMap} />
          {pendingItems.length > 0 && <PendingReactions items={pendingItems as any} />}
        </div>

        <div className="space-y-5">
          {upcomingCalls.length > 0 && (
            <UpcomingCallsWidget calls={upcomingCalls} currentRole={profile.role} />
          )}
        </div>
      </div>
    </div>
  )
}
