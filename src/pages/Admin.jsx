import { useCallback, useEffect, useMemo, useState } from 'react'
import { Search, UserCheck, UserX, KeyRound, Ban, Trash2, ShieldCheck, RotateCcw, Users, Hourglass, CalendarDays } from 'lucide-react'
import { useI18n } from '../lib/i18n'
import { useSession } from '../lib/session'
import { useData } from '../lib/data'
import { api, errorKey } from '../lib/api'
import { useToast } from '../components/Toast'
import { PageTitle, Segmented, Avatar, Sheet, Spinner } from '../components/ui'
import { HOURS, MACHINES } from '../config'
import { windowDates, hh, slotStartMs } from '../lib/time'

const STATUS_CLS = {
  pending: 'bg-dry-soft text-dry',
  approved: 'bg-ok-soft text-ok',
  rejected: 'bg-surface2 text-muted',
  banned: 'bg-danger-soft text-danger',
}

export default function Admin() {
  const { t } = useI18n()
  const [tab, setTab] = useState('pending')
  const [profiles, setProfiles] = useState(null)

  const load = useCallback(() => api.admin.listProfiles().then(setProfiles).catch(() => setProfiles([])), [])
  useEffect(() => {
    load()
  }, [load])

  const pending = (profiles ?? []).filter((p) => p.status === 'pending')
  const approvedCount = (profiles ?? []).filter((p) => p.status === 'approved').length

  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title={t('admin.title')} sub={t('admin.sub', { n: approvedCount })} />
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'pending', label: `${t('admin.tab_pending')}${pending.length ? ` (${pending.length})` : ''}` },
          { value: 'students', label: t('admin.tab_students') },
          { value: 'planning', label: t('admin.tab_planning') },
        ]}
      />
      <div className="mt-4">
        {profiles === null ? (
          <div className="grid place-items-center py-16">
            <Spinner />
          </div>
        ) : tab === 'pending' ? (
          <PendingList list={pending} reload={load} />
        ) : tab === 'students' ? (
          <Students list={profiles} reload={load} />
        ) : (
          <Planning />
        )}
      </div>
    </div>
  )
}

function useAct(reload) {
  const { t } = useI18n()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const act = async (fn, msg) => {
    setBusy(true)
    try {
      await fn()
      if (msg) toast(msg)
      await reload?.()
      return true
    } catch (e) {
      toast(t(errorKey(e)), { type: 'error' })
      return false
    } finally {
      setBusy(false)
    }
  }
  return [act, busy]
}

function Empty({ icon: Icon, text }) {
  return (
    <div className="card flex flex-col items-center gap-3 p-8 text-center text-sm text-muted">
      <Icon className="h-6 w-6" />
      {text}
    </div>
  )
}

function PendingList({ list, reload }) {
  const { t } = useI18n()
  const [act, busy] = useAct(reload)
  if (!list.length) return <Empty icon={Hourglass} text={t('admin.no_pending')} />
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">{t('admin.pending_hint')}</p>
      {list.map((p) => (
        <div key={p.id} className="card flex flex-wrap items-center gap-3 p-4">
          <Avatar p={p} />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">
              {p.first_name} {p.last_name}
            </p>
            <p className="text-sm text-muted">
              {t('common.room')} <span className="font-semibold text-ink">{p.room}</span> · {new Date(p.created_at).toLocaleString()}
            </p>
          </div>
          <div className="flex w-full gap-2 sm:w-auto">
            <button disabled={busy} onClick={() => act(() => api.admin.setStatus(p.id, 'rejected'), t('admin.rejected'))} className="btn-ghost flex-1 sm:flex-none">
              <UserX className="h-4 w-4" /> {t('admin.reject')}
            </button>
            <button disabled={busy} onClick={() => act(() => api.admin.setStatus(p.id, 'approved'), t('admin.approved'))} className="btn-primary flex-1 sm:flex-none">
              <UserCheck className="h-4 w-4" /> {t('admin.approve')}
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}

function Students({ list, reload }) {
  const { t } = useI18n()
  const { profile: me } = useSession()
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(null)
  const [pw, setPw] = useState('')
  const [act, busy] = useAct(reload)

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase()
    return list
      .filter((p) => p.status !== 'pending')
      .filter((p) => !s || `${p.first_name} ${p.last_name} ${p.room}`.toLowerCase().includes(s))
      .sort((a, b) => a.room.localeCompare(b.room))
  }, [list, q])

  const close = () => {
    setSel(null)
    setPw('')
  }

  return (
    <>
      <div className="relative">
        <Search className="pointer-events-none absolute start-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input className="field ps-11" placeholder={t('admin.search')} value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="card mt-3 divide-y divide-line">
        {filtered.length === 0 && <p className="p-6 text-center text-sm text-muted">{t('admin.no_result')}</p>}
        {filtered.map((p) => (
          <button key={p.id} onClick={() => setSel(p)} className="flex w-full items-center gap-3 p-4 text-start hover:bg-surface2/60">
            <Avatar p={p} size="h-9 w-9 text-xs" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">
                {p.first_name} {p.last_name} {p.is_admin && <ShieldCheck className="inline h-4 w-4 text-accent" />}
              </p>
              <p className="text-sm text-muted">{p.room}</p>
            </div>
            <span className={`chip ${STATUS_CLS[p.status]}`}>{t(`admin.status.${p.status}`)}</span>
          </button>
        ))}
      </div>

      <Sheet open={Boolean(sel)} onClose={close} title={sel ? `${sel.first_name} ${sel.last_name} · ${sel.room}` : ''}>
        {sel && (
          <div className="space-y-4">
            <div>
              <label className="label">{t('admin.new_password')}</label>
              <div className="flex gap-2">
                <input className="field" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="••••••" />
                <button
                  disabled={busy || pw.length < 6}
                  onClick={async () => (await act(() => api.admin.resetPassword(sel.id, pw), t('admin.password_done'))) && close()}
                  className="btn-primary h-12 shrink-0"
                >
                  <KeyRound className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1.5 text-xs text-muted">{t('admin.password_hint')}</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {sel.status === 'approved' ? (
                <button disabled={busy || sel.id === me.id} onClick={async () => (await act(() => api.admin.setStatus(sel.id, 'banned'), t('admin.banned'))) && close()} className="btn-ghost">
                  <Ban className="h-4 w-4" /> {t('admin.ban')}
                </button>
              ) : (
                <button disabled={busy} onClick={async () => (await act(() => api.admin.setStatus(sel.id, 'approved'), t('admin.approved'))) && close()} className="btn-ghost">
                  <RotateCcw className="h-4 w-4" /> {t('admin.reactivate')}
                </button>
              )}
              <button
                disabled={busy || sel.id === me.id}
                onClick={async () => (await act(() => api.admin.setAdmin(sel.id, !sel.is_admin), t('admin.saved'))) && close()}
                className="btn-ghost"
              >
                <ShieldCheck className="h-4 w-4" /> {sel.is_admin ? t('admin.remove_admin') : t('admin.make_admin')}
              </button>
            </div>
            <button
              disabled={busy || sel.id === me.id}
              onClick={async () => {
                if (!window.confirm(t('admin.delete_confirm'))) return
                if (await act(() => api.admin.deleteUser(sel.id), t('admin.deleted'))) close()
              }}
              className="btn-danger w-full"
            >
              <Trash2 className="h-4 w-4" /> {t('admin.delete')}
            </button>
          </div>
        )}
      </Sheet>
    </>
  )
}

function Planning() {
  const { t, dayLabel } = useI18n()
  const { bookings, now, refresh } = useData()
  const dates = windowDates(now)
  const [day, setDay] = useState(dates[0])
  const [act, busy] = useAct(refresh)
  const rows = HOURS.map((h) => ({
    h,
    cells: MACHINES.map((m) => bookings.find((b) => b.status === 'booked' && b.slot_date === day && b.slot_hour === h && b.machine === m)),
  }))
  const total = rows.reduce((n, r) => n + r.cells.filter(Boolean).length, 0)

  return (
    <>
      <Segmented value={day} onChange={setDay} options={dates.map((d) => ({ value: d, label: dayLabel(d, { short: true }) }))} />
      <p className="mt-3 flex items-center gap-2 text-sm text-muted">
        <CalendarDays className="h-4 w-4" /> {t('admin.planning_count', { n: total, max: HOURS.length * MACHINES.length })}
      </p>
      <div className="card mt-3 divide-y divide-line">
        {rows.map(({ h, cells }) => (
          <div key={h} className={`grid grid-cols-[56px_1fr] items-center gap-3 px-4 py-2.5 ${slotStartMs(day, h) + 2 * 3600000 <= now ? 'opacity-50' : ''}`}>
            <span className="tnum text-sm font-bold">{hh(h)}</span>
            <div className="grid grid-cols-2 gap-2">
              {cells.map((b, i) => (
                <div key={i} className="flex min-h-9 items-center justify-between gap-1 rounded-lg bg-surface2 px-2.5 py-1.5 text-[13px]">
                  {b ? (
                    <>
                      <span className="min-w-0 truncate">
                        <span className="font-semibold">{b.profile?.room}</span> {b.profile?.first_name}
                      </span>
                      <button
                        disabled={busy}
                        onClick={() => window.confirm(t('admin.cancel_confirm')) && act(() => api.admin.cancelBooking(b.id), t('admin.booking_cancelled'))}
                        className="shrink-0 rounded p-0.5 text-muted hover:text-danger"
                        aria-label="cancel"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  ) : (
                    <span className="text-muted/60">—</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 flex items-center gap-2 text-xs text-muted">
        <Users className="h-3.5 w-3.5" /> {t('admin.planning_hint')}
      </p>
    </>
  )
}
