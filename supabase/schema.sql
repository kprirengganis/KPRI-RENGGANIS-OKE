-- ============================================================
-- KPRI RENGGANIS - Skema Database (PostgreSQL / Supabase)
-- Jalankan di Supabase > SQL Editor SEBELUM seed.sql
-- ============================================================
create table if not exists pengaturan (
  id int primary key default 1 check (id = 1),
  nama_koperasi text default 'KPRI RENGGANIS',
  tempat text default 'Probolinggo',
  ketua text default 'LUTFIATI NINGSIH, M.Pd.',
  bendahara text default 'INDRAWATI, S.Pd',
  bunga_persen numeric default 1.25
);
insert into pengaturan(id) values (1) on conflict do nothing;

create table if not exists kelompok (
  id bigserial primary key,
  kode text unique not null,
  nama text not null,
  urut int default 0
);

create table if not exists anggota (
  id bigserial primary key,
  no_anggota text unique not null,
  nama text not null,
  kelompok_id bigint references kelompok(id) on delete set null,
  aktif boolean default true,
  -- setoran simpanan rutin per bulan
  pokok numeric default 0, wajib numeric default 0, hari_raya numeric default 0, suka numeric default 0,
  -- saldo simpanan sebelum aplikasi dipakai
  saldo_awal_pokok numeric default 0, saldo_awal_wajib numeric default 0,
  saldo_awal_hari_raya numeric default 0, saldo_awal_suka numeric default 0,
  kode_aktivasi text,            -- diberikan admin ke anggota untuk membuat akun
  user_id uuid unique references auth.users(id) on delete set null
);

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'anggota' check (role in ('admin','anggota')),
  anggota_id bigint references anggota(id) on delete set null
);

create table if not exists pinjaman (
  id bigserial primary key,
  anggota_id bigint not null references anggota(id) on delete cascade,
  jenis text not null default 'USP1' check (jenis in ('USP1','USP2','ISIDENTIL')),
  plafon numeric not null,
  tenor int not null,                      -- lama angsuran (kali)
  bunga_persen numeric not null default 1.25, -- flat per bulan dari plafon
  tgl_mulai date,
  angsuran_ke_terakhir int not null default 0,
  status text not null default 'aktif' check (status in ('aktif','lunas'))
);

create table if not exists tagihan (
  id bigserial primary key,
  periode date unique not null,            -- selalu tanggal 1
  status text not null default 'draft' check (status in ('draft','final')),
  tanggal_cetak date default current_date
);

create table if not exists tagihan_item (   -- simpanan per anggota per periode
  tagihan_id bigint references tagihan(id) on delete cascade,
  anggota_id bigint references anggota(id) on delete cascade,
  pokok numeric default 0, wajib numeric default 0, hari_raya numeric default 0, suka numeric default 0,
  swp numeric default 0, kesehatan numeric default 0, voucher numeric default 0,
  primary key (tagihan_id, anggota_id)
);

create table if not exists tagihan_pinjaman ( -- angsuran per pinjaman per periode
  id bigserial primary key,
  tagihan_id bigint references tagihan(id) on delete cascade,
  pinjaman_id bigint references pinjaman(id) on delete cascade,
  anggota_id bigint references anggota(id) on delete cascade,
  jenis text not null, pokok numeric default 0, bunga numeric default 0, ke int default 0
);
create index on tagihan_pinjaman(tagihan_id);
create index on anggota(kelompok_id);

-- ---------- Keamanan (Row Level Security) ----------
create or replace function is_admin() returns boolean
language sql security definer stable set search_path = public as
$$ select exists (select 1 from profiles where id = auth.uid() and role = 'admin') $$;

create or replace function my_anggota() returns bigint
language sql security definer stable set search_path = public as
$$ select anggota_id from profiles where id = auth.uid() $$;

alter table pengaturan enable row level security;  alter table kelompok enable row level security;
alter table anggota enable row level security;     alter table profiles enable row level security;
alter table pinjaman enable row level security;    alter table tagihan enable row level security;
alter table tagihan_item enable row level security; alter table tagihan_pinjaman enable row level security;

create policy admin_all_pengaturan on pengaturan for all using (is_admin()) with check (is_admin());
create policy read_pengaturan on pengaturan for select using (auth.uid() is not null);
create policy admin_all_kelompok on kelompok for all using (is_admin()) with check (is_admin());
create policy read_kelompok on kelompok for select using (auth.uid() is not null);
create policy admin_all_anggota on anggota for all using (is_admin()) with check (is_admin());
create policy own_anggota on anggota for select using (id = my_anggota());
create policy admin_all_profiles on profiles for all using (is_admin()) with check (is_admin());
create policy own_profile on profiles for select using (id = auth.uid());
create policy admin_all_pinjaman on pinjaman for all using (is_admin()) with check (is_admin());
create policy own_pinjaman on pinjaman for select using (anggota_id = my_anggota());
create policy admin_all_tagihan on tagihan for all using (is_admin()) with check (is_admin());
create policy own_tagihan on tagihan for select using (status = 'final');
create policy admin_all_item on tagihan_item for all using (is_admin()) with check (is_admin());
create policy own_item on tagihan_item for select using (anggota_id = my_anggota()
  and exists (select 1 from tagihan t where t.id = tagihan_id and t.status = 'final'));
create policy admin_all_tp on tagihan_pinjaman for all using (is_admin()) with check (is_admin());
create policy own_tp on tagihan_pinjaman for select using (anggota_id = my_anggota()
  and exists (select 1 from tagihan t where t.id = tagihan_id and t.status = 'final'));

-- ---------- Akun otomatis & aktivasi anggota ----------
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin insert into profiles(id, role) values (new.id, 'anggota') on conflict do nothing; return new; end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- Anggota menautkan akunnya ke data anggota memakai No. Anggota + Kode Aktivasi dari admin
create or replace function klaim_anggota(p_no text, p_kode text) returns text
language plpgsql security definer set search_path = public as $$
declare a anggota%rowtype;
begin
  if auth.uid() is null then return 'Belum login'; end if;
  select * into a from anggota where no_anggota = p_no and kode_aktivasi is not null and kode_aktivasi = p_kode and user_id is null;
  if not found then return 'No. Anggota atau kode aktivasi salah / sudah dipakai'; end if;
  update anggota set user_id = auth.uid(), kode_aktivasi = null where id = a.id;
  update profiles set anggota_id = a.id where id = auth.uid() and role = 'anggota';
  return 'OK';
end $$;
