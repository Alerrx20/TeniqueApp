import { lazy } from 'react'

/*
 * Each screen is its own chunk, so the first open only downloads the screen
 * being shown (its skeleton covers the wait). The rest are prefetched when idle.
 */
const loaders = {
  home: () => import('../features/home/HomePage').then((m) => ({ default: m.HomePage })),
  search: () => import('../features/search/SearchPage').then((m) => ({ default: m.SearchPage })),
  recipe: () => import('../features/recipes/pages/RecipePage').then((m) => ({ default: m.RecipePage })),
  editor: () =>
    import('../features/recipes/pages/RecipeEditorPage').then((m) => ({ default: m.RecipeEditorPage })),
  chef: () => import('../features/chef/ChefPage').then((m) => ({ default: m.ChefPage })),
  list: () => import('../features/shopping-list/ShoppingListPage').then((m) => ({ default: m.ShoppingListPage })),
  kitchen: () => import('../features/my-kitchen/MyKitchenPage').then((m) => ({ default: m.MyKitchenPage })),
  privacy: () => import('../features/legal/PrivacyPage').then((m) => ({ default: m.PrivacyPage })),
  profile: () => import('../features/profile/ProfilePage').then((m) => ({ default: m.ProfilePage })),
}

export const HomePage = lazy(loaders.home)
export const SearchPage = lazy(loaders.search)
export const RecipePage = lazy(loaders.recipe)
export const RecipeEditorPage = lazy(loaders.editor)
export const ChefPage = lazy(loaders.chef)
export const ShoppingListPage = lazy(loaders.list)
export const MyKitchenPage = lazy(loaders.kitchen)
export const ProfilePage = lazy(loaders.profile)
export const PrivacyPage = lazy(loaders.privacy)

/** Download every screen in the background once the first one is on screen */
export function prefetchPages() {
  const run = () => Object.values(loaders).forEach((load) => void load())
  if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 3000 })
  else setTimeout(run, 1500)
}
