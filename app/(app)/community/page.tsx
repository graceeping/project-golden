import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import CountdownBanner from '@/components/calendar/CountdownBanner'
import ShoutoutForm from '@/components/community/ShoutoutForm'
import ShoutoutFeed from '@/components/community/ShoutoutFeed'
import AdminQuoteEditor from '@/components/community/AdminQuoteEditor'
import AdminGuideEditor from '@/components/community/AdminGuideEditor'

export default async function CommunityPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [
    { data: profile },
    { data: quotes },
    { data: guides },
    { data: shoutouts },
    { data: members },
  ] = await Promise.all([
    supabase.from('profiles').select('role, full_name').eq('id', user.id).single(),
    supabase.from('quotes' as any).select('*').eq('active', true).order('created_at'),
    supabase.from('nutrition_guides' as any).select('*').order('pinned', { ascending: false }).order('created_at', { ascending: false }),
    supabase
      .from('shoutouts' as any)
      .select('id, message, created_at, author:author_id(id, full_name), recipient:recipient_id(id, full_name)')
      .order('created_at', { ascending: false })
      .limit(50),
    supabase.from('profiles').select('id, full_name, role').order('full_name'),
  ])

  const isAdmin = (profile as any)?.role === 'admin'

  // Pick today's quote deterministically by day-of-year
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000)
  const activeQuotes = (quotes as any[]) ?? []
  const todayQuote = activeQuotes.length > 0 ? activeQuotes[dayOfYear % activeQuotes.length] : null

  const allGuides = (guides as any[]) ?? []
  const pinnedGuides = allGuides.filter((g) => g.pinned)
  const otherGuides  = allGuides.filter((g) => !g.pinned)

  return (
    <div>
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-black mb-1">Community</h1>
          <p className="text-tan-500 text-sm">Team boards, shoutouts, and resources.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ── Left column ── */}
        <div className="lg:col-span-2 space-y-6">

          {/* Countdown */}
          <CountdownBanner />

          {/* Quote of the day */}
          {todayQuote && (
            <div className="border border-tan-200 rounded-2xl p-6 bg-gold/10">
              <p className="text-[10px] font-bold tracking-widest text-tan-500 uppercase mb-3">Quote of the day</p>
              <blockquote className="text-black font-semibold text-base leading-relaxed">
                &ldquo;{todayQuote.text}&rdquo;
              </blockquote>
              {todayQuote.author && (
                <p className="text-tan-500 text-sm mt-2">— {todayQuote.author}</p>
              )}
            </div>
          )}

          {/* Shoutouts */}
          <div>
            <p className="text-[10px] font-bold tracking-widest text-tan-500 uppercase mb-3">Shoutouts</p>
            <div className="space-y-4">
              <ShoutoutForm userId={user.id} members={(members as any[]) ?? []} />
              <ShoutoutFeed
                shoutouts={(shoutouts ?? []) as any}
                userId={user.id}
                isAdmin={isAdmin}
              />
            </div>
          </div>
        </div>

        {/* ── Right column ── */}
        <div className="space-y-6">

          {/* Nutrition guides */}
          <div>
            <p className="text-[10px] font-bold tracking-widest text-tan-500 uppercase mb-3">Nutrition guides</p>

            {isAdmin ? (
              <AdminGuideEditor guides={allGuides} />
            ) : allGuides.length === 0 ? (
              <p className="text-tan-400 text-sm text-center py-6 border border-tan-200 rounded-2xl">
                No guides posted yet.
              </p>
            ) : (
              <div className="space-y-3">
                {[...pinnedGuides, ...otherGuides].map((g) => (
                  <div key={g.id} className="border border-tan-200 rounded-2xl p-4">
                    <div className="flex items-center gap-2 mb-1">
                      {g.pinned && (
                        <span className="text-[10px] bg-gold text-black font-bold px-2 py-0.5 rounded-full">Pinned</span>
                      )}
                      <p className="text-sm font-semibold text-black">{g.title}</p>
                    </div>
                    {g.description && <p className="text-xs text-tan-500 mb-2">{g.description}</p>}
                    {g.content && (
                      <p className="text-sm text-tan-600 leading-relaxed whitespace-pre-wrap">{g.content}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Admin: quote manager */}
          {isAdmin && (
            <div>
              <p className="text-[10px] font-bold tracking-widest text-tan-500 uppercase mb-3">Quote pool</p>
              <AdminQuoteEditor quotes={activeQuotes} />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
