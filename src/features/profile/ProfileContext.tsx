import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Allergen, Diet } from '../recipes/domain/recipe'
import type { ProfileRow, UnitSystem } from '../../shared/lib/database.types'
import { supabase } from '../../shared/lib/supabase'
import { usePersistentState } from '../../shared/hooks/usePersistentState'
import { useAuth } from '../auth/AuthContext'

export interface Profile {
  name: string
  avatarUrl: string | null
  bio: string
  units: UnitSystem
  diets: Diet[]
  allergies: Allergen[]
  householdServings: number
  favorites: string[]
  /** The user agreed to keep their allergies in their account (health data, GDPR art. 9) */
  healthConsent: boolean
}

/** Fields edited from the profile page */
export type ProfilePatch = Partial<
  Pick<Profile, 'name' | 'avatarUrl' | 'bio' | 'units' | 'diets' | 'householdServings'>
>

interface ProfileApi extends Profile {
  /** Name to show, also for guests */
  displayName: string
  signedIn: boolean
  /** Goes up each time the account's data is loaded, so forms can reset to it */
  syncVersion: number
  toggleAllergy: (a: Allergen) => void
  toggleFavorite: (id: string) => void
  isFavorite: (id: string) => boolean
  /** Saves the changes on the device and, when signed in, in the account. Throws if the account could not be updated */
  updateProfile: (patch: ProfilePatch) => Promise<void>
  /** Turns cloud storage of allergies on (uploads them) or off (deletes them from the account) */
  setHealthConsent: (on: boolean) => Promise<void>
}

const DEFAULT_PROFILE: Profile = {
  name: '',
  avatarUrl: null,
  bio: '',
  units: 'metric',
  diets: [],
  allergies: [],
  householdServings: 2,
  favorites: [],
  healthConsent: false,
}

/** Id of the account whose data was last merged into this device */
const SYNCED_USER_KEY = 'tenique.syncedUser'
/** A profile this young belongs to an account created just now, so the device's preferences are uploaded */
const NEW_ACCOUNT_MS = 15 * 60 * 1000

const Ctx = createContext<ProfileApi | null>(null)

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

const fromRow = (row: ProfileRow): Partial<Profile> => ({
  name: row.display_name,
  avatarUrl: row.avatar_url,
  bio: row.bio,
  units: row.units,
  diets: row.diets,
  householdServings: row.household_servings,
})

const toRow = (patch: ProfilePatch): Partial<ProfileRow> => ({
  display_name: patch.name?.trim(),
  avatar_url: patch.avatarUrl,
  bio: patch.bio?.trim(),
  units: patch.units,
  diets: patch.diets,
  household_servings: patch.householdServings,
})

/** Logs failed background writes; the device copy stays as the source of truth until the next sync */
function logError(what: string, error: unknown) {
  if (error) console.error(`[profile] ${what}`, error)
}

export function ProfileProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const [stored, setProfile] = usePersistentState<Profile>('tenique.profile', DEFAULT_PROFILE)
  // Profiles saved by older versions lack the newer fields
  const profile = useMemo(() => ({ ...DEFAULT_PROFILE, ...stored }), [stored])
  const [syncVersion, setSyncVersion] = useState(0)
  const latest = useRef(profile)
  useEffect(() => {
    latest.current = profile
  }, [profile])

  // Sign-in: merge the account with what this device has. Sign-out: forget the account's data on this device.
  const previousUser = useRef<string | null>(null)
  useEffect(() => {
    const db = supabase
    const prev = previousUser.current
    previousUser.current = userId
    if (prev && !userId) {
      setProfile(DEFAULT_PROFILE)
      localStorage.removeItem(SYNCED_USER_KEY)
      return
    }
    if (!db || !userId) return

    let cancelled = false
    void (async () => {
      const [p, h, f] = await Promise.all([
        // Not a plain select: everyone's name, picture and bio are readable, the rest only by its owner
        db.rpc('my_profile').maybeSingle(),
        db.from('user_health').select('*').eq('user_id', userId).maybeSingle(),
        db.from('favorites').select('recipe_id').eq('user_id', userId),
      ])
      if (cancelled) return
      if (p.error || h.error || f.error || !p.data) {
        logError('sync failed', p.error ?? h.error ?? f.error ?? 'profile row missing')
        return
      }

      const local = { ...DEFAULT_PROFILE, ...latest.current }
      const firstSyncHere = localStorage.getItem(SYNCED_USER_KEY) !== userId
      const isNewAccount = Date.now() - new Date(p.data.created_at).getTime() < NEW_ACCOUNT_MS
      const next: Profile = { ...local, ...fromRow(p.data) }

      // Favorites: the union of both, uploading the ones only this device had
      const cloudFavorites = f.data.map((r) => r.recipe_id)
      const onlyLocal = firstSyncHere ? local.favorites.filter((id) => !cloudFavorites.includes(id)) : []
      next.favorites = [...cloudFavorites, ...onlyLocal]
      if (onlyLocal.length) {
        const { error } = await db
          .from('favorites')
          .insert(onlyLocal.map((recipe_id) => ({ user_id: userId, recipe_id })))
        logError('favorites upload', error)
      }

      // Preferences chosen as a guest move into a brand-new account
      if (firstSyncHere && isNewAccount) {
        next.householdServings = local.householdServings
        next.diets = local.diets.length ? local.diets : next.diets
        next.units = local.units
        const { error } = await db
          .from('profiles')
          .update(toRow({ householdServings: next.householdServings, diets: next.diets, units: next.units }))
          .eq('id', userId)
        logError('preferences upload', error)
      }

      // Allergies: in the account only with consent; otherwise they stay on this device
      if (h.data) {
        next.healthConsent = true
        next.allergies = firstSyncHere ? [...new Set([...h.data.allergies, ...local.allergies])] : h.data.allergies
        if (next.allergies.length !== h.data.allergies.length) {
          const { error } = await db.from('user_health').update({ allergies: next.allergies }).eq('user_id', userId)
          logError('allergies upload', error)
        }
      } else {
        next.healthConsent = false
      }

      if (cancelled) return
      setProfile(next)
      setSyncVersion((v) => v + 1)
      localStorage.setItem(SYNCED_USER_KEY, userId)
    })()

    return () => {
      cancelled = true
    }
  }, [userId, setProfile])

  const api = useMemo<ProfileApi>(() => {
    const db = userId ? supabase : null

    return {
      ...profile,
      displayName: profile.name.trim() || 'Invitado',
      signedIn: Boolean(userId),
      syncVersion,
      isFavorite: (id) => profile.favorites.includes(id),

      toggleFavorite: (id) => {
        const adding = !profile.favorites.includes(id)
        setProfile((p) => ({ ...p, favorites: toggle(p.favorites, id) }))
        if (!db || !userId) return
        const query = adding
          ? db.from('favorites').insert({ user_id: userId, recipe_id: id })
          : db.from('favorites').delete().eq('user_id', userId).eq('recipe_id', id)
        void query.then(({ error }) => logError('favorite', error))
      },

      toggleAllergy: (a) => {
        const allergies = toggle(profile.allergies, a)
        setProfile((p) => ({ ...p, allergies }))
        if (!db || !userId || !profile.healthConsent) return
        void db
          .from('user_health')
          .update({ allergies })
          .eq('user_id', userId)
          .then(({ error }) => logError('allergies', error))
      },

      updateProfile: async (patch) => {
        if (db && userId) {
          const { error } = await db.from('profiles').update(toRow(patch)).eq('id', userId)
          if (error) {
            logError('update', error)
            throw new Error('No se ha podido guardar. Revisa tu conexión e inténtalo de nuevo.')
          }
        }
        setProfile((p) => ({ ...p, ...patch }))
      },

      setHealthConsent: async (on) => {
        if (db && userId) {
          const { error } = on
            ? await db
                .from('user_health')
                .upsert({ user_id: userId, allergies: profile.allergies, consent_at: new Date().toISOString() })
            : await db.from('user_health').delete().eq('user_id', userId)
          if (error) {
            logError('consent', error)
            throw new Error('No se ha podido guardar. Revisa tu conexión e inténtalo de nuevo.')
          }
        }
        setProfile((p) => ({ ...p, healthConsent: on }))
      },
    }
  }, [profile, setProfile, userId, syncVersion])

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

// oxlint-disable-next-line react/only-export-components
export function useProfile() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useProfile must be used inside <ProfileProvider>')
  return v
}
