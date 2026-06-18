'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

type Guide = { id: string; title: string; description: string | null; content: string | null; pinned: boolean }

export default function AdminGuideEditor({ guides }: { guides: Guide[] }) {
  const router = useRouter()
  const [open, setOpen]           = useState(false)
  const [editing, setEditing]     = useState<Guide | null>(null)
  const [title, setTitle]         = useState('')
  const [description, setDesc]    = useState('')
  const [content, setContent]     = useState('')
  const [saving, setSaving]       = useState(false)

  function startNew() {
    setEditing(null)
    setTitle('')
    setDesc('')
    setContent('')
    setOpen(true)
  }

  function startEdit(g: Guide) {
    setEditing(g)
    setTitle(g.title)
    setDesc(g.description ?? '')
    setContent(g.content ?? '')
    setOpen(true)
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    setSaving(true)
    const supabase = createClient()

    if (editing) {
      await supabase.from('nutrition_guides').update({
        title: title.trim(), description: description.trim() || null,
        content: content.trim() || null, updated_at: new Date().toISOString(),
      }).eq('id', editing.id)
    } else {
      await supabase.from('nutrition_guides').insert({
        title: title.trim(), description: description.trim() || null,
        content: content.trim() || null,
      })
    }

    setSaving(false)
    setOpen(false)
    router.refresh()
  }

  async function deleteGuide(id: string) {
    const supabase = createClient()
    await supabase.from('nutrition_guides').delete().eq('id', id)
    router.refresh()
  }

  async function togglePin(g: Guide) {
    const supabase = createClient()
    await supabase.from('nutrition_guides').update({ pinned: !g.pinned }).eq('id', g.id)
    router.refresh()
  }

  return (
    <div className="space-y-3">
      {/* Existing guides with edit controls */}
      {guides.map((g) => (
        <div key={g.id} className="border border-tan-200 rounded-2xl p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                {g.pinned && <span className="text-xs bg-gold text-black font-semibold px-2 py-0.5 rounded-full">Pinned</span>}
                <p className="text-sm font-semibold text-black">{g.title}</p>
              </div>
              {g.description && <p className="text-xs text-tan-500 mt-0.5">{g.description}</p>}
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <button onClick={() => togglePin(g)} className="text-xs text-tan-400 hover:text-black transition-colors">
                {g.pinned ? 'Unpin' : 'Pin'}
              </button>
              <button onClick={() => startEdit(g)} className="text-xs text-tan-400 hover:text-black transition-colors">
                Edit
              </button>
              <button onClick={() => deleteGuide(g.id)} className="text-xs text-tan-300 hover:text-red-400 transition-colors">
                ✕
              </button>
            </div>
          </div>
          {g.content && (
            <p className="text-sm text-tan-600 mt-2 leading-relaxed whitespace-pre-wrap line-clamp-3">{g.content}</p>
          )}
        </div>
      ))}

      <button
        onClick={startNew}
        className="w-full py-2.5 border border-dashed border-tan-300 text-tan-500 text-sm font-medium rounded-2xl hover:border-tan-400 hover:text-black transition-colors"
      >
        + Add nutrition guide
      </button>

      {/* Modal */}
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={() => setOpen(false)}>
          <div className="absolute inset-0 bg-black/40" />
          <div
            className="relative bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-black mb-4">
              {editing ? 'Edit guide' : 'New nutrition guide'}
            </h2>
            <form onSubmit={save} className="space-y-3">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Title (e.g. Pre-race fueling)"
                className="w-full border border-tan-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gold"
              />
              <input
                value={description}
                onChange={(e) => setDesc(e.target.value)}
                placeholder="Short description (optional)"
                className="w-full border border-tan-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gold"
              />
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Guide content — tips, meal ideas, timing recommendations..."
                rows={8}
                className="w-full border border-tan-200 rounded-xl px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-gold"
              />
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setOpen(false)} className="flex-1 py-2.5 border border-tan-200 text-tan-600 text-sm font-medium rounded-xl">
                  Cancel
                </button>
                <button type="submit" disabled={saving || !title.trim()} className="flex-1 py-2.5 bg-black text-white text-sm font-semibold rounded-xl disabled:opacity-50">
                  {saving ? 'Saving…' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
