'use client'

type Props = { current: number; total: number; label: string }

export default function ProgressBar({ current, total, label }: Props) {
  const pct = Math.round((current / total) * 100)
  return (
    <div className="mb-8">
      <div className="flex justify-between items-center mb-2">
        <span className="text-xs font-medium text-tan-600">
          Step {current} of {total}
        </span>
        <span className="text-xs font-medium text-tan-600">{label}</span>
      </div>
      <div className="h-1.5 bg-tan-100 rounded-full overflow-hidden">
        <div
          className="h-full bg-gold rounded-full transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}
