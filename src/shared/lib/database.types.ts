/*
 * Types for the Supabase schema in supabase/migrations.
 * Can be regenerated with: npx supabase gen types typescript --linked > src/shared/lib/database.types.ts
 */
import type { Allergen, Category, Diet, Difficulty, RecipeStatus, Unit } from '../../features/recipes/domain/recipe'

export type UnitSystem = 'metric' | 'imperial'
export type MediaKind = 'avatar' | 'recipe' | 'step'
export type RecipeSource = 'tenique' | 'original' | 'text' | 'photo' | 'book' | 'web' | 'video'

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
  /** Null once the account is deleted, until the daily clean-up removes the file */
  owner_id: string | null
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

export type RecipeRow = {
  id: string
  author_id: string | null
  official: boolean
  author_name: string | null
  author_color: string | null
  title: string
  description: string
  region: string
  category: Category
  minutes: number
  difficulty: Difficulty
  servings: number
  price_per_serving: number | null
  diets: Diet[]
  allergens: Allergen[]
  ai_generated: boolean
  tone: string[]
  photo_url: string | null
  status: RecipeStatus
  published_at: string | null
  source: RecipeSource
  source_url: string | null
  source_name: string | null
  rating: number
  rating_count: number
  created_at: string
  updated_at: string
}

export type RecipeIngredientRow = {
  recipe_id: string
  position: number
  quantity: number
  unit: Unit
  name: string
  note: string | null
}

export type RecipeStepRow = {
  recipe_id: string
  position: number
  body: string
  ingredient_positions: number[]
  photo_url: string | null
}

type Table<Row, Required extends keyof Row, Rels extends Rel[] = []> = {
  Row: Row
  Insert: Pick<Row, Required> & Partial<Row>
  Update: Partial<Row>
  Relationships: Rels
}

type Rel = {
  foreignKeyName: string
  columns: string[]
  isOneToOne: boolean
  referencedRelation: string
  referencedColumns: string[]
}

export type Database = {
  public: {
    Tables: {
      profiles: Table<ProfileRow, 'id'>
      user_health: Table<UserHealthRow, 'user_id' | 'consent_at'>
      favorites: Table<FavoriteRow, 'user_id' | 'recipe_id'>
      media: Table<MediaRow, 'owner_id' | 'object_key' | 'kind' | 'content_type' | 'bytes'>
      chef_usage: Table<ChefUsageRow, 'user_id' | 'day'>
      recipes: Table<
        RecipeRow,
        'title' | 'category' | 'minutes' | 'servings',
        [
          {
            foreignKeyName: 'recipes_author_id_fkey'
            columns: ['author_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      >
      recipe_ingredients: Table<
        RecipeIngredientRow,
        'recipe_id' | 'position' | 'quantity' | 'unit' | 'name',
        [
          {
            foreignKeyName: 'recipe_ingredients_recipe_id_fkey'
            columns: ['recipe_id']
            isOneToOne: false
            referencedRelation: 'recipes'
            referencedColumns: ['id']
          },
        ]
      >
      recipe_steps: Table<
        RecipeStepRow,
        'recipe_id' | 'position' | 'body',
        [
          {
            foreignKeyName: 'recipe_steps_recipe_id_fkey'
            columns: ['recipe_id']
            isOneToOne: false
            referencedRelation: 'recipes'
            referencedColumns: ['id']
          },
        ]
      >
    }
    Views: { [_ in never]: never }
    Functions: {
      chef_consume: { Args: { p_user: string; p_limit: number }; Returns: number }
      my_profile: { Args: Record<string, never>; Returns: ProfileRow[] }
      chef_refund: { Args: { p_user: string }; Returns: undefined }
      save_recipe: {
        Args: { p_id: string | null; p_recipe: Record<string, unknown>; p_ingredients: unknown[]; p_steps: unknown[] }
        Returns: string
      }
    }
    Enums: {
      allergen: Allergen
      diet: Diet
      unit_system: UnitSystem
      media_kind: MediaKind
      recipe_category: Category
      recipe_difficulty: Difficulty
      ingredient_unit: Unit
      recipe_status: RecipeStatus
      recipe_source: RecipeSource
    }
    CompositeTypes: { [_ in never]: never }
  }
}
