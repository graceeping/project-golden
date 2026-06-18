import Link from 'next/link'
import Avatar from '@/components/ui/Avatar'
import type { CallWithParticipants, UserRole } from '@/types/database'

type Props = {
  calls: CallWithParticipants[]
  currentRole: UserRole
}

function formatCall(scheduledAt: string, durationMinutes: number) {
  const d = new Date(scheduledAt)
  const date = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  return { date, time, duration: `${durationMinutes}m` }
}

export function UpcomingCallsWidget({ calls, currentRole }: Props) {
  if (calls.length === 0) return null

  return (
    <div className="border border-tan-200 rounded-xl p-5">
      <h2 className="font-semibold text-black mb-3 text-sm">Upcoming calls</h2>
      <div className="space-y-3">
        {calls.map((call) => {
          const { date, time, duration } = formatCall(call.scheduled_at, call.duration_minutes)
          const other = currentRole === 'counselor' ? call.camper : call.counselor
          return (
            <Link
              key={call.id}
              href={`/messages/${call.conversation_id}`}
              className="flex items-center gap-3 hover:opacity-80 transition-opacity"
            >
              <div className="w-10 h-10 rounded-xl bg-gold/20 flex items-center justify-center flex-shrink-0">
                <span className="text-lg">📅</span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-black truncate">
                  {other.full_name ?? 'Unknown'}
                </p>
                <p className="text-xs text-tan-500">
                  {date} · {time} · {duration}
                </p>
              </div>
              <Avatar src={other.avatar_url} name={other.full_name} size="sm" />
            </Link>
          )
        })}
      </div>
    </div>
  )
}
