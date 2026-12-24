import React from 'react'
import Ic from './icons'
export const Modal = ({ title, onClose, children, wide }) => (
  <div className="modal" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
    <div className={'box' + (wide ? ' wide' : '')}>
      <div className="mhead"><h2>{title}</h2><button className="x" type="button" onClick={onClose} aria-label="Tutup"><Ic n="x" size={18} /></button></div>
      <div className="mbody">{children}</div>
    </div>
  </div>
)
export const Field = ({ label, full, children }) => <div className={full ? 'full' : ''}><label>{label}</label>{children}</div>
// Kartu statistik berwarna: c = teal | ind | amb | ros | sky | emr | vio | pink
export const Stat = ({ l, v, d, icon, c = 'teal' }) => (
  <div className={'card stat sc-' + c}>
    {icon && <div className="si"><Ic n={icon} size={22} /></div>}
    <div className="l">{l}</div><div className="v">{v}</div>{d && <div className="d">{d}</div>}
  </div>
)
export const Err = ({ e }) => e ? <div className="err">{String(e.message || e)}</div> : null
export const Loading = () => <div className="loading"><span className="spin" /> Memuat data…</div>
// Grafik donat (CSS conic-gradient). data: [{ l, v, c }]
export function Donut({ data, center, sub }) {
  const tot = data.reduce((a, x) => a + x.v, 0)
  let acc = 0
  const stops = tot ? data.map((x) => { const a = (acc / tot) * 100; acc += x.v; return `${x.c} ${a}% ${(acc / tot) * 100}%` }).join(', ') : '#e2e8f0 0% 100%'
  return (
    <div className="donut-wrap">
      <div className="donut" style={{ background: `conic-gradient(${stops})` }}><div className="hole"><b>{center}</b><small>{sub}</small></div></div>
      <ul className="legend">{data.map((x) => <li key={x.l}><i style={{ background: x.c }} /><span>{x.l}</span><b>{!tot || !x.v ? '0%' : x.v / tot < 0.01 ? '<1%' : Math.round((x.v / tot) * 100) + '%'}</b></li>)}</ul>
    </div>
  )
}
