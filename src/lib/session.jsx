import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from './api'
import { useI18n } from './i18n'
import { syncPush } from './push'

const SessionContext = createContext(null)

export function SessionProvider({ children }) {
  const { lang, setLang } = useI18n()
  const [userId, setUserId] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  const loadProfile = useCallback(async (uid) => {
    if (!uid) {
      setProfile(null)
      return null
    }
    const p = await api.getProfile(uid).catch(() => null)
    setProfile(p)
    return p
  }, [])

  useEffect(() => {
    let alive = true
    api.getSessionUserId().then(async (uid) => {
      if (!alive) return
      setUserId(uid)
      await loadProfile(uid)
      if (alive) setLoading(false)
    })
    const off = api.onAuthChange(async (uid) => {
      setUserId(uid)
      await loadProfile(uid)
    })
    return () => {
      alive = false
      off()
    }
  }, [loadProfile])

  // La langue choisie sert aussi pour les notifications push
  useEffect(() => {
    if (profile && profile.lang !== lang) {
      api.setLang(lang).catch(() => {})
      setProfile((p) => (p ? { ...p, lang } : p))
    }
  }, [lang, profile])

  useEffect(() => {
    if (profile?.status === 'approved') syncPush()
  }, [profile?.id, profile?.status])

  const value = {
    userId,
    profile,
    loading,
    isAdmin: Boolean(profile?.is_admin && profile?.status === 'approved'),
    reloadProfile: () => loadProfile(userId),
    signIn: async (form) => {
      await api.signIn(form)
    },
    signUp: async (form) => {
      await api.signUp({ ...form, lang })
    },
    signOut: async () => {
      await api.signOut()
      setUserId(null)
      setProfile(null)
    },
    setLang,
  }
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export const useSession = () => useContext(SessionContext)
