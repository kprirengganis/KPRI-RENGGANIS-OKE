import React, { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../App'
import { rp } from '../lib/format'
import { pokokAngsuran, bungaAngsuran } from '../lib/hitung'
import { Modal, Field, Err } from '../ui'
import Ic from '../icons'

export default function Pinjaman() {
  const { cfg } = useAuth()
  const [rows, setRows] = useState([]); const [ang, setAng] = useState([]); const [m, setM] = useState(null); const [err, setErr] = useState(null); const [q, setQ] = useState('')
  const load = async () => {
    const [p, a] = await Promise.all([supabase.from('pinjaman').select('*').order('id'), supabase.from('anggota').select('id,no_anggota,nama').order('nama')])
    setErr(p.error || a.error); setRows(p.data || []); setAng(a.data || [])
  }
  useEffect(() => { load() }, [])
  const nm = (id) => ang.find((a) => a.id === id)?.nama || '-'
  const view = rows.filter((r) => nm(r.anggota_id).toLowerCase().includes(q.toLowerCase()))
  const set = (k) => (e) => setM({ ...m, [k]: e.target.value })
  const save = async (e) => {
    e.preventDefault(); const { id, ...v } = m
    v.anggota_id = Number(v.anggota_id); v.plafon = Number(v.plafon); v.tenor = Number(v.tenor); v.bunga_persen = Number(v.bunga_persen)
    v.angsuran_ke_terakhir = Number(v.angsuran_ke_terakhir) || 0; v.tgl_mulai = v.tgl_mulai || null
    const { error } = id ? await supabase.from('pinjaman').update(v).eq('id', id) : await supabase.from('pinjaman').insert(v)
    if (error) return setErr(error); setM(null); load()
  }
  const del = async (r) => { if (!confirm('Hapus pinjaman ini?')) return; const { error } = await supabase.from('pinjaman').delete().eq('id', r.id); setErr(error); load() }
  return (<>
    <div className="top"><div><h1>Pinjaman</h1><div className="sub">USP I, USP II, dan Isidentil</div></div>
      <button className="btn pri" onClick={() => setM({ anggota_id: ang[0]?.id || '', jenis: 'USP1', plafon: '', tenor: '', bunga_persen: cfg.bunga_persen ?? 1.25, tgl_mulai: '', angsuran_ke_terakhir: 0, status: 'aktif' })}><Ic n="plus" size={16} />Pinjaman Baru</button></div>
    <Err e={err} /><div className="sbox" style={{ marginBottom: 12 }}><Ic n="search" size={16} /><input placeholder="Cari nama anggota" value={q} onChange={(e) => setQ(e.target.value)} /></div>
    <div className="tw"><table className="t"><thead><tr><th>Anggota</th><th>Jenis</th><th className="r">Plafon</th><th className="r">Tenor</th><th className="r">Pokok/bln</th><th className="r">Bunga/bln</th><th>Progres</th><th>Status</th><th></th></tr></thead>
      <tbody>{view.map((r) => <tr key={r.id}><td><b>{nm(r.anggota_id)}</b></td><td>{r.jenis}</td><td className="r">{rp(r.plafon)}</td><td className="r">{r.tenor}x</td>
        <td className="r">{rp(pokokAngsuran(r))}</td><td className="r">{rp(bungaAngsuran(r))}</td>
        <td style={{ minWidth: 130 }}><div className="bar"><i style={{ width: `${Math.min(100, (r.angsuran_ke_terakhir / r.tenor) * 100)}%` }} /></div><small>{r.angsuran_ke_terakhir}/{r.tenor}</small></td>
        <td><span className={'badge ' + (r.status === 'lunas' ? 'ok' : 'warn')}>{r.status}</span></td>
        <td className="r"><button className="btn sm" onClick={() => setM(r)}>Ubah</button> <button className="btn sm bad" onClick={() => del(r)}>Hapus</button></td></tr>)}</tbody></table></div>
    {m && <Modal title={m.id ? 'Ubah Pinjaman' : 'Pinjaman Baru'} onClose={() => setM(null)}>
      <form onSubmit={save} className="f2">
        <Field label="Anggota" full><select value={m.anggota_id} onChange={set('anggota_id')} required>{ang.map((a) => <option key={a.id} value={a.id}>{a.nama} ({a.no_anggota})</option>)}</select></Field>
        <Field label="Jenis"><select value={m.jenis} onChange={set('jenis')}><option value="USP1">USP I</option><option value="USP2">USP II</option><option value="ISIDENTIL">Isidentil</option></select></Field>
        <Field label="Tanggal Mulai"><input type="date" value={m.tgl_mulai || ''} onChange={set('tgl_mulai')} /></Field>
        <Field label="Plafon (Rp)"><input type="number" value={m.plafon} onChange={set('plafon')} required /></Field>
        <Field label="Tenor (kali angsuran)"><input type="number" value={m.tenor} onChange={set('tenor')} required /></Field>
        <Field label="Bunga % flat / bulan"><input type="number" step="0.01" value={m.bunga_persen} onChange={set('bunga_persen')} /></Field>
        <Field label="Angsuran terakhir yang sudah ditagih (ke-)"><input type="number" value={m.angsuran_ke_terakhir} onChange={set('angsuran_ke_terakhir')} /></Field>
        <Field label="Status"><select value={m.status} onChange={set('status')}><option value="aktif">Aktif</option><option value="lunas">Lunas</option></select></Field>
        {m.plafon && m.tenor && <div className="full okm">Angsuran pokok {rp(m.plafon / m.tenor)} + bunga {rp(m.plafon * m.bunga_persen / 100)} = <b>{rp(m.plafon / m.tenor + m.plafon * m.bunga_persen / 100)}</b> / bulan</div>}
        <div className="full"><button className="btn pri">Simpan</button></div></form></Modal>}
  </>)
}
