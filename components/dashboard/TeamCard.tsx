import type { Message } from '@/types/database'

type Props = {
  teamId: string
  teamName: string
  unreadPostCount: number
  latestPostPreview: string | null
  latestPostAuthor: string | null
}

export default function TeamCard({
  teamId,
  teamName,
  unreadPostCount,
  latestPostPreview,
  latestPostAuthor,
}: Props) {
  return (
    <div className="border border-tan-200 rounded-2xl p-5 flex flex-col gap-3">
      <div>
        <p className="text-[10px] font-bold tracking-widest text-tan-500 uppercase mb-1">My Team</p>
        <h2 className="font-bold text-black text-lg">{teamName}</h2>
      </div>

      {unreadPostCount > 0 && (
        <div className="inline-flex items-center gap-1.5 self-start">
          <span className="w-2 h-2 rounded-full bg-gold flex-shrink-0" />
          <span className="text-xs font-semibold text-black">
            {unreadPostCount} new {unreadPostCount === 1 ? 'post' : 'posts'}
          </span>
        </div>
      )}

      {latestPostPreview && (
        <div className="bg-tan-50 rounded-xl px-3 py-2.5 text-sm text-tan-700 line-clamp-2">
          {latestPostAuthor && (
            <span className="font-semibold text-black">{latestPostAuthor}: </span>
          )}
          {latestPostPreview}
        </div>
      )}

      {!latestPostPreview && (
        <p className="text-sm text-tan-400">No posts yet — be the first.</p>
      )}

      <a
        href={`/community/team/${teamId}`}
        className="text-center py-2 bg-white border border-tan-300 text-black font-semibold text-sm rounded-xl hover:border-black transition-colors mt-auto"
      >
        Go to Team Board →
      </a>
    </div>
  )
}
