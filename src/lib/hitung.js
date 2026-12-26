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

// ---- Simpanan Pokok anggota baru: target Rp 500.000, bayar langsung (tenor 1) atau cicil 2-10 kali ----
export const POKOK_TARGET = 500000
export const pokokCicilan = (a, target = POKOK_TARGET) => (a.pokok_tenor ? Math.ceil(target / a.pokok_tenor / 1000) * 1000 : 0)
export const pokokTerkumpul = (a, terbayar = 0) => (Number(a.saldo_awal_pokok) || 0) + (terbayar || 0)
export const sisaPokok = (a, terbayar = 0, target = POKOK_TARGET) => Math.max(0, target - pokokTerkumpul(a, terbayar))
// Nominal pokok yang ditagih bulan ini: sebesar cicilan, tetapi tidak melebihi sisa; 0 jika tidak ditagih / sudah lunas
export const pokokBulanIni = (a, terbayar = 0, target = POKOK_TARGET) =>
  a.pokok_tenor ? Math.min(pokokCicilan(a, target), sisaPokok(a, terbayar, target)) : 0

// ---- SWP (Simpanan Wajib Pinjam): persen dari plafon, dikenakan sekali pada pinjaman baru ----
export const SWP_PERSEN = 2.5
export const swpNominal = (plafon, persen = SWP_PERSEN) => Math.round((Number(plafon) || 0) * (Number(persen) || 0) / 100)
const akhirBulan = (periode) => { const d = new Date(periode + 'T00:00:00'); const a = new Date(d.getFullYear(), d.getMonth() + 1, 0); return `${a.getFullYear()}-${String(a.getMonth() + 1).padStart(2, '0')}-${String(a.getDate()).padStart(2, '0')}` }
// Pinjaman yang sudah mulai pada periode itu (tanggal mulai kosong dianggap sudah mulai)
export const sudahMulai = (p, periode) => !p.tgl_mulai || String(p.tgl_mulai).slice(0, 10) <= akhirBulan(periode)
// SWP yang jatuh tempo ditagih pada tagihan periode ini: pinjaman aktif, SWP > 0, belum pernah ditagih
export function swpJatuhTempo(pinjaman, periode, anggotaIds) {
  const due = pinjaman.filter((p) => p.status === 'aktif' && Number(p.swp_nominal) > 0 && !p.swp_tagihan_id && sudahMulai(p, periode) && (!anggotaIds || anggotaIds.has(p.anggota_id)))
  const perAnggota = {}
  due.forEach((p) => { perAnggota[p.anggota_id] = (perAnggota[p.anggota_id] || 0) + Number(p.swp_nominal) })
  return { due, perAnggota }
}
