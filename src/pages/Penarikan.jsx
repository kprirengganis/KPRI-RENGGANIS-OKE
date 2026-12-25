import React, { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../App'
import { fetchAll } from '../lib/data'
import { rp, rpf, tanggalLabel, terbilang } from '../lib/format'
import Kop from '../Kop'
import Ic from '../icons'
import { Err, Field, Loading } from '../ui'

const JENIS = { hari_raya: 'Simpanan Hari Raya', suka: 'Simpanan Manasuka', wajib: 'Simpanan Wajib', pokok: 'Simpanan Pokok' }
const hariIni = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const nomorBukti = (w) => `PNK/${String(w.tanggal).slice(0, 4)}/${String(w.id).padStart(4, '0')}`
const KOSONG = () => ({ anggota_id: '', jenis: 'hari_raya', jumlah: '', tanggal: hariIni(), catatan: '', hentikan: false })

export default function Penarikan() {
  const { cfg } = useAuth()
  const [ang, setAng] = useState([]); const [kel, setKel] = useState([]); const [rows, setRows] = useState(null)
  const [f, setF] = useState(KOSONG()); const [saldo, setSaldo] = useState(null); const [cari, setCari] = useState('')
  const [err, setErr] = useState(null); const [msg, setMsg] = useState(null); const [busy, setBusy] = useState(false)
  const [bukti, setBukti] = useState(null); const [q, setQ] = useState(''); const [fs, setFs] = useState('')

  const load = async () => {
    try {
      const [a, k] = await Promise.all([supabase.from('anggota').select('id,no_anggota,username,nama,kelompok_id,aktif,status_pegawai,hari_raya,suka').order('nama'), supabase.from('kelompok').select('id,nama')])
      if (a.error || k.error) throw a.error || k.error
      setAng(a.data); setKel(k.data)
      setRows(await fetchAll(() => supabase.from('penarikan').select('*').order('id', { ascending: false })))
    } catch (e) { setRows([]); setErr(e.message?.includes('penarikan') ? 'Tabel penarikan belum ada: jalankan migrasi_005_v16.sql di Supabase SQL Editor.' : e) }
  }
  useEffect(() => { load() }, [])
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const nama = (id) => ang.find((x) => x.id === id)
  const kn = (id) => kel.find((k) => k.id === id)?.nama || '-'
  const pilih = nama(Number(f.anggota_id))

  const muatSaldo = async () => {
    if (!f.anggota_id) return setSaldo(null)
    const { data, error } = await supabase.rpc('saldo_simpanan', { p_anggota: Number(f.anggota_id), p_jenis: f.jenis })
    if (error) { setSaldo(null); return setErr(error.message.includes('function') ? 'Fungsi belum terpasang: jalankan migrasi_005_v16.sql di Supabase SQL Editor.' : error) }
    setSaldo(data == null ? null : Number(data))
  }
  useEffect(() => { setSaldo(null); muatSaldo() }, [f.anggota_id, f.jenis])

  const opsi = useMemo(() => ang.filter((x) => x.id === Number(f.anggota_id) || (x.nama + x.no_anggota + (x.username || '')).toLowerCase().includes(cari.toLowerCase())), [ang, cari, f.anggota_id])

  const kirim = async (e) => {
    e.preventDefault(); setErr(null); setMsg(null)
    const j = Number(f.jumlah)
    if (!pilih) return setErr('Pilih anggota terlebih dahulu')
    if (!(j > 0)) return setErr('Isi jumlah penarikan')
    if (saldo != null && j > saldo) return setErr(`Jumlah melebihi saldo tersedia (${rpf(saldo)})`)
    if (!confirm(`Catat penarikan ${JENIS[f.jenis]} sebesar ${rpf(j)} untuk ${pilih.nama}?\n\nSaldo setelah penarikan: ${rpf((saldo || 0) - j)}${f.hentikan && f.jenis === 'hari_raya' ? '\nPotongan Simpanan Hari Raya bulan berikutnya DIHENTIKAN.' : ''}`)) return
    setBusy(true)
    const { data, error } = await supabase.rpc('catat_penarikan', { p_anggota: pilih.id, p_jenis: f.jenis, p_jumlah: j, p_tanggal: f.tanggal, p_catatan: f.catatan || null, p_hentikan: !!(f.hentikan && f.jenis === 'hari_raya') })
    setBusy(false)
    if (error) return setErr(error.message.includes('function') ? 'Fungsi belum terpasang: jalankan migrasi_005_v16.sql di Supabase SQL Editor.' : error)
    if (!data?.ok) return setErr(data?.pesan + (data?.saldo != null ? ` (saldo tersedia ${rpf(data.saldo)})` : ''))
    setMsg({ id: data.id, teks: `Penarikan ${rpf(j)} untuk ${pilih.nama} tercatat. Saldo sekarang ${rpf(data.saldo_setelah)}.` })
    setF({ ...f, jumlah: '', catatan: '', hentikan: false }); await load(); muatSaldo()
  }
  const batal = async (w) => {
    const alasan = prompt(`Batalkan penarikan ${rpf(w.jumlah)} milik ${nama(w.anggota_id)?.nama}?\nSaldo anggota akan kembali. Tulis alasan pembatalan:`)
    if (alasan === null) return
    const { data, error } = await supabase.rpc('batalkan_penarikan', { p_id: w.id, p_alasan: alasan })
    if (error || data !== 'OK') return setErr(error || data)
    setErr(null); setMsg({ teks: 'Penarikan dibatalkan dan saldo anggota dikembalikan.' }); await load(); muatSaldo()
  }

  if (bukti) {
    const a = nama(bukti.anggota_id) || {}
    return (<>
      <style>{'@media print{@page{size:A4 portrait;margin:14mm}}'}</style>
      <div className="top noprint"><div><button className="btn sm" onClick={() => setBukti(null)}><Ic n="arrowleft" size={14} />Kembali</button><h1 style={{ marginTop: 10 }}>Bukti Penarikan</h1><div className="sub">{nomorBukti(bukti)}</div></div>
        <button className="btn pri" onClick={() => window.print()}><Ic n="printer" size={16} />Cetak / PDF</button></div>
      <div className="paper bukti">
        <Kop judul="BUKTI PENARIKAN SIMPANAN" sub={`Nomor : ${nomorBukti(bukti)}`} />
        {bukti.status === 'batal' && <div className="stempel">DIBATALKAN</div>}
        <table className="rpt kv"><tbody>
          <tr><td className="k">Tanggal Penarikan</td><td>{tanggalLabel(String(bukti.tanggal).slice(0, 10))}</td></tr>
          <tr><td className="k">Nama Anggota</td><td><b>{a.nama}</b></td></tr>
          <tr><td className="k">No. Anggota</td><td>{a.no_anggota}</td></tr>
          <tr><td className="k">Kelompok Kerja</td><td>{kn(a.kelompok_id)} ({a.status_pegawai})</td></tr>
          <tr><td className="k">Jenis Simpanan</td><td>{JENIS[bukti.jenis]}</td></tr>
          <tr><td className="k">Jumlah Penarikan</td><td><b>Rp {rp(bukti.jumlah)}</b></td></tr>
          <tr><td className="k">Terbilang</td><td><i>{terbilang(bukti.jumlah)}</i></td></tr>
          <tr><td className="k">Saldo Setelah Penarikan</td><td>{bukti.saldo_setelah == null ? '-' : 'Rp ' + rp(bukti.saldo_setelah)}</td></tr>
          <tr><td className="k">Keterangan</td><td>{bukti.catatan || '-'}</td></tr>
          {bukti.status === 'batal' && <tr><td className="k">Alasan Pembatalan</td><td>{bukti.alasan_batal || '-'}</td></tr>}
        </tbody></table>
        <div style={{ textAlign: 'right', marginTop: 26, paddingRight: 12 }}>{cfg.tempat}, {tanggalLabel(String(bukti.tanggal).slice(0, 10))}</div>
        <div className="ttd tiga"><div>Penerima,<div className="sg" /><b><u>{a.nama}</u></b></div><div>Bendahara,<div className="sg" /><b><u>{cfg.bendahara}</u></b></div><div>Ketua,<div className="sg" /><b><u>{cfg.ketua}</u></b></div></div>
      </div></>)
  }

  const tampil = (rows || []).filter((w) => (!fs || w.status === fs) && ((nama(w.anggota_id)?.nama || '') + (nama(w.anggota_id)?.no_anggota || '')).toLowerCase().includes(q.toLowerCase()))
  return (<>
    <div className="top"><div><h1>Penarikan Simpanan</h1><div className="sub">Pencairan Simpanan Hari Raya dan Manasuka anggota</div></div></div>
    <form className="card f2" onSubmit={kirim}>
      <div className="full"><h2 style={{ margin: 0 }}><Ic n="coins" size={17} /> Catat Penarikan Baru</h2></div>
      <Field label="Cari anggota (nama / No. Anggota / username)"><div className="sbox"><Ic n="search" size={16} /><input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="ketik untuk menyaring daftar" /></div></Field>
      <Field label="Anggota"><select value={f.anggota_id} onChange={set('anggota_id')} required><option value="">— pilih anggota —</option>{opsi.map((x) => <option key={x.id} value={x.id}>{x.nama} ({x.no_anggota}){x.aktif ? '' : ' • nonaktif'}</option>)}</select></Field>
      <Field label="Jenis simpanan"><select value={f.jenis} onChange={set('jenis')}><option value="hari_raya">Simpanan Hari Raya</option><option value="suka">Simpanan Manasuka</option></select></Field>
      <Field label="Tanggal penarikan"><input type="date" value={f.tanggal} onChange={set('tanggal')} required /></Field>
      {pilih && <div className="full okm" style={{ margin: 0 }}>Saldo {JENIS[f.jenis]} <b>{pilih.nama}</b>: <b style={{ fontSize: 18 }}>{saldo == null ? '…' : rpf(saldo)}</b>
        {saldo > 0 && <> <button type="button" className="btn sm" style={{ marginLeft: 8 }} onClick={() => setF({ ...f, jumlah: String(saldo) })}>Tarik semua</button></>}
        <div className="sub">Saldo dihitung dari saldo awal + setoran tagihan final − penarikan sebelumnya. Setoran dari tagihan yang masih draft belum termasuk.</div></div>}
      <Field label="Jumlah penarikan (Rp)"><input type="number" min="1" value={f.jumlah} onChange={set('jumlah')} required /></Field>
      <Field label="Keterangan (opsional)"><input value={f.catatan} onChange={set('catatan')} placeholder="mis. keperluan menjelang hari raya" /></Field>
      {f.jenis === 'hari_raya' && pilih && <label className="full chip" style={{ justifySelf: 'start' }}><input type="checkbox" checked={f.hentikan} onChange={set('hentikan')} />Hentikan potongan Simpanan Hari Raya mulai tagihan berikutnya (setoran rutin Rp {rp(pilih.hari_raya)} menjadi Rp 0)</label>}
      <div className="full"><Err e={err} />{msg && <div className="okm">{msg.teks} {msg.id && <button type="button" className="btn sm" onClick={() => setBukti(rows.find((w) => w.id === msg.id))}><Ic n="printer" size={13} />Cetak Bukti</button>}</div>}
        <button className="btn pri" disabled={busy}>{busy ? 'Memproses…' : <><Ic n="check" size={16} />Catat Penarikan</>}</button></div>
    </form>

    <h2 style={{ margin: '22px 0 10px' }}>Riwayat Penarikan</h2>
    <div className="row" style={{ marginBottom: 12 }}><div className="sbox"><Ic n="search" size={16} /><input placeholder="Cari nama anggota" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <select value={fs} onChange={(e) => setFs(e.target.value)}><option value="">Semua status</option><option value="aktif">Aktif</option><option value="batal">Dibatalkan</option></select></div>
    {rows == null ? <Loading /> : <div className="tw"><table className="t compact"><thead><tr><th>Tanggal</th><th>Anggota</th><th>Jenis</th><th className="r">Jumlah</th><th className="r">Saldo Setelahnya</th><th>Status</th><th className="sticky" /></tr></thead>
      <tbody>{tampil.map((w) => <tr key={w.id} style={w.status === 'batal' ? { opacity: .6 } : null}><td>{tanggalLabel(String(w.tanggal).slice(0, 10))}</td><td className="wrap"><b>{nama(w.anggota_id)?.nama}</b><div className="sub">{nama(w.anggota_id)?.no_anggota}</div></td>
        <td>{JENIS[w.jenis]}</td><td className="r"><b>{rp(w.jumlah)}</b></td><td className="r">{w.saldo_setelah == null ? '-' : rp(w.saldo_setelah)}</td>
        <td>{w.status === 'aktif' ? <span className="badge ok">aktif</span> : <span className="badge bad" title={w.alasan_batal || ''}>batal</span>}</td>
        <td className="sticky"><button className="btn sm" onClick={() => setBukti(w)}><Ic n="printer" size={13} />Bukti</button> {w.status === 'aktif' && <button className="btn sm bad" onClick={() => batal(w)}>Batalkan</button>}</td></tr>)}
        {!tampil.length && <tr><td colSpan={7} className="sub">Belum ada penarikan.</td></tr>}</tbody></table></div>}
  </>)
}
