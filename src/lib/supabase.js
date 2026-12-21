import { createClient } from '@supabase/supabase-js'
const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY
export const configured = Boolean(url && key)
export const supabase = createClient(url || 'http://localhost', key || 'none')
// No. anggota dipetakan ke email internal agar anggota login cukup dengan No. Anggota
export const emailAnggota = (no) => `${String(no).trim().toLowerCase()}@kpri-rengganis.app`
