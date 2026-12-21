import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { api } from './api'
import { useSession } from './session'
import { useI18n } from './i18n'
import { useToast } from '../components/Toast'
import { windowDates, todayStr, isActive, releasedToday, slotStartMs, hh } from './time'
import { hasDryer } from '../config'

const DataContext = createContext(null)
const MIN = 60000

export function DataProvider({ children }) {
  const { profile } = useSession()
  const { t } = useI18n()
  const toast = useToast()
  const [now, setNow] = useState(Date.now())
  const [bookings, setBookings] = useState([])
  const [swaps, setSwaps] = useState([])
  const [pings, setPings] = useState([])
  const [loaded, setLoaded] = useState(false)
  const me = profile?.id
  const approved = profile?.status === 'approved'
  const day = todayStr(now)

  useEffect(() => {
    const iv = setInterval(() => setNow(Date.now()), 5000)
    return () => clearInterval(iv)
  }, [])

  const refresh = useCallback(async () => {
    if (!me || !approved) return
    try {
      const [b, s, p] = await Promise.all([api.listBookings(windowDates()), api.listSwaps(me), api.listPings(me)])
      setBookings(b)
      setSwaps(s)
      setPings(p)
      setLoaded(true)
    } catch {
      /* réseau instable : on réessaie au prochain cycle */
    }
  }, [me, approved, day]) // eslint-disable-line react-hooks/exhaustive-deps

  // Notifications "in-app" quand quelque chose me concerne
  const onEvent = useRef(() => {})
  onEvent.current = (e) => {
    const r = e.row ?? {}
    if (e.table === 'pings' && e.type === 'INSERT' && r.to_user === me) {
      const title = t('notif.ping_title')
      const body = t(r.kind === 'dryer' ? 'notif.ping_dryer' : 'notif.ping_washer')
      toast(title, { type: 'info', body, duration: 8000 })
    }
    if (e.table === 'swap_requests' && e.type === 'INSERT' && r.to_user === me) {
      toast(t('notif.swap_request_title'), { type: 'info', body: t('notif.swap_request_body'), duration: 8000 })
    }
    if (e.table === 'swap_requests' && e.type === 'UPDATE' && r.from_user === me && r.status === 'accepted') {
      toast(t('notif.swap_accepted_title'), { type: 'ok', body: t('notif.swap_accepted_body'), duration: 8000 })
    }
  }

  useEffect(() => {
    if (!me || !approved) return
    refresh()
    let timer
    const off = api.subscribe((e) => {
      onEvent.current(e)
      clearTimeout(timer)
      timer = setTimeout(refresh, 250)
    })
    const iv = setInterval(refresh, 30000)
    const onFocus = () => refresh()
    window.addEventListener('focus', onFocus)
    return () => {
      off()
      clearInterval(iv)
      clearTimeout(timer)
      window.removeEventListener('focus', onFocus)
    }
  }, [me, approved, refresh])

  const myBooking = useMemo(
    () => bookings.find((b) => b.user_id === me && b.status === 'booked' && isActive(b, now)) ?? null,
    [bookings, me, now],
  )
  const myReleased = useMemo(
    () => bookings.find((b) => b.user_id === me && releasedToday(b, now)) ?? null,
    [bookings, me, now],
  )
  const incoming = useMemo(() => swaps.filter((s) => s.to_user === me && s.status === 'pending'), [swaps, me])

  useReminders(myBooking, now)

  const value = { now, bookings, swaps, pings, loaded, refresh, me, myBooking, myReleased, incoming }
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export const useData = () => useContext(DataContext)

// Les 3 rappels, affichés aussi quand l'appli est ouverte.
// En mode réel, la notification système vient du serveur (push) même appli fermée.
function useReminders(b, now) {
  const { t } = useI18n()
  const toast = useToast()
  useEffect(() => {
    if (!b) return
    const s = slotStartMs(b.slot_date, b.slot_hour)
    const last = !hasDryer(b.slot_hour)
    const events = [
      { kind: 'start', at: s - 5 * MIN },
      { kind: last ? 'wash_end_last' : 'wash_end', at: s + 55 * MIN },
      ...(last ? [] : [{ kind: 'dry_end', at: s + 115 * MIN }]),
    ]
    for (const ev of events) {
      if (now < ev.at || now > ev.at + 10 * MIN) continue
      const key = `lavo-rem-${b.id}-${ev.kind}-${s}`
      try {
        if (localStorage.getItem(key)) continue
        localStorage.setItem(key, '1')
      } catch {
        continue
      }
      const vars = { machine: b.machine, hour: hh(b.slot_hour) }
      const title = t(`rem.${ev.kind}.title`, vars)
      const body = t(`rem.${ev.kind}.body`, vars)
      toast(title, { type: 'info', body, duration: 12000 })
    }
  }, [b, now, t, toast])
}
