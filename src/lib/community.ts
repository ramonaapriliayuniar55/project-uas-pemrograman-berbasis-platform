import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';
import type { Place, PlaceDetail } from './types';

// Fitur komunitas: ulasan + foto, dan tempat wisata yang ditambahkan pengguna.
// Dengan Supabase, data tersimpan di database dan foto di Storage (bucket "foto").
// Tanpa Supabase (mode demo), semuanya disimpan di perangkat ini.

export type PickedPhoto = { uri: string; base64?: string | null; mime?: string | null };

export type Review = {
  id: string;
  place_id: string;
  user_id: string;
  user_name: string;
  rating: number;
  comment: string;
  photos: string[];
  created_at: string;
};

export type UserPlace = {
  id: string;
  user_id: string;
  user_name: string;
  name: string;
  category: string;
  description: string;
  address: string | null;
  lat: number;
  lon: number;
  photos: string[];
  facilities?: string[];
  info?: string | null;
  created_at: string;
};

const DEMO_REVIEWS = 'tw_demo_reviews';
const DEMO_PLACES = 'tw_demo_places';

function explain(e: { code?: string; message?: string } | null, fallback: string): Error {
  const msg = `${e?.message ?? ''}`.toLowerCase();
  if (e?.code === '42P01' || e?.code === 'PGRST205' || msg.includes('does not exist') || msg.includes('schema cache')) {
    return new Error('Tabel belum ada di Supabase. Jalankan isi supabase/schema.sql yang terbaru di SQL Editor.');
  }
  if (msg.includes('network') || msg.includes('fetch')) return new Error('Tidak dapat terhubung. Periksa koneksi internetmu.');
  if (msg.includes('permission denied')) {
    return new Error('Izin tabel belum diberikan di Supabase. Jalankan perintah GRANT di supabase/schema.sql (bagian paling bawah).');
  }
  return new Error(e?.message ? `${fallback} (${e.message})` : fallback);
}

async function readDemo<T>(key: string): Promise<T[]> {
  const raw = await AsyncStorage.getItem(key);
  return raw ? (JSON.parse(raw) as T[]) : [];
}

// --- Foto ------------------------------------------------------------------------------------
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const LOOKUP: Record<string, number> = {};
for (let i = 0; i < B64.length; i++) LOOKUP[B64[i]] = i;

function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array(Math.ceil((clean.length * 6) / 8));
  let buffer = 0;
  let bits = 0;
  let p = 0;
  for (const ch of clean) {
    buffer = (buffer << 6) | LOOKUP[ch];
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[p++] = (buffer >> bits) & 0xff;
      buffer &= (1 << bits) - 1;
    }
  }
  return out.subarray(0, p);
}

/** Mengunggah foto ke Supabase Storage dan mengembalikan URL publiknya. Mode demo: URI lokal. */
export async function uploadPhotos(userId: string, photos: PickedPhoto[]): Promise<string[]> {
  if (!supabase) return photos.map((p) => p.uri);
  const urls: string[] = [];
  for (let i = 0; i < photos.length; i++) {
    const p = photos[i];
    if (!p.base64) throw new Error('Foto tidak terbaca. Hapus lalu pilih ulang fotonya.');
    const png = p.mime === 'image/png';
    const path = `${userId}/${Date.now()}-${i}-${Math.random().toString(36).slice(2, 8)}.${png ? 'png' : 'jpg'}`;
    const { error } = await supabase.storage
      .from('foto')
      .upload(path, base64ToBytes(p.base64), { contentType: png ? 'image/png' : 'image/jpeg' });
    if (error) throw explain(error, 'Gagal mengunggah foto. Pastikan bagian Storage di schema.sql sudah dijalankan.');
    urls.push(supabase.storage.from('foto').getPublicUrl(path).data.publicUrl);
  }
  return urls;
}

// --- Ulasan -----------------------------------------------------------------------------------
export async function listReviews(placeId: string): Promise<Review[]> {
  if (!supabase) {
    const all = await readDemo<Review>(DEMO_REVIEWS);
    return all.filter((r) => r.place_id === placeId).sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
  const { data, error } = await supabase
    .from('reviews')
    .select('*')
    .eq('place_id', placeId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw explain(error, 'Gagal memuat ulasan.');
  return (data ?? []) as Review[];
}

export async function addReview(input: {
  placeId: string;
  user: { id: string; nama: string };
  rating: number;
  comment: string;
  photos: PickedPhoto[];
}): Promise<void> {
  const urls = await uploadPhotos(input.user.id, input.photos);
  if (!supabase) {
    const all = await readDemo<Review>(DEMO_REVIEWS);
    all.push({
      id: `r-${Date.now()}`,
      place_id: input.placeId,
      user_id: input.user.id,
      user_name: input.user.nama,
      rating: input.rating,
      comment: input.comment,
      photos: urls,
      created_at: new Date().toISOString(),
    });
    await AsyncStorage.setItem(DEMO_REVIEWS, JSON.stringify(all));
    return;
  }
  const { error } = await supabase.from('reviews').insert({
    place_id: input.placeId,
    user_name: input.user.nama,
    rating: input.rating,
    comment: input.comment,
    photos: urls,
  });
  if (error) throw explain(error, 'Ulasan belum terkirim. Coba lagi.');
}

export async function deleteReview(id: string): Promise<void> {
  if (!supabase) {
    const all = await readDemo<Review>(DEMO_REVIEWS);
    await AsyncStorage.setItem(DEMO_REVIEWS, JSON.stringify(all.filter((r) => r.id !== id)));
    return;
  }
  const { error } = await supabase.from('reviews').delete().eq('id', id);
  if (error) throw explain(error, 'Ulasan belum terhapus. Coba lagi.');
}

// --- Tempat wisata tambahan dari pengguna -----------------------------------------------------
export const userXid = (id: string) => `user-${id}`;
export const userIdOf = (xid: string) => xid.replace(/^user-/, '');

export function userPlaceToPlace(u: UserPlace): Place {
  return {
    xid: userXid(u.id),
    name: u.name,
    category: u.category,
    lat: u.lat,
    lon: u.lon,
    subtitle: `Ditambahkan oleh ${u.user_name}`,
    imageUrl: u.photos[0],
    source: 'user',
  };
}

export function userPlaceToDetail(u: UserPlace): PlaceDetail {
  return {
    ...userPlaceToPlace(u),
    sections: [{ text: u.description }],
    facilities: u.facilities ?? [],
    info: u.info ?? undefined,
    address: u.address ?? undefined,
    ownerId: u.user_id,
    ownerName: u.user_name,
    sourceLabel: `Ditambahkan oleh ${u.user_name}`,
  };
}

/** Tempat tambahan pengguna: di sekitar sebuah titik (±0,5 derajat) dan/atau yang namanya memuat kata kunci. */
export async function listUserPlaces(opts: { near?: { lat: number; lon: number }; query?: string } = {}): Promise<UserPlace[]> {
  const d = 0.5;
  if (!supabase) {
    const all = await readDemo<UserPlace>(DEMO_PLACES);
    return all
      .filter((p) => !opts.near || (Math.abs(p.lat - opts.near.lat) <= d && Math.abs(p.lon - opts.near.lon) <= d))
      .filter((p) => !opts.query || p.name.toLowerCase().includes(opts.query.toLowerCase()))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
  let q = supabase.from('user_places').select('*').order('created_at', { ascending: false }).limit(100);
  if (opts.near) {
    q = q
      .gte('lat', opts.near.lat - d)
      .lte('lat', opts.near.lat + d)
      .gte('lon', opts.near.lon - d)
      .lte('lon', opts.near.lon + d);
  }
  if (opts.query) q = q.ilike('name', `%${opts.query.replace(/[%_]/g, '')}%`);
  const { data, error } = await q;
  if (error) throw explain(error, 'Gagal memuat tempat dari pengguna.');
  return (data ?? []) as UserPlace[];
}

export async function getUserPlace(xid: string): Promise<UserPlace | null> {
  const id = userIdOf(xid);
  if (!supabase) return (await readDemo<UserPlace>(DEMO_PLACES)).find((p) => p.id === id) ?? null;
  const { data, error } = await supabase.from('user_places').select('*').eq('id', id).maybeSingle();
  if (error) throw explain(error, 'Gagal memuat tempat ini.');
  return (data as UserPlace | null) ?? null;
}

export async function addUserPlace(input: {
  user: { id: string; nama: string };
  name: string;
  category: string;
  description: string;
  address: string;
  facilities: string[];
  info: string;
  lat: number;
  lon: number;
  photos: PickedPhoto[];
}): Promise<Place> {
  const urls = await uploadPhotos(input.user.id, input.photos);
  const row = {
    name: input.name,
    category: input.category,
    description: input.description,
    address: input.address || null,
    facilities: input.facilities,
    info: input.info || null,
    lat: input.lat,
    lon: input.lon,
    photos: urls,
  };
  if (!supabase) {
    const all = await readDemo<UserPlace>(DEMO_PLACES);
    const made: UserPlace = {
      id: `p-${Date.now()}`,
      user_id: input.user.id,
      user_name: input.user.nama,
      created_at: new Date().toISOString(),
      ...row,
    };
    all.push(made);
    await AsyncStorage.setItem(DEMO_PLACES, JSON.stringify(all));
    return userPlaceToPlace(made);
  }
  const { data, error } = await supabase
    .from('user_places')
    .insert({ ...row, user_name: input.user.nama })
    .select('*')
    .single();
  if (error) throw explain(error, 'Tempat belum tersimpan. Coba lagi.');
  return userPlaceToPlace(data as UserPlace);
}

export async function deleteUserPlace(xid: string): Promise<void> {
  const id = userIdOf(xid);
  if (!supabase) {
    const all = await readDemo<UserPlace>(DEMO_PLACES);
    await AsyncStorage.setItem(DEMO_PLACES, JSON.stringify(all.filter((p) => p.id !== id)));
    return;
  }
  const { error } = await supabase.from('user_places').delete().eq('id', id);
  if (error) throw explain(error, 'Tempat belum terhapus. Coba lagi.');
}

// --- Rating ringkas untuk kartu di daftar ----------------------------------------------------
export type RatingInfo = { avg: number; count: number };

export async function fetchRatings(xids: string[]): Promise<Record<string, RatingInfo>> {
  const ids = Array.from(new Set(xids)).slice(0, 120);
  if (ids.length === 0) return {};
  let rows: Array<{ place_id: string; rating: number }>;
  if (!supabase) {
    rows = (await readDemo<Review>(DEMO_REVIEWS)).filter((r) => ids.includes(r.place_id));
  } else {
    const { data, error } = await supabase.from('reviews').select('place_id,rating').in('place_id', ids);
    if (error) throw explain(error, 'Gagal memuat rating.');
    rows = (data ?? []) as Array<{ place_id: string; rating: number }>;
  }
  const sum: Record<string, { total: number; count: number }> = {};
  for (const r of rows) {
    const e = (sum[r.place_id] ??= { total: 0, count: 0 });
    e.total += r.rating;
    e.count += 1;
  }
  const out: Record<string, RatingInfo> = {};
  for (const [id, e] of Object.entries(sum)) out[id] = { avg: e.total / e.count, count: e.count };
  return out;
}

// --- Jumlah kontribusi pengguna (untuk halaman Profil) --------------------------------------
export async function countMine(userId: string): Promise<{ reviews: number; places: number }> {
  if (!supabase) {
    const reviews = (await readDemo<Review>(DEMO_REVIEWS)).filter((r) => r.user_id === userId).length;
    const places = (await readDemo<UserPlace>(DEMO_PLACES)).filter((p) => p.user_id === userId).length;
    return { reviews, places };
  }
  const [r, p] = await Promise.all([
    supabase.from('reviews').select('id', { count: 'exact', head: true }).eq('user_id', userId),
    supabase.from('user_places').select('id', { count: 'exact', head: true }).eq('user_id', userId),
  ]);
  return { reviews: r.count ?? 0, places: p.count ?? 0 };
}

// --- Foto tambahan dari pengguna untuk tempat mana pun ---------------------------------------------
const DEMO_PLACE_PHOTOS = 'tw_demo_place_photos';
type PlacePhotoRow = { place_id: string; url: string };

export async function listPlacePhotos(placeId: string): Promise<string[]> {
  if (!supabase) {
    const all = await readDemo<PlacePhotoRow>(DEMO_PLACE_PHOTOS);
    return all.filter((r) => r.place_id === placeId).map((r) => r.url);
  }
  const { data, error } = await supabase
    .from('place_photos')
    .select('url')
    .eq('place_id', placeId)
    .order('created_at', { ascending: false })
    .limit(40);
  if (error) throw explain(error, 'Gagal memuat foto tambahan.');
  return (data ?? []).map((r) => (r as { url: string }).url);
}

export async function addPlacePhotos(input: { placeId: string; userId: string; photos: PickedPhoto[] }): Promise<void> {
  const urls = await uploadPhotos(input.userId, input.photos);
  if (!supabase) {
    const all = await readDemo<PlacePhotoRow>(DEMO_PLACE_PHOTOS);
    await AsyncStorage.setItem(DEMO_PLACE_PHOTOS, JSON.stringify([...urls.map((url) => ({ place_id: input.placeId, url })), ...all]));
    return;
  }
  const { error } = await supabase.from('place_photos').insert(urls.map((url) => ({ place_id: input.placeId, url })));
  if (error) throw explain(error, 'Foto belum tersimpan. Coba lagi.');
}
