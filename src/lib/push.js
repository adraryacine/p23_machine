import { api } from './api'

const VAPID = import.meta.env.VITE_VAPID_PUBLIC_KEY

export const pushSupported = () =>
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'Notification' in window && 'PushManager' in window

export const isStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true

export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent)

export const notifPermission = () => (typeof Notification === 'undefined' ? 'unsupported' : Notification.permission)

export function registerSW() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  }
}

function b64ToUint8(base64) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4)
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)))
}

// Demande la permission + abonne le téléphone aux notifications push
export async function enablePush() {
  if (!pushSupported()) throw new Error('unsupported')
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') throw new Error('denied')
  if (!VAPID) throw new Error('no_vapid')
  const reg = await navigator.serviceWorker.ready
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToUint8(VAPID) }))
  await api.savePush(sub.toJSON())
  return 'push'
}

// Permission déjà accordée : (ré)abonne ce téléphone au compte connecté, sans redemander
export async function syncPush() {
  if (!VAPID || !pushSupported() || Notification.permission !== 'granted') return
  try {
    const reg = await navigator.serviceWorker.ready
    const sub =
      (await reg.pushManager.getSubscription()) ??
      (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToUint8(VAPID) }))
    await api.savePush(sub.toJSON())
  } catch {
    /* sera retenté à la prochaine ouverture */
  }
}

export async function disablePush() {
  if (!pushSupported()) return
  const reg = await navigator.serviceWorker.getRegistration()
  const sub = await reg?.pushManager.getSubscription()
  if (sub) {
    await api.removePush(sub.endpoint).catch(() => {})
    await sub.unsubscribe()
  }
}

// Notification système affichée par le site lui-même (démo, ou appli ouverte)
export async function localNotify(title, body, url = '/') {
  if (notifPermission() !== 'granted') return
  try {
    const reg = await navigator.serviceWorker.getRegistration()
    if (reg) await reg.showNotification(title, { body, icon: '/icons/icon-192.png', badge: '/icons/badge-96.png', data: { url } })
    else new Notification(title, { body, icon: '/icons/icon-192.png' })
  } catch {
    /* navigateur sans support */
  }
}
