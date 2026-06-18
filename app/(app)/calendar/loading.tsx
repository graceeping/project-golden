import Skeleton from '@/components/ui/Skeleton'

export default function CalendarLoading() {
  return (
    <div>
      {/* Countdown banner placeholder */}
      <div className="h-16 bg-tan-100/50 animate-pulse rounded-2xl mb-5" />

      <div className="flex items-center justify-between mb-5">
        <div className="space-y-2">
          <Skeleton className="h-7 w-28" />
          <Skeleton className="h-4 w-48" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-24 rounded-xl" />
          <Skeleton className="h-9 w-28 rounded-xl" />
        </div>
      </div>

      {/* Month grid placeholder */}
      <div className="border border-tan-200 rounded-2xl overflow-hidden">
        <div className="grid grid-cols-7 border-b border-tan-200">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="py-2 flex justify-center">
              <Skeleton className="h-3 w-6" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {Array.from({ length: 35 }).map((_, i) => (
            <div key={i} className="min-h-[80px] p-1 border-b border-r border-tan-100 last:border-r-0 space-y-1">
              <Skeleton className="h-5 w-5 rounded-full" />
              {i % 5 === 0 && <Skeleton className="h-4 w-full rounded" />}
              {i % 8 === 0 && <Skeleton className="h-4 w-4/5 rounded" />}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
