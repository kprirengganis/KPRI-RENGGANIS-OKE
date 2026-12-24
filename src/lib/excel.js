// Mengubah tampilan laporan (elemen .paper berisi tabel .rpt) menjadi file Excel (.xlsx) berformat,
// sehingga isi Excel selalu sama dengan pratinjau cetak.
const NUM = /^(0|[1-9]\d{0,2}(\.\d{3})*)$/   // angka ber-titik ribuan (tanpa nol di depan, agar "040036" tetap teks)
const NUM_C = /^(0|[1-9]\d{0,3})$/
const teks = (el) => { let s = ''; el.childNodes.forEach((n) => { s += n.nodeType === 3 ? n.nodeValue : n.nodeName === 'BR' ? '\n' : teks(n) }); return s }
const bersih = (s) => s.replace(/[ \t\r\n]+/g, ' ').trim()

export function gridOf(table) {
  const occ = [], cells = []; let nCols = 0
  ;[...table.rows].forEach((tr, r) => {
    occ[r] = occ[r] || []; let c = 0
    ;[...tr.cells].forEach((td) => {
      while (occ[r][c]) c++
      const rs = td.rowSpan || 1, cs = td.colSpan || 1
      for (let i = 0; i < rs; i++) { occ[r + i] = occ[r + i] || []; for (let j = 0; j < cs; j++) occ[r + i][c + j] = true }
      cells.push({ r, c, rs, cs, td, foot: tr.parentNode.tagName === 'TFOOT' }); c += cs; nCols = Math.max(nCols, c)
    })
  })
  return { cells, nCols, nRows: occ.length }
}

export function bangunWorkbook(ExcelJS, root, { kertas = 'A4', sheetName = 'Laporan', logo = null } = {}) {
  const papers = [...root.querySelectorAll('.paper')]
  const nCols = Math.max(6, ...papers.flatMap((p) => [...p.querySelectorAll('table')].map((t) => gridOf(t).nCols)))
  const wb = new ExcelJS.Workbook(); wb.creator = 'KPRI RENGGANIS'; wb.created = new Date()
  const ws = wb.addWorksheet(sheetName.slice(0, 31), {
    views: [{ showGridLines: false }],
    pageSetup: { orientation: 'landscape', paperSize: kertas === 'F4' ? 14 : 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0, horizontalCentered: true,
      margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 } },
  })
  const logoId = logo ? wb.addImage({ buffer: logo, extension: 'jpeg' }) : null
  const lebar = Array(nCols).fill(4); let row = 1
  const THIN = { style: 'thin', color: { argb: 'FF000000' } }

  const barisTeks = (t, o = {}) => {
    ws.mergeCells(row, 1, row, nCols)
    const c = ws.getCell(row, 1); c.value = t
    c.font = { name: o.font || 'Arial', size: o.size || 10, bold: !!o.bold, underline: !!o.underline }
    c.alignment = { horizontal: o.align || 'left', vertical: 'middle', wrapText: false }
    if (o.height) ws.getRow(row).height = o.height
    row++
  }
  const kop = (el) => {
    const t = (s) => bersih(teks(el.querySelector(s) || { childNodes: [] }))
    const set = (r, v, font, size, h) => { ws.mergeCells(r, 1, r, nCols); const c = ws.getCell(r, 1); c.value = v
      c.font = { name: font, size, bold: true }; c.alignment = { horizontal: 'center', vertical: 'middle' }; ws.getRow(r).height = h }
    set(row, t('.k1'), 'Britannic Bold', 11, 19); set(row + 1, t('.k2'), 'Cooper Std Black', 14, 24); set(row + 2, t('.k3'), 'Arial', 10, 17)
    if (logoId !== null) ws.addImage(logoId, { tl: { col: 0.2, row: row - 1 + 0.1 }, ext: { width: 62, height: 64 } })
    row += 3
  }
  const garis = () => {
    ws.getRow(row).height = 5
    for (let c = 1; c <= nCols; c++) ws.getCell(row, c).border = { bottom: { style: 'medium', color: { argb: 'FF000000' } } }
    row++
  }
  const tabel = (table) => {
    const { cells, nRows } = gridOf(table)
    for (const { r, c, rs, cs, td, foot } of cells) {
      const R = row + r, C = c + 1, isTh = td.tagName === 'TH', t = bersih(teks(td))
      let v = t === '' ? null : t
      if (v !== null && td.classList.contains('n') && NUM.test(t)) v = Number(t.replace(/\./g, ''))
      else if (v !== null && td.classList.contains('c') && NUM_C.test(t)) v = Number(t)
      if (rs > 1 || cs > 1) ws.mergeCells(R, C, R + rs - 1, C + cs - 1)
      const cell = ws.getCell(R, C); cell.value = v
      if (typeof v === 'number' && td.classList.contains('n')) cell.numFmt = '#,##0'
      if (cs === 1 && v !== null) { const len = typeof v === 'number' ? v.toLocaleString('id-ID').length : (isTh ? Math.max(...t.split(' ').map((w) => w.length)) + 1 : t.length); lebar[c] = Math.max(lebar[c], Math.min(len + 2, 34)) }
      for (let i = 0; i < rs; i++) for (let j = 0; j < cs; j++) {
        const x = ws.getCell(R + i, C + j); x.border = { top: THIN, left: THIN, bottom: THIN, right: THIN }
        x.font = { name: 'Arial', size: 9, bold: isTh || foot }
        x.alignment = { vertical: 'middle', horizontal: isTh ? 'center' : td.classList.contains('n') ? 'right' : td.classList.contains('c') ? 'center' : 'left', wrapText: isTh }
        if (isTh) x.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8EFEE' } }
        else if (foot) x.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F4' } }
      }
    }
    row += nRows
  }
  const ttd = (el) => {
    const kids = [...el.children], span = Math.max(2, Math.min(5, Math.floor(nCols / 4)))
    const pos = [[2, 2 + span - 1], [nCols - span + 1, nCols]]
    const info = kids.map((d) => ({ label: bersih([...d.childNodes].filter((n) => n.nodeType === 3).map((n) => n.nodeValue).join('')), nama: bersih(d.querySelector('b')?.textContent || '') }))
    info.forEach((x, i) => { if (!pos[i]) return; const [a, b] = pos[i]
      ws.mergeCells(row, a, row, b); ws.getCell(row, a).value = x.label; ws.getCell(row, a).font = { name: 'Arial', size: 10 }; ws.getCell(row, a).alignment = { horizontal: 'center' }
      ws.mergeCells(row + 4, a, row + 4, b); ws.getCell(row + 4, a).value = x.nama; ws.getCell(row + 4, a).font = { name: 'Arial', size: 10, bold: true, underline: true }; ws.getCell(row + 4, a).alignment = { horizontal: 'center' } })
    ws.getRow(row + 1).height = 18; ws.getRow(row + 2).height = 18; ws.getRow(row + 3).height = 18
    row += 5
  }
  const kunjungi = (el) => {
    if (el.matches('.kopbar')) return kop(el)
    if (el.matches('.kopgaris')) return garis()
    if (el.tagName === 'TABLE') return tabel(el)
    if (el.matches('.ttd')) return ttd(el)
    if ([...el.children].some((c) => /^(DIV|TABLE|H3)$/.test(c.tagName))) return [...el.children].forEach(kunjungi)
    const lines = teks(el).split('\n').map(bersih).filter(Boolean)
    const align = el.style?.textAlign === 'center' || el.tagName === 'H3' ? 'center' : el.style?.textAlign === 'right' ? 'right' : 'left'
    const bold = el.tagName === 'H3' || el.classList.contains('terb') || el.style?.fontWeight === '700' || !!el.querySelector('b')
    lines.forEach((l) => barisTeks(l, { align, bold, size: el.tagName === 'H3' ? 13 : 10 }))
  }

  papers.forEach((p, i) => {
    ;[...p.children].forEach(kunjungi)
    if (i < papers.length - 1) { ws.getRow(row - 1).addPageBreak(); row += 1 }
  })
  lebar.forEach((w, i) => { ws.getColumn(i + 1).width = w })
  return wb
}

export async function unduhExcel(root, namaFile, opts = {}) {
  const m = await import('exceljs'); const ExcelJS = m.default || m
  let logo = null
  try { const r = await fetch(import.meta.env.BASE_URL + 'logo.jpeg'); if (r.ok) logo = await r.arrayBuffer() } catch { /* tanpa logo */ }
  const wb = bangunWorkbook(ExcelJS, root, { ...opts, logo })
  const buf = await wb.xlsx.writeBuffer()
  const url = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
  const a = document.createElement('a'); a.href = url; a.download = namaFile.replace(/[^\w\-]+/g, '_') + '.xlsx'
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 3000)
}
