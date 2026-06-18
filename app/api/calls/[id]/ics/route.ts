import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

function icsDate(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, '').replace('.000', '')
}

function escape(str: string): string {
  return str.replace(/[\\,;]/g, (c) => `\\${c}`).replace(/\n/g, '\\n')
}

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return new NextResponse('Unauthorized', { status: 401 })

  const { data: call } = await supabase
    .from('calls')
    .select('*, counselor:counselor_id(full_name, email), camper:camper_id(full_name, email)')
    .eq('id', params.id)
    .single()

  if (!call) return new NextResponse('Not found', { status: 404 })
  if (call.counselor_id !== user.id && call.camper_id !== user.id) {
    return new NextResponse('Forbidden', { status: 403 })
  }

  const c = call as any
  const start = new Date(call.scheduled_at)
  const end = new Date(start.getTime() + call.duration_minutes * 60000)

  const counselorName = c.counselor?.full_name ?? 'Counselor'
  const camperName    = c.camper?.full_name    ?? 'Camper'
  const summary = escape(`Project Gold call: ${counselorName} & ${camperName}`)
  const description = escape(
    `Mentor call between ${counselorName} and ${camperName} via Project Golden. Duration: ${call.duration_minutes} minutes.`
  )

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Project Golden//Project Golden//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:call-${call.id}@projectgoldrunning.com`,
    `DTSTAMP:${icsDate(new Date().toISOString())}`,
    `DTSTART:${icsDate(start.toISOString())}`,
    `DTEND:${icsDate(end.toISOString())}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${description}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')

  return new NextResponse(ics, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="project-gold-call-${call.id.slice(0, 8)}.ics"`,
    },
  })
}
