import type { WhoopDaily } from '@/types/database'

type Props = {
  today: WhoopDaily | null
  isConnected: boolean
}

// WHOOP's official thresholds
function recoveryMeta(score: number): { label: string; color: string; stroke: string; bg: string } {
  if (score >= 67) return { label: 'Green',  color: '#22c55e', stroke: '#22c55e', bg: 'bg-green-50' }
  if (score >= 34) return { label: 'Yellow', color: '#f59e0b', stroke: '#f59e0b', bg: 'bg-amber-50' }
  return               { label: 'Red',    color: '#ef4444', stroke: '#ef4444', bg: 'bg-red-50'   }
}

const RADIUS = 36
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

function RecoveryRing({ score, color }: { score: number; color: string }) {
  const filled = (score / 100) * CIRCUMFERENCE
  const gap    = CIRCUMFERENCE - filled

  return (
    <svg width="96" height="96" viewBox="0 0 96 96" className="flex-shrink-0">
      {/* Track */}
      <circle cx="48" cy="48" r={RADIUS} fill="none" stroke="#e5e7eb" strokeWidth="8" />
      {/* Fill — rotated so it starts at the top */}
      <circle
        cx="48" cy="48" r={RADIUS}
        fill="none"
        stroke={color}
        strokeWidth="8"
        strokeDasharray={`${filled} ${gap}`}
        strokeDashoffset={CIRCUMFERENCE / 4}
        strokeLinecap="round"
        className="transition-all duration-500"
      />
      {/* Score label */}
      <text
        x="48" y="52"
        textAnchor="middle"
        className="font-bold"
        style={{ fontSize: 22, fontWeight: 700, fill: color, fontFamily: 'system-ui' }}
      >
        {score}
      </text>
    </svg>
  )
}

export default function RecoveryWidget({ today, isConnected }: Props) {
  // No WHOOP connection — muted prompt
  if (!isConnected) {
    return (
      <div className="border border-tan-100 rounded-2xl p-4 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-tan-50 border border-tan-200 flex items-center justify-center flex-shrink-0">
          <span className="text-tan-400 font-black text-xs">W</span>
        </div>
        <div className="min-w-0">
          <p className="text-sm text-tan-600">Connect WHOOP to see your recovery</p>
          <a href="/settings" className="text-xs text-tan-400 underline hover:text-black transition-colors">
            Set up in Settings →
          </a>
        </div>
      </div>
    )
  }

  // Connected but no data yet (device not worn, or sync hasn't run)
  if (!today) {
    return (
      <div className="border border-tan-100 rounded-2xl p-4 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-tan-50 flex items-center justify-center flex-shrink-0">
          <span className="text-tan-400 font-black text-xs">W</span>
        </div>
        <div>
          <p className="text-sm font-medium text-black">No recovery data yet</p>
          <p className="text-xs text-tan-400">Wear your WHOOP overnight — data syncs by 6 AM.</p>
        </div>
      </div>
    )
  }

  const meta = recoveryMeta(today.recovery_score)

  return (
    <div className={`border border-tan-100 rounded-2xl p-4 ${meta.bg}`}>
      <p className="text-[10px] font-bold tracking-widest text-tan-500 uppercase mb-3">Recovery</p>

      <div className="flex items-center gap-4">
        <RecoveryRing score={today.recovery_score} color={meta.color} />

        <div className="flex-1 min-w-0 space-y-2">
          <Stat label="HRV" value={today.hrv_ms ? `${today.hrv_ms.toFixed(1)} ms` : '—'} />
          <Stat label="Resting HR" value={today.resting_hr ? `${today.resting_hr} bpm` : '—'} />
          <Stat label="Sleep" value={today.sleep_performance ? `${today.sleep_performance}%` : '—'} />
          {today.strain_score != null && (
            <Stat label="Strain" value={today.strain_score.toFixed(1)} />
          )}
        </div>
      </div>

      <p className="text-[10px] text-tan-400 mt-3 text-right">
        {new Date(today.date + 'T00:00:00').toLocaleDateString('en-US', {
          weekday: 'short', month: 'short', day: 'numeric',
        })}
      </p>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <span className="text-xs text-tan-500 flex-shrink-0">{label}</span>
      <span className="text-sm font-semibold text-black">{value}</span>
    </div>
  )
}
