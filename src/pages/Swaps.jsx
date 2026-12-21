import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeftRight, ArrowDown } from 'lucide-react'
import { useI18n } from '../lib/i18n'
import { useData } from '../lib/data'
import { api, errorKey } from '../lib/api'
import { useToast } from '../components/Toast'
import { PageTitle, Segmented, Avatar, shortName } from '../components/ui'
import { slotRange } from '../lib/time'

const STATUS_CLS = {
  pending: 'bg-accent-soft text-accent',
  accepted: 'bg-ok-soft text-ok',
  declined: 'bg-danger-soft text-danger',
  cancelled: 'bg-surface2 text-muted',
  expired: 'bg-surface2 text-muted',
}

export default function Swaps() {
  const { t } = useI18n()
  const { swaps, me, incoming } = useData()
  const [tab, setTab] = useState('in')
  const list = swaps.filter((s) => (tab === 'in' ? s.to_user === me : s.from_user === me))

  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle title={t('swaps.title')} sub={t('swaps.sub')} />
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'in', label: `${t('swaps.received')}${incoming.length ? ` (${incoming.length})` : ''}` },
          { value: 'out', label: t('swaps.sent') },
        ]}
      />
      <div className="mt-4 space-y-3">
        {list.length === 0 ? (
          <div className="card p-6 text-center">
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-accent-soft text-accent">
              <ArrowLeftRight className="h-5 w-5" />
            </div>
            <p className="mt-3 font-semibold">{t('swaps.empty')}</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-muted">{t('swaps.how')}</p>
            <Link to="/reserver?swap=1" className="btn-ghost mt-4">
              {t('swaps.go_book')}
            </Link>
          </div>
        ) : (
          list.map((s) => <SwapCard key={s.id} s={s} incoming={tab === 'in'} />)
        )}
      </div>
    </div>
  )
}

function SwapCard({ s, incoming }) {
  const { t, dayLabel } = useI18n()
  const { refresh } = useData()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const other = incoming ? s.from_p : s.to_p
  // Du point de vue de l'utilisateur : ce qu'il donne / ce qu'il reçoit
  const give = incoming ? s.to_b : s.from_b
  const get = incoming ? s.from_b : s.to_b

  const act = async (fn, msg) => {
    setBusy(true)
    try {
      await fn()
      toast(msg)
      refresh()
    } catch (e) {
      toast(t(errorKey(e)), { type: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const Slot = ({ b, label, strong }) => (
    <div className={`rounded-xl px-3.5 py-2.5 ${strong ? 'bg-accent-soft' : 'bg-surface2'}`}>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">{label}</p>
      {b ? (
        <p className="tnum mt-0.5 text-sm font-bold">
          {dayLabel(b.slot_date, { short: true })} · {slotRange(b.slot_hour)} · M{b.machine}
        </p>
      ) : (
        <p className="mt-0.5 text-sm text-muted">—</p>
      )}
    </div>
  )

  return (
    <div className="card p-4">
      <div className="flex items-center gap-3">
        <Avatar p={other} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{shortName(other)}</p>
          <p className="text-sm text-muted">
            {t('common.room')} {other?.room}
          </p>
        </div>
        <span className={`chip ${STATUS_CLS[s.status]}`}>{t(`swaps.status.${s.status}`)}</span>
      </div>
      <div className="mt-4 space-y-1">
        <Slot b={give} label={t('swaps.you_give')} />
        <div className="flex justify-center text-muted">
          <ArrowDown className="h-4 w-4" />
        </div>
        <Slot b={get} label={t('swaps.you_get')} strong />
      </div>
      {s.status === 'pending' &&
        (incoming ? (
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button disabled={busy} onClick={() => act(() => api.respondSwap(s.id, false), t('toast.swap_declined'))} className="btn-ghost h-11">
              {t('swaps.decline')}
            </button>
            <button disabled={busy} onClick={() => act(() => api.respondSwap(s.id, true), t('toast.swap_accepted'))} className="btn-primary h-11">
              {t('swaps.accept')}
            </button>
          </div>
        ) : (
          <button disabled={busy} onClick={() => act(() => api.cancelSwap(s.id), t('toast.swap_cancelled'))} className="btn-ghost mt-4 h-10 w-full">
            {t('swaps.cancel')}
          </button>
        ))}
    </div>
  )
}
