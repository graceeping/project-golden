import { cn } from '@/lib/utils'

type Props = {
  className?: string
  lines?: number
}

export default function Skeleton({ className, lines = 1 }: Props) {
  if (lines > 1) {
    return (
      <div className="space-y-2">
        {Array.from({ length: lines }).map((_, i) => (
          <div
            key={i}
            className={cn(
              'h-4 rounded-lg bg-tan-200/50 animate-pulse',
              i === lines - 1 ? 'w-3/5' : 'w-full',
              className,
            )}
          />
        ))}
      </div>
    )
  }
  return (
    <div
      className={cn('h-4 rounded-lg bg-tan-200/50 animate-pulse', className)}
    />
  )
}

// Pre-built skeletons for common card shapes

export function CardSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="border border-tan-100 rounded-2xl p-5 space-y-3">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="h-5 w-48" />
      <Skeleton lines={rows} />
    </div>
  )
}

export function AvatarRowSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-tan-200/50 animate-pulse flex-shrink-0" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
      ))}
    </div>
  )
}
