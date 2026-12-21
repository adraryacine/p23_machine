import { Routes, Route, Navigate } from 'react-router-dom'
import { useSession } from './lib/session'
import { DataProvider } from './lib/data'
import Layout from './components/Layout'
import { Spinner } from './components/ui'
import Login from './pages/Login'
import Register from './pages/Register'
import Pending from './pages/Pending'
import Home from './pages/Home'
import Book from './pages/Book'
import Laundry from './pages/Laundry'
import Swaps from './pages/Swaps'
import Profile from './pages/Profile'
import Admin from './pages/Admin'

export default function App() {
  const { profile, userId, loading, isAdmin } = useSession()

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center">
        <Spinner />
      </div>
    )
  }

  if (!userId || !profile) {
    return (
      <Routes>
        <Route path="/inscription" element={<Register />} />
        <Route path="*" element={<Login />} />
      </Routes>
    )
  }

  if (profile.status !== 'approved') return <Pending />

  return (
    <DataProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="reserver" element={<Book />} />
          <Route path="buanderie" element={<Laundry />} />
          <Route path="echanges" element={<Swaps />} />
          <Route path="profil" element={<Profile />} />
          {isAdmin && <Route path="admin" element={<Admin />} />}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </DataProvider>
  )
}
