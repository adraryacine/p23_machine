import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Analytics } from '@vercel/analytics/react'
import App from './App'
import { I18nProvider } from './lib/i18n'
import { SessionProvider } from './lib/session'
import { ToastProvider } from './components/Toast'
import { isSupabaseReady } from './lib/supabase'
import { registerSW } from './lib/push'
import './index.css'

registerSW()

// Sans les clés Supabase (.env ou variables Vercel), le site ne peut pas fonctionner
function SetupMissing() {
  return (
    <div className="grid min-h-screen place-items-center p-6">
      <div className="card max-w-md p-6">
        <h1 className="text-xl font-bold">Configuration manquante</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Ajoute <code className="font-semibold text-ink">VITE_SUPABASE_URL</code> et{' '}
          <code className="font-semibold text-ink">VITE_SUPABASE_ANON_KEY</code> dans le fichier <code>.env</code> (en local) ou dans les
          variables d'environnement du projet Vercel, puis relance / redéploie. Voir le README.
        </p>
      </div>
    </div>
  )
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {isSupabaseReady ? (
      <BrowserRouter>
        <I18nProvider>
          <ToastProvider>
            <SessionProvider>
              <App />
            </SessionProvider>
          </ToastProvider>
        </I18nProvider>
      </BrowserRouter>
    ) : (
      <SetupMissing />
    )}
    <Analytics />
  </React.StrictMode>,
)
