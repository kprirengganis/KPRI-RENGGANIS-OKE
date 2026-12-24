import React, { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../App'
import { rp, rpf, periodeLabel } from '../lib/format'
import { sum, sisaKali, pokokAngsuran, bungaAngsuran } from '../lib/hitung'
import { Stat, Loading, Err } from '../ui'
import AkunSaya from '../AkunSaya'

export default function Portal() {
  const { profile, cfg } = useAuth()
  const [d, setD] = useState(null); const [err, setErr] = useState(null)
  useEffect(() => { if (!profile.anggota_id) return; (async () => {
    try {
      const [a, pj, it, tp, t] = await Promise.all([
        supabase.from('anggota').select('*, kelompok(nama)').eq('id', profile.anggota_id).single(),
        supabase.from('pinjaman').select('*').eq('anggota_id', profile.anggota_id).order('id'),
        supabase.from('tagihan_item').select('*').eq('anggota_id', profile.anggota_id),
        supabase.from('tagihan_pinjaman').select('*').eq('anggota_id', profile.anggota_id),
        supabase.from('tagihan').select('*').eq('status', 'final').order('periode', { ascending: false })])
      for (const r of [a, pj, it, tp, t]) if (r.error) throw r.error
      setD({ a: a.data, pj: pj.data, it: it.data, tp: tp.data, t: t.data })
    } catch (e) { setErr(e) }
  })() }, [profile.anggota_id])

  if (!profile.anggota_id) return <div className="card"><h1>Akun belum terhubung</h1><p>Akun Anda belum ditautkan ke data anggota. Hubungi pengurus koperasi untuk mendapatkan kode aktivasi.</p></div>
  if (err) return <Err e={err} />
  if (!d) return <Loading />
  const { a, pj, it, tp, t } = d
  const saldo = (k) => Number(a['saldo_awal_' + k]) + sum(it, (x) => x[k])
  const aktif = pj.filter((p) => p.status === 'aktif')
  const riwayat = t.map((x) => { const i = it.find((y) => y.tagihan_id === x.id); const l = tp.filter((y) => y.tagihan_id === x.id)
    const simp = sum(['pokok', 'wajib', 'hari_raya', 'suka', 'swp', 'kesehatan', 'voucher'], (k) => i?.[k]); const ang = sum(l, (y) => y.pokok + y.bunga)
    return { x, simp, ang, total: simp + ang } }).filter((r) => r.total > 0 || it.some((y) => y.tagihan_id === r.x.id))
  return (<>
    <div className="top"><div><h1>Halo, {a.nama} 👋</h1><div className="sub">No. Anggota {a.no_anggota} • {a.kelompok?.nama || '-'}</div></div></div>
    <h2>Saldo Simpanan</h2>
    <div className="grid g4">
      <Stat l="Simpanan Pokok" v={rpf(saldo('pokok'))} icon="coins" c="teal" /><Stat l="Simpanan Wajib" v={rpf(saldo('wajib'))} icon="shield" c="ind" />
      <Stat l="Simpanan Hari Raya" v={rpf(saldo('hari_raya'))} icon="calendar" c="amb" /><Stat l="Simpanan Manasuka" v={rpf(saldo('suka'))} icon="layers" c="pink" />
      <Stat icon="trend" c="emr" l="Total Simpanan" v={rpf(saldo('pokok') + saldo('wajib') + saldo('hari_raya') + saldo('suka'))} d="Saldo awal + setoran tagihan final" /></div>
    {a.pokok_tenor ? (() => { const tg = Number(cfg.pokok_total) || 500000, tk = Number(a.saldo_awal_pokok) + sum(it, (x) => x.pokok), pct = Math.min(100, (tk / tg) * 100)
      return <div className="card" style={{ marginTop: 14 }}><div className="top" style={{ marginBottom: 8 }}><b>Simpanan Pokok Anggota Baru</b><span className={'badge ' + (tk >= tg ? 'ok' : 'warn')}>{tk >= tg ? 'Lunas' : a.pokok_tenor === 1 ? 'Bayar langsung' : `Cicil ${a.pokok_tenor}x`}</span></div>
        <div className="bar"><i style={{ width: `${pct}%` }} /></div><div className="sub" style={{ marginTop: 6 }}>Terkumpul {rpf(tk)} dari {rpf(tg)}{tk < tg && ` • sisa ${rpf(tg - tk)}`}</div></div> })() : null}
    <h2 style={{ marginTop: 22 }}>Pinjaman</h2>
    {!aktif.length ? <div className="card sub">Tidak ada pinjaman aktif. 🎉</div> : <div className="grid g2">{aktif.map((p) => (
      <div className="card" key={p.id}><div className="top" style={{ marginBottom: 8 }}><b>{p.jenis.replace('USP', 'USP ')}</b><span className="badge warn">aktif</span></div>
        <div className="stat"><div className="l">Plafon</div><div className="v">{rpf(p.plafon)}</div></div>
        <div className="bar" style={{ margin: '12px 0 6px' }}><i style={{ width: `${(p.angsuran_ke_terakhir / p.tenor) * 100}%` }} /></div>
        <div className="sub">Angsuran ke-{p.angsuran_ke_terakhir} dari {p.tenor} • sisa {sisaKali(p)}x</div>
        <div style={{ marginTop: 8 }}>Angsuran/bulan: <b>{rpf(pokokAngsuran(p) + bungaAngsuran(p))}</b> <span className="sub">(pokok {rp(pokokAngsuran(p))} + bunga {rp(bungaAngsuran(p))})</span></div>
        <div>Sisa pokok: <b>{rpf(pokokAngsuran(p) * sisaKali(p))}</b></div></div>))}</div>}
    <h2 style={{ marginTop: 22 }}>Riwayat Tagihan</h2>
    <div className="tw"><table className="t"><thead><tr><th>Periode</th><th className="r">Simpanan</th><th className="r">Angsuran</th><th className="r">Total Tagihan</th></tr></thead>
      <tbody>{riwayat.map((r) => <tr key={r.x.id}><td>{periodeLabel(r.x.periode)}</td><td className="r">{rp(r.simp)}</td><td className="r">{rp(r.ang)}</td><td className="r"><b>{rp(r.total)}</b></td></tr>)}
        {!riwayat.length && <tr><td colSpan={4} className="sub">Belum ada riwayat.</td></tr>}</tbody></table></div>
    <AkunSaya /></>)
}
