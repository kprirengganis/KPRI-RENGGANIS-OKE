import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { listPeriode, loadTagihan } from '../lib/data'
import { rpf, rp, periodeLabel } from '../lib/format'
import { sum } from '../lib/hitung'
import Ic from '../icons'
import { Stat, Loading, Err, Donut } from '../ui'

const PALET = ['#14b8a6', '#6366f1', '#f59e0b', '#ec4899', '#0ea5e9', '#f43f5e', '#8b5cf6', '#10b981', '#f97316', '#06b6d4']

export default function Dashboard() {
  const [d, setD] = useState(null); const [err, setErr] = useState(null)
  useEffect(() => { (async () => {
    try {
      const [ag, pj, ps] = await Promise.all([
        supabase.from('anggota').select('status_pegawai').eq('aktif', true),
        supabase.from('pinjaman').select('*').eq('status', 'aktif'), listPeriode()])
      if (ag.error || pj.error) throw ag.error || pj.error
      const last = ps.find((p) => p.status === 'final') || ps[0]
      const t = last ? await loadTagihan(last.id) : null
      setD({ ag: ag.data, pj: pj.data, t })
    } catch (e) { setErr(e) }
  })() }, [])
  if (err) return <Err e={err} />
  if (!d) return <Loading />
  const { ag, pj, t } = d
  const nPNS = ag.filter((a) => a.status_pegawai !== 'PPPK').length, nPPPK = ag.length - nPNS
  const sisa = sum(pj, (p) => (p.plafon / p.tenor) * (p.tenor - p.angsuran_ke_terakhir))
  const ms = t ? t.groups.flatMap((g) => g.members) : []
  const lp = ms.flatMap((m) => m.pinj)
  const komposisi = t ? [
    { l: 'Simpanan Pokok', v: sum(ms, (m) => m.item.pokok), c: '#14b8a6' }, { l: 'Simpanan Wajib', v: sum(ms, (m) => m.item.wajib), c: '#6366f1' },
    { l: 'Simpanan Hari Raya', v: sum(ms, (m) => m.item.hari_raya), c: '#f59e0b' }, { l: 'Simpanan Manasuka', v: sum(ms, (m) => m.item.suka), c: '#ec4899' },
    { l: 'Angsuran Pokok', v: sum(lp, (p) => p.pokok), c: '#0ea5e9' }, { l: 'Bunga Pinjaman', v: sum(lp, (p) => p.bunga), c: '#f43f5e' },
    { l: 'SWP', v: sum(ms, (m) => m.item.swp), c: '#38bdf8' }, { l: 'Lainnya', v: sum(ms, (m) => m.item.kesehatan + m.item.voucher), c: '#94a3b8' }].filter((x) => x.v > 0) : []
  const urut = t ? [...t.groups].sort((a, b) => b.total - a.total) : []
  const maxG = Math.max(1, ...urut.map((g) => g.total))
  const hari = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  return (<>
    <div className="hello">
      <div style={{ position: 'relative', zIndex: 1 }}><h1>Selamat datang, Pengurus 👋</h1>
        <div className="sub">{hari}{t && ` • data tagihan terakhir: ${periodeLabel(t.tagihan.periode)}`}</div></div>
      <div className="qa">
        <Link to="/tagihan"><Ic n="bolt" size={16} />Buat Tagihan</Link><Link to="/laporan"><Ic n="printer" size={16} />Cetak Laporan</Link>
        <Link to="/simpanan"><Ic n="layers" size={16} />Rekap Simpanan</Link><Link to="/anggota"><Ic n="users" size={16} />Anggota</Link></div>
    </div>
    <div className="grid g4">
      <Stat l="Anggota Aktif" v={ag.length} d={`${nPNS} PNS • ${nPPPK} PPPK`} icon="users" c="ind" />
      <Stat l="Pinjaman Berjalan" v={pj.length} d={`Plafon ${rpf(sum(pj, (p) => p.plafon))}`} icon="wallet" c="amb" />
      <Stat l="Total Tagihan Bulan Ini" v={rpf(t?.total)} d={t && periodeLabel(t.tagihan.periode)} icon="receipt" c="teal" />
      <Stat l="Sisa Piutang Pokok" v={rpf(sisa)} d="Seluruh pinjaman aktif" icon="trend" c="ros" />
    </div>
    {t && <div className="grid g2" style={{ marginTop: 14 }}>
      <div className="card"><h2>Komposisi Tagihan</h2><Donut data={komposisi} center={`Rp ${rp(t.total)}`} sub="total tagihan" /></div>
      <div className="card"><h2>Tagihan per Kelompok Kerja</h2>
        <div className="barlist">{urut.map((g, i) => (<div key={g.k.id} style={{ '--bc': PALET[i % PALET.length] }}>
          <div className="bl"><span>{g.k.nama} <span className="sub">({g.members.length} org)</span></span><b>{rpf(g.total)}</b></div>
          <div className="bar"><i style={{ width: `${(g.total / maxG) * 100}%` }} /></div></div>))}</div></div>
    </div>}
    <div className="card" style={{ marginTop: 14 }}><h2>Komposisi Anggota</h2>
      <div className="split"><i style={{ width: `${(nPNS / Math.max(1, ag.length)) * 100}%`, background: '#3b82f6' }} /><i style={{ width: `${(nPPPK / Math.max(1, ag.length)) * 100}%`, background: '#8b5cf6' }} /></div>
      <div className="row" style={{ marginTop: 10 }}><span><span className="badge blue">PNS</span> <b>{nPNS}</b> anggota</span><span><span className="badge vio">PPPK</span> <b>{nPPPK}</b> anggota</span></div></div>
  </>)
}
