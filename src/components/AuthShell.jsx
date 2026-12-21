import { Logo, LangSwitch } from './ui'
import { useI18n } from '../lib/i18n'
import { CONFIG } from '../config'

export default function AuthShell({ title, sub, children, footer }) {
  const { t } = useI18n()
  return (
    <div className="flex min-h-screen flex-col">
      <div className="mx-auto flex w-full max-w-md items-center justify-between px-5 pt-5">
        <div className="flex items-center gap-2.5">
          <Logo size={36} />
          <span className="text-lg font-extrabold tracking-tight">{CONFIG.appName}</span>
        </div>
        <LangSwitch />
      </div>
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-10">
        <h1 className="text-[28px] font-extrabold leading-tight tracking-tight">{title}</h1>
        {sub && <p className="mt-2 text-[15px] leading-relaxed text-muted">{sub}</p>}
        <div className="mt-8">{children}</div>
        {footer && <div className="mt-6 text-center text-sm text-muted">{footer}</div>}
      </div>
    </div>
  )
}
