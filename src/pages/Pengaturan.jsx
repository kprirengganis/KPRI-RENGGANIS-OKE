import React, { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../App'
import { Field, Err } from '../ui'
import AkunSaya from '../AkunSaya'

export default function Pengaturan() {
  const { cfg, reload } = useAuth(); const [f, setF] = useState(cfg); const [err, setErr] = useState(null); const [ok, setOk] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const save = async (e) => { e.preventDefault(); const { error } = await supabase.from('pengaturan').update({
    nama_koperasi: f.nama_koperasi, tempat: f.tempat, ketua: f.ketua, bendahara: f.bendahara, bunga_persen: Number(f.bunga_persen), pokok_total: Number(f.pokok_total) || 500000 }).eq('id', 1)
    setErr(error); setOk(!error); reload() }
  return (<>
    <div className="top"><div><h1>Pengaturan</h1><div className="sub">Data yang tampil pada cetakan laporan</div></div></div>
    <form className="card f2" onSubmit={save} style={{ maxWidth: 720 }}>
      <Field label="Nama Koperasi" full><input value={f.nama_koperasi || ''} onChange={set('nama_koperasi')} /></Field>
      <Field label="Tempat Penandatanganan"><input value={f.tempat || ''} onChange={set('tempat')} /></Field>
      <Field label="Bunga Pinjaman Default (% flat per bulan)"><input type="number" step="0.01" value={f.bunga_persen ?? 1.25} onChange={set('bunga_persen')} /></Field>
      <Field label="Simpanan Pokok anggota baru (Rp)"><input type="number" value={f.pokok_total ?? 500000} onChange={set('pokok_total')} /></Field>
      <Field label="Nama Ketua"><input value={f.ketua || ''} onChange={set('ketua')} /></Field>
      <Field label="Nama Bendahara"><input value={f.bendahara || ''} onChange={set('bendahara')} /></Field>
      <div className="full"><Err e={err} />{ok && <div className="okm">Tersimpan.</div>}<button className="btn pri">Simpan Pengaturan</button></div>
    </form><AkunSaya /></>)
}
