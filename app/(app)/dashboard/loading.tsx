import { CardSkeleton, AvatarRowSkeleton } from '@/components/ui/Skeleton'
import Skeleton from '@/components/ui/Skeleton'

export default function DashboardLoading() {
  return (
    <div>
      <Skeleton className="h-8 w-48 mb-1" />
      <Skeleton className="h-4 w-32 mb-6" />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <CardSkeleton rows={4} />
          <CardSkeleton rows={3} />
        </div>
        <div className="space-y-5">
          <CardSkeleton rows={2} />
          <CardSkeleton rows={2} />
        </div>
      </div>
    </div>
  )
}
