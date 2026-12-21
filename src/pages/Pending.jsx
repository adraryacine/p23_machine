import { useState } from 'react'
import { Hourglass, Ban, RotateCw } from 'lucide-react'
import AuthShell from '../components/AuthShell'
import { useI18n } from '../lib/i18n'
import { useSession } from '../lib/session'

export default function Pending() {
  const { t } = useI18n()
  const { profile, reloadProfile, signOut } = useSession()
  const [busy, setBusy] = useState(false)
  const blocked = profile.status === 'rejected' || profile.status === 'banned'

  const refresh = async () => {
    setBusy(true)
    await reloadProfile()
    setBusy(false)
  }

  return (
    <AuthShell
      title={blocked ? t('pending.blocked_title') : t('pending.title', { name: profile.first_name })}
      sub={blocked ? t('pending.blocked_sub') : t('pending.sub')}
    >
      <div className="card flex items-center gap-4 p-4">
        <div className={`grid h-12 w-12 place-items-center rounded-2xl ${blocked ? 'bg-danger-soft text-danger' : 'bg-dry-soft text-dry'}`}>
          {blocked ? <Ban className="h-6 w-6" /> : <Hourglass className="h-6 w-6" />}
        </div>
        <div className="min-w-0">
          <p className="font-semibold">
            {profile.first_name} {profile.last_name}
          </p>
          <p className="text-sm text-muted">
            {t('common.room')} {profile.room}
          </p>
        </div>
      </div>
      <div className="mt-5 space-y-3">
        {!blocked && (
          <button onClick={refresh} className="btn-primary h-12 w-full" disabled={busy}>
            <RotateCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} /> {t('pending.refresh')}
          </button>
        )}
        <button onClick={signOut} className="btn h-11 w-full text-muted hover:text-ink">
          {t('common.logout')}
        </button>
      </div>
    </AuthShell>
  )
}
