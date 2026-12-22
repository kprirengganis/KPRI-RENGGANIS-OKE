import React, { useState } from 'react'
import { supabase, emailAnggota } from '../lib/supabase'
import { Err } from '../ui'

export default function Login() {
  const [tab, setTab] = useState('masuk')
  const [f, setF] = useState({ id: '', pw: '', kode: '' })
  const [err, setErr] = useState(null); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  const masuk = async (e) => {
    e.preventDefault(); setBusy(true); setErr(null)
    let email = f.id.trim()
    if (!email.includes('@')) { const { data } = await supabase.rpc('login_email', { p_no: email }); email = data || emailAnggota(email) }
    const { error } = await supabase.auth.signInWithPassword({ email, password: f.pw })
    if (error) setErr('No. Anggota/Email atau kata sandi salah'); setBusy(false)
  }
  const aktivasi = async (e) => {
    e.preventDefault(); setBusy(true); setErr(null); setMsg('')
    if (f.pw.length < 6) { setErr('Kata sandi minimal 6 karakter'); setBusy(false); return }
    const { error } = await supabase.auth.signUp({ email: emailAnggota(f.id), password: f.pw })
    if (error && !/registered/i.test(error.message)) { setErr(error); setBusy(false); return }
    if (error) await supabase.auth.signInWithPassword({ email: emailAnggota(f.id), password: f.pw })
    const { data, error: e2 } = await supabase.rpc('klaim_anggota', { p_no: f.id.trim(), p_kode: f.kode.trim() })
    if (e2 || data !== 'OK') { setErr(e2 || data); await supabase.auth.signOut() }
    else { setMsg('Akun berhasil diaktifkan!'); location.reload() }
    setBusy(false)
  }
  return (
    <div className="login"><div className="card">
      <div style={{ textAlign: 'center' }}><div style={{ fontSize: 40 }}>🏦</div><h1>KPRI RENGGANIS</h1>
        <div className="sub">Sistem Informasi Simpan Pinjam</div></div>
      <div className="tabs"><button className={tab === 'masuk' ? 'on' : ''} onClick={() => setTab('masuk')}>Masuk</button>
        <button className={tab === 'aktif' ? 'on' : ''} onClick={() => setTab('aktif')}>Aktivasi Anggota</button></div>
      <form onSubmit={tab === 'masuk' ? masuk : aktivasi} className="grid">
        <div><label>{tab === 'masuk' ? 'No. Anggota (atau email admin)' : 'No. Anggota'}</label><input value={f.id} onChange={set('id')} required autoFocus /></div>
        {tab === 'aktif' && <div><label>Kode Aktivasi (dari pengurus)</label><input value={f.kode} onChange={set('kode')} required /></div>}
        <div><label>{tab === 'aktif' ? 'Buat Kata Sandi' : 'Kata Sandi'}</label><input type="password" value={f.pw} onChange={set('pw')} required /></div>
        <Err e={err} />{msg && <div className="okm">{msg}</div>}
        <button className="btn pri" disabled={busy}>{busy ? 'Memproses…' : tab === 'masuk' ? 'Masuk' : 'Aktifkan Akun'}</button>
      </form>
    </div></div>
  )
}
