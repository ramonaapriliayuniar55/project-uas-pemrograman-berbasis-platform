-- Jalankan seluruh isi file ini di Supabase: SQL Editor > New query > Run.

-- 1. Tabel profil (satu baris per akun)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nama text,
  email text
);

-- 2. Tabel favorit
create table if not exists public.favorites (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  xid text not null,
  nama_tempat text not null,
  kategori text,
  latitude double precision,
  longitude double precision,
  created_at timestamptz not null default now(),
  -- satu tempat hanya boleh tersimpan sekali per pengguna
  unique (user_id, xid)
);

-- 3. Row Level Security: setiap pengguna hanya bisa mengakses datanya sendiri
alter table public.profiles enable row level security;
alter table public.favorites enable row level security;

drop policy if exists "profil: lihat milik sendiri" on public.profiles;
create policy "profil: lihat milik sendiri" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "profil: ubah milik sendiri" on public.profiles;
create policy "profil: ubah milik sendiri" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "favorit: lihat milik sendiri" on public.favorites;
create policy "favorit: lihat milik sendiri" on public.favorites
  for select using (auth.uid() = user_id);

drop policy if exists "favorit: tambah milik sendiri" on public.favorites;
create policy "favorit: tambah milik sendiri" on public.favorites
  for insert with check (auth.uid() = user_id);

drop policy if exists "favorit: hapus milik sendiri" on public.favorites;
create policy "favorit: hapus milik sendiri" on public.favorites
  for delete using (auth.uid() = user_id);

-- 4. Isi tabel profiles otomatis saat ada akun baru
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, nama, email)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'nama', ''), new.email);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =====================================================================
-- 5. TAMBAHAN: ulasan, tempat dari pengguna, dan penyimpanan foto
--    (aman dijalankan ulang; bagian 1-4 di atas tidak berubah)
-- =====================================================================

-- 5a. Ulasan tempat wisata (place_id = xid tempat, misalnya wp-id-12345 atau user-<uuid>)
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  place_id text not null,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  user_name text not null,
  rating smallint not null check (rating between 1 and 5),
  comment text not null,
  photos text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists reviews_place_idx on public.reviews (place_id, created_at desc);

-- 5b. Tempat wisata yang ditambahkan pengguna
create table if not exists public.user_places (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  user_name text not null,
  name text not null,
  category text not null,
  description text not null,
  address text,
  lat double precision not null,
  lon double precision not null,
  photos text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists user_places_geo_idx on public.user_places (lat, lon);

alter table public.reviews enable row level security;
alter table public.user_places enable row level security;

-- Semua pengguna yang sudah masuk boleh membaca; hanya pemilik yang boleh menambah/menghapus miliknya.
drop policy if exists "ulasan: baca" on public.reviews;
create policy "ulasan: baca" on public.reviews
  for select to authenticated using (true);
drop policy if exists "ulasan: tambah milik sendiri" on public.reviews;
create policy "ulasan: tambah milik sendiri" on public.reviews
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "ulasan: hapus milik sendiri" on public.reviews;
create policy "ulasan: hapus milik sendiri" on public.reviews
  for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "tempat: baca" on public.user_places;
create policy "tempat: baca" on public.user_places
  for select to authenticated using (true);
drop policy if exists "tempat: tambah milik sendiri" on public.user_places;
create policy "tempat: tambah milik sendiri" on public.user_places
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "tempat: hapus milik sendiri" on public.user_places;
create policy "tempat: hapus milik sendiri" on public.user_places
  for delete to authenticated using (auth.uid() = user_id);

-- 5c. Penyimpanan foto (bucket publik "foto"; tiap pengguna hanya boleh menulis ke folder bernama id-nya)
insert into storage.buckets (id, name, public)
values ('foto', 'foto', true)
on conflict (id) do nothing;

drop policy if exists "foto: baca publik" on storage.objects;
create policy "foto: baca publik" on storage.objects
  for select using (bucket_id = 'foto');
drop policy if exists "foto: unggah ke folder sendiri" on storage.objects;
create policy "foto: unggah ke folder sendiri" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'foto' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "foto: hapus milik sendiri" on storage.objects;
create policy "foto: hapus milik sendiri" on storage.objects
  for delete to authenticated
  using (bucket_id = 'foto' and (storage.foldername(name))[1] = auth.uid()::text);


-- =====================================================================
-- 6. Rencana perjalanan (Trip Planner) + fasilitas tempat buatan pengguna
-- =====================================================================
create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  title text not null,
  start_date date,
  days int not null default 1,
  items jsonb not null default '[]',
  created_at timestamptz not null default now()
);

alter table public.trips enable row level security;

drop policy if exists "trips_select_own" on public.trips;
drop policy if exists "trips_insert_own" on public.trips;
drop policy if exists "trips_update_own" on public.trips;
drop policy if exists "trips_delete_own" on public.trips;
create policy "trips_select_own" on public.trips for select using (auth.uid() = user_id);
create policy "trips_insert_own" on public.trips for insert with check (auth.uid() = user_id);
create policy "trips_update_own" on public.trips for update using (auth.uid() = user_id);
create policy "trips_delete_own" on public.trips for delete using (auth.uid() = user_id);

alter table public.user_places add column if not exists facilities text[] not null default '{}';
alter table public.user_places add column if not exists info text;

-- Izin akses tabel untuk pengguna yang sudah masuk (wajib di Supabase versi baru)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.trips to authenticated;
grant select on public.reviews, public.user_places, public.profiles to anon, authenticated;
grant select, insert, update, delete on public.reviews, public.user_places, public.favorites, public.profiles to authenticated;


-- =====================================================================
-- 7. Foto tambahan dari pengguna untuk tempat wisata mana pun
-- =====================================================================
create table if not exists public.place_photos (
  id uuid primary key default gen_random_uuid(),
  place_id text not null,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  url text not null,
  created_at timestamptz not null default now()
);
create index if not exists place_photos_place_idx on public.place_photos (place_id, created_at desc);

alter table public.place_photos enable row level security;
drop policy if exists "place_photos_select_all" on public.place_photos;
drop policy if exists "place_photos_insert_own" on public.place_photos;
drop policy if exists "place_photos_delete_own" on public.place_photos;
create policy "place_photos_select_all" on public.place_photos for select using (true);
create policy "place_photos_insert_own" on public.place_photos for insert with check (auth.uid() = user_id);
create policy "place_photos_delete_own" on public.place_photos for delete using (auth.uid() = user_id);

grant select on public.place_photos to anon, authenticated;
grant insert, delete on public.place_photos to authenticated;
