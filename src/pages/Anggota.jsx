import React, { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { rp } from '../lib/format'
import { Modal, Field, Err } from '../ui'

const KOSONG = { no_anggota: '', nama: '', kelompok_id: '', aktif: true, status_pegawai: 'PNS', pokok: 0, wajib: 0, hari_raya: 0, suka: 0,
  saldo_awal_pokok: 0, saldo_awal_wajib: 0, saldo_awal_hari_raya: 0, saldo_awal_suka: 0 }
const NUM = ['pokok', 'wajib', 'hari_raya', 'suka', 'saldo_awal_pokok', 'saldo_awal_wajib', 'saldo_awal_hari_raya', 'saldo_awal_suka']

export default function Anggota() {
  const [rows, setRows] = useState([]); const [kel, setKel] = useState([]); const [q, setQ] = useState(''); const [fk, setFk] = useState(''); const [fs, setFs] = useState('')
  const [m, setM] = useState(null); const [err, setErr] = useState(null)
  const load = async () => {
    const [a, k] = await Promise.all([supabase.from('anggota').select('*').order('id'), supabase.from('kelompok').select('*').order('urut')])
    setErr(a.error || k.error); setRows(a.data || []); setKel(k.data || [])
  }
  useEffect(() => { load() }, [])
  const kn = (id) => kel.find((k) => k.id === id)?.nama || '-'
  const view = rows.filter((r) => (!fk || String(r.kelompok_id) === fk) && (!fs || r.status_pegawai === fs) && (r.nama + r.no_anggota).toLowerCase().includes(q.toLowerCase()))
  const set = (k) => (e) => setM({ ...m, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  const save = async (e) => {
    e.preventDefault(); const v = { ...m }
    NUM.forEach((k) => (v[k] = Number(v[k]) || 0)); v.kelompok_id = v.kelompok_id ? Number(v.kelompok_id) : null
    const { error } = v.id ? await supabase.from('anggota').update(v).eq('id', v.id) : await supabase.from('anggota').insert(v)
    if (error) return setErr(error); setM(null); load()
  }
  const kode = async () => {
    const k = String(Math.floor(100000 + Math.random() * 900000))
    const { error } = await supabase.from('anggota').update({ kode_aktivasi: k }).eq('id', m.id)
    if (error) return setErr(error); setM({ ...m, kode_aktivasi: k }); load()
  }
  const del = async (r) => { if (!confirm(`Hapus anggota ${r.nama} beserta pinjaman & riwayat tagihannya?`)) return
    const { error } = await supabase.from('anggota').delete().eq('id', r.id); setErr(error); load() }

  return (<>
    <div className="top"><div><h1>Data Anggota</h1><div className="sub">{rows.length} anggota terdaftar</div></div>
      <button className="btn pri" onClick={() => setM({ ...KOSONG })}>+ Tambah Anggota</button></div>
    <Err e={err} />
    <div className="row" style={{ marginBottom: 12 }}><input placeholder="🔍 Cari nama / no. anggota" value={q} onChange={(e) => setQ(e.target.value)} />
      <select value={fs} onChange={(e) => setFs(e.target.value)}><option value="">PNS + PPPK</option><option value="PNS">PNS</option><option value="PPPK">PPPK</option></select>
      <select value={fk} onChange={(e) => setFk(e.target.value)}><option value="">Semua kelompok</option>{kel.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}</select></div>
    <div className="tw"><table className="t"><thead><tr><th>No. Anggota</th><th>Nama</th><th>Status</th><th>Kelompok</th><th className="r">Wajib</th><th className="r">Hari Raya</th><th className="r">Suka</th><th>Akun</th><th></th></tr></thead>
      <tbody>{view.map((r) => <tr key={r.id}><td>{r.no_anggota}</td><td><b>{r.nama}</b> {!r.aktif && <span className="badge">nonaktif</span>}</td><td><span className={'badge ' + (r.status_pegawai === 'PPPK' ? 'warn' : 'ok')}>{r.status_pegawai}</span></td><td>{kn(r.kelompok_id)}</td>
        <td className="r">{rp(r.wajib)}</td><td className="r">{rp(r.hari_raya)}</td><td className="r">{rp(r.suka)}</td>
        <td>{r.user_id ? <span className="badge ok">aktif</span> : <span className="badge warn">belum</span>}</td>
        <td className="r"><button className="btn sm" onClick={() => setM(r)}>Ubah</button> <button className="btn sm bad" onClick={() => del(r)}>Hapus</button></td></tr>)}</tbody></table></div>
    {m && <Modal title={m.id ? 'Ubah Anggota' : 'Tambah Anggota'} onClose={() => setM(null)}>
      <form onSubmit={save} className="f2">
        <Field label="No. Anggota"><input value={m.no_anggota} onChange={set('no_anggota')} required /></Field>
        <Field label="Status Pegawai"><select value={m.status_pegawai} onChange={set('status_pegawai')}><option value="PNS">PNS</option><option value="PPPK">PPPK</option></select></Field>
        <Field label="Kelompok Kerja"><select value={m.kelompok_id || ''} onChange={set('kelompok_id')}><option value="">-</option>{kel.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}</select></Field>
        <Field label="Nama Anggota" full><input value={m.nama} onChange={set('nama')} required /></Field>
        <div className="full"><b>Setoran simpanan rutin / bulan</b></div>
        {['pokok', 'wajib', 'hari_raya', 'suka'].map((k) => <Field key={k} label={k.replace('_', ' ')}><input type="number" value={m[k]} onChange={set(k)} /></Field>)}
        <div className="full"><b>Saldo simpanan awal (sebelum memakai aplikasi)</b></div>
        {['pokok', 'wajib', 'hari_raya', 'suka'].map((k) => <Field key={k} label={`saldo ${k.replace('_', ' ')}`}><input type="number" value={m['saldo_awal_' + k]} onChange={set('saldo_awal_' + k)} /></Field>)}
        <label className="full" style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" style={{ width: 'auto' }} checked={m.aktif} onChange={set('aktif')} /> Anggota aktif (ikut ditagih)</label>
        {m.id && !m.user_id && <div className="full card" style={{ background: '#f8fafc' }}>
          <b>Akses portal anggota</b><div className="sub">Berikan No. Anggota + kode ini ke anggota untuk membuat akun di menu “Aktivasi Anggota”.</div>
          <div className="row" style={{ marginTop: 8, alignItems: 'center' }}><b style={{ fontSize: 22, letterSpacing: 3 }}>{m.kode_aktivasi || '—'}</b>
            <button type="button" className="btn sm fit" onClick={kode}>Buat kode baru</button></div></div>}
        <div className="full"><button className="btn pri">Simpan</button></div></form></Modal>}
  </>)
}
