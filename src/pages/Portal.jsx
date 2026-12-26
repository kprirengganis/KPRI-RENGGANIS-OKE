import React, { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../App'
import { rp, rpf, periodeLabel, JENIS_PINJAMAN } from '../lib/format'
import { sum, sisaKali, pokokAngsuran, bungaAngsuran, POKOK_TARGET } from '../lib/hitung'
import { Stat, Loading, Err } from '../ui'
import { muatPenarikan } from '../lib/data'

// Jenis saldo yang dapat ditampilkan (diatur admin di Pengaturan): [label, ikon, warna kartu]
const JENIS = { pokok: ['Simpanan Pokok', 'coins', 'teal'], wajib: ['Simpanan Wajib', 'shield', 'ind'], hari_raya: ['Simpanan Hari Raya', 'calendar', 'amb'], suka: ['Simpanan Manasuka', 'layers', 'pink'], swp: ['Simpanan Wajib Pinjam (SWP)', 'wallet', 'sky'] }
const SIMP = ['pokok', 'wajib', 'hari_raya', 'suka', 'swp', 'kesehatan', 'voucher']
const LABEL = { pokok: 'Simpanan Pokok', wajib: 'Simpanan Wajib', hari_raya: 'Simpanan Hari Raya', suka: 'Simpanan Manasuka', swp: 'SWP (Simpanan Wajib Pinjam)', kesehatan: 'Kesehatan', voucher: 'Voucher' }
const WARNA = { pokok: '#14b8a6', wajib: '#6366f1', hari_raya: '#f59e0b', suka: '#ec4899', swp: '#94a3b8', kesehatan: '#64748b', voucher: '#a8a29e', angsuran: '#0ea5e9', bunga: '#f43f5e' }
const JL = JENIS_PINJAMAN
const pad = (n) => String(n).padStart(2, '0')

// Potongan mengikuti TAGIHAN BULANAN yang dibuat admin (bukan kalender): tagihan terbaru dan sebelumnya.
// Utama: fungsi database potongan_saya (menyertakan tagihan draft bila diizinkan). Cadangan: tagihan final yang terlihat oleh anggota.
const pickSimp = (i = {}) => Object.fromEntries(SIMP.map((k) => [k, Number(i[k]) || 0]))
export function potonganDariLokal({ it, tp, pj, t }) {
  return t.filter((x) => it.some((y) => y.tagihan_id === x.id)).slice(0, 2).map((x) => ({ periode: x.periode, status: 'final',
    simp: pickSimp(it.find((y) => y.tagihan_id === x.id)),
    loans: tp.filter((y) => y.tagihan_id === x.id).map((l) => ({ jenis: l.jenis, ke: l.ke, tenor: pj.find((p) => p.id === l.pinjaman_id)?.tenor, pokok: Number(l.pokok), bunga: Number(l.bunga) })) }))
}
const normal = (r) => r.map((x) => ({ periode: x.periode, status: x.status, simp: pickSimp(x.simp || {}),
  loans: (x.loans || []).map((l) => ({ jenis: l.jenis, ke: l.ke, tenor: l.tenor, pokok: Number(l.pokok), bunga: Number(l.bunga) })) }))

function KartuPotongan({ p, chip }) {
  const simpRows = SIMP.filter((k) => p.simp[k] > 0)
  const totSimp = sum(simpRows, (k) => p.simp[k]), totAng = sum(p.loans, (l) => l.pokok + l.bunga), total = totSimp + totAng
  const seg = [...simpRows.map((k) => ({ v: p.simp[k], c: WARNA[k] })), { v: sum(p.loans, (l) => l.pokok), c: WARNA.angsuran }, { v: sum(p.loans, (l) => l.bunga), c: WARNA.bunga }].filter((x) => x.v > 0)
  const final = p.status === 'final'
  return (
    <div className={'card pot' + (chip === 'Sebelumnya' ? ' lama' : '')}>
      <div className="potHead"><div><h2 style={{ margin: 0 }}>Potongan {periodeLabel(p.periode)}</h2>
        <div className="sub">Rincian potongan sesuai tagihan bulanan</div></div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          {chip && <span className={'badge ' + (chip === 'Terbaru' ? 'blue' : '')}>{chip}</span>}
          <span className={'badge ' + (final ? 'ok' : 'warn')}>{final ? 'Resmi' : 'Sementara'}</span></div></div>
      {total === 0 ? <div className="sub" style={{ padding: '14px 0' }}>Tidak ada potongan pada tagihan ini.</div> : <>
        <div className="split" style={{ margin: '14px 0' }}>{seg.map((s, i) => <i key={i} style={{ width: `${(s.v / total) * 100}%`, background: s.c }} />)}</div>
        <div className="potlist">
          {simpRows.length > 0 && <div className="pg">Simpanan</div>}
          {simpRows.map((k) => <div className="pr" key={k}><span><i style={{ background: WARNA[k] }} />{LABEL[k]}</span><b>{rpf(p.simp[k])}</b></div>)}
          {simpRows.length > 0 && <div className="ps"><span>Jumlah potongan simpanan</span><b>{rpf(totSimp)}</b></div>}
          {p.loans.length > 0 && <div className="pg">Angsuran Pinjaman</div>}
          {p.loans.map((l, i) => <div className="pr" key={i}><span><i style={{ background: WARNA.angsuran }} />{JL[l.jenis] || l.jenis} • angsuran ke-{l.ke}{l.tenor ? `/${l.tenor}` : ''}
            <small>pokok {rp(l.pokok)} + bunga {rp(l.bunga)}</small></span><b>{rpf(l.pokok + l.bunga)}</b></div>)}
          {p.loans.length > 0 && <div className="ps"><span>Jumlah angsuran pinjaman</span><b>{rpf(totAng)}</b></div>}
          <div className="pt"><span>TOTAL POTONGAN</span><b>{rpf(total)}</b></div>
        </div></>}
      {!final && <div className="sub" style={{ marginTop: 10 }}>Tagihan ini sudah dibuat pengurus tetapi belum difinalkan, sehingga angkanya masih dapat berubah.</div>}
    </div>
  )
}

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
      const tarik = await muatPenarikan()   // RLS: hanya milik anggota ini
      const rp2 = await supabase.rpc('potongan_saya', { p_jumlah: 2 })
      const pot = !rp2.error && Array.isArray(rp2.data) ? normal(rp2.data) : potonganDariLokal({ it: it.data, tp: tp.data, pj: pj.data, t: t.data })
      setD({ a: a.data, pj: pj.data, it: it.data, tp: tp.data, t: t.data, pot, tarik })
    } catch (e) { setErr(e) }
  })() }, [profile.anggota_id])

  if (!profile.anggota_id) return <div className="card"><h1>Akun belum terhubung</h1><p>Akun Anda belum ditautkan ke data anggota. Hubungi pengurus koperasi untuk mendapatkan kode aktivasi.</p></div>
  if (err) return <Err e={err} />
  if (!d) return <Loading />
  const { a, pj, it, tp, t, pot, tarik } = d
  const target = Number(cfg.pokok_total) || POKOK_TARGET
  const tampil = (cfg.simpanan_tampil ?? 'pokok,wajib,hari_raya,suka').split(',').filter((k) => JENIS[k])
  const saldo = (k) => (Number(a['saldo_awal_' + k]) || 0) + sum(it, (x) => x[k]) - sum(tarik.filter((w) => w.jenis === k), (w) => w.jumlah)
  const aktif = pj.filter((p) => p.status === 'aktif')
  const riwayat = t.map((x) => { const i = it.find((y) => y.tagihan_id === x.id); const l = tp.filter((y) => y.tagihan_id === x.id)
    const simp = sum(SIMP, (k) => i?.[k]); const ang = sum(l, (y) => y.pokok + y.bunga)
    return { x, simp, ang, total: simp + ang } }).filter((r) => r.total > 0 || it.some((y) => y.tagihan_id === r.x.id))

  return (<>
    <div className="top"><div><h1>Halo, {a.nama} 👋</h1><div className="sub">No. Anggota {a.no_anggota} • {a.kelompok?.nama || '-'}</div></div></div>

    {tampil.length > 0 && <><h2>Saldo Simpanan</h2>
      <div className="grid g4">
        {tampil.map((k) => <Stat key={k} l={JENIS[k][0]} v={rpf(saldo(k))} icon={JENIS[k][1]} c={JENIS[k][2]} />)}
        {tampil.length > 1 && <Stat l="Total Simpanan" v={rpf(sum(tampil, saldo))} d="Saldo awal + setoran final − penarikan" icon="trend" c="emr" />}
      </div></>}

    <h2 style={{ marginTop: 22 }}>Rincian Potongan Tagihan</h2>
    {pot.length === 0 ? <div className="card sub">Belum ada tagihan bulanan yang dibuat pengurus untuk Anda.</div>
      : <div className="grid potgrid">{pot.map((p, i) => <KartuPotongan key={p.periode} p={p} chip={pot.length > 1 ? (i === 0 ? 'Terbaru' : 'Sebelumnya') : null} />)}</div>}

    {a.pokok_tenor && tampil.includes('pokok') ? (() => { const tk = saldo('pokok'), pct = Math.min(100, (tk / target) * 100)
      return <div className="card" style={{ marginTop: 14 }}><div className="top" style={{ marginBottom: 8 }}><b>Simpanan Pokok Anggota Baru</b><span className={'badge ' + (tk >= target ? 'ok' : 'warn')}>{tk >= target ? 'Lunas' : a.pokok_tenor === 1 ? 'Bayar langsung' : `Cicil ${a.pokok_tenor}x`}</span></div>
        <div className="bar"><i style={{ width: `${pct}%` }} /></div><div className="sub" style={{ marginTop: 6 }}>Terkumpul {rpf(tk)} dari {rpf(target)}{tk < target && ` • sisa ${rpf(target - tk)}`}</div></div> })() : null}

    <h2 style={{ marginTop: 22 }}>Pinjaman</h2>
    {!aktif.length ? <div className="card sub">Tidak ada pinjaman aktif. 🎉</div> : <div className="grid g2">{aktif.map((p) => (
      <div className="card" key={p.id}><div className="top" style={{ marginBottom: 8 }}><b>{JL[p.jenis] || p.jenis}</b><span className="badge warn">aktif</span></div>
        <div className="stat"><div className="l">Plafon</div><div className="v">{rpf(p.plafon)}</div></div>
        <div className="bar" style={{ margin: '12px 0 6px' }}><i style={{ width: `${(p.angsuran_ke_terakhir / p.tenor) * 100}%` }} /></div>
        <div className="sub">Angsuran ke-{p.angsuran_ke_terakhir} dari {p.tenor} • sisa {sisaKali(p)}x</div>
        <div style={{ marginTop: 8 }}>Angsuran/bulan: <b>{rpf(pokokAngsuran(p) + bungaAngsuran(p))}</b> <span className="sub">(pokok {rp(pokokAngsuran(p))} + bunga {rp(bungaAngsuran(p))})</span></div>
        <div>Sisa pokok: <b>{rpf(pokokAngsuran(p) * sisaKali(p))}</b></div></div>))}</div>}

    {tarik.length > 0 && <><h2 style={{ marginTop: 22 }}>Riwayat Penarikan Simpanan</h2>
      <div className="tw"><table className="t"><thead><tr><th>Tanggal</th><th>Jenis</th><th className="r">Jumlah</th><th className="r">Saldo Setelahnya</th><th>Keterangan</th></tr></thead>
        <tbody>{[...tarik].sort((x, y) => String(y.tanggal).localeCompare(String(x.tanggal))).map((w) => <tr key={w.id}><td>{new Date(w.tanggal + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</td><td>{LABEL[w.jenis]}</td><td className="r"><b>{rp(w.jumlah)}</b></td><td className="r">{w.saldo_setelah == null ? '-' : rp(w.saldo_setelah)}</td><td className="sub">{w.catatan || '-'}</td></tr>)}</tbody></table></div></>}

    <h2 style={{ marginTop: 22 }}>Riwayat Tagihan</h2>
    <div className="tw"><table className="t"><thead><tr><th>Periode</th><th className="r">Simpanan</th><th className="r">Angsuran</th><th className="r">Total Tagihan</th></tr></thead>
      <tbody>{riwayat.map((r) => <tr key={r.x.id}><td>{periodeLabel(r.x.periode)}</td><td className="r">{rp(r.simp)}</td><td className="r">{rp(r.ang)}</td><td className="r"><b>{rp(r.total)}</b></td></tr>)}
        {!riwayat.length && <tr><td colSpan={4} className="sub">Belum ada riwayat.</td></tr>}</tbody></table></div>
  </>)
}
