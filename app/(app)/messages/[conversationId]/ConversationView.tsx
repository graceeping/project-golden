'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import MessageBubble from '@/components/messages/MessageBubble'
import MessageInput from '@/components/messages/MessageInput'
import ScheduleCallModal from '@/components/messages/ScheduleCallModal'
import Avatar from '@/components/ui/Avatar'
import type { MessageWithSender, Activity, Profile, CallWithParticipants } from '@/types/database'

type HydratedMessage = MessageWithSender & {
  activity?: Activity | null
  reactions?: { emoji: string; userId: string }[]
}

type Props = {
  conversationId: string
  currentUser: Pick<Profile, 'id' | 'role'>
  otherParticipant: Profile
  initialMessages: HydratedMessage[]
  upcomingCall: CallWithParticipants | null
  counselorProfile: Profile | null
  camperProfile: Profile | null
}

export default function ConversationView({
  conversationId,
  currentUser,
  otherParticipant,
  initialMessages,
  upcomingCall: initialCall,
  counselorProfile,
  camperProfile,
}: Props) {
  const [messages, setMessages] = useState<HydratedMessage[]>(initialMessages)
  const inputFocusRef = useRef<(() => void) | null>(null)
  const [upcomingCall, setUpcomingCall] = useState(initialCall)
  const [showSchedule, setShowSchedule] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const supabase = createClient()

  const isCounselorCamperThread = !!(counselorProfile && camperProfile)
  const isCrossTeam = otherParticipant.role === 'camper'
    && currentUser.role === 'counselor'
    && counselorProfile?.team !== camperProfile?.team
    && camperProfile !== null

  // Scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Mark incoming messages as read
  const markRead = useCallback(async () => {
    const unread = messages.filter(
      (m) => m.sender_id !== currentUser.id && !m.read_at
    )
    if (!unread.length) return
    await supabase
      .from('messages')
      .update({ read_at: new Date().toISOString() })
      .in('id', unread.map((m) => m.id))
  }, [messages, currentUser.id, supabase])

  useEffect(() => { markRead() }, [markRead])

  // Realtime: subscribe to new messages in this conversation
  useEffect(() => {
    const channel = supabase
      .channel(`conv:${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        async (payload) => {
          const newMsg = payload.new as MessageWithSender & { sender_id: string }
          // Fetch sender profile to hydrate the message
          const { data: sender } = await supabase
            .from('profiles')
            .select('id, full_name, avatar_url, role')
            .eq('id', newMsg.sender_id)
            .single()
          const hydrated: MessageWithSender = { ...newMsg, sender: sender! }
          setMessages((prev) => {
            if (prev.find((m) => m.id === hydrated.id)) return prev
            return [...prev, hydrated]
          })
          // Mark read immediately if it's from the other person and we're viewing
          if (newMsg.sender_id !== currentUser.id) {
            await supabase
              .from('messages')
              .update({ read_at: new Date().toISOString() })
              .eq('id', newMsg.id)
          }
        }
      )
      // Also watch for read_at updates (so sender sees double-check)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const updated = payload.new as MessageWithSender
          setMessages((prev) =>
            prev.map((m) => (m.id === updated.id ? { ...m, read_at: updated.read_at } : m))
          )
        }
      )
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [conversationId, currentUser.id, supabase])

  async function sendMessage(content: string) {
    await supabase.from('messages').insert({
      conversation_id: conversationId,
      sender_id: currentUser.id,
      content,
      is_system: false,
    })
  }

  function handleScheduled() {
    setShowSchedule(false)
    // Reload upcoming call from DB
    supabase
      .from('calls')
      .select('*, counselor:counselor_id(id, full_name, avatar_url), camper:camper_id(id, full_name, avatar_url)')
      .eq('conversation_id', conversationId)
      .eq('status', 'scheduled')
      .order('scheduled_at')
      .limit(1)
      .single()
      .then(({ data }) => { if (data) setUpcomingCall(data as unknown as CallWithParticipants) })
  }

  async function cancelCall(callId: string) {
    await supabase
      .from('calls')
      .update({ status: 'cancelled', cancelled_by: currentUser.id })
      .eq('id', callId)

    await supabase.from('messages').insert({
      conversation_id: conversationId,
      sender_id: currentUser.id,
      content: '❌ Call cancelled.',
      is_system: true,
    })

    setUpcomingCall(null)
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex-shrink-0 border-b border-tan-100 px-4 py-3 flex items-center gap-3 bg-white">
        <Avatar src={otherParticipant.avatar_url} name={otherParticipant.full_name} size="md" />
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-black text-sm truncate">
            {otherParticipant.full_name ?? otherParticipant.email}
          </p>
          <p className="text-xs text-tan-500 capitalize">{otherParticipant.role}</p>
        </div>
        {isCrossTeam && (
          <span className="text-[10px] bg-tan-100 text-tan-600 px-2 py-0.5 rounded-full border border-tan-200">
            Cross-team
          </span>
        )}
      </div>

      {/* Schedule a Call banner (counselor<>camper threads only) */}
      {isCounselorCamperThread && (
        <div className="flex-shrink-0 bg-gold/10 border-b border-gold/30 px-4 py-2.5 flex items-center justify-between gap-3">
          {upcomingCall ? (
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <span className="text-sm">📅</span>
              <p className="text-xs text-black font-medium truncate">
                Call on{' '}
                {new Date(upcomingCall.scheduled_at).toLocaleDateString('en-US', {
                  weekday: 'short', month: 'short', day: 'numeric'
                })}{' '}
                at{' '}
                {new Date(upcomingCall.scheduled_at).toLocaleTimeString([], {
                  hour: 'numeric', minute: '2-digit'
                })}
              </p>
            </div>
          ) : (
            <p className="text-xs text-tan-600">No upcoming call scheduled</p>
          )}
          <div className="flex items-center gap-2 flex-shrink-0">
            {upcomingCall && (currentUser.role === 'counselor' || currentUser.role === 'admin') && (
              <button
                onClick={() => setShowSchedule(true)}
                className="text-xs text-tan-600 hover:text-black underline"
              >
                Reschedule
              </button>
            )}
            {upcomingCall && (
              <button
                onClick={() => cancelCall(upcomingCall.id)}
                className="text-xs text-red-500 hover:text-red-700 underline"
              >
                Cancel
              </button>
            )}
            {!upcomingCall && (currentUser.role === 'counselor' || currentUser.role === 'admin') && (
              <button
                onClick={() => setShowSchedule(true)}
                className="text-xs font-semibold bg-gold text-black px-3 py-1 rounded-lg hover:bg-gold-500 transition-colors"
              >
                Schedule a call
              </button>
            )}
            {!upcomingCall && currentUser.role === 'camper' && (
              <span className="text-xs text-tan-400">Ask your counselor to schedule</span>
            )}
          </div>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-0.5">
        {messages.length === 0 && (
          <div className="flex items-center justify-center h-full">
            <p className="text-tan-400 text-sm">No messages yet. Say hi!</p>
          </div>
        )}
        {messages.map((msg, i) => {
          const prev = messages[i - 1]
          const showAvatar = !prev || prev.sender_id !== msg.sender_id
          return (
            <MessageBubble
              key={msg.id}
              message={msg}
              isOwn={msg.sender_id === currentUser.id}
              showAvatar={showAvatar}
              currentUserId={currentUser.id}
              currentUserRole={currentUser.role}
              onReplyFocus={inputFocusRef.current ?? undefined}
            />
          )
        })}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="flex-shrink-0">
        <MessageInput onSend={sendMessage} />
      </div>

      {/* Schedule modal */}
      {showSchedule && counselorProfile && camperProfile && (
        <ScheduleCallModal
          conversationId={conversationId}
          counselor={counselorProfile}
          camperId={camperProfile.id}
          currentUserId={currentUser.id}
          onScheduled={handleScheduled}
          onClose={() => setShowSchedule(false)}
        />
      )}
    </div>
  )
}
