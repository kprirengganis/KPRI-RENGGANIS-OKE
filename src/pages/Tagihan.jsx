import React, { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../App'
import { listPeriode, loadTagihan, loadPokokTerbayar } from '../lib/data'
import { rp, rpf, periodeLabel, jenisLabel } from '../lib/format'
import { pokokAngsuran, bungaAngsuran, totalAnggota, sum, pokokBulanIni, POKOK_TARGET, swpJatuhTempo, sudahMulai } from '../lib/hitung'
import { Err, Loading, Modal } from '../ui'
import Ic from '../icons'

const KOL = ['pokok', 'wajib', 'hari_raya', 'suka', 'swp', 'kesehatan', 'voucher']
const NAMA = { pokok: 'Pokok', wajib: 'Wajib', hari_raya: 'Hari Raya', suka: 'Suka', swp: 'SWP', kesehatan: 'Kesehatan', voucher: 'Voucher' }

export default function Tagihan() {
  const { cfg } = useAuth(); const target = Number(cfg.pokok_total) || POKOK_TARGET
  const [list, setList] = useState([]); const [sel, setSel] = useState(null); const [data, setData] = useState(null)
  const [err, setErr] = useState(null); const [info, setInfo] = useState(''); const [busy, setBusy] = useState(false)
  const [bulan, setBulan] = useState(new Date().toISOString().slice(0, 7))
  const refresh = async () => { try { setList(await listPeriode()) } catch (e) { setErr(e) } }
  const open = async (id) => { setSel(id); setData(null); setErr(null); try { setData(await loadTagihan(id)) } catch (e) { setErr(e) } }
  useEffect(() => { refresh() }, [])

  // Membuat baris tagihan untuk anggota & pinjaman yang belum punya baris pada tagihan ini
  const otoJenis = (cfg.tagihan_auto ?? 'USP1').split(',')   // jenis pinjaman yang angsurannya masuk tagihan otomatis (bawaan: USP I / RUTIN saja)
  const isiBaris = async (tid, periode, sudahAng, sudahPinj, swpSaatIni = {}) => {
    const [a, p, terbayar] = await Promise.all([supabase.from('anggota').select('*').eq('aktif', true),
      supabase.from('pinjaman').select('*').eq('status', 'aktif'), loadPokokTerbayar()])
    if (a.error || p.error) throw a.error || p.error
    const baru = a.data.filter((x) => !sudahAng.has(x.id))
    const ok = new Set(a.data.map((x) => x.id))
    const mulai = p.data.filter((x) => sudahMulai(x, periode))   // pinjaman yang tanggal mulainya belum tiba tidak ditagih
    const { due, perAnggota } = swpJatuhTempo(mulai, periode, ok)   // SWP pinjaman baru: ditagih satu kali, semua jenis pinjaman
    const items = baru.map((x) => ({ tagihan_id: tid, anggota_id: x.id, pokok: pokokBulanIni(x, terbayar[x.id] || 0, target), wajib: x.wajib, hari_raya: x.hari_raya, suka: x.suka, swp: perAnggota[x.id] || 0 }))
    const tp = mulai.filter((x) => ok.has(x.anggota_id) && otoJenis.includes(x.jenis) && !sudahPinj.has(x.id) && x.angsuran_ke_terakhir < x.tenor).map((x) => ({
      tagihan_id: tid, pinjaman_id: x.id, anggota_id: x.anggota_id, jenis: x.jenis, pokok: pokokAngsuran(x), bunga: bungaAngsuran(x), ke: x.angsuran_ke_terakhir + 1 }))
    if (items.length) { const r = await supabase.from('tagihan_item').insert(items); if (r.error) throw r.error }
    if (tp.length) { const r = await supabase.from('tagihan_pinjaman').insert(tp); if (r.error) throw r.error }
    for (const [aid, v] of Object.entries(perAnggota)) {   // anggota yang sudah punya baris di tagihan ini: tambahkan SWP ke barisnya
      if (!sudahAng.has(Number(aid))) continue
      const r = await supabase.from('tagihan_item').update({ swp: (swpSaatIni[aid] || 0) + v }).eq('tagihan_id', tid).eq('anggota_id', Number(aid)); if (r.error) throw r.error
    }
    if (due.length) { const r = await supabase.from('pinjaman').update({ swp_tagihan_id: tid }).in('id', due.map((x) => x.id)); if (r.error) throw r.error }
    return { anggota: items.length, pinjaman: tp.length, swp: due.length }
  }

  const generate = async () => {
    setBusy(true); setErr(null); setInfo('')
    try {
      const periode = bulan + '-01'
      const t = await supabase.from('tagihan').insert({ periode, status: 'draft', tanggal_cetak: periode }).select().single()
      if (t.error) throw new Error(t.error.code === '23505' ? `Tagihan ${periodeLabel(periode)} sudah ada.` : t.error.message)
      try { await isiBaris(t.data.id, periode, new Set(), new Set()) } catch (e) { await supabase.from('tagihan').delete().eq('id', t.data.id); throw e }
      await refresh(); open(t.data.id)
    } catch (e) { setErr(e) } setBusy(false)
  }

  const sinkron = async () => {
    setBusy(true); setErr(null); setInfo('')
    try {
      const nonaktif = data.groups.flatMap((g) => g.members).filter((m) => !m.a.aktif)
      if (nonaktif.length) {
        if (!confirm(`Anggota nonaktif akan dikeluarkan dari tagihan draft ini:\n\n${nonaktif.map((m) => '• ' + m.a.nama).join('\n')}\n\nLanjutkan?`)) { setBusy(false); return }
        const ids = nonaktif.map((m) => m.a.id)
        const d1 = await supabase.from('tagihan_item').delete().eq('tagihan_id', sel).in('anggota_id', ids); if (d1.error) throw d1.error
        const d2 = await supabase.from('tagihan_pinjaman').delete().eq('tagihan_id', sel).in('anggota_id', ids); if (d2.error) throw d2.error
      }
      const hapusIds = new Set(nonaktif.map((m) => m.a.id))
      const sudahAng = new Set(data.groups.flatMap((g) => g.members.map((m) => m.a.id)).filter((id) => !hapusIds.has(id)))
      const sudahPinj = new Set(data.groups.flatMap((g) => g.members.filter((m) => !hapusIds.has(m.a.id)).flatMap((m) => m.pinj.map((p) => p.pinjaman_id))))
      const swpSaatIni = Object.fromEntries(data.groups.flatMap((g) => g.members.map((m) => [m.a.id, Number(m.item.swp) || 0])))
      const r = await isiBaris(sel, data.tagihan.periode, sudahAng, sudahPinj, swpSaatIni)
      setInfo(r.anggota || r.pinjaman || r.swp || nonaktif.length ? `Ditambahkan: ${r.anggota} anggota, ${r.pinjaman} angsuran pinjaman, ${r.swp} SWP pinjaman baru. Dikeluarkan (nonaktif): ${nonaktif.length} anggota.` : 'Tidak ada perubahan: semua anggota dan pinjaman aktif sudah ada di tagihan ini.')
      setData(await loadTagihan(sel))
    } catch (e) { setErr(e) } setBusy(false)
  }

  const patch = async (table, keys, field, val, apply) => {
    let q = supabase.from(table).update({ [field]: Number(val) || 0 }); for (const [k, v] of Object.entries(keys)) q = q.eq(k, v)
    const { error } = await q; if (error) return setErr(error)
    setData((d) => { const n = structuredClone(d); apply(n, Number(val) || 0); n.groups.forEach((g) => { g.members.forEach((m) => (m.total = totalAnggota(m.item, m.pinj))); g.total = sum(g.members, (m) => m.total) }); n.total = sum(n.groups, (g) => g.total); return n })
  }
  const editItem = (m, f, v) => patch('tagihan_item', { tagihan_id: sel, anggota_id: m.a.id }, f, v, (n, x) => n.groups.forEach((g) => g.members.forEach((mm) => mm.a.id === m.a.id && (mm.item[f] = x))))
  const editTp = (r, f, v) => patch('tagihan_pinjaman', { id: r.id }, f, v, (n, x) => n.groups.forEach((g) => g.members.forEach((mm) => mm.pinj.forEach((pp) => pp.id === r.id && (pp[f] = x)))))

  const semuaTp = () => data.groups.flatMap((g) => g.members.flatMap((m) => m.pinj))

  // Jalur manual: memilih pinjaman (mis. USP II / LUAR) yang ikut ditagih pada tagihan draft ini
  const [tambah, setTambah] = useState(null)
  const bukaTambah = async () => {
    setErr(null)
    const p = await supabase.from('pinjaman').select('*').eq('status', 'aktif'); if (p.error) return setErr(p.error)
    const sudah = new Set(semuaTp().map((r) => r.pinjaman_id)); const adaBaris = new Set(data.groups.flatMap((g) => g.members.map((m) => m.a.id)))
    const list = p.data.filter((x) => !sudah.has(x.id) && adaBaris.has(x.anggota_id) && x.angsuran_ke_terakhir < x.tenor && sudahMulai(x, data.tagihan.periode))
    setTambah({ list, pilih: new Set() })
  }
  const simpanTambah = async () => {
    const rows = tambah.list.filter((x) => tambah.pilih.has(x.id)).map((x) => ({ tagihan_id: sel, pinjaman_id: x.id, anggota_id: x.anggota_id, jenis: x.jenis, pokok: pokokAngsuran(x), bunga: bungaAngsuran(x), ke: x.angsuran_ke_terakhir + 1 }))
    if (!rows.length) return setTambah(null)
    setBusy(true); const r = await supabase.from('tagihan_pinjaman').insert(rows); setBusy(false)
    if (r.error) return setErr(r.error)
    setTambah(null); setInfo(`${rows.length} angsuran pinjaman ditambahkan ke tagihan ini.`); setData(await loadTagihan(sel))
  }

  const finalkan = async () => {
    if (!confirm('Finalkan tagihan? Nomor angsuran pinjaman maju satu bulan dan tagihan tampil di portal anggota. Jika ada kekeliruan, tagihan masih bisa dibuka kembali.')) return
    setBusy(true); setErr(null)
    try {
      const res = await Promise.all(semuaTp().map((r) => {
        const ke = Math.max(r.master?.angsuran_ke_terakhir ?? 0, r.ke)   // tidak pernah memundurkan nomor angsuran
        return supabase.from('pinjaman').update({ angsuran_ke_terakhir: ke, status: ke >= r.master.tenor ? 'lunas' : 'aktif' }).eq('id', r.pinjaman_id)
      }))
      const bad = res.find((x) => x.error); if (bad) throw bad.error
      const { error } = await supabase.from('tagihan').update({ status: 'final' }).eq('id', sel); if (error) throw error
      await refresh(); open(sel)
    } catch (e) { setErr(e) } setBusy(false)
  }

  const bukaKembali = async () => {
    if (!confirm(`Buka kembali tagihan ${periodeLabel(data.tagihan.periode)} untuk diedit?\n\n• Tagihan disembunyikan dari portal anggota sampai difinalkan lagi.\n• Nomor angsuran pinjaman dikembalikan ke bulan sebelumnya, lalu maju lagi saat Anda memfinalkan.\n• Saldo simpanan anggota ikut menyesuaikan setelah final ulang.`)) return
    setBusy(true); setErr(null)
    try {
      // hanya pinjaman yang angsuran terakhirnya memang dari tagihan ini yang dimundurkan
      const res = await Promise.all(semuaTp().filter((r) => r.master && r.master.angsuran_ke_terakhir === r.ke)
        .map((r) => supabase.from('pinjaman').update({ angsuran_ke_terakhir: r.ke - 1, status: 'aktif' }).eq('id', r.pinjaman_id)))
      const bad = res.find((x) => x.error); if (bad) throw bad.error
      const { error } = await supabase.from('tagihan').update({ status: 'draft' }).eq('id', sel); if (error) throw error
      await refresh(); open(sel); setInfo('Tagihan dibuka kembali. Silakan koreksi, lalu klik “Finalkan Tagihan”.')
    } catch (e) { setErr(e) } setBusy(false)
  }

  const hapus = async () => {
    if (!confirm('Hapus tagihan draft ini beserta seluruh isinya? Tindakan ini tidak bisa dibatalkan.')) return
    const { error } = await supabase.from('tagihan').delete().eq('id', sel); if (error) return setErr(error); setSel(null); setData(null); refresh()
  }

  if (sel) {
    if (!data) return <><Err e={err} /><Loading /></>
    const final = data.tagihan.status === 'final'
    const totalSwp = sum(data.groups.flatMap((g) => g.members), (m) => m.item.swp)
    return (<>
      <div className="top"><div><button className="btn sm" onClick={() => { setSel(null); setData(null); setInfo('') }}><Ic n="arrowleft" size={14} />Kembali</button>
        <h1 style={{ marginTop: 10 }}>Tagihan {periodeLabel(data.tagihan.periode)} <span className={'badge ' + (final ? 'ok' : 'warn')}>{data.tagihan.status}</span></h1>
        <div className="sub">Total: <b>{rpf(data.total)}</b></div></div>
        <div className="row fit">
          {final ? <button className="btn pri" disabled={busy} onClick={bukaKembali}><Ic n="pencil" size={16} />Buka Kembali untuk Diedit</button> : <>
            <button className="btn" disabled={busy} onClick={bukaTambah}><Ic n="plus" size={16} />Tambah Angsuran Pinjaman</button>
            <button className="btn" disabled={busy} onClick={sinkron}><Ic n="refresh" size={16} />Sinkronkan Anggota & Pinjaman</button>
            <button className="btn bad" disabled={busy} onClick={hapus}>Hapus Draft</button>
            <button className="btn pri" disabled={busy} onClick={finalkan}><Ic n="check" size={16} />Finalkan Tagihan</button></>}
        </div></div>
      <Err e={err} />{info && <div className="okm">{info}</div>}
      {final ? <div className="okm">Tagihan sudah final dan terlihat oleh anggota di portal. Ada yang keliru? Klik <b>Buka Kembali untuk Diedit</b>.</div>
        : <div className="card" style={{ marginBottom: 14, background: '#fffbeb' }}>Mode edit: ubah angka lalu pindah kolom untuk menyimpan. Simpanan Pokok anggota baru terisi otomatis sesuai cicilan (maksimal sampai Rp {rp(target)}).<br />Angsuran pinjaman otomatis hanya untuk: <b>{otoJenis.map(jenisLabel).join(', ')}</b>. Pinjaman jenis lain tidak ditagih otomatis; tambahkan lewat tombol <b>Tambah Angsuran Pinjaman</b>.{totalSwp > 0 && <><br />SWP pinjaman baru pada tagihan ini: <b>{rpf(totalSwp)}</b> (kolom SWP).</>}</div>}
      {data.groups.map((g) => (<div key={g.k.id} style={{ marginBottom: 16 }}><h2>{g.k.nama} <span className="sub">— {rpf(g.total)}</span></h2>
        <div className="tw"><table className="t"><thead><tr><th>Nama</th>{KOL.map((k) => <th key={k} className="r">{NAMA[k]}</th>)}<th className="r">Total</th></tr></thead>
          <tbody>{g.members.map((m) => (<React.Fragment key={m.a.id}>
            <tr><td><b>{m.a.nama}</b> {m.a.status_pegawai === 'PPPK' && <span className="badge vio">PPPK</span>}</td>{KOL.map((k) => <td key={k} className="r">{final ? rp(m.item[k]) : <input type="number" defaultValue={m.item[k]} onBlur={(e) => Number(e.target.value) !== Number(m.item[k]) && editItem(m, k, e.target.value)} />}</td>)}<td className="r"><b>{rp(m.total)}</b></td></tr>
            {m.pinj.map((r) => <tr key={r.id} style={{ background: '#f8fafc' }}><td colSpan={3}>↳ {jenisLabel(r.jenis)} • angsuran ke-{r.ke}/{r.master?.tenor}</td><td className="r" colSpan={2}>Pokok {final ? rp(r.pokok) : <input type="number" defaultValue={r.pokok} onBlur={(e) => editTp(r, 'pokok', e.target.value)} />}</td><td className="r" colSpan={2}>Bunga {final ? rp(r.bunga) : <input type="number" defaultValue={r.bunga} onBlur={(e) => editTp(r, 'bunga', e.target.value)} />}</td><td></td><td className="r">{rp(r.pokok + r.bunga)}</td></tr>)}
          </React.Fragment>))}</tbody></table></div></div>))}
      {tambah && <Modal wide title="Tambah Angsuran Pinjaman ke Tagihan" onClose={() => setTambah(null)}>
        <div className="sub" style={{ marginBottom: 10 }}>Pilih pinjaman aktif yang angsurannya ikut ditagih pada tagihan {periodeLabel(data.tagihan.periode)}. Nomor angsuran maju saat tagihan difinalkan.</div>
        {tambah.list.length === 0 ? <div className="okm">Tidak ada pinjaman aktif lain yang dapat ditambahkan.</div> : <>
          <div className="row fit" style={{ marginBottom: 10 }}>
            {['USP2', 'USP1', 'ISIDENTIL'].filter((j) => tambah.list.some((x) => x.jenis === j)).map((j) => <button key={j} type="button" className="btn sm" onClick={() => setTambah({ ...tambah, pilih: new Set([...tambah.pilih, ...tambah.list.filter((x) => x.jenis === j).map((x) => x.id)]) })}>Pilih semua {jenisLabel(j)}</button>)}
            <button type="button" className="btn sm" onClick={() => setTambah({ ...tambah, pilih: new Set() })}>Kosongkan</button></div>
          <div className="tw"><table className="t compact"><thead><tr><th /><th>Anggota</th><th>Jenis</th><th>Angsuran</th><th className="r">Pokok</th><th className="r">Bunga</th></tr></thead>
            <tbody>{tambah.list.map((x) => { const nm = data.groups.flatMap((g) => g.members).find((m) => m.a.id === x.anggota_id)?.a.nama
              return <tr key={x.id}><td><input type="checkbox" style={{ width: 'auto' }} checked={tambah.pilih.has(x.id)} onChange={() => { const n = new Set(tambah.pilih); n.has(x.id) ? n.delete(x.id) : n.add(x.id); setTambah({ ...tambah, pilih: n }) }} /></td>
                <td className="wrap"><b>{nm}</b></td><td><span className={'badge ' + (x.jenis === 'USP1' ? 'blue' : x.jenis === 'USP2' ? 'vio' : '')}>{jenisLabel(x.jenis)}</span></td><td>ke-{x.angsuran_ke_terakhir + 1}/{x.tenor}</td><td className="r">{rp(pokokAngsuran(x))}</td><td className="r">{rp(bungaAngsuran(x))}</td></tr> })}</tbody></table></div>
          <div style={{ marginTop: 14 }}><button className="btn pri" disabled={busy || tambah.pilih.size === 0} onClick={simpanTambah}><Ic n="check" size={16} />Tambahkan {tambah.pilih.size} angsuran</button></div></>}
      </Modal>}
    </>)
  }
  return (<>
    <div className="top"><div><h1>Tagihan Bulanan</h1><div className="sub">Buat tagihan otomatis dari data anggota & pinjaman aktif</div></div></div>
    <Err e={err} />
    <div className="card row" style={{ marginBottom: 14 }}><div><label>Buat tagihan periode</label><input type="month" value={bulan} onChange={(e) => setBulan(e.target.value)} /></div>
      <div className="fit"><button className="btn pri" disabled={busy} onClick={generate}>{busy ? 'Memproses…' : <><Ic n="bolt" size={16} />Buat Tagihan Otomatis</>}</button></div></div>
    <div className="tw"><table className="t"><thead><tr><th>Periode</th><th>Status</th><th></th></tr></thead>
      <tbody>{list.map((p) => <tr key={p.id}><td><b>{periodeLabel(p.periode)}</b></td><td><span className={'badge ' + (p.status === 'final' ? 'ok' : 'warn')}>{p.status}</span></td>
        <td className="r"><button className="btn sm" onClick={() => open(p.id)}>{p.status === 'final' ? 'Lihat / Edit' : 'Edit'}</button></td></tr>)}
        {!list.length && <tr><td colSpan={3} style={{ color: 'var(--mut)' }}>Belum ada tagihan.</td></tr>}</tbody></table></div></>)
}
