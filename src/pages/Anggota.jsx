import React, { useEffect, useState } from 'react'
import { supabase, clientSementara, emailAnggota } from '../lib/supabase'
import { loadPokokTerbayar } from '../lib/data'
import { useAuth } from '../App'
import { rp } from '../lib/format'
import { pokokCicilan, pokokTerkumpul, sisaPokok, POKOK_TARGET } from '../lib/hitung'
import { Modal, Field, Err } from '../ui'
import Ic from '../icons'

const hariIni = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const KOSONG = () => ({ no_anggota: '', nama: '', kelompok_id: '', aktif: true, status_pegawai: 'PNS', tgl_masuk: hariIni(), pokok_tenor: '10',
  wajib: 0, hari_raya: 0, suka: 0, saldo_awal_pokok: 0, saldo_awal_wajib: 0, saldo_awal_hari_raya: 0, saldo_awal_suka: 0, saldo_awal_swp: 0 })
const NUM = ['wajib', 'hari_raya', 'suka', 'saldo_awal_pokok', 'saldo_awal_wajib', 'saldo_awal_hari_raya', 'saldo_awal_suka', 'saldo_awal_swp']

export default function Anggota() {
  const { cfg } = useAuth(); const target = Number(cfg.pokok_total) || POKOK_TARGET
  const [rows, setRows] = useState([]); const [kel, setKel] = useState([]); const [terbayar, setTerbayar] = useState({})
  const [q, setQ] = useState(''); const [fk, setFk] = useState(''); const [fs, setFs] = useState('')
  const [m, setM] = useState(null); const [err, setErr] = useState(null); const [msg, setMsg] = useState(''); const [pw, setPw] = useState('')
  const [kred, setKred] = useState(null); const [lihatPw, setLihatPw] = useState(false)
  const [daftar, setDaftar] = useState(null); const [lihatSemua, setLihatSemua] = useState(false); const [qd, setQd] = useState('')
  const load = async () => {
    try {
      const [a, k, t] = await Promise.all([supabase.from('anggota').select('*').order('id'), supabase.from('kelompok').select('*').order('urut'), loadPokokTerbayar()])
      if (a.error || k.error) throw a.error || k.error
      setErr(null); setRows(a.data || []); setKel(k.data || []); setTerbayar(t)
    } catch (e) { setErr(e) }
  }
  useEffect(() => { load() }, [])
  const kn = (id) => kel.find((k) => k.id === id)?.nama || '-'
  const view = rows.filter((r) => (!fk || String(r.kelompok_id) === fk) && (!fs || r.status_pegawai === fs) && (r.nama + r.no_anggota).toLowerCase().includes(q.toLowerCase()))
  const set = (k) => (e) => setM({ ...m, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const muatKred = async (id) => { const { data } = await supabase.from('kredensial').select('*').eq('anggota_id', id).maybeSingle(); setKred(data || null) }
  const buka = (r) => { setM(r); setMsg(''); setPw(''); setErr(null); setKred(null); setLihatPw(false); if (r.id) muatKred(r.id) }
  const segarkan = async (id) => { const { data } = await supabase.from('anggota').select('*').eq('id', id).single(); if (data) setM(data); muatKred(id); load() }
  const bukaDaftar = async () => { setDaftar([]); setLihatSemua(false); setQd(''); const { data, error } = await supabase.from('kredensial').select('*'); if (error) setErr(error); setDaftar(data || []) }

  const save = async (e) => {
    e.preventDefault(); const v = { ...m }
    NUM.forEach((k) => (v[k] = Number(v[k]) || 0)); v.kelompok_id = v.kelompok_id ? Number(v.kelompok_id) : null
    v.pokok_tenor = v.pokok_tenor ? Number(v.pokok_tenor) : null; v.tgl_masuk = v.tgl_masuk || null
    v.pokok = pokokCicilan(v, target)           // setoran pokok per bulan (cicilan)
    v.no_anggota = String(v.no_anggota).trim(); v.username = v.username ? String(v.username).trim().toLowerCase() : null
    const { error } = v.id ? await supabase.from('anggota').update(v).eq('id', v.id) : await supabase.from('anggota').insert(v)
    if (error) return setErr(error.code === '23505' ? 'No. Anggota sudah dipakai anggota lain.' : error); setErr(null); setM(null); load()
  }
  const del = async (r) => { if (!confirm(`Hapus anggota ${r.nama} beserta pinjaman & riwayat tagihannya?`)) return
    const { error } = await supabase.from('anggota').delete().eq('id', r.id); setErr(error); load() }

  // ---- akun login ----
  const rpc = async (fn, args, pesan) => {
    setErr(null); setMsg('')
    const { data, error } = await supabase.rpc(fn, args)
    if (error) return setErr(error.message.includes('function') ? 'Fungsi belum terpasang di database: jalankan migrasi_002_v12.sql lalu migrasi_003_v14.sql di Supabase SQL Editor.' : error)
    if (data !== 'OK') return setErr(data)
    setMsg(pesan); setPw(''); segarkan(m.id)
  }
  const buatAkun = async () => {
    if (pw.length < 6) return setErr('Kata sandi minimal 6 karakter')
    setErr(null); setMsg('')
    const tmp = clientSementara(); let email = emailAnggota(m.no_anggota)
    let r = await tmp.auth.signUp({ email, password: pw })
    if (r.error && /registered|exists/i.test(r.error.message)) { email = email.replace('@', '.' + Date.now().toString(36) + '@'); r = await tmp.auth.signUp({ email, password: pw }) }
    if (r.error || !r.data?.user) return setErr(r.error || 'Akun gagal dibuat')
    await rpc('admin_tautkan_akun', { p_anggota: m.id, p_user: r.data.user.id, p_sandi: pw }, `Akun dibuat. Username: ${m.username || m.no_anggota} • kata sandi sesuai yang Anda isi.`)
  }
  const hapusAkun = () => { if (confirm(`Hapus akun login ${m.nama}? Data simpanan & pinjaman tetap aman.`)) rpc('admin_hapus_akun', { p_anggota: m.id }, 'Akun login dihapus.') }
  const kode = async () => {
    const k = String(Math.floor(100000 + Math.random() * 900000))
    const { error } = await supabase.from('anggota').update({ kode_aktivasi: k }).eq('id', m.id)
    if (error) return setErr(error); setM({ ...m, kode_aktivasi: k }); load()
  }

  const terk = m ? pokokTerkumpul(m, terbayar[m.id]) : 0
  return (<>
    <div className="top"><div><h1>Data Anggota</h1><div className="sub">{rows.length} anggota terdaftar</div></div>
      <div className="row fit"><button className="btn" onClick={bukaDaftar}><Ic n="key" size={16} />Daftar Akun</button>
        <button className="btn pri" onClick={() => buka(KOSONG())}><Ic n="plus" size={16} />Tambah Anggota</button></div></div>
    {!m && <Err e={err} />}
    <div className="row" style={{ marginBottom: 12 }}><div className="sbox"><Ic n="search" size={16} /><input placeholder="Cari nama / no. anggota" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <select value={fs} onChange={(e) => setFs(e.target.value)}><option value="">PNS + PPPK</option><option value="PNS">PNS</option><option value="PPPK">PPPK</option></select>
      <select value={fk} onChange={(e) => setFk(e.target.value)}><option value="">Semua kelompok</option>{kel.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}</select></div>
    <div className="tw"><table className="t compact"><thead><tr><th>No. Anggota</th><th>Nama</th><th>Status</th><th>Kelompok</th><th className="r">Pokok</th><th className="r">Wajib</th><th className="r">Hr. Raya</th><th className="r">Suka</th><th>Akun</th><th className="sticky"></th></tr></thead>
      <tbody>{view.map((r) => { const tk = pokokTerkumpul(r, terbayar[r.id])
        return <tr key={r.id}><td>{r.no_anggota}</td><td className="wrap"><b>{r.nama}</b> {!r.aktif && <span className="badge">nonaktif</span>}</td>
        <td><span className={'badge ' + (r.status_pegawai === 'PPPK' ? 'vio' : 'blue')}>{r.status_pegawai}</span></td><td className="wrap">{kn(r.kelompok_id)}</td>
        <td className="r pk"><b>{rp(tk)}</b>{tk >= target ? <div><span className="badge ok">Lunas</span></div> : r.pokok_tenor ? <div><small>{r.pokok_tenor === 1 ? 'langsung' : `cicil ${r.pokok_tenor}x`}</small></div> : null}</td>
        <td className="r">{rp(r.wajib)}</td><td className="r">{rp(r.hari_raya)}</td><td className="r">{rp(r.suka)}</td>
        <td>{r.user_id ? <span className="badge ok">aktif</span> : <span className="badge warn">belum</span>}</td>
        <td className="sticky"><button className="btn sm" onClick={() => buka(r)}><Ic n="pencil" size={13} />Ubah</button> <button className="btn sm bad" onClick={() => del(r)}><Ic n="trash" size={13} /></button></td></tr> })}</tbody></table></div>
    {m && <Modal title={m.id ? 'Ubah Anggota' : 'Tambah Anggota'} onClose={() => setM(null)}>
      <form onSubmit={save} className="f2">
        <Field label="No. Anggota"><input value={m.no_anggota} onChange={set('no_anggota')} required /></Field>
        <Field label="Status Pegawai"><select value={m.status_pegawai} onChange={set('status_pegawai')}><option value="PNS">PNS</option><option value="PPPK">PPPK</option></select></Field>
        <Field label="Nama Anggota" full><input value={m.nama} onChange={set('nama')} required /></Field>
        <Field label="Username login (kosong = No. Anggota)"><input value={m.username || ''} onChange={set('username')} placeholder={m.no_anggota} autoComplete="off" /></Field>
        <Field label="Kelompok Kerja"><select value={m.kelompok_id || ''} onChange={set('kelompok_id')}><option value="">-</option>{kel.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}</select></Field>
        <Field label="Tanggal Bergabung"><input type="date" value={m.tgl_masuk || ''} onChange={set('tgl_masuk')} /></Field>
        <div className="full"><b>Simpanan Pokok</b> <span className="sub">(wajib Rp {rp(target)} untuk anggota baru)</span></div>
        <Field label="Cara pembayaran" full><select value={m.pokok_tenor || ''} onChange={set('pokok_tenor')}>
          <option value="">Tidak ditagih (anggota lama / sudah lunas)</option><option value="1">Bayar langsung (sekali)</option>
          {[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => <option key={n} value={n}>Cicil {n}x</option>)}</select></Field>
        {m.pokok_tenor ? <div className="full okm">Cicilan <b>Rp {rp(pokokCicilan(m, target))}</b>/bulan • terkumpul Rp {rp(terk)} • sisa <b>Rp {rp(sisaPokok(m, terbayar[m.id], target))}</b>. Ditagih otomatis tiap bulan sampai lunas.</div> : <div className="full sub">Tidak ditagih: saldo pokok tetap tercatat dari saldo awal di bawah.</div>}
        <div className="full"><b>Setoran rutin per bulan</b></div>
        {['wajib', 'hari_raya', 'suka'].map((k) => <Field key={k} label={k === 'suka' ? 'manasuka' : k.replace('_', ' ')}><input type="number" value={m[k]} onChange={set(k)} /></Field>)}
        <div className="full"><b>Saldo awal simpanan</b> <span className="sub">(jumlah yang sudah terkumpul sebelum memakai aplikasi; anggota lama isi saldo pokoknya di sini)</span></div>
        {['pokok', 'wajib', 'hari_raya', 'suka', 'swp'].map((k) => <Field key={k} label={`saldo ${k === 'suka' ? 'manasuka' : k === 'swp' ? 'SWP' : k.replace('_', ' ')}`}><input type="number" value={m['saldo_awal_' + k]} onChange={set('saldo_awal_' + k)} /></Field>)}
        <label className="full" style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" style={{ width: 'auto' }} checked={m.aktif} onChange={set('aktif')} /> Anggota aktif (ikut ditagih)</label>
        <Err e={err} />
        <div className="full"><button className="btn pri">Simpan Data Anggota</button></div></form>
      {m.id && <div className="card" style={{ background: '#f8fafc', marginTop: 14 }}>
        <h2><Ic n="lock" size={17} /> Akun Login Anggota</h2>
        <div className="kred" style={{ marginBottom: 10 }}>
          <span><b>Username:</b> <code>{m.username || m.no_anggota}</code></span>
          <span><b>Status akun:</b> {m.user_id ? 'sudah punya akun' : 'belum punya akun'}</span>
          {m.user_id && <span><b>Kata sandi:</b> {kred?.sandi
            ? <><code>{lihatPw ? kred.sandi : '••••••••'}</code> <button type="button" className="btn sm" onClick={() => setLihatPw(!lihatPw)}>{lihatPw ? 'Sembunyikan' : 'Tampilkan'}</button> <small className="sub">dicatat {new Date(kred.diperbarui).toLocaleDateString('id-ID')} oleh {kred.oleh}</small></>
            : <span className="sub">{cfg.lihat_sandi === false ? 'pencatatan dimatikan di Pengaturan' : 'belum tercatat: atur ulang kata sandi agar tercatat'}</span>}</span>}
        </div>
        <div className="row" style={{ alignItems: 'flex-end' }}>
          <div><label>{m.user_id ? 'Kata sandi baru (min. 6 karakter)' : 'Kata sandi awal (min. 6 karakter)'}</label><input value={pw} onChange={(e) => setPw(e.target.value)} placeholder="ketik kata sandi" autoComplete="off" /></div>
          {m.user_id
            ? <><button type="button" className="btn pri fit" onClick={() => rpc('admin_set_password', { p_anggota: m.id, p_password: pw }, 'Kata sandi diperbarui. Sampaikan ke anggota.')}>Atur Ulang Kata Sandi</button>
                <button type="button" className="btn bad fit" onClick={hapusAkun}>Hapus Akun</button></>
            : <button type="button" className="btn pri fit" onClick={buatAkun}>Buat Akun</button>}
        </div>
        {msg && <div className="okm">{msg}</div>}
        {!m.user_id && <div className="sub" style={{ marginTop: 10 }}>Atau berikan kode aktivasi agar anggota membuat akun sendiri: <b style={{ fontSize: 18, letterSpacing: 2 }}>{m.kode_aktivasi || '—'}</b> <button type="button" className="btn sm" onClick={kode}>Buat kode baru</button></div>}
      </div>}
    </Modal>}
    {daftar && <Modal wide title="Daftar Akun Anggota" onClose={() => setDaftar(null)}>
      <div className="row" style={{ marginBottom: 12 }}>
        <div className="sbox"><Ic n="search" size={16} /><input placeholder="Cari nama / username" value={qd} onChange={(e) => setQd(e.target.value)} /></div>
        <div className="fit"><button className="btn" onClick={() => setLihatSemua(!lihatSemua)}>{lihatSemua ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}</button></div></div>
      <div className="tw"><table className="t compact"><thead><tr><th>Nama</th><th>Kelompok</th><th>Username</th><th>Kata sandi</th><th>Dicatat</th></tr></thead>
        <tbody>{rows.filter((r) => r.user_id && (r.nama + (r.username || '') + r.no_anggota).toLowerCase().includes(qd.toLowerCase())).map((r) => { const k = daftar.find((x) => x.anggota_id === r.id)
          return <tr key={r.id}><td className="wrap"><b>{r.nama}</b></td><td className="wrap">{kn(r.kelompok_id)}</td><td><code>{r.username || r.no_anggota}</code></td>
            <td>{k?.sandi ? <code>{lihatSemua ? k.sandi : '••••••••'}</code> : <span className="sub">belum tercatat</span>}</td>
            <td className="sub">{k ? `${new Date(k.diperbarui).toLocaleDateString('id-ID')} • ${k.oleh}` : '-'}</td></tr> })}
          {!rows.some((r) => r.user_id) && <tr><td colSpan={5} className="sub">Belum ada anggota yang memiliki akun.</td></tr>}</tbody></table></div>
      <div className="sub" style={{ marginTop: 10 }}>Kata sandi hanya tercatat untuk akun yang dibuat/diatur ulang admin atau diganti anggota setelah fitur ini aktif. Atur ulang kata sandi untuk mencatat yang belum tercatat.</div>
    </Modal>}
  </>)
}
