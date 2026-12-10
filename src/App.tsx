import { RouterProvider } from 'react-router'
import { router } from './app/router'
import { ProfileProvider } from './features/profile/ProfileContext'

export default function App() {
  return (
    <ProfileProvider>
      <RouterProvider router={router} />
    </ProfileProvider>
  )
}
