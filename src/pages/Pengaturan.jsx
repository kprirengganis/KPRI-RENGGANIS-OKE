import React, { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../App'
import { Field, Err } from '../ui'
import AkunSaya from '../AkunSaya'
import Ic from '../icons'

const JENIS = [['pokok', 'Simpanan Pokok'], ['wajib', 'Simpanan Wajib'], ['hari_raya', 'Simpanan Hari Raya'], ['suka', 'Simpanan Manasuka'], ['swp', 'Simpanan Wajib Pinjam (SWP)']]
const PINJ = [['USP1', 'USP I / RUTIN'], ['USP2', 'USP II / LUAR'], ['ISIDENTIL', 'Isidentil']]

export default function Pengaturan() {
  const { cfg, reload } = useAuth(); const [f, setF] = useState(cfg); const [err, setErr] = useState(null); const [ok, setOk] = useState(false)
  const [tampil, setTampil] = useState((cfg.simpanan_tampil ?? JENIS.map((j) => j[0]).join(',')).split(',').filter(Boolean))
  const [lihat, setLihat] = useState(cfg.lihat_sandi ?? true)
  const [draft, setDraft] = useState(cfg.tampil_draft ?? true)
  const daftar = (v, d) => (v ?? d).split(',').filter(Boolean)
  const [swpJ, setSwpJ] = useState(daftar(cfg.swp_jenis, 'USP1,USP2,ISIDENTIL')); const [auto, setAuto] = useState(daftar(cfg.tagihan_auto, 'USP1'))
  const tog = (arr, setArr, k) => setArr(arr.includes(k) ? arr.filter((x) => x !== k) : [...arr, k])
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const toggle = (k) => setTampil(tampil.includes(k) ? tampil.filter((x) => x !== k) : [...tampil, k])
  const save = async (e) => {
    e.preventDefault(); setOk(false)
    const { error } = await supabase.from('pengaturan').update({
      nama_koperasi: f.nama_koperasi, tempat: f.tempat, ketua: f.ketua, bendahara: f.bendahara, bunga_persen: Number(f.bunga_persen), pokok_total: Number(f.pokok_total) || 500000,
      simpanan_tampil: JENIS.map((j) => j[0]).filter((k) => tampil.includes(k)).join(','), lihat_sandi: lihat, tampil_draft: draft,
      swp_persen: Number(f.swp_persen ?? 2.5), swp_jenis: PINJ.map((j) => j[0]).filter((k) => swpJ.includes(k)).join(','), tagihan_auto: PINJ.map((j) => j[0]).filter((k) => auto.includes(k)).join(',') }).eq('id', 1)
    if (error) { setErr(error.message.includes('column') ? 'Kolom pengaturan baru belum ada: jalankan migrasi_003_v14.sql dan migrasi_006_v17.sql di Supabase SQL Editor.' : error); return }
    if (cfg.lihat_sandi !== false && !lihat) await supabase.from('kredensial').delete().gte('anggota_id', 0)   // fitur dimatikan: hapus catatan kata sandi
    setErr(null); setOk(true); reload()
  }
  return (<>
    <div className="top"><div><h1>Pengaturan</h1><div className="sub">Data cetakan, tampilan portal anggota, dan keamanan akun</div></div></div>
    <form onSubmit={save} style={{ maxWidth: 760, display: 'grid', gap: 16 }}>
      <div className="card f2">
        <div className="full"><h2 style={{ margin: 0 }}>Data Koperasi</h2></div>
        <Field label="Nama Koperasi" full><input value={f.nama_koperasi || ''} onChange={set('nama_koperasi')} /></Field>
        <Field label="Tempat Penandatanganan"><input value={f.tempat || ''} onChange={set('tempat')} /></Field>
        <Field label="Bunga Pinjaman Default (% flat per bulan)"><input type="number" step="0.01" value={f.bunga_persen ?? 1.25} onChange={set('bunga_persen')} /></Field>
        <Field label="Simpanan Pokok anggota baru (Rp)"><input type="number" value={f.pokok_total ?? 500000} onChange={set('pokok_total')} /></Field>
        <Field label="Nama Ketua"><input value={f.ketua || ''} onChange={set('ketua')} /></Field>
        <Field label="Nama Bendahara"><input value={f.bendahara || ''} onChange={set('bendahara')} /></Field>
      </div>
      <div className="card">
        <h2><Ic n="wallet" size={17} /> Pinjaman, SWP, dan Tagihan Otomatis</h2>
        <div className="f2">
          <Field label="SWP — Simpanan Wajib Pinjam (% dari plafon)"><input type="number" step="0.01" value={f.swp_persen ?? 2.5} onChange={set('swp_persen')} /></Field>
          <div className="sub" style={{ alignSelf: 'end' }}>Dikenakan satu kali pada pinjaman baru, ditagih pada tagihan bulanan berikutnya, dan direkap di menu Simpanan.</div>
          <div className="full"><label>Jenis pinjaman yang dikenai SWP</label>
            <div className="chips">{PINJ.map(([k, l]) => <label key={k} className={'chip' + (swpJ.includes(k) ? ' on' : '')}><input type="checkbox" checked={swpJ.includes(k)} onChange={() => tog(swpJ, setSwpJ, k)} />{l}</label>)}</div></div>
          <div className="full"><label>Angsuran yang masuk Tagihan Bulanan otomatis</label>
            <div className="chips">{PINJ.map(([k, l]) => <label key={k} className={'chip' + (auto.includes(k) ? ' on' : '')}><input type="checkbox" checked={auto.includes(k)} onChange={() => tog(auto, setAuto, k)} />{l}</label>)}</div>
            <div className="sub" style={{ marginTop: 6 }}>Bawaan: hanya <b>USP I / RUTIN</b>. Angsuran jenis lain tidak ditagih otomatis. SWP pinjaman baru tetap ditagih sesuai pilihan di atas.</div></div>
        </div>
      </div>
      <div className="card">
        <h2><Ic n="layers" size={17} /> Saldo Simpanan di Dashboard Anggota</h2>
        <div className="sub" style={{ marginBottom: 10 }}>Pilih simpanan yang ditampilkan pada dashboard setiap anggota. Rincian potongan selalu menampilkan semua potongan yang sebenarnya.</div>
        <div className="chips">{JENIS.map(([k, l]) => <label key={k} className={'chip' + (tampil.includes(k) ? ' on' : '')}><input type="checkbox" checked={tampil.includes(k)} onChange={() => toggle(k)} />{l}</label>)}</div>
        {tampil.length === 0 && <div className="sub" style={{ marginTop: 8 }}>Tidak ada yang dipilih: bagian saldo simpanan disembunyikan dari dashboard anggota.</div>}
        <div style={{ marginTop: 16 }}><b>Rincian Potongan Tagihan</b>
          <div className="sub" style={{ margin: '4px 0 10px' }}>Dashboard anggota menampilkan potongan dari tagihan bulanan terbaru dan sebelumnya. Tagihan yang sudah final berlabel <b>Resmi</b>.</div>
          <label className={'chip' + (draft ? ' on' : '')} style={{ display: 'inline-flex' }}><input type="checkbox" checked={draft} onChange={(e) => setDraft(e.target.checked)} />Tampilkan juga tagihan yang baru dibuat (draft), berlabel “Sementara”</label></div>
      </div>
      <div className="card">
        <h2><Ic n="shield" size={17} /> Keamanan Akun Anggota</h2>
        <label className={'chip' + (lihat ? ' on' : '')} style={{ display: 'inline-flex' }}><input type="checkbox" checked={lihat} onChange={(e) => setLihat(e.target.checked)} />Admin dapat melihat kata sandi anggota</label>
        <div className="sub" style={{ marginTop: 8 }}>Jika aktif, kata sandi yang dibuat/diatur ulang admin atau diganti anggota <b>dicatat apa adanya</b> di tabel khusus yang hanya bisa dibaca admin. Kata sandi yang sudah ada sebelum fitur ini diaktifkan tidak dapat diketahui; atur ulang agar tercatat.
          Jika dimatikan, seluruh catatan kata sandi dihapus. Karena banyak orang memakai kata sandi yang sama di tempat lain, gunakan dengan hati-hati dan jaga akun admin.</div>
      </div>
      <div><Err e={err} />{ok && <div className="okm">Pengaturan tersimpan.</div>}<button className="btn pri">Simpan Pengaturan</button></div>
    </form>
    <AkunSaya />
  </>)
}
