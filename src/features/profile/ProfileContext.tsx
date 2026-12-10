import { createContext, useContext, useMemo, type ReactNode } from 'react'
import type { Allergen } from '../recipes/domain/recipe'
import { usePersistentState } from '../../shared/hooks/usePersistentState'

interface Profile {
  name: string
  allergies: Allergen[]
  householdServings: number
  favorites: string[]
}

interface ProfileApi extends Profile {
  toggleAllergy: (a: Allergen) => void
  toggleFavorite: (id: string) => void
  isFavorite: (id: string) => boolean
}

const INITIAL_PROFILE: Profile = {
  name: 'Alejandro',
  allergies: ['tree-nuts'],
  householdServings: 2,
  favorites: ['tortilla', 'papas'],
}

const Ctx = createContext<ProfileApi | null>(null)

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = usePersistentState<Profile>('tenique.profile', INITIAL_PROFILE)

  const api = useMemo<ProfileApi>(
    () => ({
      ...profile,
      toggleAllergy: (a) => setProfile((p) => ({ ...p, allergies: toggle(p.allergies, a) })),
      toggleFavorite: (id) => setProfile((p) => ({ ...p, favorites: toggle(p.favorites, id) })),
      isFavorite: (id) => profile.favorites.includes(id),
    }),
    [profile, setProfile],
  )

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

// oxlint-disable-next-line react/only-export-components
export function useProfile() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useProfile must be used inside <ProfileProvider>')
  return v
}
