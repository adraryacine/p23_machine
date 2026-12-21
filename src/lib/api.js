import { supaApi } from './supaApi'

export const api = supaApi

// Traduit une erreur (serveur ou démo) en clé de traduction
const KNOWN = [
  'not_approved', 'invalid_slot', 'outside_window', 'slot_past', 'already_booked', 'slot_taken',
  'no_booking', 'change_locked', 'slot_started', 'swap_invalid', 'swap_locked', 'swap_exists',
  'ping_invalid', 'ping_too_soon', 'not_admin', 'weak_password', 'cannot_self', 'confirm_email_enabled', 'released_wait',
]
export function errorKey(e) {
  const msg = String(e?.message ?? e ?? '')
  const hit = KNOWN.find((k) => msg.includes(k))
  if (hit) return `err.${hit}`
  if (/invalid login credentials/i.test(msg)) return 'err.bad_credentials'
  if (/already registered|already exists/i.test(msg)) return 'err.account_exists'
  if (/password should be at least/i.test(msg)) return 'err.weak_password'
  if (/fetch|network/i.test(msg)) return 'err.network'
  return 'err.generic'
}
