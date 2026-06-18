'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import Avatar from '@/components/ui/Avatar'
import type { Profile } from '@/types/database'

type Props = { campers: Profile[] }

export default function NewConversationButton({ campers }: Props) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')

  const filtered = campers.filter((c) =>
    (c.full_name ?? c.email).toLowerCase().includes(search.toLowerCase())
  )

  async function start(camper: Profile) {
    setLoading(true)
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    // Enforce ordered pair (smaller UUID first)
    const [p1, p2] = [user.id, camper.id].sort()

    // Upsert — if conversation already exists, just navigate to it
    const { data, error } = await supabase
      .from('conversations')
      .upsert({ participant_one_id: p1, participant_two_id: p2 }, {
        onConflict: 'participant_one_id,participant_two_id',
        ignoreDuplicates: false,
      })
      .select('id')
      .single()

    setLoading(false)
    if (!error && data) {
      setOpen(false)
      router.push(`/messages/${data.id}`)
      router.refresh()
    }
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="w-8 h-8 rounded-lg bg-gold text-black font-bold text-lg flex items-center justify-center hover:bg-gold-500 transition-colors flex-shrink-0"
        title="New message"
      >
        +
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl">
            <div className="flex items-center justify-between p-4 border-b border-tan-100">
              <h2 className="font-semibold text-black">New message</h2>
              <button onClick={() => setOpen(false)} className="text-tan-400 hover:text-black text-xl leading-none">×</button>
            </div>
            <div className="p-3 border-b border-tan-100">
              <input
                autoFocus
                type="text"
                placeholder="Search campers..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full px-3 py-2 bg-tan-50 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-gold"
              />
            </div>
            <div className="max-h-72 overflow-y-auto p-2">
              {filtered.length === 0
                ? <p className="text-center text-tan-400 text-sm py-6">No campers found</p>
                : filtered.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => start(c)}
                    disabled={loading}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-tan-50 transition-colors text-left"
                  >
                    <Avatar src={c.avatar_url} name={c.full_name} size="sm" />
                    <div>
                      <p className="text-sm font-medium text-black">{c.full_name ?? c.email}</p>
                      {c.team && <p className="text-xs text-tan-500">Team {c.team}</p>}
                    </div>
                  </button>
                ))
              }
            </div>
          </div>
        </div>
      )}
    </>
  )
}
