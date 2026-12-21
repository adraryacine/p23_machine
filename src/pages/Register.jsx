import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import AuthShell from '../components/AuthShell'
import { useI18n } from '../lib/i18n'
import { useSession } from '../lib/session'
import { errorKey } from '../lib/api'
import { isValidRoom } from '../lib/ident'

export default function Register() {
  const { t } = useI18n()
  const { signUp } = useSession()
  const [form, setForm] = useState({ first: '', last: '', room: '', password: '', confirm: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (!isValidRoom(form.room)) return setError(t('err.room_format'))
    if (form.password.length < 6) return setError(t('err.weak_password'))
    if (form.password !== form.confirm) return setError(t('err.password_mismatch'))
    setBusy(true)
    try {
      await signUp(form)
    } catch (err) {
      setError(t(errorKey(err)))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell
      title={t('auth.register_title')}
      sub={t('auth.register_sub')}
      footer={
        <>
          {t('auth.have_account')}{' '}
          <Link to="/" className="font-semibold text-accent hover:underline">
            {t('auth.login_link')}
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">{t('auth.first_name')}</label>
            <input className="field" value={form.first} onChange={set('first')} required autoComplete="given-name" />
          </div>
          <div>
            <label className="label">{t('auth.last_name')}</label>
            <input className="field" value={form.last} onChange={set('last')} required autoComplete="family-name" />
          </div>
        </div>
        <div>
          <label className="label">{t('auth.room')}</label>
          <input className="field tnum tracking-widest" value={form.room} onChange={(e) => setForm((f) => ({ ...f, room: e.target.value.replace(/\D/g, '').slice(0, 3) }))} placeholder="301" inputMode="numeric" maxLength={3} required />
          <p className="mt-1.5 text-xs text-muted">{t('auth.room_hint')}</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">{t('auth.password')}</label>
            <input className="field" type="password" value={form.password} onChange={set('password')} required autoComplete="new-password" />
          </div>
          <div>
            <label className="label">{t('auth.confirm')}</label>
            <input className="field" type="password" value={form.confirm} onChange={set('confirm')} required autoComplete="new-password" />
          </div>
        </div>
        <div className="flex gap-3 rounded-2xl bg-accent-soft p-3.5 text-[13px] leading-snug text-ink">
          <ShieldCheck className="h-5 w-5 shrink-0 text-accent" />
          <p>{t('auth.register_note')}</p>
        </div>
        {error && <p className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-danger">{error}</p>}
        <button className="btn-primary h-12 w-full text-[15px]" disabled={busy}>
          {busy ? t('common.loading') : t('auth.register_btn')}
        </button>
      </form>
    </AuthShell>
  )
}
