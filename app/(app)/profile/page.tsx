import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'

export default async function ProfilePage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()
  if (!profile) redirect('/login')

  const firstName = profile.full_name?.split(' ')[0] ?? 'Athlete'

  return (
    <div className="max-w-xl">
      <h1 className="text-2xl font-bold text-black mb-6">Profile</h1>

      {/* Avatar + name */}
      <div className="flex items-center gap-4 mb-8">
        <div className="w-16 h-16 rounded-full bg-tan-100 border border-tan-200 flex items-center justify-center flex-shrink-0 overflow-hidden">
          {profile.avatar_url ? (
            <img src={profile.avatar_url} alt={profile.full_name ?? ''} className="w-full h-full object-cover" />
          ) : (
            <span className="text-2xl font-bold text-tan-400">{firstName[0]}</span>
          )}
        </div>
        <div>
          <p className="text-lg font-bold text-black">{profile.full_name ?? 'No name set'}</p>
          <p className="text-sm text-tan-500">{profile.email}</p>
          <span className="inline-block mt-1 text-[10px] font-bold tracking-widest uppercase bg-tan-50 border border-tan-200 text-tan-500 px-2 py-0.5 rounded-full">
            {profile.role}
          </span>
        </div>
      </div>

      {/* Info */}
      <div className="border border-tan-200 rounded-2xl p-5 space-y-4 mb-5">
        <p className="text-[10px] font-bold tracking-widest text-tan-500 uppercase">About</p>

        {profile.role === 'camper' && (
          <>
            {profile.high_school && <Row label="High school" value={profile.high_school} />}
            {profile.grad_year && <Row label="Grad year" value={String(profile.grad_year)} />}
            {profile.state && <Row label="State" value={profile.state} />}
            {profile.camp_years?.length && (
              <Row label="Camp years" value={profile.camp_years.join(', ')} />
            )}
            {profile.event_specialty?.length && (
              <Row label="Events" value={profile.event_specialty.join(', ')} />
            )}
          </>
        )}

        {profile.role === 'counselor' && (
          <>
            {profile.college_team && <Row label="College / Team" value={profile.college_team} />}
            {profile.hometown && <Row label="Hometown" value={profile.hometown} />}
            {profile.state && <Row label="State" value={profile.state} />}
            {profile.bio && (
              <div>
                <p className="text-xs text-tan-400 mb-1">Bio</p>
                <p className="text-sm text-black leading-relaxed">{profile.bio}</p>
              </div>
            )}
          </>
        )}
      </div>

      {/* Links */}
      <div className="space-y-2">
        <Link
          href="/settings"
          className="flex items-center justify-between w-full border border-tan-200 rounded-xl px-4 py-3 hover:bg-tan-50 transition-colors"
        >
          <span className="text-sm font-medium text-black">Settings & integrations</span>
          <span className="text-tan-400">›</span>
        </Link>
        <form action="/api/auth/signout" method="post">
          <button
            type="submit"
            className="w-full text-left border border-tan-200 rounded-xl px-4 py-3 text-sm font-medium text-red-600 hover:bg-red-50 transition-colors"
          >
            Sign out
          </button>
        </form>
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <span className="text-xs text-tan-400 flex-shrink-0">{label}</span>
      <span className="text-sm text-black text-right">{value}</span>
    </div>
  )
}
