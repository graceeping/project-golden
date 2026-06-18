import type { CallWithParticipants, UserRole } from '@/types/database'

type Props = {
  call: CallWithParticipants | null
  currentRole: UserRole
  mentorConversationId?: string | null
}

export default function UpcomingCallCard({ call, currentRole, mentorConversationId }: Props) {
  const other = call
    ? (currentRole === 'camper' ? call.counselor : call.camper)
    : null

  return (
    <div className="border border-tan-200 rounded-2xl p-5 flex flex-col gap-3">
      <p className="text-[10px] font-bold tracking-widest text-tan-500 uppercase">Next Call</p>

      {call ? (
        <>
          <div>
            <p className="font-bold text-black text-lg">
              {new Date(call.scheduled_at).toLocaleDateString('en-US', {
                weekday: 'long', month: 'short', day: 'numeric',
              })}
            </p>
            <p className="text-tan-500 text-sm">
              {new Date(call.scheduled_at).toLocaleTimeString('en-US', {
                hour: 'numeric', minute: '2-digit',
              })}
              {' · '}
              {call.duration_minutes}m
              {other?.full_name ? ` · with ${other.full_name.split(' ')[0]}` : ''}
            </p>
          </div>

          <div className="flex gap-2">
            <a
              href={`/api/calls/${call.id}/ics`}
              className="flex-1 text-center py-2 bg-gold text-black font-semibold text-sm rounded-xl hover:bg-gold-500 transition-colors"
            >
              + Add to calendar
            </a>
            {mentorConversationId && (
              <a
                href={`/messages/${mentorConversationId}`}
                className="flex-1 text-center py-2 bg-white border border-tan-300 text-black font-semibold text-sm rounded-xl hover:border-black transition-colors"
              >
                View in DM
              </a>
            )}
          </div>
        </>
      ) : (
        <>
          <p className="text-tan-400 text-sm">No call scheduled yet.</p>
          {mentorConversationId && (
            <a
              href={`/messages/${mentorConversationId}`}
              className="text-center py-2 bg-white border border-tan-300 text-black font-semibold text-sm rounded-xl hover:border-black transition-colors"
            >
              Book one →
            </a>
          )}
        </>
      )}
    </div>
  )
}
