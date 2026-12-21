import { CONFIG, hasDryer } from '../config'

// Toute l'appli raisonne en heure algérienne (UTC+1 fixe), peu importe
// le fuseau du téléphone.
const OFF = CONFIG.tzOffsetMin * 60000
const HOUR = 3600000

export const pad = (n) => String(n).padStart(2, '0')

export function localParts(ms = Date.now()) {
  const d = new Date(ms + OFF)
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), min: d.getUTCMinutes() }
}

export function todayStr(ms = Date.now()) {
  const p = localParts(ms)
  return `${p.y}-${pad(p.m)}-${pad(p.d)}`
}

export function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}

export const windowDates = (ms = Date.now()) =>
  Array.from({ length: CONFIG.windowDays }, (_, i) => addDays(todayStr(ms), i))

export function slotStartMs(date, hour) {
  const [y, m, d] = date.split('-').map(Number)
  return Date.UTC(y, m - 1, d, hour) - OFF
}
export const slotWashEndMs = (date, hour) => slotStartMs(date, hour) + HOUR
export const slotEndMs = (date, hour) => slotStartMs(date, hour) + (hasDryer(hour) ? 2 : 1) * HOUR

export const hh = (h) => `${pad(h)}:00`
export const slotRange = (hour) => `${hh(hour)} – ${hh(hour + (hasDryer(hour) ? 2 : 1))}`

export function clock(ms) {
  const p = localParts(ms)
  return `${pad(p.h)}:${pad(p.min)}`
}

// Règle : on peut déplacer / annuler un créneau jusqu'à la veille (avant minuit).
export const canChange = (b, now = Date.now()) => b.slot_date > todayStr(now)

// Règle : on peut échanger (si l'autre accepte) à tout moment avant le début du créneau.
export const canSwap = (b, now = Date.now()) => slotStartMs(b.slot_date, b.slot_hour) > now

// Minuit prochain = ouverture des nouveaux créneaux
export const nextOpeningMs = (now = Date.now()) => slotStartMs(addDays(todayStr(now), 1), 0)

// A laissé tomber un créneau aujourd'hui → bloqué jusqu'à minuit
export const releasedToday = (b, now = Date.now()) =>
  b.status === 'released' && Boolean(b.released_at) && todayStr(Date.parse(b.released_at)) === todayStr(now)

export const isActive = (b, now = Date.now()) =>
  (b.status === 'booked' || b.status === 'released') && slotEndMs(b.slot_date, b.slot_hour) > now

// Où en est un créneau ? upcoming → washing → drying → done
export function phaseOf(b, now = Date.now()) {
  const s = slotStartMs(b.slot_date, b.slot_hour)
  const w = s + HOUR
  const e = slotEndMs(b.slot_date, b.slot_hour)
  if (now < s) return { phase: 'upcoming', start: s, end: s, left: s - now }
  if (now < w) return { phase: 'washing', start: s, end: w, left: w - now, progress: (now - s) / HOUR }
  if (now < e) return { phase: 'drying', start: w, end: e, left: e - now, progress: (now - w) / HOUR }
  return { phase: 'done', start: e, end: e, left: 0 }
}

// "2 h 05", "14 min", "45 s"
export function duration(ms) {
  const s = Math.max(0, Math.round(ms / 1000))
  if (s < 60) return `${s} s`
  const m = Math.ceil(s / 60)
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  return `${h} h ${pad(m % 60)}`
}
