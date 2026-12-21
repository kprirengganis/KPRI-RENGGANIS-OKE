import React from 'react'
export const Modal = ({ title, onClose, children }) => (
  <div className="modal" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
    <div className="box"><div className="top" style={{ marginBottom: 12 }}><h2 style={{ margin: 0 }}>{title}</h2>
      <button className="btn sm" onClick={onClose}>✕</button></div>{children}</div>
  </div>
)
export const Field = ({ label, full, children }) => <div className={full ? 'full' : ''}><label>{label}</label>{children}</div>
export const Stat = ({ l, v, d }) => <div className="card stat"><div className="l">{l}</div><div className="v">{v}</div>{d && <div className="d">{d}</div>}</div>
export const Err = ({ e }) => e ? <div className="err">{String(e.message || e)}</div> : null
export const Loading = () => <div className="card" style={{ color: 'var(--mut)' }}>Memuat data…</div>
