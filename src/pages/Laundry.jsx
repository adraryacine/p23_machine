import { useMemo, useState } from 'react'
import { WashingMachine, Wind, BellRing, Shirt, MessageCircleOff } from 'lucide-react'
import { useI18n } from '../lib/i18n'
import { useData } from '../lib/data'
import { api, errorKey } from '../lib/api'
import { useToast } from '../components/Toast'
import { PageTitle, Avatar, shortName } from '../components/ui'
import { MACHINES, hasDryer, CONFIG } from '../config'
import { slotStartMs, duration, hh, clock, localParts } from '../lib/time'

const HOUR = 3600000

// Plage d'utilisation d'un appareil pour un créneau
function rangeOf(b, kind) {
  const s = slotStartMs(b.slot_date, b.slot_hour)
  return kind === 'washer' ? [s, s + HOUR] : [s + HOUR, s + 2 * HOUR]
}

export default function Laundry() {
  const { t } = useI18n()
  const { bookings, now, me, pings } = useData()
  const h = localParts(now).h
  const open = h >= CONFIG.firstHour && h < CONFIG.lastHour + 1

  const devices = useMemo(() => {
    const list = []
    for (const kind of ['washer', 'dryer']) {
      for (const m of MACHINES) {
        const relevant = bookings
          .filter((b) => b.status === 'booked' && b.machine === m && (kind === 'washer' || hasDryer(b.slot_hour)))
          .map((b) => ({ b, range: rangeOf(b, kind) }))
          .sort((x, y) => x.range[0] - y.range[0])
        const current = relevant.find((x) => now >= x.range[0] && now < x.range[1])
        const next = relevant.find((x) => x.range[0] > now)
        const prev = [...relevant].reverse().find((x) => x.range[1] <= now && x.range[1] > now - 4 * HOUR)
        list.push({ kind, m, current, next, prev })
      }
    }
    return list
  }, [bookings, now])

  const received = pings.filter((p) => p.to_user === me)

  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle
        title={t('laundry.title')}
        sub={open ? t('laundry.sub_open') : t('laundry.sub_closed', { from: hh(CONFIG.firstHour), to: hh(CONFIG.lastHour + 1) })}
        right={
          <span className="chip bg-surface text-ink shadow-card">
            <span className={`h-1.5 w-1.5 rounded-full ${open ? 'animate-pulse bg-ok' : 'bg-muted'}`} />
            <span className="tnum">{clock(now)}</span>
          </span>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2">
        {devices.map((d) => (
          <DeviceCard key={`${d.kind}-${d.m}`} d={d} />
        ))}
      </div>

      <h2 className="mt-8 text-lg font-bold">{t('laundry.forgotten_title')}</h2>
      <p className="mt-1 text-sm text-muted">{t('laundry.forgotten_sub')}</p>
      <div className="mt-3 space-y-2">
        {devices.filter((d) => d.prev && d.prev.b.user_id !== me).length === 0 ? (
          <div className="card flex items-center gap-3 p-4 text-sm text-muted">
            <MessageCircleOff className="h-5 w-5" />
            {t('laundry.forgotten_none')}
          </div>
        ) : (
          devices.filter((d) => d.prev && d.prev.b.user_id !== me).map((d) => <PingRow key={`p-${d.kind}-${d.m}`} d={d} />)
        )}
      </div>

      {received.length > 0 && (
        <>
          <h2 className="mt-8 text-lg font-bold">{t('laundry.received_title')}</h2>
          <div className="card mt-3 divide-y divide-line">
            {received.map((p) => (
              <div key={p.id} className="flex items-center gap-3 p-4">
                <div className="grid h-9 w-9 place-items-center rounded-xl bg-dry-soft text-dry">
                  <Shirt className="h-4 w-4" />
                </div>
                <p className="min-w-0 flex-1 text-sm">
                  {t(p.kind === 'dryer' ? 'notif.ping_dryer' : 'notif.ping_washer')}
                  {p.from_p?.room && <span className="text-muted"> · {t('common.room')} {p.from_p.room}</span>}
                </p>
                <span className="tnum text-xs text-muted">{clock(Date.parse(p.created_at))}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function DeviceCard({ d }) {
  const { t } = useI18n()
  const { now, me } = useData()
  const washer = d.kind === 'washer'
  const Icon = washer ? WashingMachine : Wind
  const cur = d.current
  const progress = cur ? (now - cur.range[0]) / HOUR : 0

  return (
    <div className="card p-4">
      <div className="flex items-center gap-3">
        <div className={`grid h-11 w-11 place-items-center rounded-2xl ${washer ? 'bg-wash-soft text-wash' : 'bg-dry-soft text-dry'}`}>
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-bold">{t(washer ? 'common.machine_n' : 'common.dryer_n', { n: d.m })}</p>
          <p className={`text-sm font-semibold ${cur ? (washer ? 'text-wash' : 'text-dry') : 'text-ok'}`}>
            {cur ? t('laundry.busy') : t('laundry.free')}
          </p>
        </div>
        {cur && <span className="tnum text-sm font-semibold">{t('laundry.left', { d: duration(cur.range[1] - now) })}</span>}
      </div>

      {cur && (
        <>
          <div className={`mt-4 h-1.5 overflow-hidden rounded-full ${washer ? 'bg-wash-soft' : 'bg-dry-soft'}`}>
            <div className={`h-full rounded-full transition-[width] duration-1000 ${washer ? 'bg-wash' : 'bg-dry'}`} style={{ width: `${progress * 100}%` }} />
          </div>
          <div className="mt-3 flex items-center gap-2 text-sm">
            <Avatar p={cur.b.profile} size="h-6 w-6 text-[10px]" />
            <span className="font-medium">{cur.b.user_id === me ? t('book.you') : shortName(cur.b.profile)}</span>
            <span className="text-muted">· {cur.b.profile?.room}</span>
          </div>
        </>
      )}

      <p className="mt-3 border-t border-line pt-3 text-[13px] text-muted">
        {d.next ? (
          <>
            {t('laundry.next')} <span className="tnum font-semibold text-ink">{clock(d.next.range[0])}</span> ·{' '}
            {d.next.b.user_id === me ? t('book.you') : shortName(d.next.b.profile)}
          </>
        ) : (
          t('laundry.next_none')
        )}
      </p>
    </div>
  )
}

function PingRow({ d }) {
  const { t } = useI18n()
  const { refresh, pings } = useData()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const { b, range } = d.prev
  const already = pings.some((p) => p.booking_id === b.id && p.kind === d.kind && Date.now() - Date.parse(p.created_at) < 10 * 60000)

  const ping = async () => {
    setBusy(true)
    try {
      await api.sendPing(b.id, d.kind)
      toast(t('toast.ping_sent'), { body: t('toast.ping_sent_body', { name: shortName(b.profile) }) })
      refresh()
    } catch (e) {
      toast(t(errorKey(e)), { type: 'error' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card flex items-center gap-3 p-4">
      <Avatar p={b.profile} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">
          {shortName(b.profile)} <span className="font-normal text-muted">· {b.profile?.room}</span>
        </p>
        <p className="text-[13px] text-muted">
          {t(d.kind === 'washer' ? 'laundry.ended_washer' : 'laundry.ended_dryer', { n: d.m, time: clock(range[1]) })}
        </p>
      </div>
      <button onClick={ping} disabled={busy || already} className={already ? 'btn-ghost shrink-0' : 'btn-primary shrink-0'}>
        <BellRing className="h-4 w-4" />
        <span>{already ? t('laundry.pinged') : t('laundry.ping')}</span>
      </button>
    </div>
  )
}
