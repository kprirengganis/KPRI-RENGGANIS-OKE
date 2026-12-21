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
