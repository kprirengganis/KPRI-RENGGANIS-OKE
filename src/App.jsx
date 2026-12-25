import React, { createContext, useContext, useEffect, useState } from 'react'
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { supabase, configured } from './lib/supabase'
import Ic from './icons'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Anggota from './pages/Anggota'
import Kelompok from './pages/Kelompok'
import Pinjaman from './pages/Pinjaman'
import Tagihan from './pages/Tagihan'
import Laporan from './pages/Laporan'
import Simpanan from './pages/Simpanan'
import Penarikan from './pages/Penarikan'
import Pengaturan from './pages/Pengaturan'
import PengaturanAnggota from './pages/PengaturanAnggota'
import Portal from './pages/Portal'

const Ctx = createContext(null)
export const useAuth = () => useContext(Ctx)

const MENU_ADMIN = [
  ['Utama', [['/', 'home', 'Dashboard', '#2dd4bf']]],
  ['Data Master', [['/anggota', 'users', 'Anggota', '#818cf8'], ['/kelompok', 'building', 'Kelompok Kerja', '#38bdf8'], ['/pinjaman', 'wallet', 'Pinjaman', '#fbbf24']]],
  ['Transaksi', [['/tagihan', 'receipt', 'Tagihan Bulanan', '#fb7185'], ['/simpanan', 'layers', 'Simpanan', '#34d399'], ['/penarikan', 'coins', 'Penarikan Simpanan', '#f472b6']]],
  ['Laporan', [['/laporan', 'printer', 'Cetak Laporan', '#a78bfa']]],
  ['Sistem', [['/pengaturan', 'sliders', 'Pengaturan', '#94a3b8']]],
]
const MENU_ANGGOTA = [['Menu', [['/', 'home', 'Dashboard', '#2dd4bf'], ['/pengaturan', 'sliders', 'Pengaturan', '#94a3b8']]]]
const logoUrl = () => import.meta.env.BASE_URL + 'logo.jpeg'

export default function App() {
  const [session, setSession] = useState(undefined)
  const [profile, setProfile] = useState(null)
  const [cfg, setCfg] = useState({})
  const [pesan, setPesan] = useState(null)
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()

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

  if (!configured) return <div className="formside" style={{ minHeight: '100vh' }}><div className="card"><h1>⚙️ Belum dikonfigurasi</h1>
    <p>Isi <code>VITE_SUPABASE_URL</code> dan <code>VITE_SUPABASE_ANON_KEY</code> (lihat README.md, langkah 4).</p></div></div>
  if (session === undefined) return null
  if (!session) return <Login />
  if (!profile) return null
  if (pesan) return <div className="formside" style={{ minHeight: '100vh' }}><div className="card"><h1>Gagal membaca profil</h1><p>{pesan}</p><button className="btn" onClick={() => supabase.auth.signOut()}>Keluar</button></div></div>

  const admin = profile.role === 'admin'
  const menu = admin ? MENU_ADMIN : MENU_ANGGOTA
  const email = session.user.email || ''
  const uname = email.endsWith('@kpri-rengganis.app') ? email.split('@')[0].split('.')[0].toUpperCase() : email
  const nama = cfg.nama_koperasi || 'KPRI RENGGANIS'

  return (
    <Ctx.Provider value={{ session, profile, cfg, admin, reload: loadProfile }}>
      <div className="app" data-p={pathname}>
        <div className={'backdrop noprint' + (open ? ' show' : '')} onClick={() => setOpen(false)} />
        <aside className={'side noprint' + (open ? ' open' : '')} onClick={() => setOpen(false)}>
          <div className="brand"><div className="logo"><img src={logoUrl()} alt="" /></div><div><b>{nama}</b><small>Sistem Tagihan Simpan Pinjam</small></div></div>
          {menu.map(([g, items]) => (
            <React.Fragment key={g}>
              <div className="grp">{g}</div>
              {items.map(([to, ic, tx, c]) => (
                <NavLink key={to} to={to} end={to === '/'} className="mnu" style={{ '--c': c }}><span className="mi"><Ic n={ic} size={18} /></span><span>{tx}</span></NavLink>
              ))}
            </React.Fragment>
          ))}
          <div className="sp" />
          <div className="ucard">
            <div className="av">{(uname[0] || '?').toUpperCase()}</div>
            <div className="un"><b>{admin ? 'Administrator' : 'Anggota'}</b><small>{uname}</small></div>
            <button title="Keluar" aria-label="Keluar" onClick={(e) => { e.stopPropagation(); supabase.auth.signOut() }}><Ic n="logout" size={17} /></button>
          </div>
        </aside>
        <main className="main">
          <header className="mobbar noprint"><button className="mb" onClick={() => setOpen(true)} aria-label="Menu"><Ic n="menu" /></button><img src={logoUrl()} alt="" /><b>{nama}</b></header>
          <div className="mainbody">
            <Routes>
              {admin ? (<>
                <Route path="/" element={<Dashboard />} /><Route path="/anggota" element={<Anggota />} />
                <Route path="/kelompok" element={<Kelompok />} /><Route path="/pinjaman" element={<Pinjaman />} />
                <Route path="/tagihan" element={<Tagihan />} /><Route path="/simpanan" element={<Simpanan />} /><Route path="/penarikan" element={<Penarikan />} /><Route path="/laporan" element={<Laporan />} />
                <Route path="/pengaturan" element={<Pengaturan />} />
              </>) : <><Route path="/" element={<Portal />} /><Route path="/pengaturan" element={<PengaturanAnggota />} /></>}
              <Route path="*" element={<Navigate to="/" />} />
            </Routes>
          </div>
        </main>
      </div>
    </Ctx.Provider>
  )
}
