export const rp = (n) => new Intl.NumberFormat('id-ID').format(Math.round(Number(n) || 0))
export const rpf = (n) => 'Rp ' + rp(n)
export const BULAN = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember']
export const periodeLabel = (iso) => { const d = new Date(iso + 'T00:00:00'); return `${BULAN[d.getMonth()]} ${d.getFullYear()}` }
export const tanggalLabel = (iso) => { const d = new Date((iso || new Date().toISOString().slice(0,10)) + 'T00:00:00'); return `${String(d.getDate()).padStart(2,'0')} ${BULAN[d.getMonth()]} ${d.getFullYear()}` }

const sat = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas']
function say(n) {
  if (n < 12) return sat[n]
  if (n < 20) return say(n - 10) + ' belas'
  if (n < 100) return say(Math.floor(n / 10)) + ' puluh' + (n % 10 ? ' ' + say(n % 10) : '')
  if (n < 200) return 'seratus' + (n - 100 ? ' ' + say(n - 100) : '')
  if (n < 1000) return say(Math.floor(n / 100)) + ' ratus' + (n % 100 ? ' ' + say(n % 100) : '')
  if (n < 2000) return 'seribu' + (n - 1000 ? ' ' + say(n - 1000) : '')
  if (n < 1e6) return say(Math.floor(n / 1000)) + ' ribu' + (n % 1000 ? ' ' + say(n % 1000) : '')
  if (n < 1e9) return say(Math.floor(n / 1e6)) + ' juta' + (n % 1e6 ? ' ' + say(n % 1e6) : '')
  if (n < 1e12) return say(Math.floor(n / 1e9)) + ' miliar' + (n % 1e9 ? ' ' + say(n % 1e9) : '')
  return say(Math.floor(n / 1e12)) + ' triliun' + (n % 1e12 ? ' ' + say(n % 1e12) : '')
}
export const terbilang = (n) => {
  n = Math.round(Number(n) || 0)
  if (n === 0) return 'Nol Rupiah'
  const t = say(Math.abs(n)).replace(/\b\w/g, (c) => c.toUpperCase())
  return (n < 0 ? 'Minus ' : '') + t + ' Rupiah'
}

// Nama jenis pinjaman yang tampil di seluruh aplikasi (kunci di database tetap USP1 / USP2 / ISIDENTIL)
export const JENIS_PINJAMAN = { USP1: 'USP I / RUTIN', USP2: 'USP II / LUAR', ISIDENTIL: 'Isidentil' }
export const jenisLabel = (j) => JENIS_PINJAMAN[j] || j
