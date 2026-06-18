'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

type NavItem = {
  href: string
  label: string
  icon: string
  badge?: number
}

export function DesktopNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname()

  return (
    <div className="flex items-center gap-0.5">
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(item.href + '/')
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`relative px-3 py-1.5 rounded-lg text-sm transition-colors font-semibold ${
              active
                ? 'text-black bg-gold'
                : 'text-black hover:bg-gold'
            }`}
          >
            {item.label}
            {item.badge && item.badge > 0 ? (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-gold text-black text-[10px] font-bold rounded-full flex items-center justify-center">
                {item.badge > 9 ? '9+' : item.badge}
              </span>
            ) : null}
          </Link>
        )
      })}
    </div>
  )
}

export function MobileNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname()

  return (
    <div className="flex justify-around items-center h-16 max-w-lg mx-auto px-1">
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(item.href + '/')
        return (
          <Link
            key={item.href}
            href={item.href}
            className="relative flex flex-col items-center justify-center py-1 px-2 min-w-0 flex-1 group"
          >
            {/* Active indicator bar */}
            {active && (
              <span className="absolute top-0 left-2 right-2 h-0.5 bg-gold rounded-full" />
            )}

            <span
              className="text-[20px] leading-none"
              style={{ filter: active ? 'none' : 'grayscale(0.4) opacity(0.55)' }}
            >
              {item.icon}
            </span>

            {/* Label: always visible but bold when active */}
            <span className={`text-[10px] mt-0.5 font-medium leading-none transition-colors ${
              active ? 'text-black font-bold' : 'text-black group-hover:text-black'
            }`}>
              {item.label}
            </span>

            {item.badge && item.badge > 0 ? (
              <span className="absolute top-0.5 right-1 w-4 h-4 bg-gold text-black text-[9px] font-bold rounded-full flex items-center justify-center">
                {item.badge > 9 ? '9+' : item.badge}
              </span>
            ) : null}
          </Link>
        )
      })}
    </div>
  )
}
