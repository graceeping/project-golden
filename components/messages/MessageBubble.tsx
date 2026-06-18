import Avatar from '@/components/ui/Avatar'
import ActivityCard from './ActivityCard'
import type { MessageWithSender, Activity } from '@/types/database'

type Props = {
  message: MessageWithSender & { activity?: Activity | null; reactions?: { emoji: string; userId: string }[] }
  isOwn: boolean
  showAvatar: boolean
  currentUserId: string
  currentUserRole: 'camper' | 'counselor' | 'admin'
  onReplyFocus?: () => void
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

function ReadReceipt({ readAt }: { readAt: string | null }) {
  if (readAt) return <span className="text-[10px] text-gold" title={`Read ${formatTime(readAt)}`}>✓✓</span>
  return <span className="text-[10px] text-tan-300">✓</span>
}

export default function MessageBubble({
  message,
  isOwn,
  showAvatar,
  currentUserId,
  currentUserRole,
  onReplyFocus,
}: Props) {
  // System message with attached activity → render card
  if (message.is_system && message.activity) {
    return (
      <div className={`flex items-end gap-2 mb-2 ${isOwn ? 'flex-row-reverse' : 'flex-row'}`}>
        {!isOwn && (
          <div className="w-7 flex-shrink-0">
            {showAvatar && (
              <Avatar src={message.sender.avatar_url} name={message.sender.full_name} size="sm" />
            )}
          </div>
        )}
        <ActivityCard
          activity={message.activity}
          currentUserId={currentUserId}
          currentUserRole={currentUserRole}
          existingReactions={message.reactions ?? []}
          onReplyFocus={onReplyFocus}
        />
      </div>
    )
  }

  // Plain system message (call scheduled, call cancelled, etc.)
  if (message.is_system) {
    return (
      <div className="flex justify-center my-3">
        <span className="text-xs text-tan-500 bg-tan-50 px-3 py-1.5 rounded-full border border-tan-200">
          {message.content}
        </span>
      </div>
    )
  }

  // Regular chat bubble
  return (
    <div className={`flex items-end gap-2 mb-1 ${isOwn ? 'flex-row-reverse' : 'flex-row'}`}>
      {!isOwn && (
        <div className="w-7 flex-shrink-0">
          {showAvatar && (
            <Avatar src={message.sender.avatar_url} name={message.sender.full_name} size="sm" />
          )}
        </div>
      )}

      <div className={`max-w-[72%] flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}>
        <div className={`px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed ${
          isOwn ? 'bg-black text-white rounded-br-sm' : 'bg-tan-100 text-black rounded-bl-sm'
        }`}>
          {message.content}
        </div>
        <div className={`flex items-center gap-1 mt-0.5 px-1 ${isOwn ? 'flex-row-reverse' : 'flex-row'}`}>
          <span className="text-[10px] text-tan-400">{formatTime(message.created_at)}</span>
          {isOwn && <ReadReceipt readAt={message.read_at} />}
        </div>
      </div>
    </div>
  )
}
