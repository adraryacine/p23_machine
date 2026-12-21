import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Eye, EyeOff } from 'lucide-react'
import AuthShell from '../components/AuthShell'
import { useI18n } from '../lib/i18n'
import { useSession } from '../lib/session'
import { errorKey } from '../lib/api'

export default function Login() {
  const { t } = useI18n()
  const { signIn } = useSession()
  const [form, setForm] = useState({ room: '', first: '', password: '' })
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await signIn(form)
    } catch (err) {
      setError(t(errorKey(err)))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell
      title={t('auth.login_title')}
      sub={t('auth.login_sub')}
      footer={
        <>
          {t('auth.no_account')}{' '}
          <Link to="/inscription" className="font-semibold text-accent hover:underline">
            {t('auth.register_link')}
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-5 gap-3">
          <div className="col-span-2">
            <label className="label">{t('auth.room')}</label>
            <input className="field tnum tracking-widest" value={form.room} onChange={(e) => setForm((f) => ({ ...f, room: e.target.value.replace(/\D/g, '').slice(0, 3) }))} placeholder="301" inputMode="numeric" maxLength={3} required autoComplete="username" />
          </div>
          <div className="col-span-3">
            <label className="label">{t('auth.first_name')}</label>
            <input className="field" value={form.first} onChange={set('first')} placeholder={t('auth.first_name_ph')} required />
          </div>
        </div>
        <div>
          <label className="label">{t('auth.password')}</label>
          <div className="relative">
            <input
              className="field pe-12"
              type={show ? 'text' : 'password'}
              value={form.password}
              onChange={set('password')}
              required
              autoComplete="current-password"
            />
            <button type="button" onClick={() => setShow((s) => !s)} className="absolute inset-y-0 end-0 grid w-12 place-items-center text-muted" aria-label="show password">
              {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>
        </div>
        {error && <p className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-danger">{error}</p>}
        <button className="btn-primary h-12 w-full text-[15px]" disabled={busy}>
          {busy ? t('common.loading') : t('auth.login_btn')}
        </button>
        <p className="text-center text-xs text-muted">{t('auth.forgot')}</p>
      </form>
    </AuthShell>
  )
}
