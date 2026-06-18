// 7-day recovery sparkline — server-renderable SVG
import type { WhoopDaily } from '@/types/database'

type Props = {
  data: WhoopDaily[]  // up to 7 rows, sorted oldest → newest
  width?: number
  height?: number
}

function scoreColor(score: number): string {
  if (score >= 67) return '#22c55e'   // green
  if (score >= 34) return '#f59e0b'   // amber
  return '#ef4444'                    // red
}

export default function RecoverySparks({ data, width = 80, height = 28 }: Props) {
  if (!data.length) return null

  // Pad to 7 slots (nulls on the left if fewer days)
  const padded = Array.from({ length: 7 }, (_, i) => data[i - (7 - data.length)] ?? null)

  const padding = 3
  const w = width - padding * 2
  const h = height - padding * 2
  const step = w / 6  // 6 gaps between 7 points

  const points = padded.map((d, i) => ({
    x: padding + i * step,
    y: d ? padding + h - (d.recovery_score / 100) * h : null,
    score: d?.recovery_score ?? null,
  }))

  // Draw line segments connecting non-null consecutive points
  const segments: { x1: number; y1: number; x2: number; y2: number; color: string }[] = []
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]
    const b = points[i + 1]
    if (a.y !== null && b.y !== null && a.score !== null) {
      segments.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, color: scoreColor(a.score) })
    }
  }

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible">
      {/* Segments */}
      {segments.map((s, i) => (
        <line
          key={i}
          x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2}
          stroke={s.color} strokeWidth={1.5} strokeLinecap="round"
        />
      ))}
      {/* Dots */}
      {points.map((p, i) =>
        p.y !== null && p.score !== null ? (
          <circle key={i} cx={p.x} cy={p.y} r={2.5} fill={scoreColor(p.score)} />
        ) : null
      )}
    </svg>
  )
}
