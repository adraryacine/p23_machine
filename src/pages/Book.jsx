import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, Lock, ArrowLeftRight, Info, Check, WashingMachine, Wind } from 'lucide-react'
import { useI18n } from '../lib/i18n'
import { useData } from '../lib/data'
import { api, errorKey } from '../lib/api'
import { useToast } from '../components/Toast'
import { Sheet, Segmented, PageTitle, Avatar, shortName } from '../components/ui'
import { HOURS, MACHINES, hasDryer, CONFIG } from '../config'
import { windowDates, slotStartMs, slotEndMs, canChange, canSwap, hh, slotRange } from '../lib/time'

// embedded = affiché directement sous la carte de l'accueil (sans titre)
export default function Book({ embedded = false }) {
  const { t, dayLabel } = useI18n()
  const { bookings, now, me, myBooking, myReleased } = useData()
  const [params] = useSearchParams()
  const dates = windowDates(now)
  const [day, setDay] = useState(dates.includes(params.get('day')) ? params.get('day') : dates[0])
  const [sel, setSel] = useState(null) // { machine, hour, booking }
  const swapMode = params.get('swap') === '1'

  useEffect(() => {
    if (!dates.includes(day)) setDay(dates[0])
  }, [dates, day])

  const grid = useMemo(() => {
    const map = {}
    for (const b of bookings) if (b.status === 'booked' && b.slot_date === day) map[`${b.machine}-${b.slot_hour}`] = b
    return map
  }, [bookings, day])

  const freeCount = (d) =>
    HOURS.reduce(
      (n, h) =>
        n + MACHINES.filter((m) => slotStartMs(d, h) > now && !bookings.some((b) => b.status === 'booked' && b.slot_date === d && b.slot_hour === h && b.machine === m)).length,
      0,
    )

  const hint = myBooking
    ? swapMode
      ? t('book.hint_swap')
      : canChange(myBooking, now)
        ? t('book.hint_has', { slot: `${dayLabel(myBooking.slot_date, { short: true })} ${hh(myBooking.slot_hour)}` })
        : t('book.hint_locked')
    : myReleased
      ? t('book.hint_released')
      : t('book.hint_none')

  return (
    <div className={embedded ? '' : 'mx-auto max-w-2xl'}>
      {!embedded && <PageTitle title={t('book.title')} sub={t('book.sub', { n: CONFIG.windowDays })} />}

      <Segmented
        value={day}
        onChange={setDay}
        options={dates.map((d) => ({ value: d, label: dayLabel(d, { short: true }), sub: t('book.free_n', { n: freeCount(d) }) }))}
      />

      <div className={`mt-4 flex gap-2.5 rounded-2xl px-4 py-3 text-[13px] leading-snug ${swapMode ? 'bg-accent text-white' : 'bg-accent-soft text-ink'}`}>
        {swapMode ? <ArrowLeftRight className="h-4 w-4 shrink-0" /> : <Info className="h-4 w-4 shrink-0 text-accent" />}
        <p>{hint}</p>
      </div>

      <div className="mt-5 grid grid-cols-[64px_1fr_1fr] gap-2 px-1 text-xs font-semibold text-muted sm:grid-cols-[84px_1fr_1fr]">
        <span />
        {MACHINES.map((m) => (
          <span key={m} className="flex items-center gap-1.5">
            <WashingMachine className="h-3.5 w-3.5" />
            {t('common.machine_n', { n: m })}
          </span>
        ))}
      </div>

      <div className="mt-2 space-y-2">
        {HOURS.map((h) => {
          const start = slotStartMs(day, h)
          const past = start <= now
          const live = now >= start && now < slotEndMs(day, h)
          return (
            <div key={h} className="grid grid-cols-[64px_1fr_1fr] items-stretch gap-2 sm:grid-cols-[84px_1fr_1fr]">
              <div className={`flex flex-col justify-center ${past ? 'opacity-40' : ''}`}>
                <span className="tnum text-[15px] font-bold">{hh(h)}</span>
                <span className="text-[11px] leading-tight text-muted">
                  {hasDryer(h) ? (
                    <span className="flex items-center gap-1">
                      <Wind className="h-3 w-3" /> {hh(h + 1)}
                    </span>
                  ) : (
                    t('book.wash_only')
                  )}
                </span>
              </div>
              {MACHINES.map((m) => (
                <Cell key={m} b={grid[`${m}-${h}`]} past={past} live={live} me={me} onClick={() => setSel({ machine: m, hour: h, booking: grid[`${m}-${h}`] })} />
              ))}
            </div>
          )
        })}
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-4 text-xs text-muted">
        <Legend cls="border border-line bg-surface" label={t('book.legend_free')} />
        <Legend cls="bg-surface2" label={t('book.legend_taken')} />
        <Legend cls="bg-accent" label={t('book.legend_mine')} />
      </div>

      <SlotSheet sel={sel} day={day} onClose={() => setSel(null)} />
    </div>
  )
}

function Legend({ cls, label }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`h-3 w-3 rounded ${cls}`} />
      {label}
    </span>
  )
}

function Cell({ b, past, live, me, onClick }) {
  const { t } = useI18n()
  const mine = b && b.user_id === me
  let cls, content
  if (mine) {
    cls = 'bg-accent text-white shadow-card'
    content = (
      <span className="flex items-center gap-1.5 font-semibold">
        <Check className="h-4 w-4" /> {t('book.you')}
      </span>
    )
  } else if (b) {
    cls = 'bg-surface2'
    content = (
      <span className="min-w-0 text-start leading-tight">
        <span className="block truncate text-[13px] font-semibold">{shortName(b.profile)}</span>
        <span className="block truncate text-[11px] text-muted">{b.profile?.room}</span>
      </span>
    )
  } else if (past) {
    cls = 'bg-transparent border border-dashed border-line'
    content = <span className="text-xs text-muted/60">—</span>
  } else {
    cls = 'border border-line bg-surface hover:border-accent hover:bg-accent-soft'
    content = (
      <span className="flex items-center gap-1 text-[13px] font-semibold text-accent">
        <Plus className="h-4 w-4" /> {t('book.free')}
      </span>
    )
  }
  const disabled = past && !mine && !b
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`relative flex h-14 items-center rounded-xl px-3 transition active:scale-[0.98] ${cls} ${past && !mine ? 'opacity-50' : ''}`}
    >
      {content}
      {live && b && <span className="absolute end-2 top-2 h-1.5 w-1.5 animate-pulse rounded-full bg-ok" />}
    </button>
  )
}

function SlotSheet({ sel, day, onClose }) {
  const { t, dayLabel } = useI18n()
  const { now, me, myBooking, myReleased, swaps, refresh } = useData()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  if (!sel) return <Sheet open={false} onClose={onClose} />

  const { machine, hour, booking } = sel
  const past = slotStartMs(day, hour) <= now
  const run = async (fn, okMsg) => {
    setBusy(true)
    try {
      await fn()
      toast(okMsg, { body: `${dayLabel(day, { short: true })} · ${slotRange(hour)}` })
      refresh()
      onClose()
    } catch (e) {
      toast(t(errorKey(e)), { type: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const Detail = () => (
    <div className="rounded-2xl border border-line p-4">
      <p className="text-sm font-medium text-muted">{dayLabel(day)}</p>
      <p className="tnum mt-1 text-2xl font-extrabold tracking-tight">{slotRange(hour)}</p>
      <div className="mt-3 space-y-2 text-sm">
        <p className="flex items-center gap-2">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-wash-soft text-wash">
            <WashingMachine className="h-4 w-4" />
          </span>
          <span className="tnum">
            {hh(hour)}–{hh(hour + 1)} · {t('common.machine_n', { n: machine })}
          </span>
        </p>
        {hasDryer(hour) ? (
          <p className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-dry-soft text-dry">
              <Wind className="h-4 w-4" />
            </span>
            <span className="tnum">
              {hh(hour + 1)}–{hh(hour + 2)} · {t('common.dryer_n', { n: machine })}
            </span>
          </p>
        ) : (
          <p className="text-[13px] text-muted">{t('phase.no_dryer')}</p>
        )}
      </div>
    </div>
  )

  let title, body
  // 1) Mon créneau
  if (booking && booking.user_id === me) {
    title = t('book.sheet_mine')
    body = (
      <>
        <Detail />
        <p className="mt-4 text-sm text-muted">{canChange(booking, now) ? t('book.mine_hint') : t('home.locked')}</p>
      </>
    )
  }
  // 2) Créneau pris par quelqu'un d'autre → échange ?
  else if (booking) {
    const pending = myBooking && swaps.some((s) => s.status === 'pending' && s.from_booking === myBooking.id && s.to_booking === booking.id)
    const swappable = myBooking && canSwap(myBooking, now) && canSwap(booking, now)
    title = t('book.sheet_taken')
    body = (
      <>
        <div className="mb-3 flex items-center gap-3">
          <Avatar p={booking.profile} />
          <div>
            <p className="font-semibold">{shortName(booking.profile)}</p>
            <p className="text-sm text-muted">
              {t('common.room')} {booking.profile?.room}
            </p>
          </div>
        </div>
        <Detail />
        {swappable ? (
          <>
            <div className="mt-4 flex items-center justify-center gap-3 rounded-2xl bg-surface2 p-3 text-sm font-semibold">
              <span className="tnum">
                {t('book.yours')} {hh(myBooking.slot_hour)} · M{myBooking.machine}
              </span>
              <ArrowLeftRight className="h-4 w-4 text-accent" />
              <span className="tnum">
                {hh(hour)} · M{machine}
              </span>
            </div>
            <button
              disabled={busy || pending}
              onClick={() => run(() => api.requestSwap(booking.id), t('toast.swap_sent'))}
              className="btn-primary mt-4 h-12 w-full"
            >
              <ArrowLeftRight className="h-4 w-4" />
              {pending ? t('book.swap_pending') : t('book.propose_swap')}
            </button>
            <p className="mt-2 text-center text-xs text-muted">{t('book.swap_note')}</p>
          </>
        ) : (
          <p className="mt-4 flex gap-2 text-sm text-muted">
            <Lock className="mt-0.5 h-4 w-4 shrink-0" />
            {!myBooking ? t('book.taken_no_booking') : t('book.swap_locked')}
          </p>
        )}
      </>
    )
  }
  // 3) Créneau libre
  else {
    title = myBooking && canChange(myBooking, now) ? t('book.sheet_move') : t('book.sheet_free')
    let action
    if (past) action = <p className="mt-4 text-sm text-muted">{t('err.slot_past')}</p>
    else if (myReleased) action = <p className="mt-4 text-sm text-muted">{t('book.hint_released')}</p>
    else if (myBooking && !canChange(myBooking, now)) action = <p className="mt-4 flex gap-2 text-sm text-muted"><Lock className="mt-0.5 h-4 w-4 shrink-0" />{t('book.hint_locked')}</p>
    else if (myBooking)
      action = (
        <>
          <p className="mt-4 text-sm text-muted">
            {t('book.move_from', { slot: `${dayLabel(myBooking.slot_date, { short: true })} ${slotRange(myBooking.slot_hour)} · M${myBooking.machine}` })}
          </p>
          <button disabled={busy} onClick={() => run(() => api.moveBooking(machine, day, hour), t('toast.moved'))} className="btn-primary mt-4 h-12 w-full">
            {t('book.move_btn')}
          </button>
        </>
      )
    else
      action = (
        <button disabled={busy} onClick={() => run(() => api.bookSlot(machine, day, hour), t('toast.booked'))} className="btn-primary mt-4 h-12 w-full">
          {t('book.confirm')}
        </button>
      )
    body = (
      <>
        <Detail />
        {action}
      </>
    )
  }

  return (
    <Sheet open onClose={onClose} title={title}>
      {body}
    </Sheet>
  )
}
