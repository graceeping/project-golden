const CAMP_START = new Date('2026-07-11T00:00:00-07:00')

export default function CountdownBanner() {
  const now = new Date()
  if (now >= CAMP_START) return null

  const days = Math.ceil((CAMP_START.getTime() - now.getTime()) / 86400000)

  return (
    <div className="bg-gold rounded-2xl px-5 py-3.5 flex items-center justify-between mb-5">
      <div>
        <p className="text-black font-bold text-sm">
          {days === 1 ? 'Tomorrow!' : `${days} days until Flagstaff`}
        </p>
        <p className="text-black/60 text-xs mt-0.5">Project Gold Running Camp · July 11–17, 2026</p>
      </div>
      <span className="text-2xl">🏔️</span>
    </div>
  )
}
