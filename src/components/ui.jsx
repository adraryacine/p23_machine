import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { X, Globe, Check } from 'lucide-react'
import { LANGS, useI18n } from '../lib/i18n'
import { hasDryer } from '../config'
import { hh, phaseOf } from '../lib/time'

export function Logo({ size = 32 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="shrink-0">
      <rect width="64" height="64" rx="16" fill="rgb(var(--accent))" />
      <circle cx="32" cy="34.5" r="15.2" fill="none" stroke="#fff" strokeWidth="4.2" />
      <path d="M19.5 36 q3.2 -3 6.3 0 t6.3 0 t6.3 0 t6.3 0 v1 a13 13 0 0 1 -25.2 0z" fill="#fff" opacity=".55" />
      <circle cx="19.2" cy="16" r="2.3" fill="#fff" />
    </svg>
  )
}

export function Sheet({ open, onClose, title, children }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
          <motion.div
            className="absolute inset-0 bg-black/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            className="pb-safe relative w-full max-w-md rounded-t-3xl border border-line bg-surface shadow-pop sm:rounded-3xl"
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: 'spring', damping: 30, stiffness: 380 }}
          >
            <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-line sm:hidden" />
            <div className="flex items-start justify-between gap-4 px-5 pt-4">
              <h2 className="text-lg font-bold leading-tight">{title}</h2>
              <button onClick={onClose} className="-m-1 rounded-lg p-1 text-muted hover:bg-surface2 hover:text-ink" aria-label="close">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="px-5 pb-5 pt-3">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}

export function LangSwitch({ compact = false }) {
  const { lang, setLang } = useI18n()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false)
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [])
  const current = LANGS.find((l) => l.code === lang)
  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-sm font-semibold text-muted hover:bg-surface2 hover:text-ink"
        aria-label="language"
      >
        <Globe className="h-4 w-4" />
        {!compact && <span>{current.short}</span>}
      </button>
      {open && (
        <div className="absolute end-0 top-11 z-40 w-44 overflow-hidden rounded-2xl border border-line bg-surface p-1 shadow-pop">
          {LANGS.map((l) => (
            <button
              key={l.code}
              onClick={() => {
                setLang(l.code)
                setOpen(false)
              }}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm hover:bg-surface2"
            >
              <span className={l.code === 'ar' ? 'font-arabic' : ''}>{l.label}</span>
              {l.code === lang && <Check className="h-4 w-4 text-accent" />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function Avatar({ p, size = 'h-10 w-10 text-sm' }) {
  const initials = `${p?.first_name?.[0] ?? ''}${p?.last_name?.[0] ?? ''}`.toUpperCase()
  return (
    <div className={`${size} grid shrink-0 place-items-center rounded-full bg-accent-soft font-bold text-accent`}>{initials || '?'}</div>
  )
}

export const shortName = (p) => (p ? `${p.first_name} ${p.last_name ? p.last_name[0] + '.' : ''}`.trim() : '—')

// Barre Lavage → Séchage d'un créneau, avec progression en direct
export function PhaseBar({ b, now }) {
  const { t } = useI18n()
  const dryer = hasDryer(b.slot_hour)
  const ph = phaseOf(b, now)
  const fill = (seg) => {
    if (ph.phase === 'done') return 1
    if (seg === 'wash') return ph.phase === 'washing' ? ph.progress : ph.phase === 'drying' ? 1 : 0
    return ph.phase === 'drying' ? ph.progress : 0
  }
  const Seg = ({ seg, from, to, label }) => (
    <div className="min-w-0 flex-1">
      <div className={`h-2 overflow-hidden rounded-full ${seg === 'wash' ? 'bg-wash-soft' : 'bg-dry-soft'}`}>
        <div
          className={`h-full rounded-full transition-[width] duration-1000 ${seg === 'wash' ? 'bg-wash' : 'bg-dry'}`}
          style={{ width: `${Math.round(fill(seg) * 100)}%` }}
        />
      </div>
      <div className="mt-2 flex items-baseline justify-between gap-2 text-xs">
        <span className="font-semibold">{label}</span>
        <span className="tnum text-muted">
          {hh(from)}–{hh(to)}
        </span>
      </div>
    </div>
  )
  const h = b.slot_hour
  return (
    <div className="flex gap-2">
      <Seg seg="wash" from={h} to={h + 1} label={t('phase.wash_label', { n: b.machine })} />
      {dryer ? (
        <Seg seg="dry" from={h + 1} to={h + 2} label={t('phase.dry_label', { n: b.machine })} />
      ) : (
        <div className="flex flex-1 items-start justify-center rounded-xl border border-dashed border-line px-2 py-1.5 text-center text-[11px] leading-tight text-muted">
          {t('phase.no_dryer')}
        </div>
      )}
    </div>
  )
}

export function Segmented({ value, onChange, options }) {
  return (
    <div className="flex rounded-2xl bg-surface2 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={`relative flex-1 rounded-xl px-3 py-2 text-sm font-semibold transition ${
            value === o.value ? 'bg-surface text-ink shadow-card' : 'text-muted hover:text-ink'
          }`}
        >
          {o.label}
          {o.sub && <span className="block text-[11px] font-medium text-muted">{o.sub}</span>}
        </button>
      ))}
    </div>
  )
}

export function PageTitle({ title, sub, right }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
        {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
      </div>
      {right}
    </div>
  )
}

export function Spinner() {
  return <div className="h-6 w-6 animate-spin rounded-full border-2 border-line border-t-accent" />
}
