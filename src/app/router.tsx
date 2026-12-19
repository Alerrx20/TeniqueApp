import { createBrowserRouter } from 'react-router'
import { AppShell } from './layout/AppShell'
import {
  ChefPage,
  HomePage,
  MyKitchenPage,
  PrivacyPage,
  ProfilePage,
  RecipeEditorPage,
  RecipePage,
  SearchPage,
  ShoppingListPage,
} from './lazyPages'
import { CookingModePage } from '../features/cooking/CookingModePage'
import { OnboardingPage } from '../features/profile/OnboardingPage'
import { LoginPage } from '../features/auth/LoginPage'
import { SignupPage } from '../features/auth/SignupPage'
import { ForgotPasswordPage } from '../features/auth/ForgotPasswordPage'
import { NewPasswordPage } from '../features/auth/NewPasswordPage'

export const router = createBrowserRouter(
  [
    {
      element: <AppShell />,
      children: [
        { index: true, element: <HomePage /> },
        { path: 'search', element: <SearchPage /> },
        { path: 'recipe/new', element: <RecipeEditorPage /> },
        { path: 'recipe/:id', element: <RecipePage /> },
        { path: 'recipe/:id/edit', element: <RecipeEditorPage /> },
        { path: 'chef', element: <ChefPage /> },
        { path: 'list', element: <ShoppingListPage /> },
        { path: 'my-kitchen', element: <MyKitchenPage /> },
        { path: 'profile', element: <ProfilePage /> },
        { path: 'privacy', element: <PrivacyPage /> },
        { path: '*', element: <HomePage /> },
      ],
    },
    // Full-screen pages, without navigation
    { path: 'cook/:id', element: <CookingModePage /> },
    { path: 'welcome', element: <OnboardingPage /> },
    { path: 'login', element: <LoginPage /> },
    { path: 'signup', element: <SignupPage /> },
    { path: 'forgot-password', element: <ForgotPasswordPage /> },
    { path: 'new-password', element: <NewPasswordPage /> },
  ],
  { basename: import.meta.env.BASE_URL },
)
