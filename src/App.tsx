import { RouterProvider } from 'react-router'
import { router } from './app/router'
import { AuthProvider } from './features/auth/AuthContext'
import { ProfileProvider } from './features/profile/ProfileContext'

export default function App() {
  return (
    <AuthProvider>
      <ProfileProvider>
        <RouterProvider router={router} />
      </ProfileProvider>
    </AuthProvider>
  )
}
