import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { DesktopNav, MobileNav } from '@/components/AppNav'

async function getUnreadCount(userId: string): Promise<number> {
  const supabase = createClient()

  const { data: convIds } = await supabase
    .from('conversations')
    .select('id')
    .or(`participant_one_id.eq.${userId},participant_two_id.eq.${userId}`)

  if (!convIds?.length) return 0

  const { count } = await supabase
    .from('messages')
    .select('id', { count: 'exact', head: true })
    .in('conversation_id', convIds.map((c) => c.id))
    .neq('sender_id', userId)
    .is('read_at', null)

  return count ?? 0
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [{ data: profile }, unreadCount] = await Promise.all([
    supabase.from('profiles').select('full_name, role').eq('id', user.id).single(),
    getUnreadCount(user.id),
  ])

  const navItems = [
    { href: '/dashboard',  label: 'Home',      icon: '🏠' },
    { href: '/community',  label: 'Community', icon: '💬' },
    { href: '/messages',   label: 'Messages',  icon: '✉️', badge: unreadCount },
    { href: '/calendar',   label: 'Calendar',  icon: '📅' },
    { href: '/training',   label: 'Training',  icon: '🏃' },
    { href: '/profile',    label: 'Profile',   icon: '👤' },
  ]

  return (
    <div className="min-h-screen bg-white">
      {/* Desktop top nav */}
      <nav className="hidden md:block border-b border-tan-300 bg-tan sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-6">
          <Link href="/dashboard" className="flex-shrink-0">
            <img src="/logo.png" alt="Project Gold Running" className="h-20 w-auto mix-blend-multiply" />
          </Link>

          <DesktopNav items={navItems} />

          <form action="/api/auth/signout" method="post" className="flex-shrink-0">
            <button type="submit" className="text-black/50 hover:text-black text-sm font-medium transition-colors">
              Sign out
            </button>
          </form>
        </div>
      </nav>

      {/* Mobile header (just wordmark) */}
      <div className="md:hidden bg-tan px-4 h-12 flex items-center justify-between sticky top-0 z-40">
        <Link href="/dashboard">
          <img src="/logo.png" alt="Project Gold Running" className="h-7 w-auto" />
        </Link>
        <form action="/api/auth/signout" method="post">
          <button type="submit" className="text-black/50 text-xs font-medium">Sign out</button>
        </form>
      </div>

      {/* Main content — padding-bottom for mobile nav */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-8">
        {children}
      </main>

      {/* Mobile bottom nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-tan border-t border-tan-300 safe-bottom">
        <MobileNav items={navItems} />
      </nav>
    </div>
  )
}
