// RFC 5545 iCal generator — runs client-side, no npm dependency needed.

export type ICSEvent = {
  uid: string
  summary: string
  description?: string
  location?: string
  dtstart: Date
  dtend?: Date
  allDay?: boolean
}

function pad(n: number) { return String(n).padStart(2, '0') }

function fmtDate(d: Date): string {
  // UTC format: 20260711T080000Z
  return (
    d.getUTCFullYear() +
    pad(d.getUTCMonth() + 1) +
    pad(d.getUTCDate()) +
    'T' +
    pad(d.getUTCHours()) +
    pad(d.getUTCMinutes()) +
    pad(d.getUTCSeconds()) +
    'Z'
  )
}

function fmtAllDay(d: Date): string {
  // Local date format for all-day events: YYYYMMDD
  return (
    d.getFullYear() +
    pad(d.getMonth() + 1) +
    pad(d.getDate())
  )
}

// iCal lines must be wrapped at 75 octets
function foldLine(line: string): string {
  if (line.length <= 75) return line
  const chars = [...line]
  let out = chars.slice(0, 75).join('')
  let i = 75
  while (i < chars.length) {
    out += '\r\n ' + chars.slice(i, i + 74).join('')
    i += 74
  }
  return out
}

function escape(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')
}

export function generateICS(events: ICSEvent[], calName = 'Project Gold(en)'): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Project Golden//EN',
    `X-WR-CALNAME:${escape(calName)}`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ]

  for (const e of events) {
    const dtend = e.dtend ?? new Date(e.dtstart.getTime() + 60 * 60 * 1000)

    lines.push('BEGIN:VEVENT')
    lines.push(`UID:${e.uid}@projectgoldrunning.com`)
    lines.push(`SUMMARY:${escape(e.summary)}`)
    if (e.description) lines.push(`DESCRIPTION:${escape(e.description)}`)
    if (e.location)    lines.push(`LOCATION:${escape(e.location)}`)

    if (e.allDay) {
      // All-day events: DTEND is the day after (exclusive)
      const nextDay = new Date(dtend)
      nextDay.setDate(nextDay.getDate() + 1)
      lines.push(`DTSTART;VALUE=DATE:${fmtAllDay(e.dtstart)}`)
      lines.push(`DTEND;VALUE=DATE:${fmtAllDay(nextDay)}`)
    } else {
      lines.push(`DTSTART:${fmtDate(e.dtstart)}`)
      lines.push(`DTEND:${fmtDate(dtend)}`)
    }

    lines.push('END:VEVENT')
  }

  lines.push('END:VCALENDAR')
  return lines.map(foldLine).join('\r\n')
}

export function downloadICS(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' })
  const url  = URL.createObjectURL(blob)
  const a    = document.createElement('a')
  a.href     = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

// ── Helpers to convert app types → ICSEvent ──────────────────────────────────

export function sharedEventToICS(e: {
  id: string; title: string; description: string | null
  starts_at: string; ends_at: string | null; location: string | null
}): ICSEvent {
  const start = new Date(e.starts_at)
  const end   = e.ends_at ? new Date(e.ends_at) : undefined
  const allDay =
    start.getUTCHours() === 0 &&
    start.getUTCMinutes() === 0 &&
    start.getUTCSeconds() === 0

  return {
    uid:         `shared-${e.id}`,
    summary:     e.title,
    description: e.description ?? undefined,
    location:    e.location ?? undefined,
    dtstart:     start,
    dtend:       end,
    allDay,
  }
}

export function personalRaceToICS(r: {
  id: string; event_name: string; race_date: string
  location: string | null; goal_time_seconds: number | null
}): ICSEvent {
  const [y, m, d] = r.race_date.split('-').map(Number)
  return {
    uid:         `race-${r.id}`,
    summary:     r.event_name,
    location:    r.location ?? undefined,
    description: r.goal_time_seconds
      ? `Goal time: ${formatGoalTime(r.goal_time_seconds)}`
      : undefined,
    dtstart:     new Date(y, m - 1, d),
    allDay:      true,
  }
}

export function callToICS(c: {
  id: string; scheduled_at: string; duration_minutes: number
  counselor: { full_name: string | null } | null
  camper:    { full_name: string | null } | null
  notes: string | null
}): ICSEvent {
  const start = new Date(c.scheduled_at)
  const end   = new Date(start.getTime() + c.duration_minutes * 60 * 1000)
  const names = [c.counselor?.full_name, c.camper?.full_name].filter(Boolean).join(' & ')
  return {
    uid:         `call-${c.id}`,
    summary:     `Mentor Call — ${names}`,
    description: c.notes ?? undefined,
    dtstart:     start,
    dtend:       end,
  }
}

function formatGoalTime(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (h > 0) return `${h}:${pad(m)}:${pad(s)}`
  return `${m}:${pad(s)}`
}
