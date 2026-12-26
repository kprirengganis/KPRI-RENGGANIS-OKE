import React, { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../App'
import { listPeriode, loadTagihan, filterStatus, filterJenis, hanyaAktif } from '../lib/data'
import Kop, { Sg, Terb } from '../Kop'
import { unduhExcel } from '../lib/excel'
import { rp, periodeLabel, JENIS_PINJAMAN } from '../lib/format'
import { sum, sisaKali } from '../lib/hitung'
import { Err, Loading } from '../ui'
import Ic from '../icons'

const S = (ms, k) => sum(ms, (m) => m.item[k])
const L = (ms, j, f) => sum(ms.flatMap((m) => m.pinj).filter((p) => p.jenis === j), (p) => p[f])
const baris = (m) => Array.from({ length: Math.max(1, m.pinj.length) }, (_, i) => ({ m, p: m.pinj[i], first: i === 0 }))
const tag = (m, st) => (!st && m.a.status_pegawai === 'PPPK' ? ' (PPPK)' : '')

// Kelompok kolom pinjaman yang ditampilkan: semua, atau hanya USP I / RUTIN, atau hanya USP II / LUAR
const ALL = ['USP1', 'USP2', 'ISIDENTIL']
const visOf = (jns) => (jns ? [jns] : ALL)
const GJ = { USP1: { t: JENIS_PINJAMAN.USP1, w: 5 }, USP2: { t: JENIS_PINJAMAN.USP2, w: 5 }, ISIDENTIL: { t: 'Isidentil', w: 2 } }
const sufiks = (st, jns) => `${st ? ' ' + st : ''}${jns ? ' — ' + JENIS_PINJAMAN[jns] : ''}`
const SIMP5 = ['pokok', 'wajib', 'hari_raya', 'suka', 'swp']
const HEAD5 = ['Pokok', 'Wajib', 'Hari Raya', 'Suka', 'SWP']

// Lebar kolom bersama tabel tagihan & tabel sisa piutang (sama persis agar garis kolomnya lurus)
const W_BASE = [3.2, 15, 5.6, 5.6, 6.4, 4.8, 5.2]
const W_G = { USP1: [7.4, 5.6, 5.6, 2.6, 2.6], USP2: [7.4, 5.6, 5.6, 2.6, 2.6], ISIDENTIL: [5, 5] }
const Cols = ({ vis }) => { const w = [...W_BASE, ...vis.flatMap((j) => W_G[j]), 7.6]; const t = w.reduce((a, b) => a + b, 0); return <colgroup>{w.map((x, i) => <col key={i} style={{ width: (x / t * 100) + '%' }} />)}</colgroup> }

export function TagihanKelompok({ d, cfg, st, jns }) {
  const vis = visOf(jns), last = vis[vis.length - 1], bw = (j) => GJ[j].w + (j === last ? 1 : 0)
  return d.groups.map((g, gi) => {
    const rows = g.members.flatMap(baris)
    const semuaPinj = g.members.flatMap((m) => m.pinj)
    return (<div className="paper pb" key={g.k.id}>
      <div style={{ textAlign: 'right' }}><b>NO. {gi + 1}</b></div>
      <Kop judul={`Form Tagihan Per Kelompok${sufiks(st, jns)}`} sub={`Bulan : ${periodeLabel(d.tagihan.periode)}`} />
      <div><b>Kelompok Kerja : {g.k.nama}</b></div>
      <table className="rpt fix"><Cols vis={vis} /><thead>
        <tr><th rowSpan={3}>NO.</th><th rowSpan={3}>Nama Anggota</th><th colSpan={5}>SIMPANAN</th>{vis.map((j) => <th key={j} colSpan={GJ[j].w}>{GJ[j].t}</th>)}<th rowSpan={3}>Total</th></tr>
        <tr>{HEAD5.map((h) => <th key={h} rowSpan={2}>{h}</th>)}
          {vis.map((j) => j === 'ISIDENTIL' ? <React.Fragment key={j}><th rowSpan={2}>Pokok</th><th rowSpan={2}>Bunga</th></React.Fragment>
            : <React.Fragment key={j}><th rowSpan={2}>Pinjaman</th><th rowSpan={2}>Pokok</th><th rowSpan={2}>Bunga</th><th colSpan={2}>Angsur</th></React.Fragment>)}</tr>
        <tr>{vis.filter((j) => j !== 'ISIDENTIL').map((j) => <React.Fragment key={j}><th>X</th><th>Ke</th></React.Fragment>)}</tr></thead>
        <tbody>{rows.map(({ m, p, first }, i) => (<tr key={i}>
          <td className="c">{first ? g.members.indexOf(m) + 1 : ''}</td><td>{first ? m.a.nama + tag(m, st) : ''}</td>
          {SIMP5.map((k) => <td key={k} className="n">{first ? rp(m.item[k]) : ''}</td>)}
          {vis.map((j) => j === 'ISIDENTIL'
            ? (p?.jenis === j ? <React.Fragment key={j}><td className="n">{rp(p.pokok)}</td><td className="n">{rp(p.bunga)}</td></React.Fragment> : <React.Fragment key={j}><td /><td /></React.Fragment>)
            : (p?.jenis === j
              ? <React.Fragment key={j}><td className="n">{rp(p.master.plafon)}</td><td className="n">{rp(p.pokok)}</td><td className="n">{rp(p.bunga)}</td><td className="c">{p.master.tenor}</td><td className="c">{p.ke}</td></React.Fragment>
              : <React.Fragment key={j}><td /><td /><td /><td /><td /></React.Fragment>))}
          <td className="n">{first ? rp(m.total) : ''}</td></tr>))}</tbody>
        <tfoot><tr><td colSpan={2} className="c">Jumlah Total :</td>{SIMP5.map((k) => <td key={k} className="n">{rp(S(g.members, k))}</td>)}
          {vis.map((j) => j === 'ISIDENTIL'
            ? <React.Fragment key={j}><td className="n">{rp(L(g.members, j, 'pokok'))}</td><td className="n">{rp(L(g.members, j, 'bunga'))}</td></React.Fragment>
            : <React.Fragment key={j}><td className="n">{rp(sum(semuaPinj.filter((p) => p.jenis === j), (p) => p.master.plafon))}</td><td className="n">{rp(L(g.members, j, 'pokok'))}</td><td className="n">{rp(L(g.members, j, 'bunga'))}</td><td /><td /></React.Fragment>)}
          <td className="n">{rp(g.total)}</td></tr></tfoot></table>
      <div style={{ margin: '10px 0 4px' }}><b>SISA PIUTANG :</b></div>
      <table className="rpt fix"><Cols vis={vis} /><thead>
        <tr><th rowSpan={2}>No</th><th rowSpan={2}>Nama Anggota</th><th rowSpan={2} colSpan={5}>JUMLAH PIUTANG</th>{vis.map((j) => <th key={j} colSpan={bw(j)}>{j === 'ISIDENTIL' ? 'ISIDENTIL' : GJ[j].t}</th>)}</tr>
        <tr>{vis.map((j) => <React.Fragment key={j}><th>Pokok</th><th>Sisa</th><th colSpan={bw(j) - 2}>Jumlah</th></React.Fragment>)}</tr></thead>
        <tbody>{rows.map(({ m, p, first }, i) => { const jml = p ? p.pokok * sisaKali(p.master, p.ke) : 0
          return (<tr key={i}><td className="c">{first ? g.members.indexOf(m) + 1 : ''}</td><td>{first ? m.a.nama + tag(m, st) : ''}</td>
            <td colSpan={5} className="n">{p ? rp(jml) : ''}</td>
            {vis.map((j) => p?.jenis === j
              ? <React.Fragment key={j}><td className="n">{rp(p.pokok)}</td><td className="c">{sisaKali(p.master, p.ke)}</td><td colSpan={bw(j) - 2} className="n">{rp(jml)}</td></React.Fragment>
              : <React.Fragment key={j}><td /><td /><td colSpan={bw(j) - 2} /></React.Fragment>)}</tr>) })}</tbody>
        <tfoot><tr><td colSpan={2} className="c">Jumlah Total :</td>
          <td colSpan={5} className="n">{rp(sum(semuaPinj, (p) => p.pokok * sisaKali(p.master, p.ke)))}</td>
          {vis.map((j) => { const ps = semuaPinj.filter((p) => p.jenis === j)
            return <React.Fragment key={j}><td className="n">{rp(sum(ps, (p) => p.pokok))}</td><td /><td colSpan={bw(j) - 2} className="n">{rp(sum(ps, (p) => p.pokok * sisaKali(p.master, p.ke)))}</td></React.Fragment> })}</tr></tfoot></table>
      <div className="terb">JUMLAH TAGIHAN = Rp {rp(g.total)}</div><Sg cfg={cfg} tgl={d.tagihan.tanggal_cetak} />
    </div>)
  })
}

export function RekapTagihan({ d, cfg, st, jns }) {
  const vis = visOf(jns); let no = 0
  return (<div className="paper">
    <Kop judul={`Rekap Tagihan${sufiks(st, jns)}`} sub={`REKAP SIMPANAN DAN ANGSURAN — BULAN : ${periodeLabel(d.tagihan.periode).toUpperCase()}`} />
    <table className="rpt"><thead>
      <tr><th rowSpan={2}>No Urut</th><th rowSpan={2}>No Anggota</th><th rowSpan={2}>Kelompok</th><th rowSpan={2}>Nama Anggota</th><th colSpan={5}>SIMPANAN</th>{vis.map((j) => <th key={j} colSpan={2}>{GJ[j].t.toUpperCase()}</th>)}<th rowSpan={2}>Jumlah</th><th rowSpan={2}>JUMLAH TOTAL</th></tr>
      <tr>{HEAD5.map((h) => <th key={h}>{h}</th>)}{vis.map((j) => <React.Fragment key={j}><th>Pokok</th><th>Bunga</th></React.Fragment>)}</tr></thead>
      <tbody>{d.groups.flatMap((g) => g.members.map((m, i) => { no++; return (<tr key={m.a.id}>
        <td className="c">{no}</td><td className="c">{m.a.no_anggota}</td>{i === 0 && <td rowSpan={g.members.length}>{g.k.nama}</td>}<td>{m.a.nama + tag(m, st)}</td>
        {SIMP5.map((k) => <td key={k} className="n">{rp(m.item[k])}</td>)}
        {vis.flatMap((j) => ['pokok', 'bunga'].map((f) => <td key={j + f} className="n">{rp(sum(m.pinj.filter((p) => p.jenis === j), (p) => p[f]))}</td>))}
        <td className="n">{rp(m.total)}</td>{i === 0 && <td rowSpan={g.members.length} className="n"><b>{rp(g.total)}</b></td>}</tr>) }))}</tbody>
      <tfoot><tr><td colSpan={4} className="c">Jumlah Total :</td>{SIMP5.map((k) => <td key={k} className="n">{rp(sum(d.groups, (g) => S(g.members, k)))}</td>)}
        {vis.flatMap((j) => ['pokok', 'bunga'].map((f) => <td key={j + f} className="n">{rp(sum(d.groups, (g) => L(g.members, j, f)))}</td>))}
        <td className="n">{rp(d.total)}</td><td className="n">{rp(d.total)}</td></tr></tfoot></table>
    <Terb total={d.total} /><Sg cfg={cfg} tgl={d.tagihan.tanggal_cetak} /></div>)
}

export function RekapCabang({ d, cfg, st, jns }) {
  const vis = visOf(jns)
  const ks = ['pokok', 'wajib', 'hari_raya', 'suka', 'swp', 'kesehatan', 'voucher']
  const head = ['Pokok', 'Wajib', 'Hari Raya', 'Suka', 'SWP', 'Kesehatan', 'Voucher']
  const all = d.groups.flatMap((g) => g.members)
  return (<div className="paper">
    <Kop judul={`Form Tagihan Cabang Dinas${sufiks(st, jns)}`} sub={`REKAP SIMPANAN DAN ANGSURAN — BULAN : ${periodeLabel(d.tagihan.periode).toUpperCase()}`} />
    <table className="rpt"><thead>
      <tr><th rowSpan={2}>No Urut</th><th rowSpan={2}>Kode</th><th rowSpan={2}>Kelompok Kerja</th><th rowSpan={2}>Banyak Anggota</th><th colSpan={7}>SIMPANAN</th>{vis.map((j) => <th key={j} colSpan={2}>{GJ[j].t.toUpperCase()}</th>)}<th rowSpan={2}>Jumlah Total</th></tr>
      <tr>{head.map((h) => <th key={h}>{h}</th>)}{vis.map((j) => <React.Fragment key={j}><th>Pokok</th><th>Bunga</th></React.Fragment>)}</tr></thead>
      <tbody>{d.groups.map((g, i) => (<tr key={g.k.id}><td className="c">{i + 1}</td><td className="c">{g.k.kode}</td><td>{g.k.nama}</td><td className="c">{g.members.length}</td>
        {ks.map((k) => <td key={k} className="n">{rp(S(g.members, k))}</td>)}
        {vis.flatMap((j) => ['pokok', 'bunga'].map((f) => <td key={j + f} className="n">{rp(L(g.members, j, f))}</td>))}<td className="n">{rp(g.total)}</td></tr>))}</tbody>
      <tfoot><tr><td colSpan={3} className="c">Jumlah Total :</td><td className="c">{all.length}</td>{ks.map((k) => <td key={k} className="n">{rp(S(all, k))}</td>)}
        {vis.flatMap((j) => ['pokok', 'bunga'].map((f) => <td key={j + f} className="n">{rp(L(all, j, f))}</td>))}<td className="n">{rp(d.total)}</td></tr></tfoot></table>
    <Terb total={d.total} /><Sg cfg={cfg} tgl={d.tagihan.tanggal_cetak} /></div>)
}

export default function Laporan() {
  const { cfg } = useAuth()
  const [ps, setPs] = useState([]); const [id, setId] = useState(''); const [jenis, setJenis] = useState('kelompok'); const [kertas, setKertas] = useState('A4')
  const ref = useRef(null); const [st, setSt] = useState(''); const [jns, setJns] = useState(''); const [raw, setD] = useState(null); const [err, setErr] = useState(null)
  const d = raw ? hanyaAktif(filterJenis(filterStatus(raw, st), jns)) : null
  useEffect(() => { listPeriode().then((r) => { setPs(r); if (r[0]) setId(String(r[0].id)) }).catch(setErr) }, [])
  useEffect(() => { if (!id) return; setD(null); loadTagihan(Number(id)).then(setD).catch(setErr) }, [id])
  const ubahTgl = async (v) => { await supabase.from('tagihan').update({ tanggal_cetak: v }).eq('id', id); setD({ ...raw, tagihan: { ...raw.tagihan, tanggal_cetak: v } }) }
  const NAMA_LAP = { kelompok: 'TAGIHAN', rekap: 'REKAP TAGIHAN', cabang: 'REKAP CABANG DINAS' }
  const nama = d ? `${NAMA_LAP[jenis]}_${periodeLabel(d.tagihan.periode)}_${st || 'PNS-PPPK'}_${jns ? JENIS_PINJAMAN[jns] : 'USP-I-II'}` : 'laporan'
  const size = kertas === 'F4' ? '330mm 215mm' : 'A4 landscape'
  const Lap = jenis === 'kelompok' ? TagihanKelompok : jenis === 'rekap' ? RekapTagihan : RekapCabang
  return (<>
    <style>{`@media print{@page{size:${size};margin:8mm}}`}</style>
    <div className="top noprint"><div><h1>Cetak Laporan</h1><div className="sub">Pratinjau sama dengan hasil cetak. Untuk PDF: klik Cetak lalu pilih “Simpan sebagai PDF”. Untuk Excel: klik Unduh Excel.</div></div>
      <div className="row fit"><button className="btn xls" disabled={!d} onClick={() => unduhExcel(ref.current, nama, { kertas, sheetName: NAMA_LAP[jenis] })}><Ic n="sheet" size={16} />Unduh Excel</button>
        <button className="btn pri" onClick={() => window.print()} disabled={!d}><Ic n="printer" size={16} />Cetak / PDF</button></div></div>
    <Err e={err} />
    <div className="card row noprint" style={{ marginBottom: 14 }}>
      <div><label>Periode</label><select value={id} onChange={(e) => setId(e.target.value)}>{ps.map((p) => <option key={p.id} value={p.id}>{periodeLabel(p.periode)} ({p.status})</option>)}</select></div>
      <div><label>Jenis Laporan</label><select value={jenis} onChange={(e) => setJenis(e.target.value)}>
        <option value="kelompok">Tagihan per Kelompok (+ sisa piutang)</option><option value="rekap">Rekap Tagihan</option><option value="cabang">Rekap Cabang Dinas</option></select></div>
      <div><label>Jenis Pinjaman</label><select value={jns} onChange={(e) => setJns(e.target.value)}>
        <option value="">Tampilkan keduanya (USP I + USP II)</option><option value="USP1">{JENIS_PINJAMAN.USP1} saja</option><option value="USP2">{JENIS_PINJAMAN.USP2} saja</option></select></div>
      <div><label>Status Pegawai</label><select value={st} onChange={(e) => setSt(e.target.value)}><option value="">Semua (PNS + PPPK)</option><option value="PNS">PNS</option><option value="PPPK">PPPK</option></select></div>
      <div><label>Kertas</label><select value={kertas} onChange={(e) => setKertas(e.target.value)}><option>A4</option><option value="F4">F4 / Folio</option></select></div>
      {d && <div><label>Tanggal pada tanda tangan</label><input type="date" value={d.tagihan.tanggal_cetak || ''} onChange={(e) => ubahTgl(e.target.value)} /></div>}</div>
    {!d ? (id ? <Loading /> : <div className="card">Belum ada tagihan. Buat dulu di menu Tagihan Bulanan.</div>)
      : <div ref={ref}><Lap d={d} cfg={cfg} st={st} jns={jns} /></div>}
  </>)
}
