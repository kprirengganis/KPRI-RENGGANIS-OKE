import React, { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../App'
import AkunSaya from '../AkunSaya'
import Ic from '../icons'
import { Err, Loading } from '../ui'

// Menu Pengaturan untuk anggota: profil, ganti username, ganti kata sandi
export default function PengaturanAnggota() {
  const { profile } = useAuth()
  const [a, setA] = useState(null); const [u, setU] = useState(''); const [err, setErr] = useState(null); const [ok, setOk] = useState(false); const [busy, setBusy] = useState(false)
  const load = async () => {
    const { data, error } = await supabase.from('anggota').select('*, kelompok(nama)').eq('id', profile.anggota_id).single()
    if (error) return setErr(error); setA(data); setU(data.username || '')
  }
  useEffect(() => { if (profile.anggota_id) load() }, [profile.anggota_id])
  const simpan = async (e) => {
    e.preventDefault(); setErr(null); setOk(false); setBusy(true)
    const { data, error } = await supabase.rpc('ganti_username_saya', { p_username: u })
    setBusy(false)
    if (error) return setErr(error.message.includes('function') ? 'Fitur belum aktif: pengurus perlu menjalankan migrasi_003_v14.sql di database.' : error)
    if (data !== 'OK') return setErr(data)
    setOk(true); load()
  }
  if (!profile.anggota_id) return <div className="card"><h1>Akun belum terhubung</h1><p>Hubungi pengurus koperasi untuk mendapatkan kode aktivasi.</p></div>
  if (!a) return <><Err e={err} /><Loading /></>
  return (<>
    <div className="top"><div><h1>Pengaturan Akun</h1><div className="sub">Kelola data masuk (login) Anda</div></div></div>
    <div className="card" style={{ maxWidth: 720 }}>
      <h2><Ic n="user" size={17} /> Profil</h2>
      <div className="f2"><div><label>Nama</label><b>{a.nama}</b></div><div><label>No. Anggota</label><b>{a.no_anggota}</b></div>
        <div><label>Kelompok Kerja</label><b>{a.kelompok?.nama || '-'}</b></div><div><label>Status</label><span className={'badge ' + (a.status_pegawai === 'PPPK' ? 'vio' : 'blue')}>{a.status_pegawai}</span></div></div>
      <div className="sub" style={{ marginTop: 10 }}>Data di atas diubah oleh pengurus koperasi.</div>
    </div>
    <form className="card f2" onSubmit={simpan} style={{ maxWidth: 720, marginTop: 16 }}>
      <div className="full"><h2 style={{ margin: 0 }}><Ic n="users" size={17} /> Username Login</h2>
        <div className="sub">Saat ini Anda masuk dengan: <b>{a.username || a.no_anggota}</b>. No. Anggota ({a.no_anggota}) tetap bisa dipakai untuk masuk.</div></div>
      <div className="full"><label>Username baru</label><input value={u} onChange={(e) => setU(e.target.value)} placeholder={a.no_anggota} autoComplete="off" />
        <div className="sub" style={{ marginTop: 4 }}>3–30 karakter: huruf, angka, titik, garis bawah, atau strip. Huruf besar otomatis menjadi huruf kecil. Kosongkan untuk kembali memakai No. Anggota.</div></div>
      <div className="full"><Err e={err} />{ok && <div className="okm">Username berhasil disimpan.</div>}<button className="btn pri" disabled={busy}>Simpan Username</button></div>
    </form>
    <AkunSaya />
  </>)
}
