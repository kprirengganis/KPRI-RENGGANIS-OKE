import React, { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { Modal, Field, Err } from '../ui'
import Ic from '../icons'

export default function Kelompok() {
  const [rows, setRows] = useState([]); const [m, setM] = useState(null); const [err, setErr] = useState(null)
  const load = async () => { const { data, error } = await supabase.from('kelompok').select('*, anggota(count)').order('urut').order('id'); setErr(error); setRows(data || []) }
  useEffect(() => { load() }, [])
  const save = async (e) => {
    e.preventDefault(); const { id, anggota, ...v } = m; v.urut = Number(v.urut) || 0
    const { error } = id ? await supabase.from('kelompok').update(v).eq('id', id) : await supabase.from('kelompok').insert(v)
    if (error) return setErr(error); setM(null); load()
  }
  const del = async (r) => { if (!confirm(`Hapus kelompok ${r.nama}? Anggota di dalamnya menjadi tanpa kelompok.`)) return
    const { error } = await supabase.from('kelompok').delete().eq('id', r.id); setErr(error); load() }
  return (<>
    <div className="top"><div><h1>Kelompok Kerja</h1><div className="sub">Sekolah / cabang dinas penagihan</div></div>
      <button className="btn pri" onClick={() => setM({ kode: String(rows.length + 1).padStart(3, '0'), nama: '', urut: rows.length + 1 })}><Ic n="plus" size={16} />Tambah Kelompok</button></div>
    <Err e={err} />
    <div className="tw"><table className="t"><thead><tr><th>Urut</th><th>Kode</th><th>Nama Kelompok</th><th className="r">Anggota</th><th></th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r.id}><td>{r.urut}</td><td>{r.kode}</td><td>{r.nama}</td><td className="r">{r.anggota?.[0]?.count ?? 0}</td>
        <td className="r"><button className="btn sm" onClick={() => setM(r)}>Ubah</button> <button className="btn sm bad" onClick={() => del(r)}>Hapus</button></td></tr>)}</tbody></table></div>
    {m && <Modal title={m.id ? 'Ubah Kelompok' : 'Tambah Kelompok'} onClose={() => setM(null)}>
      <form onSubmit={save} className="f2">
        <Field label="Kode"><input value={m.kode} onChange={(e) => setM({ ...m, kode: e.target.value })} required /></Field>
        <Field label="No. Urut"><input type="number" value={m.urut} onChange={(e) => setM({ ...m, urut: e.target.value })} /></Field>
        <Field label="Nama Kelompok Kerja" full><input value={m.nama} onChange={(e) => setM({ ...m, nama: e.target.value })} required /></Field>
        <div className="full"><button className="btn pri">Simpan</button></div></form></Modal>}
  </>)
}
