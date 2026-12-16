import { createBrowserRouter } from 'react-router'
import { AppShell } from './layout/AppShell'
import { ChefPage, HomePage, MyKitchenPage, RecipePage, SearchPage, ShoppingListPage } from './lazyPages'
import { CookingModePage } from '../features/cooking/CookingModePage'
import { OnboardingPage } from '../features/profile/OnboardingPage'

export const router = createBrowserRouter(
  [
    {
      element: <AppShell />,
      children: [
        { index: true, element: <HomePage /> },
        { path: 'search', element: <SearchPage /> },
        { path: 'recipe/:id', element: <RecipePage /> },
        { path: 'chef', element: <ChefPage /> },
        { path: 'list', element: <ShoppingListPage /> },
        { path: 'my-kitchen', element: <MyKitchenPage /> },
        { path: '*', element: <HomePage /> },
      ],
    },
    // Full-screen pages, without navigation
    { path: 'cook/:id', element: <CookingModePage /> },
    { path: 'welcome', element: <OnboardingPage /> },
  ],
  { basename: import.meta.env.BASE_URL },
)
