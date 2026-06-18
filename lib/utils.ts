export function cn(...classes: (string | undefined | null | false)[]): string {
  return classes.filter(Boolean).join(' ')
}

export const US_STATES = [
  'AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA',
  'HI','ID','IL','IN','IA','KS','KY','LA','ME','MD',
  'MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ',
  'NM','NY','NC','ND','OH','OK','OR','PA','RI','SC',
  'SD','TN','TX','UT','VT','VA','WA','WV','WI','WY',
]

export const EVENTS = [
  '400m', '800m', '1500m', 'Mile', '3000m', '3000m SC',
  '5000m', '10000m', 'XC 5K', 'XC 6K', 'Half Marathon', 'Marathon',
] as const

export const SPECIALTY_AREAS = [
  { value: 'distance_training', label: 'Distance Training' },
  { value: 'strength', label: 'Strength' },
  { value: 'nutrition', label: 'Nutrition' },
  { value: 'mindset', label: 'Mindset' },
  { value: 'recovery', label: 'Recovery' },
] as const

export const DAYS_OF_WEEK = [
  { value: 'monday', label: 'Mon' },
  { value: 'tuesday', label: 'Tue' },
  { value: 'wednesday', label: 'Wed' },
  { value: 'thursday', label: 'Thu' },
  { value: 'friday', label: 'Fri' },
  { value: 'saturday', label: 'Sat' },
  { value: 'sunday', label: 'Sun' },
] as const

export const TIME_OPTIONS = Array.from({ length: 28 }, (_, i) => {
  const totalMinutes = 6 * 60 + i * 30 // 6:00 AM to 9:30 PM
  const h = Math.floor(totalMinutes / 60)
  const m = totalMinutes % 60
  const hh = h.toString().padStart(2, '0')
  const mm = m.toString().padStart(2, '0')
  const label = `${h > 12 ? h - 12 : h === 0 ? 12 : h}:${mm} ${h >= 12 ? 'PM' : 'AM'}`
  return { value: `${hh}:${mm}`, label }
})
