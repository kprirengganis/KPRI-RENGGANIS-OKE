# 🏦 KPRI RENGGANIS — Aplikasi Tagihan Simpan Pinjam

Aplikasi web pengganti file Excel `TAGIHAN_PNS`. Data dipelajari langsung dari file Excel Anda
(35 kelompok kerja, 50 anggota, 32 pinjaman aktif, total tagihan Januari 2027 = **Rp 44.017.500**, cocok persis).

## Fitur
| Role | Fitur |
|---|---|
| **Admin** | Dashboard • Data Anggota (setoran rutin, saldo awal, kode aktivasi) • Kelompok Kerja • Pinjaman (USP I, USP II, Isidentil) • **Tagihan bulanan otomatis** (edit manual, finalisasi, angsuran maju otomatis) • **Cetak 3 laporan** • Pengaturan (ketua, bendahara, bunga) |
| **Anggota** | Login dengan No. Anggota • Saldo simpanan • Pinjaman (progres, sisa angsuran, sisa pokok) • Riwayat tagihan |

**Cetakan (sama dengan sheet Excel Anda):** `TAGIHAN` (per kelompok + sisa piutang), `REKAP TAGIHAN`, `REKAP CABANG DINAS`.
Terbilang dibuat otomatis (di Excel sebelumnya diketik manual dan ada salah ketik "Tujuh Belah").

**Rumus (sama dengan Excel):** angsuran pokok = plafon ÷ tenor • bunga = plafon × 1,25% flat/bulan • sisa piutang = pokok × (tenor − ke).

## Teknologi
React + Vite (frontend, di-host **GitHub Pages**, gratis) • Supabase (database PostgreSQL + login + keamanan Row Level Security, gratis).
Keamanan: anggota hanya bisa membaca datanya sendiri — dijaga di level database, bukan hanya di tampilan.

---
## PANDUAN INSTALASI (± 30 menit, tanpa biaya)

### Langkah 1 — Siapkan akun
1. Buat akun **GitHub**: https://github.com/signup
2. Buat akun **Supabase**: https://supabase.com (login dengan GitHub)
3. (Hanya untuk uji di komputer) Pasang **Node.js 20 LTS**: https://nodejs.org dan **Git**: https://git-scm.com

### Langkah 2 — Buat database di Supabase
1. Supabase → **New project** → nama `kpri-rengganis`, buat *Database Password* (simpan!), region **Southeast Asia (Singapore)** → Create.
2. Tunggu ±2 menit sampai siap.
3. Menu **SQL Editor → New query** → buka file `supabase/schema.sql` → salin semua isinya → tempel → **Run**. Harus muncul *Success*.
4. **SQL Editor → New query** lagi → salin isi `supabase/seed.sql` → **Run**. Ini memasukkan data dari Excel Anda (kelompok, anggota, pinjaman, tagihan Januari 2027).
5. Menu **Authentication → Providers → Email** → **matikan “Confirm email”** → Save. (Wajib, karena anggota login memakai No. Anggota, bukan email sungguhan.)
6. Menu **Project Settings → API**. Catat dua nilai:
   - **Project URL** (`https://xxxx.supabase.co`)
   - **anon public key** (kunci panjang berawalan `eyJ...`). *Jangan pakai `service_role`.*

### Langkah 3 — Buat akun Admin
1. Supabase → **Authentication → Users → Add user → Create new user**: isi email Anda & kata sandi, centang *Auto Confirm User*.
2. **SQL Editor** → jalankan (ganti emailnya):
```sql
update profiles set role = 'admin'
where id = (select id from auth.users where email = 'email-anda@gmail.com');
```

### Langkah 4 — Unggah ke GitHub
1. GitHub → **New repository** → nama `kpri-rengganis` → **Private** (disarankan) → Create.
   > GitHub Pages untuk repo private memerlukan paket berbayar. Jika memakai akun gratis, pilih **Public** — data tetap aman karena ada di Supabase, bukan di repo. **Jangan** menaruh file `.env`/`seed.sql` berisi data pribadi di repo Public; hapus `supabase/seed.sql` dari repo setelah dijalankan.
2. Di komputer, buka terminal di folder proyek ini lalu:
```bash
git init
git add .
git commit -m "KPRI Rengganis v1"
git branch -M main
git remote add origin https://github.com/USERNAME/kpri-rengganis.git
git push -u origin main
```
(atau unggah lewat tombol **Add file → Upload files** di GitHub.)

### Langkah 5 — Aktifkan deploy otomatis
1. Repo GitHub → **Settings → Secrets and variables → Actions → New repository secret**. Buat 2 secret:
   - `VITE_SUPABASE_URL` = Project URL dari Langkah 2.6
   - `VITE_SUPABASE_ANON_KEY` = anon public key dari Langkah 2.6
2. Repo → **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Tab **Actions** → tunggu workflow “Deploy ke GitHub Pages” hijau ✅ (±2 menit; jika belum jalan, klik *Run workflow*).
4. Aplikasi bisa dibuka di `https://USERNAME.github.io/kpri-rengganis/`

### Langkah 6 — Pakai aplikasi
1. Buka alamat di atas → **Masuk** dengan email & sandi admin (Langkah 3).
2. **Pengaturan**: cek nama Ketua, Bendahara, tempat.
3. **Cetak Laporan** → pilih periode *Januari 2027* → bandingkan dengan Excel (total harus Rp 44.017.500) → **Cetak / PDF**.
4. **Setiap bulan:** menu **Tagihan Bulanan** → pilih bulan → **Buat Tagihan Otomatis** → koreksi seperlunya (mis. hari raya berubah, anggota baru) → **Finalkan** → cetak dari **Cetak Laporan**.
   Finalisasi otomatis menambah angsuran ke-n pada tiap pinjaman dan menandai **lunas** saat angsuran terakhir.
5. **Mengaktifkan anggota:** Data Anggota → Ubah → *Buat kode baru* → berikan **No. Anggota + kode** ke anggota. Anggota membuka aplikasi → tab **Aktivasi Anggota** → membuat kata sandi. Seterusnya login dengan No. Anggota + sandi.

### Menguji di komputer sendiri (opsional)
```bash
cp .env.example .env     # isi URL & anon key
npm install
npm run dev              # buka http://localhost:5173
```

### Mengimpor ulang dari Excel
```bash
pip install openpyxl
python scripts/buat_seed.py TAGIHAN_PNS_FEBRUARI_2027.xlsx 2027-02-01   # menghasilkan supabase/seed.sql
```
Gunakan hanya untuk database kosong (data awal). Selanjutnya input langsung di aplikasi.

## Catatan & batasan versi 1
- Pinjaman USP II & Isidentil sudah didukung, tetapi di file Excel Anda semuanya masih kosong (hanya USP I yang berisi), jadi seed hanya memuat USP I.
- Satu pinjaman di Excel (BAMBANG, plafon 1.500.000) tidak punya tenor/angsuran sehingga **tidak diimpor** — tambahkan manual di menu Pinjaman bila perlu.
- Kolom SWP, Kesehatan, Voucher (di REKAP CABANG DINAS) tersedia dan bisa diisi per anggota pada edit tagihan.
- Saldo simpanan anggota = saldo awal (isi di Data Anggota) + setoran dari tagihan berstatus *final*. Penarikan simpanan belum ada.
- Cadangkan data: Supabase → Database → Backups, atau ekspor tabel ke CSV secara berkala.

## Struktur
```
supabase/schema.sql   tabel + keamanan RLS        supabase/seed.sql   data dari Excel Anda
scripts/buat_seed.py  konversi Excel → SQL        .github/workflows/deploy.yml  deploy otomatis
src/pages/*           halaman aplikasi            src/lib/*  rumus, terbilang, akses data
```
