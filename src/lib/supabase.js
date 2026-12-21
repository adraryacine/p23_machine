import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// Mode démo (données locales) tant que .env n'est pas rempli.
export const isSupabaseReady = Boolean(url && anonKey)
export const supabase = isSupabaseReady ? createClient(url, anonKey) : null
