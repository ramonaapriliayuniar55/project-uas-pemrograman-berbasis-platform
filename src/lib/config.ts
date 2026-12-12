// Kunci dibaca dari file .env (lihat .env.example).
// Variabel berawalan EXPO_PUBLIC_ ikut masuk ke aplikasi, jadi jangan pakai
// kunci rahasia (service_role) di sini. Anon key Supabase memang aman dipakai
// selama Row Level Security (RLS) aktif.
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

// Tanpa kunci Supabase, akun/favorit/ulasan disimpan di perangkat (mode demo).
// Data wisata sendiri tidak butuh kunci: diambil dari Wikipedia dan Wikimedia Commons.
export const USE_SUPABASE = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

// Wilayah awal bila lokasi pengguna belum tersedia.
export const DEFAULT_AREA = {
  name: 'Pekalongan',
  label: 'Pekalongan, Jawa Tengah',
  lat: -6.8886,
  lon: 109.6753,
};

// Wikimedia meminta aplikasi memperkenalkan diri lewat header ini.
export const API_UA = 'TemuWisata/1.0 (tugas kuliah UIN K.H. Abdurrahman Wahid Pekalongan)';
