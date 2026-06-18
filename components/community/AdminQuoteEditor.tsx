'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

type Quote = { id: string; text: string; author: string | null; active: boolean }

export default function AdminQuoteEditor({ quotes }: { quotes: Quote[] }) {
  const router  = useRouter()
  const [newText, setNewText]     = useState('')
  const [newAuthor, setNewAuthor] = useState('')
  const [saving, setSaving]       = useState(false)
  const [open, setOpen]           = useState(false)

  async function addQuote(e: React.FormEvent) {
    e.preventDefault()
    if (!newText.trim()) return
    setSaving(true)
    const supabase = createClient()
    await supabase.from('quotes').insert({ text: newText.trim(), author: newAuthor.trim() || null })
    setNewText('')
    setNewAuthor('')
    setSaving(false)
    router.refresh()
  }

  async function deleteQuote(id: string) {
    const supabase = createClient()
    await supabase.from('quotes').delete().eq('id', id)
    router.refresh()
  }

  return (
    <div className="border border-tan-200 rounded-2xl p-5">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center justify-between w-full"
      >
        <p className="text-[10px] font-bold tracking-widest text-tan-500 uppercase">
          Manage quotes ({quotes.length})
        </p>
        <span className="text-tan-400 text-sm">{open ? '▲' : '▼'}</span>
      </button>

      {open && (
        <div className="mt-4 space-y-4">
          {/* Add new */}
          <form onSubmit={addQuote} className="space-y-2">
            <textarea
              value={newText}
              onChange={(e) => setNewText(e.target.value)}
              placeholder="Quote text..."
              rows={2}
              className="w-full border border-tan-200 rounded-xl px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-gold"
            />
            <div className="flex gap-2">
              <input
                value={newAuthor}
                onChange={(e) => setNewAuthor(e.target.value)}
                placeholder="Author (optional)"
                className="flex-1 border border-tan-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gold"
              />
              <button
                type="submit"
                disabled={saving || !newText.trim()}
                className="px-4 py-2 bg-black text-white text-sm font-semibold rounded-xl disabled:opacity-50"
              >
                {saving ? '…' : 'Add'}
              </button>
            </div>
          </form>

          {/* Existing quotes */}
          <div className="divide-y divide-tan-100 max-h-64 overflow-y-auto">
            {quotes.map((q) => (
              <div key={q.id} className="py-2.5 flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-black leading-snug">&ldquo;{q.text}&rdquo;</p>
                  {q.author && <p className="text-xs text-tan-400 mt-0.5">— {q.author}</p>}
                </div>
                <button
                  onClick={() => deleteQuote(q.id)}
                  className="text-tan-300 hover:text-red-400 transition-colors text-xs flex-shrink-0 mt-0.5"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
