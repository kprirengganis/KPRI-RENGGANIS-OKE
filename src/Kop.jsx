import React from 'react'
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
