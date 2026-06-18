export type UserRole = 'camper' | 'counselor' | 'admin'
export type CallStatus = 'scheduled' | 'completed' | 'cancelled'
export type ActivityType = 'easy_run' | 'workout' | 'long_run' | 'race' | 'cross_train' | 'rest'

export type PRs = Partial<Record<EventName, string>>

export type EventName =
  | '400m' | '800m' | '1500m' | 'Mile' | '3000m' | '3000m SC'
  | '5000m' | '10000m' | 'XC 5K' | 'XC 6K' | 'Half Marathon' | 'Marathon'

export type DayOfWeek = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday'
export type TimeWindow = { start: string; end: string }
export type Availability = Partial<Record<DayOfWeek, TimeWindow[]>>
export type SpecialtyArea = 'distance_training' | 'strength' | 'nutrition' | 'mindset' | 'recovery'

export type Profile = {
  id: string
  email: string
  full_name: string | null
  role: UserRole
  avatar_url: string | null
  state: string | null
  onboarding_complete: boolean
  grad_year: number | null
  high_school: string | null
  camp_years: number[] | null
  team: string | null
  event_specialty: EventName[] | null
  prs: PRs | null
  college_team: string | null
  hometown: string | null
  bio: string | null
  specialty_areas: SpecialtyArea[] | null
  availability: Availability | null
  strava_athlete_id: string | null
  whoop_user_id: string | null
  garmin_user_id: string | null
  share_recovery: boolean
  created_at: string
  updated_at: string
}

export type MentorAssignment = {
  id: string
  counselor_id: string
  camper_id: string
  camp_year: number
  assigned_at: string
  last_contact_at: string | null
}

export type MentorAssignmentWithProfiles = MentorAssignment & {
  counselor: Profile
  camper: Profile
}

// Connection health derived from last_contact_at
export type ConnectionHealth = 'active' | 'amber' | 'red' | 'new'

export function getConnectionHealth(lastContactAt: string | null): ConnectionHealth {
  if (!lastContactAt) return 'new'
  const days = Math.floor((Date.now() - new Date(lastContactAt).getTime()) / 86400000)
  if (days <= 7)  return 'active'
  if (days <= 14) return 'amber'
  return 'red'
}

export function daysSinceContact(lastContactAt: string | null): number | null {
  if (!lastContactAt) return null
  return Math.floor((Date.now() - new Date(lastContactAt).getTime()) / 86400000)
}

export type Conversation = {
  id: string
  participant_one_id: string
  participant_two_id: string
  created_at: string
}

export type ConversationWithParticipant = Conversation & {
  other_participant: Profile
  last_message: Message | null
  unread_count: number
}

export type Message = {
  id: string
  conversation_id: string
  sender_id: string
  content: string
  is_system: boolean
  read_at: string | null
  created_at: string
}

export type MessageWithSender = Message & {
  sender: Pick<Profile, 'id' | 'full_name' | 'avatar_url' | 'role'>
}

export type Call = {
  id: string
  conversation_id: string
  counselor_id: string
  camper_id: string
  scheduled_at: string
  duration_minutes: number
  status: CallStatus
  cancelled_by: string | null
  notes: string | null
  created_at: string
  updated_at: string
}

export type CallWithParticipants = Call & {
  counselor: Pick<Profile, 'id' | 'full_name' | 'avatar_url'>
  camper: Pick<Profile, 'id' | 'full_name' | 'avatar_url'>
}

export type Activity = {
  id: string
  user_id: string
  type: ActivityType
  title: string | null
  distance_mi: number | null
  duration_sec: number | null
  notes: string | null
  activity_date: string
  shared_at: string | null
  created_at: string
}

export type Race = {
  id: string
  user_id: string
  event: string
  finish_time: string
  race_date: string
  meet_name: string | null
  notes: string | null
  shared_at: string | null
  created_at: string
}

export type PersonalRecord = {
  id: string
  user_id: string
  event: string
  time: string
  set_on: string | null
  created_at: string
  updated_at: string
}

export type SharedEventType = 'camp' | 'community' | 'season_marker' | 'meetup' | 'other'

export type SharedEvent = {
  id: string
  title: string
  description: string | null
  starts_at: string
  ends_at: string | null
  event_type: SharedEventType
  location: string | null
  created_by: string | null
  created_at: string
}

export type PersonalRace = {
  id: string
  user_id: string
  event_name: string
  distance: string
  distance_unit: 'miles' | 'kilometers' | 'meters'
  race_date: string
  location: string | null
  goal_time_seconds: number | null
  is_goal_race: boolean
  result_logged: boolean
  created_at: string
}

export type WhoopConnection = {
  id: string
  user_id: string
  whoop_user_id: string
  connected_at: string
  last_synced_at: string | null
}

export type WhoopDaily = {
  id: string
  user_id: string
  date: string
  recovery_score: number
  hrv_ms: number | null
  resting_hr: number | null
  sleep_performance: number | null
  strain_score: number | null
  synced_at: string
}

// Unified activity feed item type
export type FeedItemType = 'message' | 'call_scheduled' | 'activity_shared' | 'race_shared'

export type FeedItem = {
  id: string
  type: FeedItemType
  timestamp: string
  actor_name: string | null
  actor_avatar: string | null
  content: string
  href?: string
  meta?: Record<string, unknown>
}

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile
        Insert: Omit<Profile, 'created_at' | 'updated_at'>
        Update: Partial<Omit<Profile, 'id' | 'created_at' | 'updated_at'>>
      }
      invites: {
        Row: {
          id: string; token: string; email: string; role: UserRole
          invited_by: string | null; accepted_at: string | null
          expires_at: string; created_at: string
        }
        Insert: Omit<Database['public']['Tables']['invites']['Row'], 'id' | 'created_at'>
        Update: Partial<Database['public']['Tables']['invites']['Insert']>
      }
      conversations: {
        Row: Conversation
        Insert: Omit<Conversation, 'id' | 'created_at'>
        Update: never
      }
      messages: {
        Row: Message
        Insert: Omit<Message, 'id' | 'created_at'>
        Update: Pick<Message, 'read_at'>
      }
      calls: {
        Row: Call
        Insert: Omit<Call, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Pick<Call, 'scheduled_at' | 'duration_minutes' | 'status' | 'cancelled_by' | 'notes'>>
      }
      mentor_assignments: {
        Row: MentorAssignment
        Insert: Omit<MentorAssignment, 'id' | 'assigned_at'>
        Update: Partial<Pick<MentorAssignment, 'last_contact_at'>>
      }
      activities: {
        Row: Activity
        Insert: Omit<Activity, 'id' | 'created_at'>
        Update: Partial<Omit<Activity, 'id' | 'user_id' | 'created_at'>>
      }
      races: {
        Row: Race
        Insert: Omit<Race, 'id' | 'created_at'>
        Update: Partial<Omit<Race, 'id' | 'user_id' | 'created_at'>>
      }
      personal_records: {
        Row: PersonalRecord
        Insert: Omit<PersonalRecord, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Pick<PersonalRecord, 'time' | 'set_on'>>
      }
    }
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: { user_role: UserRole; call_status: CallStatus; activity_type: ActivityType }
  }
}
