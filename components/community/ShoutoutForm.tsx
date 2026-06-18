'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

type Profile = { id: string; full_name: string | null; role: string }

export default function ShoutoutForm({ userId, members }: { userId: string; members: Profile[] }) {
  const router = useRouter()
  const [message, setMessage]       = useState('')
  const [recipientId, setRecipient] = useState('')
  const [saving, setSaving]         = useState(false)
  const [error, setError]           = useState('')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!message.trim()) return
    setSaving(true)
    setError('')

    const supabase = createClient()
    const { error: err } = await supabase.from('shoutouts').insert({
      author_id:    userId,
      recipient_id: recipientId || null,
      message:      message.trim(),
    })

    if (err) {
      setError('Failed to post. Please try again.')
      setSaving(false)
    } else {
      setMessage('')
      setRecipient('')
      setSaving(false)
      router.refresh()
    }
  }

  return (
    <form onSubmit={submit} className="border border-tan-200 rounded-2xl p-5 bg-tan-50/40">
      <p className="text-[10px] font-bold tracking-widest text-tan-500 uppercase mb-3">Give a shoutout</p>

      <select
        value={recipientId}
        onChange={(e) => setRecipient(e.target.value)}
        className="w-full border border-tan-200 rounded-xl px-3 py-2 text-sm bg-white text-black mb-3 focus:outline-none focus:ring-2 focus:ring-gold"
      >
        <option value="">Tag someone (optional)</option>
        {members.filter((m) => m.id !== userId).map((m) => (
          <option key={m.id} value={m.id}>
            {m.full_name ?? 'Unnamed'} · {m.role}
          </option>
        ))}
      </select>

      <textarea
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="Share a win, call out great effort, or just spread some love..."
        maxLength={500}
        rows={3}
        className="w-full border border-tan-200 rounded-xl px-3 py-2 text-sm bg-white text-black resize-none focus:outline-none focus:ring-2 focus:ring-gold"
      />

      <div className="flex items-center justify-between mt-3">
        <span className="text-xs text-tan-400">{message.length}/500</span>
        <button
          type="submit"
          disabled={saving || !message.trim()}
          className="px-4 py-2 bg-black text-white text-sm font-semibold rounded-xl hover:bg-neutral-800 transition-colors disabled:opacity-50"
        >
          {saving ? 'Posting…' : 'Post shoutout'}
        </button>
      </div>

      {error && <p className="text-red-500 text-xs mt-2">{error}</p>}
    </form>
  )
}
