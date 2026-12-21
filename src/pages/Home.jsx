import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CalendarPlus, ArrowLeftRight, Lock, BellRing, ChevronRight, ChevronDown, Sparkles, Undo2, Shirt, Wind, Clock, Repeat } from 'lucide-react'
import { useI18n } from '../lib/i18n'
import { useSession } from '../lib/session'
import { useData } from '../lib/data'
import { api, errorKey } from '../lib/api'
import { useToast } from '../components/Toast'
import { PhaseBar, Sheet } from '../components/ui'
import NotifCard from '../components/NotifCard'
import Book from './Book'
import { HOURS, MACHINES, hasDryer } from '../config'
import { canChange, phaseOf, duration, hh, slotRange, slotStartMs, windowDates, clock } from '../lib/time'

export default function Home() {
  const { t } = useI18n()
  const { profile } = useSession()
  const { myBooking, myReleased, incoming, pings, me, now } = useData()
  const recentPings = pings.filter((p) => p.to_user === me && now - Date.parse(p.created_at) < 3 * 3600000)

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="mb-2">
        <p className="text-sm font-medium text-muted">{t('home.hello')}</p>
        <h1 className="text-[28px] font-extrabold tracking-tight">
          {profile.first_name} <span className="text-muted/60">·</span> <span className="text-muted">{profile.room}</span>
        </h1>
      </div>

      {incoming.length > 0 && (
        <Link to="/echanges" className="card flex items-center gap-3 border-accent/40 p-4 transition hover:border-accent">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-accent text-white">
            <ArrowLeftRight className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{t('home.incoming_swaps', { n: incoming.length })}</p>
            <p className="text-sm text-muted">{t('home.incoming_swaps_sub')}</p>
          </div>
          <ChevronRight className="h-5 w-5 text-muted rtl:rotate-180" />
        </Link>
      )}

      {recentPings.slice(0, 1).map((p) => (
        <div key={p.id} className="card flex items-start gap-3 border-dry/40 bg-dry-soft/40 p-4">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-dry text-white">
            <Shirt className="h-5 w-5" />
          </div>
          <div>
            <p className="font-semibold">{t('notif.ping_title')}</p>
            <p className="text-sm text-muted">
              {t(p.kind === 'dryer' ? 'notif.ping_dryer' : 'notif.ping_washer')} · {clock(Date.parse(p.created_at))}
            </p>
          </div>
        </div>
      ))}

      {myBooking ? <MyBooking b={myBooking} /> : myReleased ? <Released /> : <NoBooking />}

      <NotifCard />
      <Rules />
    </div>
  )
}

function MyBooking({ b }) {
  const { t, dayLabel } = useI18n()
  const { now, refresh } = useData()
  const toast = useToast()
  const navigate = useNavigate()
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const ph = phaseOf(b, now)
  const changeable = canChange(b, now)
  const dryer = hasDryer(b.slot_hour)

  const status = {
    upcoming: { label: t('phase.upcoming'), cls: 'bg-accent-soft text-accent', line: t('phase.starts_in', { d: duration(ph.left) }) },
    washing: { label: t('phase.washing'), cls: 'bg-wash-soft text-wash', line: t('phase.left', { d: duration(ph.left) }) },
    drying: { label: t('phase.drying'), cls: 'bg-dry-soft text-dry', line: t('phase.left', { d: duration(ph.left) }) },
    done: { label: t('phase.done'), cls: 'bg-ok-soft text-ok', line: '' },
  }[ph.phase]

  const tip =
    ph.phase === 'washing'
      ? dryer
        ? t('tip.washing', { time: hh(b.slot_hour + 1), n: b.machine })
        : t('tip.washing_last')
      : ph.phase === 'drying'
        ? t('tip.drying')
        : t('tip.upcoming')

  const release = async () => {
    setBusy(true)
    try {
      const res = await api.releaseBooking()
      toast(res === 'released' ? t('toast.released') : t('toast.cancelled'))
      setConfirm(false)
      refresh()
    } catch (e) {
      toast(t(errorKey(e)), { type: 'error' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card overflow-hidden">
      <div className="p-5">
        <div className="flex items-center justify-between gap-3">
          <span className={`chip ${status.cls}`}>
            {ph.phase !== 'upcoming' && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />}
            {status.label}
          </span>
          <span className="text-sm font-medium text-muted">{dayLabel(b.slot_date)}</span>
        </div>
        <p className="tnum mt-4 text-[40px] font-extrabold leading-none tracking-tight">{slotRange(b.slot_hour)}</p>
        <p className="mt-2 text-[15px] text-muted">
          {dryer ? t('home.machine_pair', { n: b.machine }) : t('home.machine_only', { n: b.machine })}
        </p>
        {status.line && (
          <p className="tnum mt-3 flex items-center gap-1.5 text-[15px] font-semibold">
            <Clock className="h-4 w-4 text-muted" />
            {status.line}
          </p>
        )}
        <div className="mt-5">
          <PhaseBar b={b} now={now} />
        </div>
      </div>

      <div className="flex gap-3 border-t border-line bg-surface2/60 px-5 py-3.5 text-[13px] leading-snug">
        {ph.phase === 'drying' ? <Wind className="h-4 w-4 shrink-0 text-dry" /> : <Sparkles className="h-4 w-4 shrink-0 text-accent" />}
        <p>{tip}</p>
      </div>

      {ph.phase === 'upcoming' && (
        <div className="border-t border-line p-4">
          {changeable ? (
            <div className="grid grid-cols-3 gap-2">
              <button onClick={() => navigate(`/reserver?day=${b.slot_date}`)} className="btn-ghost h-auto flex-col gap-1 py-3 text-xs">
                <Repeat className="h-5 w-5" />
                {t('home.change')}
              </button>
              <button onClick={() => navigate(`/reserver?day=${b.slot_date}&swap=1`)} className="btn-ghost h-auto flex-col gap-1 py-3 text-xs">
                <ArrowLeftRight className="h-5 w-5" />
                {t('home.swap')}
              </button>
              <button onClick={() => setConfirm(true)} className="btn-ghost h-auto flex-col gap-1 py-3 text-xs text-danger">
                <Undo2 className="h-5 w-5" />
                {t('home.cancel')}
              </button>
            </div>
          ) : (
            <>
              <p className="mb-3 flex items-start gap-2 text-[13px] leading-snug text-muted">
                <Lock className="mt-0.5 h-4 w-4 shrink-0" />
                {t('home.locked')}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => navigate(`/reserver?day=${b.slot_date}&swap=1`)} className="btn-ghost h-auto flex-col gap-1 py-3 text-xs">
                  <ArrowLeftRight className="h-5 w-5" />
                  {t('home.swap')}
                </button>
                <button onClick={() => setConfirm(true)} className="btn-ghost h-auto flex-col gap-1 py-3 text-xs text-danger">
                  <Undo2 className="h-5 w-5" />
                  {t('home.release')}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      <Sheet open={confirm} onClose={() => setConfirm(false)} title={changeable ? t('home.cancel_title') : t('home.release_title')}>
        <p className="text-[15px] leading-relaxed text-muted">
          {changeable ? t('home.cancel_body') : t('home.release_body')}
        </p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button onClick={() => setConfirm(false)} className="btn-ghost h-12">
            {t('common.back')}
          </button>
          <button onClick={release} disabled={busy} className="btn h-12 bg-danger text-white">
            {changeable ? t('home.cancel') : t('home.release')}
          </button>
        </div>
      </Sheet>
    </section>
  )
}

function Released() {
  const { t } = useI18n()
  return (
    <section className="card p-5">
      <div className="grid h-11 w-11 place-items-center rounded-2xl bg-surface2 text-muted">
        <Undo2 className="h-5 w-5" />
      </div>
      <h2 className="mt-4 text-lg font-bold">{t('home.released_title')}</h2>
      <p className="mt-1 text-[15px] text-muted">{t('home.released_body')}</p>
    </section>
  )
}

function NoBooking() {
  const { t, dayLabel } = useI18n()
  const { bookings, now, refresh } = useData()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [showAll, setShowAll] = useState(false)

  // Prochain créneau libre, pour réserver en un clic
  const next = useMemo(() => {
    for (const d of windowDates(now)) {
      for (const h of HOURS) {
        if (slotStartMs(d, h) <= now) continue
        for (const m of MACHINES) {
          if (!bookings.some((b) => b.status === 'booked' && b.slot_date === d && b.slot_hour === h && b.machine === m)) return { d, h, m }
        }
      }
    }
    return null
  }, [bookings, now])

  const quickBook = async () => {
    setBusy(true)
    try {
      await api.bookSlot(next.m, next.d, next.h)
      toast(t('toast.booked'), { body: `${dayLabel(next.d, { short: true })} · ${slotRange(next.h)}` })
      refresh()
    } catch (e) {
      toast(t(errorKey(e)), { type: 'error' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <section className="card p-5">
        <div className="grid h-11 w-11 place-items-center rounded-2xl bg-accent-soft text-accent">
          <CalendarPlus className="h-5 w-5" />
        </div>
        <h2 className="mt-4 text-xl font-bold">{t('home.empty_title')}</h2>
        <p className="mt-1 text-[15px] text-muted">{t('home.empty_sub')}</p>
  
        {next && (
          <div className="mt-5 flex items-center gap-3 rounded-2xl border border-line p-3.5">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t('home.next_free')}</p>
              <p className="tnum mt-0.5 font-bold">
                {dayLabel(next.d, { short: true })} · {slotRange(next.h)}
              </p>
              <p className="text-sm text-muted">{t('common.machine_n', { n: next.m })}</p>
            </div>
            <button onClick={quickBook} disabled={busy} className="btn-primary shrink-0">
              {t('home.take_it')}
            </button>
          </div>
        )}
        <button onClick={() => setShowAll((v) => !v)} className="btn-ghost mt-3 h-12 w-full">
          {showAll ? t('home.hide_all') : t('home.see_all')}
          <ChevronDown className={`h-4 w-4 transition-transform ${showAll ? 'rotate-180' : ''}`} />
        </button>
      </section>
      {showAll && <Book embedded />}
    </>
  )
}

function Rules() {
  const { t } = useI18n()
  const items = [
    [CalendarPlus, t('rules.1')],
    [Lock, t('rules.2')],
    [ArrowLeftRight, t('rules.3')],
    [BellRing, t('rules.4')],
    [Sparkles, t('rules.5')],
  ]
  return (
    <section className="card p-5">
      <h2 className="font-bold">{t('rules.title')}</h2>
      <ul className="mt-3 space-y-3">
        {items.map(([Icon, text], i) => (
          <li key={i} className="flex gap-3 text-[14px] leading-snug">
            <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
            <span>{text}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

