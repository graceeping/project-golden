import { AvatarRowSkeleton } from '@/components/ui/Skeleton'

export default function MessagesLoading() {
  return (
    <div className="flex h-[calc(100vh-7rem)]">
      <div className="w-72 border-r border-tan-100 p-4">
        <AvatarRowSkeleton count={6} />
      </div>
      <div className="flex-1 flex items-center justify-center">
        <p className="text-tan-300 text-sm">Select a conversation</p>
      </div>
    </div>
  )
}
