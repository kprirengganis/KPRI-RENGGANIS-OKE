import React, { useEffect, useMemo, useRef, useState } from 'react'
import { loadSimpanan } from '../lib/data'
import { useAuth } from '../App'
import { rp, BULAN } from '../lib/format'
import { sum } from '../lib/hitung'
import { unduhExcel } from '../lib/excel'
import Kop, { Sg, Terb } from '../Kop'
import { Err, Loading } from '../ui'
import Ic from '../icons'

export const JENIS = { pokok: 'Simpanan Pokok', wajib: 'Simpanan Wajib', hari_raya: 'Simpanan Hari Raya', suka: 'Simpanan Manasuka', swp: 'Simpanan Wajib Pinjam (SWP)' }
const KEYS = Object.keys(JENIS)
const pad = (n) => String(n).padStart(2, '0')
const isoHariIni = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }

// Menghitung saldo sebelum periode, setoran tiap bulan, dan saldo akhir untuk setiap anggota (hanya tagihan FINAL)
export function hitungSimpanan({ data, tahun, dari, sampai, st }) {
  const mulai = `${tahun}-${pad(dari)}-01`, akhir = `${tahun}-${pad(sampai)}-31`
  const per = Object.fromEntries(data.fin.map((f) => [f.id, f.periode]))
  const urutKel = Object.fromEntries(data.kel.map((k, i) => [k.id, i])); const namaKel = Object.fromEntries(data.kel.map((k) => [k.id, k.nama]))
  const idx = {}
  data.ang.forEach((a) => {
    if (st && a.status_pegawai !== st) return
    const x = { a, kelompok: namaKel[a.kelompok_id] || '-', sebelum: {}, bulan: {}, setor: {}, tarik: {}, akhir: {} }
    KEYS.forEach((k) => { x.sebelum[k] = Number(a['saldo_awal_' + k]) || 0; x.bulan[k] = Array(12).fill(0); x.setor[k] = 0; x.tarik[k] = 0 })
    idx[a.id] = x
  })
  data.items.forEach((it) => {
    const x = idx[it.anggota_id], p = per[it.tagihan_id]; if (!x || !p) return
    KEYS.forEach((k) => {
      const v = Number(it[k]) || 0; if (!v) return
      if (p < mulai) x.sebelum[k] += v
      else if (p <= akhir) { x.bulan[k][Number(p.slice(5, 7)) - 1] += v; x.setor[k] += v }
    })
  })
  ;(data.tarik || []).forEach((w) => {   // penarikan: sebelum periode mengurangi saldo awal; dalam periode tampil di kolom Penarikan
    const x = idx[w.anggota_id]; if (!x || !x.tarik) return
    const k = w.jenis, jml = Number(w.jumlah) || 0, p = String(w.tanggal).slice(0, 10)
    if (!(k in x.tarik)) return
    if (p < mulai) x.sebelum[k] -= jml
    else if (p <= akhir) x.tarik[k] += jml
  })
  return Object.values(idx).map((x) => { KEYS.forEach((k) => (x.akhir[k] = x.sebelum[k] + x.setor[k] - x.tarik[k])); return x })
    .filter((x) => x.a.aktif || KEYS.some((k) => x.akhir[k] > 0))
    .sort((p, q) => (urutKel[p.a.kelompok_id] ?? 999) - (urutKel[q.a.kelompok_id] ?? 999) || p.a.id - q.a.id)
}

export function SimpananReport({ rows, jenis, tahun, dari, sampai, st, cfg, tgl }) {
  const bulan = Array.from({ length: sampai - dari + 1 }, (_, i) => dari + i)
  const periode = `${BULAN[dari - 1]}${dari !== sampai ? ' - ' + BULAN[sampai - 1] : ''} ${tahun}`
  const judul = jenis === 'semua' ? 'Rekap Seluruh Simpanan Anggota' : `Rekap ${JENIS[jenis]} Anggota`
  const sub = `PERIODE : ${periode.toUpperCase()}${st ? ' — ' + st : ''}`
  const N = (v) => (v ? rp(v) : '')
  if (jenis === 'semua') {
    const tot = (f) => sum(rows, f)
    return (<div className="paper">
      <Kop judul={judul} sub={sub} />
      <table className="rpt"><thead>
        <tr><th rowSpan={2}>No</th><th rowSpan={2}>Nama Anggota</th><th rowSpan={2}>Kelompok</th><th rowSpan={2}>Status</th><th colSpan={6}>SETORAN PERIODE</th><th rowSpan={2}>PENARIKAN</th><th colSpan={6}>SALDO AKHIR PERIODE</th></tr>
        <tr>{['Pokok', 'Wajib', 'Hari Raya', 'Manasuka', 'SWP', 'Jumlah', 'Pokok', 'Wajib', 'Hari Raya', 'Manasuka', 'SWP', 'Jumlah'].map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((x, i) => (<tr key={x.a.id}><td className="c">{i + 1}</td><td>{x.a.nama}</td><td>{x.kelompok}</td><td className="c">{x.a.status_pegawai}</td>
          {KEYS.map((k) => <td key={k} className="n">{N(x.setor[k])}</td>)}<td className="n">{rp(sum(KEYS, (k) => x.setor[k]))}</td><td className="n">{N(sum(KEYS, (k) => x.tarik[k]))}</td>
          {KEYS.map((k) => <td key={'a' + k} className="n">{N(x.akhir[k])}</td>)}<td className="n">{rp(sum(KEYS, (k) => x.akhir[k]))}</td></tr>))}</tbody>
        <tfoot><tr><td colSpan={4} className="c">Jumlah Total :</td>{KEYS.map((k) => <td key={k} className="n">{rp(tot((x) => x.setor[k]))}</td>)}<td className="n">{rp(tot((x) => sum(KEYS, (k) => x.setor[k])))}</td><td className="n">{rp(tot((x) => sum(KEYS, (k) => x.tarik[k])))}</td>
          {KEYS.map((k) => <td key={'a' + k} className="n">{rp(tot((x) => x.akhir[k]))}</td>)}<td className="n">{rp(tot((x) => sum(KEYS, (k) => x.akhir[k])))}</td></tr></tfoot></table>
      <Terb total={tot((x) => sum(KEYS, (k) => x.akhir[k]))} label="Total Saldo Simpanan" /><Sg cfg={cfg} tgl={tgl} />
    </div>)
  }
  const tot = (f) => sum(rows, f)
  return (<div className="paper">
    <Kop judul={judul} sub={sub} />
    <table className="rpt"><thead>
      <tr><th rowSpan={2}>No</th><th rowSpan={2}>Nama Anggota</th><th rowSpan={2}>Kelompok</th><th rowSpan={2}>Status</th><th rowSpan={2}>Saldo Awal Periode</th><th colSpan={bulan.length}>SETORAN PER BULAN {tahun}</th><th rowSpan={2}>Jumlah Setoran</th><th rowSpan={2}>Penarikan</th><th rowSpan={2}>Saldo Akhir</th></tr>
      <tr>{bulan.map((b) => <th key={b}>{BULAN[b - 1].slice(0, 3)}</th>)}</tr></thead>
      <tbody>{rows.map((x, i) => (<tr key={x.a.id}><td className="c">{i + 1}</td><td>{x.a.nama}</td><td>{x.kelompok}</td><td className="c">{x.a.status_pegawai}</td><td className="n">{rp(x.sebelum[jenis])}</td>
        {bulan.map((b) => <td key={b} className="n">{N(x.bulan[jenis][b - 1])}</td>)}<td className="n">{rp(x.setor[jenis])}</td><td className="n">{N(x.tarik[jenis])}</td><td className="n">{rp(x.akhir[jenis])}</td></tr>))}</tbody>
      <tfoot><tr><td colSpan={4} className="c">Jumlah Total :</td><td className="n">{rp(tot((x) => x.sebelum[jenis]))}</td>
        {bulan.map((b) => <td key={b} className="n">{rp(tot((x) => x.bulan[jenis][b - 1]))}</td>)}<td className="n">{rp(tot((x) => x.setor[jenis]))}</td><td className="n">{rp(tot((x) => x.tarik[jenis]))}</td><td className="n">{rp(tot((x) => x.akhir[jenis]))}</td></tr></tfoot></table>
    <Terb total={tot((x) => x.akhir[jenis])} label={`Total Saldo ${JENIS[jenis]}`} /><Sg cfg={cfg} tgl={tgl} />
  </div>)
}

export default function Simpanan() {
  const { cfg } = useAuth(); const ref = useRef(null)
  const [data, setData] = useState(null); const [err, setErr] = useState(null)
  const [jenis, setJenis] = useState('wajib'); const [st, setSt] = useState(''); const [kertas, setKertas] = useState('A4')
  const [tahun, setTahun] = useState(new Date().getFullYear()); const [dari, setDari] = useState(1); const [sampai, setSampai] = useState(12)
  useEffect(() => { loadSimpanan().then((d) => { setData(d); const th = d.fin.length ? Number(d.fin[d.fin.length - 1].periode.slice(0, 4)) : tahun; setTahun(th) }).catch(setErr) }, [])
  const tahunList = useMemo(() => [...new Set([new Date().getFullYear(), ...(data?.fin || []).map((f) => Number(f.periode.slice(0, 4)))])].sort((a, b) => b - a), [data])
  const rows = useMemo(() => (data ? hitungSimpanan({ data, tahun, dari, sampai, st }) : []), [data, tahun, dari, sampai, st])
  const ubahDari = (v) => { v = Number(v); setDari(v); if (sampai < v) setSampai(v) }
  const ubahSampai = (v) => { v = Number(v); setSampai(v); if (dari > v) setDari(v) }
  const nama = `Rekap_${jenis === 'semua' ? 'Simpanan' : JENIS[jenis].replace(' ', '_')}_${tahun}_${pad(dari)}-${pad(sampai)}_${st || 'PNS-PPPK'}`
  const size = kertas === 'F4' ? '330mm 215mm' : 'A4 landscape'
  if (err) return <Err e={err} />
  if (!data) return <Loading />
  return (<>
    <style>{`@media print{@page{size:${size};margin:8mm}}`}</style>
    <div className="top noprint"><div><h1>Rekap Simpanan</h1><div className="sub">Saldo awal + setoran tagihan final − penarikan, untuk seluruh anggota</div></div>
      <div className="row fit"><button className="btn xls" onClick={() => unduhExcel(ref.current, nama, { kertas, sheetName: 'Simpanan' })}><Ic n="sheet" size={16} />Unduh Excel</button>
        <button className="btn pri" onClick={() => window.print()}><Ic n="printer" size={16} />Cetak / PDF</button></div></div>
    <div className="card row noprint" style={{ marginBottom: 14 }}>
      <div><label>Jenis Simpanan</label><select value={jenis} onChange={(e) => setJenis(e.target.value)}>{KEYS.map((k) => <option key={k} value={k}>{JENIS[k]}</option>)}<option value="semua">Semua jenis (ringkasan)</option></select></div>
      <div><label>Tahun</label><select value={tahun} onChange={(e) => setTahun(Number(e.target.value))}>{tahunList.map((t) => <option key={t}>{t}</option>)}</select></div>
      <div><label>Dari bulan</label><select value={dari} onChange={(e) => ubahDari(e.target.value)}>{BULAN.map((b, i) => <option key={b} value={i + 1}>{b}</option>)}</select></div>
      <div><label>Sampai bulan</label><select value={sampai} onChange={(e) => ubahSampai(e.target.value)}>{BULAN.map((b, i) => <option key={b} value={i + 1}>{b}</option>)}</select></div>
      <div><label>Status Pegawai</label><select value={st} onChange={(e) => setSt(e.target.value)}><option value="">PNS + PPPK</option><option value="PNS">PNS</option><option value="PPPK">PPPK</option></select></div>
      <div><label>Kertas</label><select value={kertas} onChange={(e) => setKertas(e.target.value)}><option>A4</option><option value="F4">F4 / Folio</option></select></div>
      <div className="fit"><button className="btn xls" onClick={() => { setDari(1); setSampai(12) }}>Satu tahun penuh</button></div></div>
    {!data.fin.length && <div className="err noprint">Belum ada tagihan berstatus final, jadi setoran periode masih kosong. Saldo hanya berisi saldo awal anggota.</div>}
    <div ref={ref}><SimpananReport rows={rows} jenis={jenis} tahun={tahun} dari={dari} sampai={sampai} st={st} cfg={cfg} tgl={isoHariIni()} /></div>
  </>)
}
