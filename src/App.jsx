import React, { createContext, useContext, useEffect, useState } from 'react'
import { NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { supabase, configured } from './lib/supabase'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Anggota from './pages/Anggota'
import Kelompok from './pages/Kelompok'
import Pinjaman from './pages/Pinjaman'
import Tagihan from './pages/Tagihan'
import Laporan from './pages/Laporan'
import Simpanan from './pages/Simpanan'
import Pengaturan from './pages/Pengaturan'
import Portal from './pages/Portal'

const Ctx = createContext(null)
export const useAuth = () => useContext(Ctx)

export default function App() {
  const [session, setSession] = useState(undefined)
  const [profile, setProfile] = useState(null)
  const [cfg, setCfg] = useState({})
  const [pesan, setPesan] = useState(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!configured) { setSession(null); return }
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  const loadProfile = async () => {
    if (!session) { setProfile(null); return }
    const [{ data: p, error: e1 }, { data: c }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', session.user.id).maybeSingle(),
      supabase.from('pengaturan').select('*').eq('id', 1).maybeSingle(),
    ])
    setPesan(e1 ? e1.message : null); setProfile(p || { role: 'anggota' }); setCfg(c || {})
  }
  useEffect(() => { loadProfile() }, [session])

  if (!configured) return <div className="login"><div className="card"><h1>⚙️ Belum dikonfigurasi</h1>
    <p>Isi <code>VITE_SUPABASE_URL</code> dan <code>VITE_SUPABASE_ANON_KEY</code> (lihat README.md, langkah 4).</p></div></div>
  if (session === undefined) return null
  if (!session) return <Login />
  if (!profile) return null
  if (pesan) return <div className="login"><div className="card"><h1>Gagal membaca profil</h1><p>{pesan}</p><button className="btn" onClick={() => supabase.auth.signOut()}>Keluar</button></div></div>

  const admin = profile.role === 'admin'
  const menu = admin
    ? [['/', '📊', 'Dashboard'], ['/anggota', '👥', 'Anggota'], ['/kelompok', '🏫', 'Kelompok Kerja'], ['/pinjaman', '💰', 'Pinjaman'], ['/simpanan', '💼', 'Simpanan'],
       ['/tagihan', '🧾', 'Tagihan Bulanan'], ['/laporan', '🖨️', 'Cetak Laporan'], ['/pengaturan', '⚙️', 'Pengaturan']]
    : [['/', '🏠', 'Simpanan & Pinjaman Saya']]

  return (
    <Ctx.Provider value={{ session, profile, cfg, admin, reload: loadProfile }}>
      <div className="app">
        <aside className={'side' + (open ? ' open' : '')} onClick={() => setOpen(false)}>
          <div className="brand"><div className="logo">🏦</div><div><b>{cfg.nama_koperasi || 'KPRI RENGGANIS'}</b><small>Sistem Tagihan Simpan Pinjam</small></div></div>
          {menu.map(([to, ic, tx]) => <NavLink key={to} to={to} end={to === '/'}><span>{ic}</span>{tx}</NavLink>)}
          <div className="sp" />
          <div className="who">{admin ? 'Administrator' : 'Anggota'}<br />{session.user.email}</div>
          <a href="#/" onClick={(e) => { e.preventDefault(); supabase.auth.signOut() }}><span>🚪</span>Keluar</a>
        </aside>
        <main className="main">
          <button className="btn menu-btn noprint" style={{ marginBottom: 10 }} onClick={() => setOpen(true)}>☰ Menu</button>
          <Routes>
            {admin ? (<>
              <Route path="/" element={<Dashboard />} /><Route path="/anggota" element={<Anggota />} />
              <Route path="/kelompok" element={<Kelompok />} /><Route path="/pinjaman" element={<Pinjaman />} /><Route path="/simpanan" element={<Simpanan />} />
              <Route path="/tagihan" element={<Tagihan />} /><Route path="/laporan" element={<Laporan />} />
              <Route path="/pengaturan" element={<Pengaturan />} />
            </>) : <Route path="/" element={<Portal />} />}
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </main>
      </div>
    </Ctx.Provider>
  )
}
