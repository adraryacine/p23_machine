import { useEffect, useState } from 'react'
import { LogOut, BellRing, Download, Check, Share } from 'lucide-react'
import { LANGS, useI18n } from '../lib/i18n'
import { useSession } from '../lib/session'
import { useToast } from '../components/Toast'
import { PageTitle, Avatar, Segmented } from '../components/ui'
import NotifCard from '../components/NotifCard'
import { notifPermission, localNotify, disablePush, isIOS, isStandalone } from '../lib/push'

export default function Profile() {
  const { t, lang, setLang } = useI18n()
  const { profile, signOut } = useSession()
  const toast = useToast()
  const [perm, setPerm] = useState(notifPermission())
  const [installEvt, setInstallEvt] = useState(null)
  const [theme, setTheme] = useState(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')

  // Clair par défaut ; le sombre seulement si l'étudiant le choisit
  const changeTheme = (value) => {
    setTheme(value)
    if (value === 'dark') document.documentElement.dataset.theme = 'dark'
    else delete document.documentElement.dataset.theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', value === 'dark' ? '#0A0C10' : '#F6F7F9')
    try {
      localStorage.setItem('lavo-theme', value)
    } catch {
      /* ignore */
    }
  }

  useEffect(() => {
    const onPrompt = (e) => {
      e.preventDefault()
      setInstallEvt(e)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    return () => window.removeEventListener('beforeinstallprompt', onPrompt)
  }, [])

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageTitle title={t('profile.title')} />

      <section className="card flex items-center gap-4 p-5">
        <Avatar p={profile} size="h-14 w-14 text-lg" />
        <div className="min-w-0">
          <p className="text-lg font-bold">
            {profile.first_name} {profile.last_name}
          </p>
          <p className="text-sm text-muted">
            {t('common.room')} {profile.room}
            {profile.is_admin && <span className="chip ms-2 bg-accent-soft text-accent">Admin</span>}
          </p>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="font-bold">{t('profile.language')}</h2>
        <p className="mt-1 text-sm text-muted">{t('profile.language_sub')}</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {LANGS.map((l) => (
            <button
              key={l.code}
              onClick={() => setLang(l.code)}
              className={`flex h-12 items-center justify-between rounded-xl border px-4 text-sm font-semibold transition ${
                lang === l.code ? 'border-accent bg-accent-soft text-ink' : 'border-line hover:bg-surface2'
              }`}
            >
              <span className={l.code === 'ar' ? 'font-arabic' : ''}>{l.label}</span>
              {lang === l.code && <Check className="h-4 w-4 text-accent" />}
            </button>
          ))}
        </div>
      </section>

      <section className="card p-5">
        <h2 className="mb-4 font-bold">{t('profile.theme')}</h2>
        <Segmented
          value={theme}
          onChange={changeTheme}
          options={[
            { value: 'light', label: t('profile.theme_light') },
            { value: 'dark', label: t('profile.theme_dark') },
          ]}
        />
      </section>

      {perm === 'granted' ? (
        <section className="card p-5">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-ok-soft text-ok">
              <BellRing className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <h2 className="font-bold">{t('profile.notif_on')}</h2>
              <p className="text-sm text-muted">{t('profile.notif_on_sub')}</p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button onClick={() => localNotify(t('profile.test_title'), t('profile.test_body'))} className="btn-ghost">
              {t('profile.test')}
            </button>
            <button
              onClick={async () => {
                await disablePush()
                setPerm('default')
                toast(t('profile.notif_off'))
              }}
              className="btn-ghost text-muted"
            >
              {t('profile.disable')}
            </button>
          </div>
        </section>
      ) : (
        <NotifCard force onEnabled={() => setPerm('granted')} />
      )}

      {!isStandalone() && (
        <section className="card p-5">
          <div className="flex items-start gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-surface2">
              <Download className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="font-bold">{t('profile.install')}</h2>
              <p className="mt-1 text-sm text-muted">
                {isIOS() ? (
                  <>
                    {t('notif.ios_body_1')} <Share className="inline h-4 w-4 align-text-bottom" /> {t('notif.ios_body_2')}
                  </>
                ) : (
                  t('profile.install_sub')
                )}
              </p>
              {installEvt && (
                <button
                  onClick={async () => {
                    installEvt.prompt()
                    await installEvt.userChoice
                    setInstallEvt(null)
                  }}
                  className="btn-primary mt-3"
                >
                  {t('profile.install_btn')}
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      <button onClick={signOut} className="btn-danger h-12 w-full">
        <LogOut className="h-4 w-4" /> {t('common.logout')}
      </button>
    </div>
  )
}
