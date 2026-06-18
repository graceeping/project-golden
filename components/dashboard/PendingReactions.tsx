import type { Activity, Race, Profile } from '@/types/database'

type PendingItem =
  | { kind: 'activity'; data: Activity & { camper: Pick<Profile, 'id' | 'full_name' | 'avatar_url'>; conversationId: string } }
  | { kind: 'race';     data: Race     & { camper: Pick<Profile, 'id' | 'full_name' | 'avatar_url'>; conversationId: string } }

type Props = { items: PendingItem[] }

function formatDuration(sec: number | null): string {
  if (!sec) return ''
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return ` · ${m}:${s.toString().padStart(2, '0')}`
}

function formatDistance(mi: number | null): string {
  if (!mi) return ''
  return ` · ${mi} mi`
}

export default function PendingReactions({ items }: Props) {
  if (items.length === 0) return null

  return (
    <div className="border border-tan-200 rounded-2xl p-5">
      <p className="text-[10px] font-bold tracking-widest text-tan-500 uppercase mb-4">
        Waiting for you ({items.length})
      </p>

      <div className="divide-y divide-tan-100">
        {items.map((item) => {
          const camper = item.data.camper
          const href = `/messages/${item.data.conversationId}`

          return (
            <div key={item.data.id} className="py-3 flex items-center gap-3">
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 text-sm ${
                item.kind === 'race' ? 'bg-blue-50' : 'bg-purple-50'
              }`}>
                {item.kind === 'race' ? '🏁' : '🏃'}
              </div>

              <div className="flex-1 min-w-0">
                <p className="text-sm text-black">
                  <span className="font-semibold">{camper.full_name?.split(' ')[0]}</span>{' '}
                  {item.kind === 'race'
                    ? <span className="text-tan-600">ran a <span className="font-medium text-black">{item.data.event}</span> — <span className="font-mono font-medium">{item.data.finish_time}</span></span>
                    : <span className="text-tan-600">logged a {item.data.title ?? item.data.type.replace('_', ' ')}{formatDistance(item.data.distance_mi)}{formatDuration(item.data.duration_sec)}</span>
                  }
                </p>
                <p className="text-xs text-tan-400 mt-0.5">
                  {new Date(item.kind === 'race' ? item.data.race_date : item.data.activity_date)
                    .toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </p>
              </div>

              <a
                href={href}
                className="flex-shrink-0 px-3 py-1.5 bg-gold text-black font-semibold text-xs rounded-lg hover:bg-gold-500 transition-colors"
              >
                React
              </a>
            </div>
          )
        })}
      </div>
    </div>
  )
}
