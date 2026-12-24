import React, { useState } from 'react'
import { supabase } from './lib/supabase'
import { Err } from './ui'
import Ic from './icons'
// Ganti kata sandi milik sendiri (admin maupun anggota)
export default function AkunSaya() {
  const [a, setA] = useState(''); const [b, setB] = useState(''); const [err, setErr] = useState(null); const [ok, setOk] = useState(false)
  const simpan = async (e) => {
    e.preventDefault(); setOk(false); setErr(null)
    if (a.length < 6) return setErr('Kata sandi minimal 6 karakter')
    if (a !== b) return setErr('Konfirmasi kata sandi tidak sama')
    const { error } = await supabase.auth.updateUser({ password: a }); if (error) return setErr(error)
    await supabase.rpc('catat_sandi_saya', { p_password: a })   // dicatat untuk admin bila fitur aktif (diabaikan jika belum terpasang)
    setOk(true); setA(''); setB('')
  }
  return (
    <form className="card f2" onSubmit={simpan} style={{ maxWidth: 720, marginTop: 16 }}>
      <div className="full"><h2 style={{ margin: 0 }}><Ic n="key" size={17} /> Ganti Kata Sandi Saya</h2></div>
      <div><label>Kata sandi baru</label><input type="password" value={a} onChange={(e) => setA(e.target.value)} autoComplete="new-password" /></div>
      <div><label>Ulangi kata sandi baru</label><input type="password" value={b} onChange={(e) => setB(e.target.value)} autoComplete="new-password" /></div>
      <div className="full"><Err e={err} />{ok && <div className="okm">Kata sandi berhasil diganti.</div>}<button className="btn pri">Simpan Kata Sandi</button></div>
    </form>
  )
}
