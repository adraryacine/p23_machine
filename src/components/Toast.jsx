import { createContext, useCallback, useContext, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, AlertCircle, Bell, X } from 'lucide-react'

const ToastContext = createContext(null)
const ICONS = { ok: CheckCircle2, error: AlertCircle, info: Bell }
const TONES = { ok: 'text-ok', error: 'text-danger', info: 'text-accent' }

export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const dismiss = useCallback((id) => setItems((l) => l.filter((x) => x.id !== id)), [])
  const toast = useCallback(
    (title, { type = 'ok', body, duration = 3500 } = {}) => {
      const id = Math.random().toString(36).slice(2)
      setItems((l) => [...l.slice(-2), { id, title, body, type }])
      setTimeout(() => dismiss(id), duration)
    },
    [dismiss],
  )
  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-4">
        <AnimatePresence>
          {items.map((it) => {
            const Icon = ICONS[it.type]
            return (
              <motion.div
                key={it.id}
                layout
                initial={{ opacity: 0, y: -16, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.97 }}
                className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border border-line bg-surface p-3.5 shadow-pop"
              >
                <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${TONES[it.type]}`} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{it.title}</p>
                  {it.body && <p className="mt-0.5 text-[13px] leading-snug text-muted">{it.body}</p>}
                </div>
                <button onClick={() => dismiss(it.id)} className="text-muted hover:text-ink" aria-label="close">
                  <X className="h-4 w-4" />
                </button>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}

export const useToast = () => useContext(ToastContext)
