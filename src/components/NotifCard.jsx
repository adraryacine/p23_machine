import { useState } from 'react'
import { BellRing, Share, Smartphone } from 'lucide-react'
import { useI18n } from '../lib/i18n'
import { useToast } from './Toast'
import { enablePush, isIOS, isStandalone, notifPermission, pushSupported } from '../lib/push'

// Carte "Active les rappels" — affichée tant que les notifications ne sont pas activées
export default function NotifCard({ force = false, onEnabled }) {
  const { t } = useI18n()
  const toast = useToast()
  const [perm, setPerm] = useState(notifPermission())
  const [busy, setBusy] = useState(false)

  if (perm === 'granted' && !force) return null

  // iPhone : les notifications web ne marchent qu'une fois le site ajouté à l'écran d'accueil
  if (isIOS() && !isStandalone()) {
    return (
      <section className="card p-5">
        <div className="flex items-start gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
            <Smartphone className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-bold">{t('notif.ios_title')}</h2>
            <p className="mt-1 text-sm leading-snug text-muted">
              {t('notif.ios_body_1')} <Share className="inline h-4 w-4 align-text-bottom" /> {t('notif.ios_body_2')}
            </p>
          </div>
        </div>
      </section>
    )
  }

  if (!pushSupported()) return null

  const enable = async () => {
    setBusy(true)
    try {
      await enablePush()
      setPerm('granted')
      onEnabled?.()
      toast(t('notif.enabled'))
    } catch (e) {
      setPerm(notifPermission())
      toast(t(e.message === 'denied' ? 'notif.denied' : 'err.generic'), { type: 'error' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card overflow-hidden">
      <div className="flex items-start gap-3 p-5">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent text-white">
          <BellRing className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="font-bold">{t('notif.card_title')}</h2>
          <p className="mt-1 text-sm leading-snug text-muted">{t('notif.card_body')}</p>
          {perm === 'denied' ? (
            <p className="mt-3 rounded-xl bg-danger-soft px-3 py-2 text-[13px] text-danger">{t('notif.denied')}</p>
          ) : (
            <button onClick={enable} disabled={busy} className="btn-primary mt-4">
              {t('notif.enable')}
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
