import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import Link from 'next/link'
import Avatar from '@/components/ui/Avatar'
import NewConversationButton from '@/components/messages/NewConversationButton'
import type { ConversationWithParticipant, Profile } from '@/types/database'

async function getConversations(userId: string): Promise<ConversationWithParticipant[]> {
  const supabase = createClient()

  const { data: convs } = await supabase
    .from('conversations')
    .select('*')
    .or(`participant_one_id.eq.${userId},participant_two_id.eq.${userId}`)
    .order('created_at', { ascending: false })

  if (!convs?.length) return []

  const otherIds = convs.map((c) =>
    c.participant_one_id === userId ? c.participant_two_id : c.participant_one_id
  )

  const { data: profiles } = await supabase
    .from('profiles')
    .select('*')
    .in('id', otherIds)

  const profileMap = Object.fromEntries((profiles ?? []).map((p) => [p.id, p]))

  // For each conversation: last message + unread count
  const enriched = await Promise.all(
    convs.map(async (c) => {
      const otherId = c.participant_one_id === userId ? c.participant_two_id : c.participant_one_id

      const [{ data: lastMsgs }, { count: unread }] = await Promise.all([
        supabase
          .from('messages')
          .select('*')
          .eq('conversation_id', c.id)
          .order('created_at', { ascending: false })
          .limit(1),
        supabase
          .from('messages')
          .select('id', { count: 'exact', head: true })
          .eq('conversation_id', c.id)
          .neq('sender_id', userId)
          .is('read_at', null),
      ])

      return {
        ...c,
        other_participant: profileMap[otherId] as Profile,
        last_message: lastMsgs?.[0] ?? null,
        unread_count: unread ?? 0,
      } as ConversationWithParticipant
    })
  )

  // Sort by most recent message, fall back to conversation created_at
  return enriched.sort((a, b) => {
    const aTime = a.last_message?.created_at ?? a.created_at
    const bTime = b.last_message?.created_at ?? b.created_at
    return bTime.localeCompare(aTime)
  })
}

export default async function MessagesLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, full_name, avatar_url')
    .eq('id', user.id)
    .single()

  const conversations = await getConversations(user.id)

  // Counselors/admins can start new DMs — fetch campers list
  let campers: Profile[] = []
  if (profile?.role === 'counselor' || profile?.role === 'admin') {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('role', 'camper')
      .eq('onboarding_complete', true)
      .order('full_name')
    campers = (data ?? []) as Profile[]
  }

  const totalUnread = conversations.reduce((sum, c) => sum + c.unread_count, 0)

  return (
    <div className="flex h-[calc(100vh-3.5rem)] -mt-8 -mx-4 sm:-mx-6 lg:-mx-8">
      {/* Sidebar */}
      <div className="w-full md:w-72 lg:w-80 flex-shrink-0 border-r border-tan-100 flex flex-col bg-white">
        <div className="flex items-center justify-between px-4 py-3 border-b border-tan-100">
          <div className="flex items-center gap-2">
            <h1 className="font-semibold text-black">Messages</h1>
            {totalUnread > 0 && (
              <span className="bg-gold text-black text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                {totalUnread}
              </span>
            )}
          </div>
          {(profile?.role === 'counselor' || profile?.role === 'admin') && (
            <NewConversationButton campers={campers} />
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          {conversations.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center p-6">
              <p className="text-tan-400 text-sm">No conversations yet</p>
              {(profile?.role === 'camper') && (
                <p className="text-tan-400 text-xs mt-1">Your counselor will message you here</p>
              )}
            </div>
          ) : (
            conversations.map((conv) => (
              <ConversationListItemServer key={conv.id} conv={conv} />
            ))
          )}
        </div>
      </div>

      {/* Conversation pane */}
      <div className="flex-1 hidden md:flex flex-col min-w-0">
        {children}
      </div>
    </div>
  )
}

// Inline server-side list item (avoids a client component just for navigation)
function ConversationListItemServer({ conv }: { conv: ConversationWithParticipant }) {
  const p = conv.other_participant
  const last = conv.last_message
  const hasUnread = conv.unread_count > 0

  function formatTime(iso: string) {
    const d = new Date(iso)
    const now = new Date()
    const diffDays = Math.floor((now.getTime() - d.getTime()) / 86400000)
    if (diffDays === 0) return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    if (diffDays === 1) return 'Yesterday'
    if (diffDays < 7) return d.toLocaleDateString([], { weekday: 'short' })
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' })
  }

  return (
    <Link
      href={`/messages/${conv.id}`}
      className="flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-tan-50 transition-colors"
    >
      <div className="relative">
        <Avatar src={p?.avatar_url} name={p?.full_name} size="md" />
        {hasUnread && (
          <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-black text-white text-[10px] font-bold rounded-full flex items-center justify-center">
            {conv.unread_count > 9 ? '9+' : conv.unread_count}
          </span>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex justify-between items-baseline gap-1">
          <span className={`text-sm truncate ${hasUnread ? 'font-semibold' : 'font-medium'} text-black`}>
            {p?.full_name ?? p?.email ?? 'Unknown'}
          </span>
          {last && (
            <span className="text-[11px] text-tan-400 flex-shrink-0">{formatTime(last.created_at)}</span>
          )}
        </div>
        <p className={`text-xs truncate mt-0.5 ${hasUnread ? 'text-black font-medium' : 'text-tan-500'}`}>
          {last ? last.content : 'No messages yet'}
        </p>
      </div>
    </Link>
  )
}
