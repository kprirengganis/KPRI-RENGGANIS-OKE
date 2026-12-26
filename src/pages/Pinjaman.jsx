import React, { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../App'
import { rp, rpf, periodeLabel, JENIS_PINJAMAN, jenisLabel } from '../lib/format'
import { pokokAngsuran, bungaAngsuran, swpNominal, SWP_PERSEN } from '../lib/hitung'
import { Modal, Field, Err } from '../ui'
import Ic from '../icons'

export default function Pinjaman() {
  const { cfg } = useAuth()
  const persen = Number(cfg.swp_persen ?? SWP_PERSEN)
  const kenaSwp = (j) => (cfg.swp_jenis ?? 'USP1,USP2,ISIDENTIL').split(',').includes(j)
  const otomatis = (j) => (cfg.tagihan_auto ?? 'USP1').split(',').includes(j)
  const hitungSwp = (v) => (kenaSwp(v.jenis) ? swpNominal(v.plafon, persen) : 0)
  const [rows, setRows] = useState([]); const [ang, setAng] = useState([]); const [tg, setTg] = useState([]); const [m, setM] = useState(null)
  const [err, setErr] = useState(null); const [q, setQ] = useState(''); const [fj, setFj] = useState('')
  const load = async () => {
    const [p, a, t] = await Promise.all([supabase.from('pinjaman').select('*').order('id'), supabase.from('anggota').select('id,no_anggota,nama').order('nama'), supabase.from('tagihan').select('id,periode')])
    setErr(p.error || a.error); setRows(p.data || []); setAng(a.data || []); setTg(t.data || [])
  }
  useEffect(() => { load() }, [])
  const nm = (id) => ang.find((a) => a.id === id)?.nama || '-'
  const view = rows.filter((r) => nm(r.anggota_id).toLowerCase().includes(q.toLowerCase()) && (!fj || r.jenis === fj))
  // SWP dihitung otomatis untuk pinjaman baru selama belum diubah manual
  const set = (k) => (e) => { const v = { ...m, [k]: e.target.value }; if (!m.id && !v._swpManual && (k === 'plafon' || k === 'jenis')) v.swp_nominal = hitungSwp(v); setM(v) }
  const save = async (e) => {
    e.preventDefault(); const { id, _swpManual, ...v } = m
    v.anggota_id = Number(v.anggota_id); v.plafon = Number(v.plafon); v.tenor = Number(v.tenor); v.bunga_persen = Number(v.bunga_persen)
    v.angsuran_ke_terakhir = Number(v.angsuran_ke_terakhir) || 0; v.tgl_mulai = v.tgl_mulai || null; v.swp_nominal = Number(v.swp_nominal) || 0
    const { error } = id ? await supabase.from('pinjaman').update(v).eq('id', id) : await supabase.from('pinjaman').insert(v)
    if (error) return setErr(error.message?.includes('swp') ? 'Kolom SWP belum ada: jalankan migrasi_006_v17.sql di Supabase SQL Editor.' : error); setErr(null); setM(null); load()
  }
  const del = async (r) => { if (!confirm('Hapus pinjaman ini?')) return; const { error } = await supabase.from('pinjaman').delete().eq('id', r.id); setErr(error); load() }
  const baru = () => { const v = { anggota_id: ang[0]?.id || '', jenis: 'USP1', plafon: '', tenor: '', bunga_persen: cfg.bunga_persen ?? 1.25, tgl_mulai: '', angsuran_ke_terakhir: 0, status: 'aktif', swp_nominal: 0 }; setM(v) }
  const periodeSwp = (r) => { const t = tg.find((x) => x.id === r.swp_tagihan_id); return t ? periodeLabel(t.periode) : null }
  return (<>
    <div className="top"><div><h1>Pinjaman</h1><div className="sub">{JENIS_PINJAMAN.USP1}, {JENIS_PINJAMAN.USP2}, dan Isidentil</div></div>
      <button className="btn pri" onClick={baru}><Ic n="plus" size={16} />Pinjaman Baru</button></div>
    <Err e={err} />
    <div className="row" style={{ marginBottom: 12 }}><div className="sbox"><Ic n="search" size={16} /><input placeholder="Cari nama anggota" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <select value={fj} onChange={(e) => setFj(e.target.value)}><option value="">Semua jenis</option>{Object.entries(JENIS_PINJAMAN).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
    <div className="tw"><table className="t"><thead><tr><th>Anggota</th><th>Jenis</th><th className="r">Plafon</th><th className="r">Tenor</th><th className="r">Pokok/bln</th><th className="r">Bunga/bln</th><th>SWP</th><th>Progres</th><th>Status</th><th></th></tr></thead>
      <tbody>{view.map((r) => <tr key={r.id}><td><b>{nm(r.anggota_id)}</b></td>
        <td><span className={'badge ' + (r.jenis === 'USP1' ? 'blue' : r.jenis === 'USP2' ? 'vio' : '')}>{jenisLabel(r.jenis)}</span></td><td className="r">{rp(r.plafon)}</td><td className="r">{r.tenor}x</td>
        <td className="r">{rp(pokokAngsuran(r))}</td><td className="r">{rp(bungaAngsuran(r))}</td>
        <td>{Number(r.swp_nominal) > 0 ? <><b>{rp(r.swp_nominal)}</b><div>{r.swp_tagihan_id ? <span className="badge ok">ditagih {periodeSwp(r)}</span> : <span className="badge warn">belum ditagih</span>}</div></> : <span className="sub">-</span>}</td>
        <td style={{ minWidth: 130 }}><div className="bar"><i style={{ width: `${Math.min(100, (r.angsuran_ke_terakhir / r.tenor) * 100)}%` }} /></div><small>{r.angsuran_ke_terakhir}/{r.tenor}</small></td>
        <td><span className={'badge ' + (r.status === 'lunas' ? 'ok' : 'warn')}>{r.status}</span></td>
        <td className="r"><button className="btn sm" onClick={() => setM({ ...r, _swpManual: true })}>Ubah</button> <button className="btn sm bad" onClick={() => del(r)}>Hapus</button></td></tr>)}</tbody></table></div>
    {m && <Modal title={m.id ? 'Ubah Pinjaman' : 'Pinjaman Baru'} onClose={() => setM(null)}>
      <form onSubmit={save} className="f2">
        <Field label="Anggota" full><select value={m.anggota_id} onChange={set('anggota_id')} required>{ang.map((a) => <option key={a.id} value={a.id}>{a.nama} ({a.no_anggota})</option>)}</select></Field>
        <Field label="Jenis"><select value={m.jenis} onChange={set('jenis')}>{Object.entries(JENIS_PINJAMAN).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label="Tanggal Mulai"><input type="date" value={m.tgl_mulai || ''} onChange={set('tgl_mulai')} /></Field>
        <Field label="Plafon (Rp)"><input type="number" value={m.plafon} onChange={set('plafon')} required /></Field>
        <Field label="Tenor (kali angsuran)"><input type="number" value={m.tenor} onChange={set('tenor')} required /></Field>
        <Field label="Bunga % flat / bulan"><input type="number" step="0.01" value={m.bunga_persen} onChange={set('bunga_persen')} /></Field>
        <Field label="Angsuran terakhir yang sudah ditagih (ke-)"><input type="number" value={m.angsuran_ke_terakhir} onChange={set('angsuran_ke_terakhir')} /></Field>
        <Field label="Status"><select value={m.status} onChange={set('status')}><option value="aktif">Aktif</option><option value="lunas">Lunas</option></select></Field>
        <Field label={`SWP — Simpanan Wajib Pinjam (${persen}% dari plafon), Rp`}><input type="number" value={m.swp_nominal ?? 0} disabled={!!m.swp_tagihan_id} onChange={(e) => setM({ ...m, swp_nominal: e.target.value, _swpManual: true })} /></Field>
        {m.plafon && m.tenor && <div className="full okm">Angsuran pokok {rp(m.plafon / m.tenor)} + bunga {rp(m.plafon * m.bunga_persen / 100)} = <b>{rp(m.plafon / m.tenor + m.plafon * m.bunga_persen / 100)}</b> / bulan</div>}
        <div className="full sub" style={{ marginTop: -4 }}>
          {m.swp_tagihan_id ? <>SWP {rpf(m.swp_nominal)} sudah ditagih pada tagihan {periodeSwp(m) || '-'}. </>
            : Number(m.swp_nominal) > 0 ? <>SWP <b>{rpf(m.swp_nominal)}</b> ditagih <b>satu kali</b> pada tagihan bulanan berikutnya dan masuk ke rekap Simpanan. </> : <>Tidak ada SWP untuk pinjaman ini (isi nominal bila perlu). </>}
          {!otomatis(m.jenis) && <>Angsuran {jenisLabel(m.jenis)} tidak masuk tagihan bulanan otomatis (diatur di Pengaturan).</>}</div>
        <div className="full"><button className="btn pri">Simpan</button></div></form></Modal>}
  </>)
}
