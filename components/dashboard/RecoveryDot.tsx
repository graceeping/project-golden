'use client'

import { useState } from 'react'
import RecoverySparks from './RecoverySparks'
import type { WhoopDaily } from '@/types/database'

type Props = {
  today: WhoopDaily | null
  history: WhoopDaily[]   // last 7 days, sorted oldest → newest
  camperName: string | null
}

function dotColor(score: number): string {
  if (score >= 67) return 'bg-green-500 border-green-600'
  if (score >= 34) return 'bg-amber-400 border-amber-500'
  return 'bg-red-500 border-red-600'
}

function scoreLabel(score: number): string {
  if (score >= 67) return 'Green'
  if (score >= 34) return 'Yellow'
  return 'Red'
}

function ringStroke(score: number): string {
  if (score >= 67) return '#22c55e'
  if (score >= 34) return '#f59e0b'
  return '#ef4444'
}

const RADIUS = 24
const CIRC   = 2 * Math.PI * RADIUS

export default function RecoveryDot({ today, history, camperName }: Props) {
  const [open, setOpen] = useState(false)

  if (!today) return null

  const score  = today.recovery_score
  const color  = dotColor(score)
  const stroke = ringStroke(score)
  const filled = (score / 100) * CIRC

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        title={`Recovery: ${score} (${scoreLabel(score)})`}
        className={`w-3.5 h-3.5 rounded-full border flex-shrink-0 cursor-pointer hover:scale-125 transition-transform ${color}`}
        aria-expanded={open}
      />

      {open && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-30"
            onClick={() => setOpen(false)}
            aria-hidden
          />

          {/* Panel — opens below/above the dot */}
          <div className="absolute right-0 top-5 z-40 w-52 bg-white border border-tan-200 rounded-2xl shadow-xl p-4">
            <div className="flex items-center gap-3 mb-3">
              {/* Mini recovery ring */}
              <svg width="56" height="56" viewBox="0 0 56 56" className="flex-shrink-0">
                <circle cx="28" cy="28" r={RADIUS} fill="none" stroke="#e5e7eb" strokeWidth="6" />
                <circle
                  cx="28" cy="28" r={RADIUS}
                  fill="none" stroke={stroke} strokeWidth="6"
                  strokeDasharray={`${filled} ${CIRC - filled}`}
                  strokeDashoffset={CIRC / 4}
                  strokeLinecap="round"
                />
                <text
                  x="28" y="33"
                  textAnchor="middle"
                  style={{ fontSize: 14, fontWeight: 700, fill: stroke, fontFamily: 'system-ui' }}
                >
                  {score}
                </text>
              </svg>

              <div className="min-w-0">
                <p className="text-xs font-semibold text-black truncate">
                  {camperName?.split(' ')[0] ?? 'Camper'}
                </p>
                <p className="text-[10px] text-tan-500">
                  {new Date(today.date + 'T00:00:00').toLocaleDateString('en-US', {
                    weekday: 'short', month: 'short', day: 'numeric',
                  })}
                </p>
                <span className={`inline-block mt-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
                  score >= 67 ? 'bg-green-50 text-green-700'
                  : score >= 34 ? 'bg-amber-50 text-amber-700'
                  : 'bg-red-50 text-red-700'
                }`}>
                  {scoreLabel(score)}
                </span>
              </div>
            </div>

            {/* Stats */}
            <div className="space-y-1.5 mb-3 pb-3 border-b border-tan-100">
              {today.hrv_ms != null && (
                <MiniStat label="HRV" value={`${today.hrv_ms.toFixed(1)} ms`} />
              )}
              {today.resting_hr != null && (
                <MiniStat label="Resting HR" value={`${today.resting_hr} bpm`} />
              )}
              {today.sleep_performance != null && (
                <MiniStat label="Sleep" value={`${today.sleep_performance}%`} />
              )}
            </div>

            {/* Sparkline */}
            {history.length > 1 && (
              <div>
                <p className="text-[10px] text-tan-400 mb-1.5">Last 7 days</p>
                <RecoverySparks data={history} width={176} height={32} />
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between items-baseline">
      <span className="text-[10px] text-tan-500">{label}</span>
      <span className="text-xs font-semibold text-black">{value}</span>
    </div>
  )
}
