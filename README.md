# TemuWisata

Aplikasi mobile untuk mencari dan membagikan tempat wisata **di seluruh dunia**: foto dan deskripsi lengkap, estimasi waktu tempuh dari lokasimu, ulasan dengan foto, dan tempat wisata tambahan dari pengguna. Dibuat dengan React Native + Expo, Expo Router, TypeScript, dan Supabase. Bisa dijalankan di **Expo Go**.

## Fitur

- Daftar, masuk, dan **keluar** (tab Profil)
- **Beranda**: wisata di sekitarmu (GPS) atau di kota/negara mana pun, dengan filter kategori dan jarak ke tiap tempat
- **Pilih wilayah**: cari kota/negara di seluruh dunia atau pilih tujuan populer
- **Cari**: nama tempat di seluruh dunia (bahasa Indonesia dan Inggris)
- **Detail**: galeri foto yang bisa digeser dan dibuka layar penuh, deskripsi lengkap, **estimasi waktu tempuh** dari lokasimu, peta, tombol rute
- **Ulasan**: bintang, komentar, dan foto; rata-rata rating; hapus ulasan sendiri
- **Tambah wisata**: pengguna bisa menambahkan tempat yang belum banyak diketahui (nama, kategori, deskripsi, lokasi di peta, foto)
- **Favorit**: simpan dan hapus per akun
- Keadaan khusus: loading, gagal memuat (Coba Lagi), hasil kosong, izin lokasi ditolak, konfirmasi hapus

## Sumber data (semua gratis, tanpa API key)

| Data | Sumber |
| --- | --- |
| Daftar tempat, deskripsi | Wikipedia bahasa Indonesia dan Inggris (MediaWiki API, lisensi CC BY-SA) |
| Foto | Wikimedia Commons, foto di `assets/places`, dan foto dari pengguna |
| Pencarian kota/negara | Open-Meteo Geocoding |
| Estimasi waktu tempuh | OSRM (data jalan OpenStreetMap) |
| Akun, favorit, ulasan, tempat dari pengguna, foto unggahan | Supabase |

## Menjalankan di Expo Go

1. Pasang **Node.js** LTS di komputer dan **Expo Go** di ponsel. Versi Expo Go harus sesuai SDK proyek.
2. Di folder proyek:
   ```bash
   npm install
   npx expo install expo-location expo-image-picker
   npx expo start -c
   ```
3. Scan kode QR (kamera di iOS, tombol "Scan QR code" di Expo Go Android). Ponsel dan komputer harus satu Wi-Fi; bila gagal, coba `npx expo start --tunnel`.
4. Izinkan akses lokasi saat diminta agar estimasi waktu tempuh bisa dihitung.

Tanpa mengisi apa pun, aplikasi berjalan dalam **mode demo**: data wisata tetap asli (internet), tetapi akun, favorit, ulasan, dan tempat tambahan hanya tersimpan di ponsel itu.

## Memakai Supabase (agar data tersimpan di server dan terlihat semua pengguna)

1. Buat proyek di [supabase.com](https://supabase.com).
2. **SQL Editor** > tempel seluruh isi `supabase/schema.sql` > **Run**. Aman dijalankan ulang; bagian 5-6 menambah tabel `trips` (rencana perjalanan), kolom fasilitas, serta tabel `reviews`, `user_places`, dan bucket foto `foto`.
3. **Authentication > Providers > Email**: untuk uji coba, matikan **Confirm email**.
4. **Project Settings > API**: salin **Project URL** dan **anon public key**.
5. Salin `.env.example` menjadi `.env`, isi dua nilai itu, lalu jalankan ulang `npx expo start -c`.

Jangan pernah memasukkan `service_role` key ke aplikasi.

## Foto sendiri untuk tempat tertentu

Taruh foto di `assets/places/` (ekstensi huruf kecil: `.jpg`, `.jpeg`, `.png`, `.webp`). Foto ini tampil paling depan di galeri.

| Nama file | Tempat |
| --- | --- |
| `museum-batik.jpg` | Museum Batik Pekalongan |
| `kauman.jpg` | Kampung Batik Kauman |
| `slamaran.jpg` | Pantai Slamaran |
| `pasir-kencana.jpg` | Pantai Pasir Kencana |
| `wonokerto.jpg` | Pantai Wonokerto |
| `curug-bidadari.jpg` | Curug Bidadari |
| `petungkriyono.jpg` | Hutan Petungkriyono |

Foto dipasangkan lewat kata dalam nama tempat dan hanya berlaku untuk tempat dalam radius 45 km dari Pekalongan. Untuk tempat lain, beri nama file sama dengan `xid`-nya (misalnya `wp-id-12345.jpg`). Setelah mengubah isi folder, jalankan `npx expo start -c`.

## Struktur folder

```
src/
├── app/                  # layar (Expo Router)
│   ├── (auth)/           # login, register
│   ├── (tabs)/           # index (Beranda), search, favorites, profile
│   ├── place/[xid].tsx   # Detail
│   ├── add-place.tsx     # Tambah wisata
│   ├── write-review.tsx  # Tulis ulasan
│   └── area.tsx          # Pilih wilayah
├── components/           # PlaceCard, PhotoGallery, PhotoPicker, StarRating, ...
├── context/              # Auth, Favorites, Location
└── lib/                  # wikipedia.ts, gallery.ts, geocode.ts, route.ts, community.ts, places.ts, ...
supabase/schema.sql       # tabel + RLS + storage
```

## Hal yang perlu diketahui

- **Kualitas data bergantung Wikipedia.** Tempat yang tidak punya artikel Wikipedia berkoordinat tidak muncul otomatis; pengguna bisa menambahkannya lewat "Tambah wisata". Kategori ditebak dari judul dan deskripsi singkat artikel, jadi sesekali bisa meleset.
- **Cakupan.** Daftar Beranda mencari dalam radius sekitar 10-20 km dari titik pusat. Untuk tempat lebih jauh, pakai kolom cari di Beranda.
- **Estimasi waktu tempuh** adalah waktu naik mobil tanpa kemacetan dari server demo OSRM. Bila server tidak menjawab, dipakai perkiraan kasar dari jarak garis lurus. Tujuan di pulau/negara lain tidak dihitung lewat darat.
- **Foto pengguna di mode demo** tersimpan sebagai alamat file di ponsel; bila cache dibersihkan, fotonya bisa hilang. Dengan Supabase, foto tersimpan permanen di Storage.
- **Tempat dan ulasan dari pengguna** terlihat oleh semua pengguna yang sudah masuk. Sebelum dipakai publik, tambahkan moderasi.
- **Peta di Expo Go** memakai Google Maps (Android) dan Apple Maps (iOS) tanpa konfigurasi tambahan. Bila peta tidak muncul, tombol "Buka rute di aplikasi peta" tetap bisa dipakai.


## Fitur utama (versi modern)
- **Peta interaktif**: persebaran wisata di wilayah terpilih, filter kategori, "Cari di area ini".
- **Trip Planner**: rencana per hari, urutan bisa diubah, estimasi waktu antar tempat (OSRM), tombol "Urutkan terdekat" dan "Buka rute".
- **Rating dan ulasan** dengan foto, ringkasan bintang.
- **Cuaca** 7 hari (Open-Meteo) dan **fasilitas** sekitar (OpenStreetMap / Overpass) di tiap tempat.
- **Profil**: foto, nama, HP, kota, bio, statistik.
