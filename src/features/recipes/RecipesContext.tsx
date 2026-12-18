import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { isBackendEnabled } from '../../shared/lib/supabase'
import { usePersistentState } from '../../shared/hooks/usePersistentState'
import { useAuth } from '../auth/AuthContext'
import { SAMPLE_RECIPES } from './data/sample-recipes'
import { deleteRecipe, fetchRecipes, saveRecipe, type RecipeDraft } from './data/recipesRepository'
import type { Recipe } from './domain/recipe'

interface RecipesApi {
  /** Published recipes plus the signed-in user's drafts */
  recipes: Recipe[]
  /** What everyone sees: search, home, the chef's catalogue */
  published: Recipe[]
  /** True until the first answer from the server (the cached copy is shown meanwhile) */
  loading: boolean
  recipeById: (id: string | undefined) => Recipe | undefined
  /** Recipes written by the signed-in user, drafts included */
  mine: Recipe[]
  refresh: () => Promise<void>
  /** Creates (id null) or updates a recipe; returns its id once the list is up to date */
  save: (id: string | null, draft: RecipeDraft) => Promise<string>
  remove: (id: string) => Promise<void>
}

/** Last catalogue received, so the PWA opens instantly and works offline */
const CACHE_KEY = 'tenique.recipes.v1'

const Ctx = createContext<RecipesApi | null>(null)

export function RecipesProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth()
  const userId = user?.id ?? null
  const [cached, setCached] = usePersistentState<Recipe[]>(CACHE_KEY, SAMPLE_RECIPES)
  /** User the last finished fetch was made for (undefined: none yet). Drafts are per user, so a new user means loading again */
  const [fetchedFor, setFetchedFor] = useState<string | null | undefined>(undefined)
  const loading = isBackendEnabled && fetchedFor !== userId
  /** Only the newest request may write the list, so an older answer can't bring back a deleted recipe */
  const lastRequest = useRef(0)

  // The cache may still hold the drafts of whoever was signed in before: only the author sees them
  const recipes = useMemo(
    () =>
      isBackendEnabled ? cached.filter((r) => r.status === 'published' || (userId && r.authorId === userId)) : SAMPLE_RECIPES,
    [cached, userId],
  )

  const refresh = useCallback(async () => {
    if (!isBackendEnabled) return
    const request = ++lastRequest.current
    try {
      const list = await fetchRecipes()
      if (request === lastRequest.current) setCached(list)
    } catch {
      // Keep showing the cached copy; the error is already logged
    } finally {
      if (request === lastRequest.current) setFetchedFor(userId)
    }
  }, [setCached, userId])

  // Reload when the session is known and whenever the user changes (drafts are per user)
  useEffect(() => {
    if (!authLoading) void refresh()
  }, [authLoading, userId, refresh])

  const api = useMemo<RecipesApi>(
    () => ({
      recipes,
      published: recipes.filter((r) => r.status === 'published'),
      loading,
      recipeById: (id) => (id ? recipes.find((r) => r.id === id) : undefined),
      mine: userId ? recipes.filter((r) => r.authorId === userId) : [],
      refresh,
      save: async (id, draft) => {
        const saved = await saveRecipe(id, draft)
        await refresh()
        return saved
      },
      remove: async (id) => {
        await deleteRecipe(id)
        lastRequest.current++
        setCached((list) => list.filter((r) => r.id !== id))
      },
    }),
    [recipes, loading, userId, refresh, setCached],
  )

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

export function useRecipes() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useRecipes must be used inside <RecipesProvider>')
  return ctx
}
