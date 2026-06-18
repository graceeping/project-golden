import { cn } from '@/lib/utils'

type Props = {
  src?: string | null
  name?: string | null
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const sizes = { sm: 'w-7 h-7 text-xs', md: 'w-9 h-9 text-sm', lg: 'w-12 h-12 text-base' }

export default function Avatar({ src, name, size = 'md', className }: Props) {
  const initials = name
    ? name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()
    : '?'

  return (
    <div className={cn('rounded-full overflow-hidden bg-tan-200 flex items-center justify-center flex-shrink-0 font-medium text-tan-700', sizes[size], className)}>
      {src
        ? <img src={src} alt={name ?? ''} className="w-full h-full object-cover" />
        : <span>{initials}</span>
      }
    </div>
  )
}
