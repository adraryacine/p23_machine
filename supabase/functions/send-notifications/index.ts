// Edge Function : envoie les notifications push (rappels, "viens chercher ton linge", échanges).
// Appelée chaque minute par pg_cron (voir supabase/cron.sql) et aussi par le site
// juste après un rappel / une demande d'échange, pour que ce soit instantané.
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const CRON_SECRET = Deno.env.get('CRON_SECRET') ?? ''

webpush.setVapidDetails(
  Deno.env.get('VAPID_SUBJECT') ?? 'mailto:admin@example.com',
  Deno.env.get('VAPID_PUBLIC_KEY')!,
  Deno.env.get('VAPID_PRIVATE_KEY')!,
)

const db = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } })

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
}

type P = Record<string, any>
const h = (n: number) => `${String(n).padStart(2, '0')}:00`

const T: Record<string, Record<string, (p: P) => [string, string]>> = {
  fr: {
    reminder_start: (p) => [`C'est bientôt à toi — ${h(p.hour)}`, `Ton créneau commence dans 5 min. Machine ${p.machine}.`],
    reminder_wash_end: (p) => p.last
      ? ['Lavage terminé dans 5 min', `Viens récupérer ton linge à la machine ${p.machine} et nettoie-la avant de partir.`]
      : ['Lavage terminé dans 5 min', `Passe ton linge au sèche-linge ${p.machine} et nettoie la machine : le suivant arrive.`],
    reminder_dry_end: (p) => ['Séchage terminé dans 5 min', `Viens récupérer ton linge au sèche-linge ${p.machine} et vide le filtre.`],
    ping_washer: (p) => ['Ton linge t’attend 🧺', `Quelqu’un (ch. ${p.room}) attend la machine ${p.machine}. Viens récupérer ton linge.`],
    ping_dryer: (p) => ['Ton linge t’attend 🧺', `Quelqu’un (ch. ${p.room}) attend le sèche-linge ${p.machine}. Viens récupérer ton linge.`],
    swap_request: (p) => ['Demande d’échange', `${p.name} (ch. ${p.room}) te propose son ${h(p.their_hour)} contre ton ${h(p.your_hour)}.`],
    swap_accepted: (p) => ['Échange accepté ✅', `${p.name} a accepté. Ton nouveau créneau : ${h(p.hour)}, machine ${p.machine}.`],
    swap_declined: (p) => ['Échange refusé', `${p.name} a refusé ta demande d’échange.`],
    admin_cancel: (p) => ['Créneau annulé', `L’administration a annulé ton créneau de ${h(p.hour)}.`],
  },
  en: {
    reminder_start: (p) => [`Almost your turn — ${h(p.hour)}`, `Your slot starts in 5 min. Machine ${p.machine}.`],
    reminder_wash_end: (p) => p.last
      ? ['Wash ends in 5 min', `Pick up your laundry from machine ${p.machine} and clean it before leaving.`]
      : ['Wash ends in 5 min', `Move your laundry to dryer ${p.machine} and clean the machine — the next person is coming.`],
    reminder_dry_end: (p) => ['Drying ends in 5 min', `Pick up your laundry from dryer ${p.machine} and empty the lint filter.`],
    ping_washer: (p) => ['Your laundry is waiting 🧺', `Someone (room ${p.room}) is waiting for machine ${p.machine}. Please pick up your laundry.`],
    ping_dryer: (p) => ['Your laundry is waiting 🧺', `Someone (room ${p.room}) is waiting for dryer ${p.machine}. Please pick up your laundry.`],
    swap_request: (p) => ['Swap request', `${p.name} (room ${p.room}) offers their ${h(p.their_hour)} for your ${h(p.your_hour)}.`],
    swap_accepted: (p) => ['Swap accepted ✅', `${p.name} accepted. Your new slot: ${h(p.hour)}, machine ${p.machine}.`],
    swap_declined: (p) => ['Swap declined', `${p.name} declined your swap request.`],
    admin_cancel: (p) => ['Slot cancelled', `The administration cancelled your ${h(p.hour)} slot.`],
  },
  ar: {
    reminder_start: (p) => [`اقترب دورك — ${h(p.hour)}`, `يبدأ موعدك بعد 5 دقائق. الآلة ${p.machine}.`],
    reminder_wash_end: (p) => p.last
      ? ['ينتهي الغسيل بعد 5 دقائق', `تعال لأخذ ملابسك من الآلة ${p.machine} ونظّفها قبل المغادرة.`]
      : ['ينتهي الغسيل بعد 5 دقائق', `انقل ملابسك إلى المجفف ${p.machine} ونظّف الآلة، الشخص التالي قادم.`],
    reminder_dry_end: (p) => ['ينتهي التجفيف بعد 5 دقائق', `تعال لأخذ ملابسك من المجفف ${p.machine} ونظّف الفلتر.`],
    ping_washer: (p) => ['ملابسك في انتظارك 🧺', `شخص من الغرفة ${p.room} ينتظر الآلة ${p.machine}. تعال لأخذ ملابسك.`],
    ping_dryer: (p) => ['ملابسك في انتظارك 🧺', `شخص من الغرفة ${p.room} ينتظر المجفف ${p.machine}. تعال لأخذ ملابسك.`],
    swap_request: (p) => ['طلب تبادل', `${p.name} (الغرفة ${p.room}) يقترح موعده ${h(p.their_hour)} مقابل موعدك ${h(p.your_hour)}.`],
    swap_accepted: (p) => ['تم قبول التبادل ✅', `${p.name} وافق. موعدك الجديد: ${h(p.hour)}، الآلة ${p.machine}.`],
    swap_declined: (p) => ['تم رفض التبادل', `${p.name} رفض طلب التبادل.`],
    admin_cancel: (p) => ['تم إلغاء الموعد', `ألغت الإدارة موعدك على الساعة ${h(p.hour)}.`],
  },
  ro: {
    reminder_start: (p) => [`Urmezi în curând — ${h(p.hour)}`, `Intervalul tău începe în 5 min. Mașina ${p.machine}.`],
    reminder_wash_end: (p) => p.last
      ? ['Spălarea se termină în 5 min', `Ridică-ți rufele de la mașina ${p.machine} și curăț-o înainte să pleci.`]
      : ['Spălarea se termină în 5 min', `Mută rufele în uscătorul ${p.machine} și curăță mașina — urmează altcineva.`],
    reminder_dry_end: (p) => ['Uscarea se termină în 5 min', `Ridică-ți rufele din uscătorul ${p.machine} și golește filtrul.`],
    ping_washer: (p) => ['Rufele te așteaptă 🧺', `Cineva (camera ${p.room}) așteaptă mașina ${p.machine}. Vino după rufe.`],
    ping_dryer: (p) => ['Rufele te așteaptă 🧺', `Cineva (camera ${p.room}) așteaptă uscătorul ${p.machine}. Vino după rufe.`],
    swap_request: (p) => ['Cerere de schimb', `${p.name} (camera ${p.room}) îți oferă ${h(p.their_hour)} în schimbul ${h(p.your_hour)}.`],
    swap_accepted: (p) => ['Schimb acceptat ✅', `${p.name} a acceptat. Noul tău interval: ${h(p.hour)}, mașina ${p.machine}.`],
    swap_declined: (p) => ['Schimb refuzat', `${p.name} a refuzat cererea ta de schimb.`],
    admin_cancel: (p) => ['Interval anulat', `Administrația ți-a anulat intervalul de la ${h(p.hour)}.`],
  },
}

const URLS: Record<string, string> = { swap_request: '/echanges', swap_accepted: '/', swap_declined: '/echanges' }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  // Autorisé : pg_cron (secret) ou n'importe quel étudiant connecté
  let allowed = Boolean(CRON_SECRET) && req.headers.get('x-cron-secret') === CRON_SECRET
  if (!allowed) {
    const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '')
    if (token) {
      const { data } = await db.auth.getUser(token)
      allowed = Boolean(data?.user)
    }
  }
  if (!allowed) return new Response('unauthorized', { status: 401, headers: cors })

  const { data: items, error } = await db.rpc('claim_notifications')
  if (error) return new Response(error.message, { status: 500, headers: cors })
  if (!items?.length) return Response.json({ sent: 0 }, { headers: cors })

  const userIds = [...new Set(items.map((i: P) => i.user_id))]
  const { data: subs } = await db.from('push_subscriptions').select('*').in('user_id', userIds)

  let sent = 0
  await Promise.all(items.map(async (item: P) => {
    const make = (T[item.lang] ?? T.fr)[item.kind] ?? T.fr[item.kind]
    if (!make) return
    const [title, body] = make(item.payload ?? {})
    const msg = JSON.stringify({ title, body, tag: `${item.kind}-${item.id}`, url: URLS[item.kind] ?? '/' })
    for (const s of (subs ?? []).filter((s: P) => s.user_id === item.user_id)) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, msg, { TTL: 600 })
        sent++
      } catch (e: any) {
        // Abonnement expiré (téléphone changé, notifs désactivées) → on nettoie
        if (e?.statusCode === 404 || e?.statusCode === 410) {
          await db.from('push_subscriptions').delete().eq('endpoint', s.endpoint)
        }
      }
    }
  }))

  return Response.json({ items: items.length, sent }, { headers: cors })
})
