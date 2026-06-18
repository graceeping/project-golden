'use client'

import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

type InviteState = 'loading' | 'valid' | 'invalid' | 'expired' | 'already_used'

function AcceptInviteForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const token = searchParams.get('token')

  const [inviteState, setInviteState] = useState<InviteState>('loading')
  const [inviteEmail, setInviteEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!token) { setInviteState('invalid'); return }
    validateToken(token)
  }, [token])

  async function validateToken(token: string) {
    const supabase = createClient()
    const { data, error } = await supabase.from('invites').select('*').eq('token', token).single()
    if (error || !data) { setInviteState('invalid'); return }
    if (data.accepted_at) { setInviteState('already_used'); return }
    if (new Date(data.expires_at) < new Date()) { setInviteState('expired'); return }
    setInviteEmail(data.email)
    setInviteState('valid')
  }

  async function handleAccept(e: React.FormEvent) {
    e.preventDefault()
    if (!token) return
    setLoading(true)
    setError(null)

    const supabase = createClient()
    const { data: authData, error: signUpError } = await supabase.auth.signUp({
      email: inviteEmail,
      password,
      options: { data: { full_name: fullName } },
    })

    if (signUpError || !authData.user) {
      setError(signUpError?.message ?? 'Failed to create account.')
      setLoading(false)
      return
    }

    await supabase.from('invites').update({ accepted_at: new Date().toISOString() }).eq('token', token)
    router.push('/onboarding')
    router.refresh()
  }

  if (inviteState === 'loading') return (
    <div className="bg-white rounded-2xl p-8 shadow-xl text-center">
      <p className="text-tan-600 text-sm">Validating your invite...</p>
    </div>
  )

  if (inviteState === 'invalid') return (
    <div className="bg-white rounded-2xl p-8 shadow-xl text-center">
      <h1 className="text-xl font-bold text-black mb-2">Invalid invite</h1>
      <p className="text-tan-600 text-sm">This invite link is invalid. Please check your email or contact an admin.</p>
    </div>
  )

  if (inviteState === 'expired') return (
    <div className="bg-white rounded-2xl p-8 shadow-xl text-center">
      <h1 className="text-xl font-bold text-black mb-2">Invite expired</h1>
      <p className="text-tan-600 text-sm">This invite link has expired. Please contact an admin for a new one.</p>
    </div>
  )

  if (inviteState === 'already_used') return (
    <div className="bg-white rounded-2xl p-8 shadow-xl text-center">
      <h1 className="text-xl font-bold text-black mb-2">Already accepted</h1>
      <p className="text-tan-600 text-sm mb-4">This invite has already been used.</p>
      <button onClick={() => router.push('/login')} className="text-sm font-semibold underline">Sign in instead</button>
    </div>
  )

  return (
    <div className="bg-white rounded-2xl p-8 shadow-xl">
      <h1 className="text-2xl font-bold text-black mb-1">You&apos;re invited</h1>
      <p className="text-tan-700 text-sm mb-6">
        Set up your Project Golden account for <strong>{inviteEmail}</strong>.
      </p>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">{error}</div>
      )}

      <form onSubmit={handleAccept} className="space-y-4">
        <div>
          <label htmlFor="fullName" className="block text-sm font-medium text-black mb-1">Full name</label>
          <input
            id="fullName" type="text" required value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full px-3 py-2 border border-tan-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-gold focus:border-transparent"
            placeholder="Grace Ping"
          />
        </div>
        <div>
          <label htmlFor="password" className="block text-sm font-medium text-black mb-1">Create a password</label>
          <input
            id="password" type="password" required minLength={8} value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-3 py-2 border border-tan-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-gold focus:border-transparent"
            placeholder="Min. 8 characters"
          />
        </div>
        <button
          type="submit" disabled={loading}
          className="w-full bg-gold text-black font-semibold py-2.5 rounded-lg text-sm hover:bg-gold-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? 'Creating account...' : 'Create account'}
        </button>
      </form>
    </div>
  )
}

export default function AcceptInvitePage() {
  return (
    <Suspense fallback={<div className="bg-white rounded-2xl p-8 shadow-xl" />}>
      <AcceptInviteForm />
    </Suspense>
  )
}
