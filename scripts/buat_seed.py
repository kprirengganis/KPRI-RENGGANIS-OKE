"""Membaca file Excel tagihan KPRI Rengganis -> menghasilkan supabase/seed.sql
Pemakaian:  python scripts/buat_seed.py TAGIHAN_PNS_JANUARI_2027.xlsx 2027-01-01
"""
import sys, re, openpyxl
src = sys.argv[1]; periode = sys.argv[2] if len(sys.argv) > 2 else '2027-01-01'
wb = openpyxl.load_workbook(src, data_only=True)
rk, cb = wb['REKAP'], wb['REKAP CABANG DINAS']
q = lambda s: "'" + str(s).replace("'", "''") + "'"
n = lambda v: int(round(float(v))) if v not in (None, '') else 0

# kode kelompok dari sheet REKAP CABANG DINAS
kode = {}
for r in range(11, 58):
    kd, nm = cb.cell(r, 3).value, cb.cell(r, 4).value
    if kd and nm: kode[str(nm).strip()] = str(kd).strip()

kelompok, anggota, pinjaman, laporan = [], [], [], []
cur = None; last_ang = None
for r in range(12, 73):
    no, noang, grp, nama = [rk.cell(r, c).value for c in (2, 3, 4, 5)]
    if not nama: continue
    if grp: cur = str(grp).strip(); 
    if cur not in kelompok: kelompok.append(cur)
    if noang:  # baris anggota baru
        pokok, wajib, hr, suka = [n(rk.cell(r, c).value) for c in (6, 7, 8, 9)]
        anggota.append(dict(no=str(noang), nama=str(nama).strip(), kel=cur, pokok=pokok, wajib=wajib, hr=hr, suka=suka))
        last_ang = str(noang)
    plafon, tenor, ke = rk.cell(r, 10).value, rk.cell(r, 13).value, rk.cell(r, 14).value
    if plafon and tenor and ke:
        pinjaman.append(dict(ang=last_ang, plafon=n(plafon), tenor=n(tenor), ke=n(ke)))
# kelompok yg ada di cabang dinas tapi tanpa anggota tetap dimasukkan
for nm in kode:
    if nm not in kelompok: kelompok.append(nm)

out = ["-- DIBUAT OTOMATIS oleh scripts/buat_seed.py dari file Excel", "begin;"]
for i, k in enumerate(kelompok, 1):
    out.append(f"insert into kelompok(kode,nama,urut) values ({q(kode.get(k, str(i).zfill(3)))},{q(k)},{i}) on conflict (kode) do nothing;")
for a in anggota:
    out.append("insert into anggota(no_anggota,nama,kelompok_id,pokok,wajib,hari_raya,suka) "
      f"select {q(a['no'])},{q(a['nama'])},id,{a['pokok']},{a['wajib']},{a['hr']},{a['suka']} from kelompok where nama={q(a['kel'])} on conflict (no_anggota) do nothing;")
out.append(f"insert into tagihan(periode,status,tanggal_cetak) values ({q(periode)},'final',{q(periode)}) on conflict (periode) do nothing;")
for a in anggota:
    out.append("insert into tagihan_item(tagihan_id,anggota_id,pokok,wajib,hari_raya,suka) "
      f"select t.id,a.id,a.pokok,a.wajib,a.hari_raya,a.suka from tagihan t, anggota a where t.periode={q(periode)} and a.no_anggota={q(a['no'])} on conflict do nothing;")
bunga = 0.0125
for p in pinjaman:
    pokok = round(p['plafon'] / p['tenor']); bg = round(p['plafon'] * bunga)
    out.append("with pj as (insert into pinjaman(anggota_id,jenis,plafon,tenor,bunga_persen,angsuran_ke_terakhir) "
      f"select id,'USP1',{p['plafon']},{p['tenor']},1.25,{p['ke']} from anggota where no_anggota={q(p['ang'])} returning id,anggota_id) "
      f"insert into tagihan_pinjaman(tagihan_id,pinjaman_id,anggota_id,jenis,pokok,bunga,ke) "
      f"select (select id from tagihan where periode={q(periode)}),pj.id,pj.anggota_id,'USP1',{pokok},{bg},{p['ke']} from pj;")
out.append("commit;")
open('supabase/seed.sql', 'w', encoding='utf-8').write("\n".join(out) + "\n")
print(f"Kelompok: {len(kelompok)} | Anggota: {len(anggota)} | Pinjaman aktif: {len(pinjaman)}")
tot = sum(a['wajib']+a['hr']+a['suka']+a['pokok'] for a in anggota) + sum(round(p['plafon']/p['tenor'])+round(p['plafon']*bunga) for p in pinjaman)
print("Total tagihan hasil hitung ulang:", f"{tot:,}")
