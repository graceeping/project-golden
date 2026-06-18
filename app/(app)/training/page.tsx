import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'

function formatPace(distMi: number | null, durationSec: number | null): string {
  if (!distMi || !durationSec || distMi === 0) return '--'
  const secPerMile = durationSec / distMi
  const min = Math.floor(secPerMile / 60)
  const sec = Math.round(secPerMile % 60)
  return `${min}:${String(sec).padStart(2, '0')}/mi`
}

function formatDuration(sec: number): string {
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}

function getWeekStart(date: Date): Date {
  const d = new Date(date)
  d.setDate(d.getDate() - d.getDay())
  d.setHours(0, 0, 0, 0)
  return d
}

function toDateKey(d: Date): string {
  return d.toISOString().slice(0, 10)
}

const TYPE_ICON: Record<string, string> = {
  easy_run: '🏃', long_run: '🛣️', workout: '⚡', race: '🏁',
  cross_train: '🚴', rest: '😴',
}

export default async function TrainingPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [{ data: activities }, { data: races }, { data: prs }] = await Promise.all([
    supabase
      .from('activities')
      .select('*')
      .eq('user_id', user.id)
      .order('activity_date', { ascending: false }),
    supabase
      .from('races')
      .select('*')
      .eq('user_id', user.id)
      .order('race_date', { ascending: false })
      .limit(10),
    supabase
      .from('personal_records')
      .select('*')
      .eq('user_id', user.id)
      .order('event', { ascending: true }),
  ])

  const runs = (activities ?? []).filter(
    (a) => ['easy_run', 'long_run', 'workout', 'race'].includes(a.type)
  )

  // ── Weekly mileage (last 8 weeks) ──────────────────────────────────────────
  const today = new Date()
  const weeks: { label: string; miles: number; runs: number }[] = []
  for (let w = 7; w >= 0; w--) {
    const weekStart = getWeekStart(new Date(today.getTime() - w * 7 * 86400000))
    const weekEnd   = new Date(weekStart.getTime() + 7 * 86400000)
    const startKey  = toDateKey(weekStart)
    const endKey    = toDateKey(weekEnd)
    const weekRuns  = runs.filter((a) => a.activity_date >= startKey && a.activity_date < endKey)
    const miles     = weekRuns.reduce((sum, a) => sum + (a.distance_mi ?? 0), 0)
    const label     = w === 0 ? 'This wk' : w === 1 ? 'Last wk'
      : weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    weeks.push({ label, miles: Math.round(miles * 10) / 10, runs: weekRuns.length })
  }

  // ── This week stats ────────────────────────────────────────────────────────
  const thisWeekStart = getWeekStart(today)
  const thisWeekKey   = toDateKey(thisWeekStart)
  const nextWeekKey   = toDateKey(new Date(thisWeekStart.getTime() + 7 * 86400000))
  const thisWeekRuns  = runs.filter((a) => a.activity_date >= thisWeekKey && a.activity_date < nextWeekKey)
  const thisWeekMiles = thisWeekRuns.reduce((s, a) => s + (a.distance_mi ?? 0), 0)

  const lastWeekStart = new Date(thisWeekStart.getTime() - 7 * 86400000)
  const lastWeekKey   = toDateKey(lastWeekStart)
  const lastWeekRuns  = runs.filter((a) => a.activity_date >= lastWeekKey && a.activity_date < thisWeekKey)
  const lastWeekMiles = lastWeekRuns.reduce((s, a) => s + (a.distance_mi ?? 0), 0)

  // ── 30-day stats ───────────────────────────────────────────────────────────
  const thirtyDaysAgo = toDateKey(new Date(Date.now() - 30 * 86400000))
  const last30Runs    = runs.filter((a) => a.activity_date >= thirtyDaysAgo)
  const last30Miles   = last30Runs.reduce((s, a) => s + (a.distance_mi ?? 0), 0)
  const hrRuns        = last30Runs.filter((a) => a.avg_heart_rate)
  const avgHR         = hrRuns.length
    ? Math.round(hrRuns.reduce((s, a) => s + a.avg_heart_rate!, 0) / hrRuns.length)
    : null
  const paceRuns      = last30Runs.filter((a) => a.distance_mi && a.duration_sec)
  const avgPace       = paceRuns.length
    ? formatPace(
        paceRuns.reduce((s, a) => s + a.distance_mi!, 0),
        paceRuns.reduce((s, a) => s + a.duration_sec!, 0),
      )
    : null

  const maxWeeklyMiles = Math.max(...weeks.map((w) => w.miles), 1)

  return (
    <div>
      <h1 className="text-2xl font-bold text-black mb-1">Training</h1>
      <p className="text-tan-500 text-sm mb-6">Your running log and performance overview.</p>

      {/* ── Stats row ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <StatCard
          label="This week"
          value={`${Math.round(thisWeekMiles * 10) / 10} mi`}
          sub={lastWeekMiles > 0
            ? `${lastWeekMiles > thisWeekMiles ? '↓' : '↑'} vs ${Math.round(lastWeekMiles * 10) / 10} mi last week`
            : `${thisWeekRuns.length} run${thisWeekRuns.length !== 1 ? 's' : ''}`}
        />
        <StatCard
          label="Last 30 days"
          value={`${Math.round(last30Miles * 10) / 10} mi`}
          sub={`${last30Runs.length} runs`}
        />
        <StatCard
          label="Avg heart rate"
          value={avgHR ? `${avgHR} bpm` : '--'}
          sub={avgHR ? 'last 30 days' : 'no HR data yet'}
        />
        <StatCard
          label="Avg pace"
          value={avgPace ?? '--'}
          sub={paceRuns.length ? 'last 30 days' : 'no pace data yet'}
        />
      </div>

      {/* ── Weekly mileage chart ── */}
      <div className="border border-tan-200 rounded-2xl p-5 mb-6">
        <p className="text-[10px] font-bold tracking-widest text-tan-500 uppercase mb-4">Weekly mileage</p>
        <div className="flex items-end gap-1.5 h-28">
          {weeks.map((w, i) => {
            const pct = maxWeeklyMiles > 0 ? (w.miles / maxWeeklyMiles) * 100 : 0
            const isThisWeek = i === 7
            return (
              <div key={i} className="flex-1 flex flex-col items-center gap-1 group">
                <span className="text-[9px] text-tan-400 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                  {w.miles > 0 ? `${w.miles}` : ''}
                </span>
                <div className="w-full flex items-end" style={{ height: '80px' }}>
                  <div
                    className={`w-full rounded-t-md transition-all ${isThisWeek ? 'bg-gold' : 'bg-tan-200'}`}
                    style={{ height: `${Math.max(pct, w.miles > 0 ? 4 : 0)}%` }}
                  />
                </div>
                <span className={`text-[9px] leading-none text-center ${isThisWeek ? 'font-bold text-black' : 'text-tan-400'}`}>
                  {w.label}
                </span>
              </div>
            )
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* ── Recent runs ── */}
        <div className="lg:col-span-2">
          <div className="border border-tan-200 rounded-2xl p-5">
            <p className="text-[10px] font-bold tracking-widest text-tan-500 uppercase mb-4">
              Recent runs
            </p>
            {runs.length === 0 ? (
              <p className="text-tan-400 text-sm text-center py-6">
                No activities yet. Connect Strava or log a run manually.
              </p>
            ) : (
              <div className="divide-y divide-tan-100">
                {runs.slice(0, 20).map((a) => (
                  <div key={a.id} className="py-3 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-tan-50 border border-tan-100 flex items-center justify-center flex-shrink-0 text-base">
                      {TYPE_ICON[a.type] ?? '🏃'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-black truncate">
                        {a.title ?? a.type.replace(/_/g, ' ')}
                      </p>
                      <p className="text-xs text-tan-500">
                        {new Date(a.activity_date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                        {a.distance_mi ? ` · ${a.distance_mi} mi` : ''}
                        {a.duration_sec ? ` · ${formatDuration(a.duration_sec)}` : ''}
                        {a.distance_mi && a.duration_sec ? ` · ${formatPace(a.distance_mi, a.duration_sec)}` : ''}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-0.5 flex-shrink-0">
                      {a.avg_heart_rate && (
                        <span className="text-xs text-tan-500">{a.avg_heart_rate} bpm</span>
                      )}
                      {a.source === 'strava' && (
                        <span className="text-[10px] text-orange-500 font-semibold">Strava</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-5">
          {/* ── PRs ── */}
          <div className="border border-tan-200 rounded-2xl p-5">
            <p className="text-[10px] font-bold tracking-widest text-tan-500 uppercase mb-4">
              Personal records
            </p>
            {!prs?.length ? (
              <p className="text-tan-400 text-sm text-center py-4">No PRs logged yet.</p>
            ) : (
              <div className="divide-y divide-tan-100">
                {prs.map((pr) => (
                  <div key={pr.id} className="py-2.5 flex items-center justify-between gap-2">
                    <span className="text-sm text-tan-600">{pr.event}</span>
                    <span className="text-sm font-bold text-black">{pr.time}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ── Race results ── */}
          {races && races.length > 0 && (
            <div className="border border-tan-200 rounded-2xl p-5">
              <p className="text-[10px] font-bold tracking-widest text-tan-500 uppercase mb-4">
                Race results
              </p>
              <div className="divide-y divide-tan-100">
                {races.map((r) => (
                  <div key={r.id} className="py-3 flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-black">{r.event}</p>
                      <p className="text-xs text-tan-500">
                        {new Date(r.race_date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                        {r.meet_name ? ` · ${r.meet_name}` : ''}
                      </p>
                    </div>
                    <span className="text-sm font-bold text-black flex-shrink-0">{r.finish_time}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function StatCard({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="border border-tan-200 rounded-2xl p-4">
      <p className="text-[10px] font-bold tracking-widest text-tan-500 uppercase mb-1">{label}</p>
      <p className="text-2xl font-bold text-black leading-none">{value}</p>
      <p className="text-xs text-tan-400 mt-1">{sub}</p>
    </div>
  )
}
