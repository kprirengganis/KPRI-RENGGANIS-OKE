import React from 'react'
import { rp, tanggalLabel, terbilang } from './lib/format'
// Kop surat sesuai contoh Excel: logo di kiri, teks tengah, garis pemisah
export default function Kop({ judul, sub }) {
  return (
    <div style={{ marginBottom: 8 }}>
      <div className="kopbar">
        <img src={import.meta.env.BASE_URL + 'logo.jpeg'} alt="Logo KPRI" />
        <div className="kopteks">
          <div className="k1">KOPERASI PEGAWAI REPUBLIK INDONESIA</div>
          <div className="k2">KPRI “RENGGANIS”</div>
          <div className="k3">Kec. Krucil - Kab. Probolinggo</div>
        </div>
      </div>
      <div className="kopgaris" />
      <h3>{judul}</h3>
      {sub && <div style={{ textAlign: 'center', fontWeight: 700, marginTop: 2 }}>{sub}</div>}
    </div>
  )
}
export const Sg = ({ cfg, tgl }) => (<>
  <div style={{ textAlign: 'right', marginTop: 12, paddingRight: 40 }}>{cfg.tempat}, {tanggalLabel(tgl)}</div>
  <div className="ttd"><div>Ketua,<div className="sg" /><b><u>{cfg.ketua}</u></b></div><div>Bendahara,<div className="sg" /><b><u>{cfg.bendahara}</u></b></div></div></>)
export const Terb = ({ total, label = 'Total Tagihan' }) => <div className="terb">{label} : Rp {rp(total)}<br />Terbilang : {terbilang(total)}</div>
