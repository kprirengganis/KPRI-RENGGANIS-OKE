import { supabase } from './supabase'
import { SIMPANAN, sum, totalAnggota } from './hitung'

// Muat seluruh data satu periode tagihan, dikelompokkan per kelompok kerja (urutan sama seperti Excel)
export async function loadTagihan(id) {
  const [t, kel, ang, it, tp, pj] = await Promise.all([
    supabase.from('tagihan').select('*').eq('id', id).single(),
    supabase.from('kelompok').select('*').order('urut').order('id'),
    supabase.from('anggota').select('*').order('id'),
    supabase.from('tagihan_item').select('*').eq('tagihan_id', id),
    supabase.from('tagihan_pinjaman').select('*').eq('tagihan_id', id).order('id'),
    supabase.from('pinjaman').select('*'),
  ])
  for (const r of [t, kel, ang, it, tp, pj]) if (r.error) throw r.error
  const items = Object.fromEntries(it.data.map((x) => [x.anggota_id, x]))
  const pinjMap = Object.fromEntries(pj.data.map((x) => [x.id, x]))
  const groups = kel.data.map((k) => {
    const members = ang.data.filter((a) => a.kelompok_id === k.id && items[a.id]).map((a) => {
      const pinj = tp.data.filter((x) => x.anggota_id === a.id).map((x) => ({ ...x, master: pinjMap[x.pinjaman_id] }))
      const item = items[a.id]
      return { a, item, pinj, total: totalAnggota(item, pinj) }
    })
    return { k, members, total: sum(members, (m) => m.total) }
  }).filter((g) => g.members.length)
  return { tagihan: t.data, groups, total: sum(groups, (g) => g.total), simpananKeys: SIMPANAN }
}
export const listPeriode = async () => {
  const { data, error } = await supabase.from('tagihan').select('*').order('periode', { ascending: false })
  if (error) throw error; return data
}

// Saring tagihan berdasarkan status pegawai ('' = semua, 'PNS', 'PPPK'); total dihitung ulang
export function filterStatus(d, st) {
  if (!st) return d
  const groups = d.groups.map((g) => {
    const members = g.members.filter((m) => m.a.status_pegawai === st)
    return { ...g, members, total: sum(members, (m) => m.total) }
  }).filter((g) => g.members.length)
  return { ...d, groups, total: sum(groups, (g) => g.total) }
}

// PostgREST membatasi 1000 baris per permintaan -> ambil bertahap sampai habis
export async function fetchAll(make) {
  const out = []
  for (let i = 0; ; i += 1000) {
    const { data, error } = await make().range(i, i + 999)
    if (error) throw error
    out.push(...data)
    if (data.length < 1000) break
  }
  return out
}

// Total simpanan pokok yang sudah tertagih pada tagihan FINAL, per anggota
export async function loadPokokTerbayar() {
  const rows = await fetchAll(() => supabase.from('tagihan_item').select('anggota_id,pokok,tagihan!inner(status)')
    .eq('tagihan.status', 'final').gt('pokok', 0).order('tagihan_id').order('anggota_id'))
  const m = {}
  rows.forEach((r) => { m[r.anggota_id] = (m[r.anggota_id] || 0) + Number(r.pokok) })
  return m
}

// Data untuk menu Simpanan: seluruh tagihan final beserta setoran simpanan tiap anggota
export async function loadSimpanan() {
  const [fin, kel, ang] = await Promise.all([
    supabase.from('tagihan').select('id,periode').eq('status', 'final').order('periode'),
    supabase.from('kelompok').select('*').order('urut').order('id'),
    supabase.from('anggota').select('*').order('id'),
  ])
  for (const r of [fin, kel, ang]) if (r.error) throw r.error
  const ids = fin.data.map((x) => x.id)
  const items = ids.length ? await fetchAll(() => supabase.from('tagihan_item').select('tagihan_id,anggota_id,pokok,wajib,hari_raya,suka,swp')
    .in('tagihan_id', ids).order('tagihan_id').order('anggota_id')) : []
  const tarik = await muatPenarikan()
  return { fin: fin.data, kel: kel.data, ang: ang.data, items, tarik }
}

// Laporan hanya memuat anggota yang aktif (atau yang memang punya tagihan pada periode itu, agar total tidak berubah).
// Lembaga/kelompok tanpa anggota seperti itu tidak ikut tercetak.
export function hanyaAktif(d) {
  const groups = d.groups.map((g) => {
    const members = g.members.filter((m) => m.a.aktif || m.total > 0)
    return { ...g, members, total: sum(members, (m) => m.total) }
  }).filter((g) => g.members.length)
  return { ...d, groups, total: sum(groups, (g) => g.total) }
}

// Penarikan simpanan berstatus aktif. Bila tabel belum ada (migrasi belum dijalankan), dianggap kosong agar halaman lain tetap berjalan.
export async function muatPenarikan() {
  try { return await fetchAll(() => supabase.from('penarikan').select('*').eq('status', 'aktif').order('id')) } catch { return [] }
}

// Saring tagihan menurut jenis pinjaman ('' = semua). Simpanan tetap tampil; hanya angsuran pinjaman yang disaring.
export function filterJenis(d, j) {
  if (!j) return d
  const groups = d.groups.map((g) => {
    const members = g.members.map((m) => { const pinj = m.pinj.filter((p) => p.jenis === j); return { ...m, pinj, total: totalAnggota(m.item, pinj) } })
    return { ...g, members, total: sum(members, (m) => m.total) }
  })
  return { ...d, groups, total: sum(groups, (g) => g.total) }
}
