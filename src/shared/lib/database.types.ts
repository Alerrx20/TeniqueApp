/*
 * Types for the Supabase schema in supabase/migrations.
 * Can be regenerated with: npx supabase gen types typescript --linked > src/shared/lib/database.types.ts
 */
import type { Allergen, Diet } from '../../features/recipes/domain/recipe'

export type UnitSystem = 'metric' | 'imperial'
export type MediaKind = 'avatar' | 'recipe' | 'step'

export type ProfileRow = {
  id: string
  display_name: string
  avatar_url: string | null
  bio: string
  locale: string
  units: UnitSystem
  diets: Diet[]
  household_servings: number
  created_at: string
  updated_at: string
}

export type UserHealthRow = {
  user_id: string
  allergies: Allergen[]
  consent_at: string
  updated_at: string
}

export type FavoriteRow = {
  user_id: string
  recipe_id: string
  created_at: string
}

export type MediaRow = {
  id: string
  owner_id: string
  object_key: string
  kind: MediaKind
  content_type: string
  bytes: number
  created_at: string
}

export type ChefUsageRow = {
  user_id: string
  day: string
  messages: number
}

type Table<Row, Required extends keyof Row> = {
  Row: Row
  Insert: Pick<Row, Required> & Partial<Row>
  Update: Partial<Row>
  Relationships: []
}

export type Database = {
  public: {
    Tables: {
      profiles: Table<ProfileRow, 'id'>
      user_health: Table<UserHealthRow, 'user_id' | 'consent_at'>
      favorites: Table<FavoriteRow, 'user_id' | 'recipe_id'>
      media: Table<MediaRow, 'owner_id' | 'object_key' | 'kind' | 'content_type' | 'bytes'>
      chef_usage: Table<ChefUsageRow, 'user_id' | 'day'>
    }
    Views: { [_ in never]: never }
    Functions: {
      chef_consume: { Args: { p_user: string; p_limit: number }; Returns: number }
      chef_refund: { Args: { p_user: string }; Returns: undefined }
    }
    Enums: {
      allergen: Allergen
      diet: Diet
      unit_system: UnitSystem
      media_kind: MediaKind
    }
    CompositeTypes: { [_ in never]: never }
  }
}
