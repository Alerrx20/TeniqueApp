import { RouterProvider } from 'react-router'
import { router } from './app/router'
import { AuthProvider } from './features/auth/AuthContext'
import { ProfileProvider } from './features/profile/ProfileContext'
import { RecipesProvider } from './features/recipes/RecipesContext'

export default function App() {
  return (
    <AuthProvider>
      <ProfileProvider>
        <RecipesProvider>
          <RouterProvider router={router} />
        </RecipesProvider>
      </ProfileProvider>
    </AuthProvider>
  )
}
