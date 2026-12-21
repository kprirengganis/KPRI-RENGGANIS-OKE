import React, { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { listPeriode, loadTagihan } from '../lib/data'
import { rpf, periodeLabel } from '../lib/format'
import { sum } from '../lib/hitung'
import { Stat, Loading, Err } from '../ui'

export default function Dashboard() {
  const [d, setD] = useState(null); const [err, setErr] = useState(null)
  useEffect(() => { (async () => {
    try {
      const [{ count: nA }, { data: pj }, ps] = await Promise.all([
        supabase.from('anggota').select('*', { count: 'exact', head: true }).eq('aktif', true),
        supabase.from('pinjaman').select('*').eq('status', 'aktif'), listPeriode()])
      const last = ps.find((p) => p.status === 'final') || ps[0]
      const t = last ? await loadTagihan(last.id) : null
      setD({ nA, pj, ps, t })
    } catch (e) { setErr(e) }
  })() }, [])
  if (err) return <Err e={err} />
  if (!d) return <Loading />
  const { nA, pj, t } = d
  const sisa = sum(pj, (p) => (p.plafon / p.tenor) * (p.tenor - p.angsuran_ke_terakhir))
  const maxG = Math.max(1, ...(t?.groups.map((g) => g.total) || [1]))
  return (<>
    <div className="top"><div><h1>Dashboard</h1><div className="sub">Ringkasan KPRI Rengganis{t && ` • periode terakhir: ${periodeLabel(t.tagihan.periode)}`}</div></div></div>
    <div className="grid g4">
      <Stat l="Anggota Aktif" v={nA} />
      <Stat l="Pinjaman Berjalan" v={pj.length} d={`Plafon ${rpf(sum(pj, (p) => p.plafon))}`} />
      <Stat l="Total Tagihan Bulan Ini" v={rpf(t?.total)} d={t && periodeLabel(t.tagihan.periode)} />
      <Stat l="Sisa Piutang Pokok" v={rpf(sisa)} />
    </div>
    {t && <div className="card" style={{ marginTop: 14 }}><h2>Tagihan per Kelompok Kerja</h2>
      <div className="grid">{t.groups.map((g) => (
        <div key={g.k.id}><div style={{ display: 'flex', justifyContent: 'space-between' }}><span>{g.k.nama} <span className="sub">({g.members.length} org)</span></span><b>{rpf(g.total)}</b></div>
          <div className="bar"><i style={{ width: `${(g.total / maxG) * 100}%` }} /></div></div>))}</div></div>}
  </>)
}
