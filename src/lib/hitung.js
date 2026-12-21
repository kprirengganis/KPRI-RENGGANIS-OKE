// Rumus sama dengan Excel: pokok angsuran = plafon / tenor ; bunga = plafon x bunga% (flat per bulan)
export const pokokAngsuran = (p) => Math.round(p.plafon / p.tenor)
export const bungaAngsuran = (p, persen) => Math.round(p.plafon * (persen ?? p.bunga_persen) / 100)
export const SIMPANAN = ['pokok', 'wajib', 'hari_raya', 'suka', 'swp', 'kesehatan', 'voucher']
export const sum = (arr, f) => arr.reduce((a, x) => a + (Number(f(x)) || 0), 0)
// Total tagihan satu anggota = simpanan + angsuran pokok & bunga semua pinjaman
export const totalAnggota = (item, pinj) =>
  sum(SIMPANAN, (k) => item?.[k]) + sum(pinj, (p) => (p.pokok || 0) + (p.bunga || 0))
export const totalKolom = (rows, jenis, kol) => sum(rows.filter((r) => r.jenis === jenis), (r) => r[kol])
// Sisa piutang pokok setelah angsuran ke-N = pokok angsuran x (tenor - N)
export const sisaKali = (p, ke) => Math.max(0, p.tenor - (ke ?? p.angsuran_ke_terakhir))
