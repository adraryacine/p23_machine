import { supabase } from './supabase'
import { loginEmail, normRoom } from './ident'

const BOOKING_COLS =
  'id,user_id,machine,slot_date,slot_hour,starts_at,ends_at,status,released_at,profile:profiles(first_name,last_name,room)'
const MINI_BOOKING = 'id,machine,slot_date,slot_hour,status'
const MINI_PROFILE = 'first_name,last_name,room'

async function rpc(fn, args) {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw new Error(error.message)
  return data
}

async function q(promise) {
  const { data, error } = await promise
  if (error) throw new Error(error.message)
  return data
}

// Envoi immédiat des notifications en attente (sinon le cron passe dans la minute)
const kick = () => supabase.functions.invoke('send-notifications', { body: {} }).catch(() => {})

export const supaApi = {
  mode: 'live',

  async getSessionUserId() {
    const { data } = await supabase.auth.getSession()
    return data.session?.user?.id ?? null
  },
  onAuthChange(cb) {
    const { data } = supabase.auth.onAuthStateChange((_e, s) => cb(s?.user?.id ?? null))
    return () => data.subscription.unsubscribe()
  },
  async signIn({ room, first, password }) {
    const { error } = await supabase.auth.signInWithPassword({ email: loginEmail(room, first), password })
    if (error) throw new Error(error.message)
  },
  async signUp({ first, last, room, password, lang }) {
    const { data, error } = await supabase.auth.signUp({
      email: loginEmail(room, first),
      password,
      options: { data: { first_name: first.trim(), last_name: last.trim(), room: normRoom(room), lang } },
    })
    if (error) throw new Error(error.message)
    // Si la confirmation e-mail est activée dans Supabase, pas de session → voir README
    if (!data.session) throw new Error('confirm_email_enabled')
  },
  signOut: () => supabase.auth.signOut(),

  getProfile: (id) => q(supabase.from('profiles').select('*').eq('id', id).maybeSingle()),

  listBookings: (dates) =>
    q(supabase.from('bookings').select(BOOKING_COLS).in('slot_date', dates).in('status', ['booked', 'released'])),

  bookSlot: (machine, date, hour) => rpc('book_slot', { p_machine: machine, p_date: date, p_hour: hour }),
  moveBooking: (machine, date, hour) => rpc('move_booking', { p_machine: machine, p_date: date, p_hour: hour }),
  releaseBooking: () => rpc('release_booking'),

  listSwaps: () =>
    q(
      supabase
        .from('swap_requests')
        .select(
          `*, from_b:bookings!swap_requests_from_booking_fkey(${MINI_BOOKING}), to_b:bookings!swap_requests_to_booking_fkey(${MINI_BOOKING}),` +
            ` from_p:profiles!swap_requests_from_user_fkey(${MINI_PROFILE}), to_p:profiles!swap_requests_to_user_fkey(${MINI_PROFILE})`,
        )
        .order('created_at', { ascending: false })
        .limit(40),
    ),
  async requestSwap(targetId) {
    await rpc('request_swap', { p_target: targetId })
    kick()
  },
  async respondSwap(id, accept) {
    await rpc('respond_swap', { p_id: id, p_accept: accept })
    kick()
  },
  cancelSwap: (id) => rpc('cancel_swap', { p_id: id }),

  async sendPing(bookingId, kind) {
    await rpc('send_ping', { p_booking: bookingId, p_kind: kind })
    kick()
  },
  listPings: (me) =>
    q(
      supabase
        .from('pings')
        .select(`*, from_p:profiles!pings_from_user_fkey(${MINI_PROFILE})`)
        .or(`to_user.eq.${me},from_user.eq.${me}`)
        .gte('created_at', new Date(Date.now() - 24 * 3600000).toISOString())
        .order('created_at', { ascending: false }),
    ),

  setLang: (lang) => rpc('set_my_lang', { p_lang: lang }),
  savePush: (sub) => rpc('save_push_subscription', { p_endpoint: sub.endpoint, p_p256dh: sub.keys.p256dh, p_auth: sub.keys.auth }),
  removePush: (endpoint) => rpc('remove_push_subscription', { p_endpoint: endpoint }),

  admin: {
    listProfiles: () => q(supabase.from('profiles').select('*').order('created_at', { ascending: false })),
    setStatus: (id, status) => rpc('admin_set_status', { p_user: id, p_status: status }),
    setAdmin: (id, value) => rpc('admin_set_admin', { p_user: id, p_value: value }),
    resetPassword: (id, password) => rpc('admin_reset_password', { p_user: id, p_password: password }),
    deleteUser: (id) => rpc('admin_delete_user', { p_user: id }),
    async cancelBooking(id) {
      await rpc('admin_cancel_booking', { p_id: id })
      kick()
    },
  },

  // Temps réel : cb({ table, type, row })
  subscribe(cb) {
    const ch = supabase.channel(`lavo-${Math.random().toString(36).slice(2)}`)
    for (const table of ['bookings', 'swap_requests', 'pings']) {
      ch.on('postgres_changes', { event: '*', schema: 'public', table }, (p) =>
        cb({ table, type: p.eventType, row: p.new }),
      )
    }
    ch.subscribe()
    return () => supabase.removeChannel(ch)
  },
}
