import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import fr from '../i18n/fr'
import en from '../i18n/en'
import ar from '../i18n/ar'
import ro from '../i18n/ro'
import { todayStr, addDays } from './time'

export const LANGS = [
  { code: 'fr', label: 'Français', short: 'FR', locale: 'fr-FR', dir: 'ltr' },
  { code: 'en', label: 'English', short: 'EN', locale: 'en-GB', dir: 'ltr' },
  { code: 'ar', label: 'العربية', short: 'ع', locale: 'ar-DZ-u-nu-latn', dir: 'rtl' },
  { code: 'ro', label: 'Română', short: 'RO', locale: 'ro-RO', dir: 'ltr' },
]
const DICTS = { fr, en, ar, ro }
const KEY = 'lavo-lang'

function initialLang() {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved && DICTS[saved]) return saved
  } catch {
    /* ignore */
  }
  const nav = (navigator.language || 'fr').slice(0, 2)
  return DICTS[nav] ? nav : 'fr'
}

const I18nContext = createContext(null)

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(initialLang)
  const meta = LANGS.find((l) => l.code === lang)

  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = meta.dir
    try {
      localStorage.setItem(KEY, lang)
    } catch {
      /* ignore */
    }
  }, [lang, meta.dir])

  const t = useCallback(
    (key, vars) => {
      let s = DICTS[lang][key] ?? fr[key] ?? key
      if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, v)
      return s
    },
    [lang],
  )

  // "Aujourd'hui · sam. 20 déc."
  const dayLabel = useCallback(
    (date, { short = false } = {}) => {
      const today = todayStr()
      const rel = date === today ? t('day.today') : date === addDays(today, 1) ? t('day.tomorrow') : null
      const [y, m, d] = date.split('-').map(Number)
      const fmt = new Intl.DateTimeFormat(meta.locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
      const abs = fmt.format(new Date(Date.UTC(y, m - 1, d)))
      if (short) return rel ?? abs
      return rel ? `${rel} · ${abs}` : abs
    },
    [meta.locale, t],
  )

  const value = useMemo(() => ({ lang, setLang: setLangState, t, dir: meta.dir, dayLabel }), [lang, t, meta.dir, dayLabel])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export const useI18n = () => useContext(I18nContext)
