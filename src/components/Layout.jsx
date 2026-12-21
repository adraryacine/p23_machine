import { NavLink, Link, Outlet } from 'react-router-dom'
import { Home, CalendarPlus, WashingMachine, ArrowLeftRight } from 'lucide-react'
import { useI18n } from '../lib/i18n'
import { useSession } from '../lib/session'
import { useData } from '../lib/data'
import { Logo, LangSwitch, Avatar } from './ui'
import { CONFIG } from '../config'

export default function Layout() {
  const { t } = useI18n()
  const { profile } = useSession()
  const { incoming } = useData()

  const nav = [
    { to: '/', icon: Home, label: t('nav.home'), end: true },
    { to: '/reserver', icon: CalendarPlus, label: t('nav.book') },
    { to: '/buanderie', icon: WashingMachine, label: t('nav.laundry') },
    { to: '/echanges', icon: ArrowLeftRight, label: t('nav.swaps'), badge: incoming.length },
  ]

  return (
    <div className="min-h-screen pb-24 sm:pb-10">
      <header className="sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-3 px-4">
          <Link to="/" className="flex items-center gap-2.5">
            <Logo size={34} />
            <div className="leading-none">
              <p className="text-[17px] font-extrabold tracking-tight">{CONFIG.appName}</p>
              <p className="mt-0.5 text-[11px] font-medium text-muted">{t('app.tagline_short')}</p>
            </div>
          </Link>

          <nav className="ms-6 hidden items-center gap-1 sm:flex">
            {nav.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                className={({ isActive }) =>
                  `relative flex h-9 items-center gap-2 rounded-xl px-3 text-sm font-semibold transition ${
                    isActive ? 'bg-surface text-ink shadow-card' : 'text-muted hover:text-ink'
                  }`
                }
              >
                <n.icon className="h-4 w-4" />
                {n.label}
                {n.badge > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 text-[11px] text-white">{n.badge}</span>}
              </NavLink>
            ))}
          </nav>

          <div className="ms-auto flex items-center gap-1">
            <LangSwitch />
            <Link to="/profil" className="ms-1 rounded-full ring-accent/30 transition hover:ring-4" aria-label={t('nav.profile')}>
              <Avatar p={profile} size="h-9 w-9 text-xs" />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pt-6">
        <Outlet />
      </main>

      {/* Barre du bas (mobile) */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur-md sm:hidden">
        <div className="grid grid-cols-4">
          {nav.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                `relative flex flex-col items-center gap-1 pb-2 pt-2.5 text-[11px] font-semibold transition ${isActive ? 'text-accent' : 'text-muted'}`
              }
            >
              {({ isActive }) => (
                <>
                  <span className={`grid h-8 w-14 place-items-center rounded-full transition ${isActive ? 'bg-accent-soft' : ''}`}>
                    <n.icon className="h-5 w-5" />
                  </span>
                  {n.label}
                  {n.badge > 0 && (
                    <span className="absolute top-1.5 grid h-4 min-w-4 translate-x-3 place-items-center rounded-full bg-danger px-1 text-[10px] text-white">
                      {n.badge}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
