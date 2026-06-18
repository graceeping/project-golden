import { NextResponse } from 'next/server'

// Supabase sends a secret header we verify to confirm the request is genuine
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET!
const RESEND_API_KEY = process.env.RESEND_API_KEY!
const NOTIFY_EMAIL  = 'graceping7@gmail.com'

export async function POST(req: Request) {
  // Verify the request is from Supabase
  const secret = req.headers.get('x-webhook-secret')
  if (!secret || secret !== WEBHOOK_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const payload = await req.json()
  const record  = payload.record

  if (!record) return NextResponse.json({ ok: true })

  const name  = record.full_name || 'No name yet'
  const email = record.email     || 'unknown'
  const role  = record.role      || 'camper'
  const signedUpAt = record.created_at
    ? new Date(record.created_at).toLocaleString('en-US', {
        month: 'long', day: 'numeric', year: 'numeric',
        hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
      })
    : 'just now'

  await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from:    'Project Gold(en) <noreply@projectgoldrunning.com>',
      to:      NOTIFY_EMAIL,
      subject: `New sign-up: ${name}`,
      html: `
        <p>A new user just joined Project Gold(en).</p>
        <table style="border-collapse:collapse;font-family:sans-serif;font-size:14px;">
          <tr><td style="padding:4px 12px 4px 0;color:#888;">Name</td><td style="padding:4px 0;font-weight:600;">${name}</td></tr>
          <tr><td style="padding:4px 12px 4px 0;color:#888;">Email</td><td style="padding:4px 0;">${email}</td></tr>
          <tr><td style="padding:4px 12px 4px 0;color:#888;">Role</td><td style="padding:4px 0;">${role}</td></tr>
          <tr><td style="padding:4px 12px 4px 0;color:#888;">Signed up</td><td style="padding:4px 0;">${signedUpAt}</td></tr>
        </table>
        <p style="margin-top:16px;">
          If they're a counselor, update their role in Supabase:<br/>
          <code style="background:#f4f4f4;padding:4px 8px;border-radius:4px;font-size:13px;">
            update public.profiles set role = 'counselor' where email = '${email}';
          </code>
        </p>
      `,
    }),
  })

  return NextResponse.json({ ok: true })
}
