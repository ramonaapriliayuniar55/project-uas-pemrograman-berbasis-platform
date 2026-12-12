import { cacheGet, cacheSet } from './offline';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';
import type { Place } from './types';

// Rencana perjalanan (trip planner). Dengan Supabase tersimpan di tabel `trips`;
// tanpa Supabase (mode demo) tersimpan di perangkat ini.
export type TripItem = {
  xid: string;
  name: string;
  category: string;
  lat: number;
  lon: number;
  imageUrl?: string;
  day: number;
  /** Jam kunjungan (HH:MM) dan catatan, diisi pengguna. */
  time?: string;
  note?: string;
};

export type Trip = {
  id: string;
  user_id: string;
  title: string;
  start_date: string | null; // YYYY-MM-DD
  days: number;
  items: TripItem[];
  created_at: string;
};

const DEMO_TRIPS = 'tw_demo_trips';

async function readDemo(userId: string): Promise<Trip[]> {
  const raw = await AsyncStorage.getItem(DEMO_TRIPS);
  const all = raw ? (JSON.parse(raw) as Trip[]) : [];
  return all.filter((t) => t.user_id === userId);
}
async function writeDemo(userId: string, mine: Trip[]) {
  const raw = await AsyncStorage.getItem(DEMO_TRIPS);
  const all = raw ? (JSON.parse(raw) as Trip[]) : [];
  await AsyncStorage.setItem(DEMO_TRIPS, JSON.stringify([...all.filter((t) => t.user_id !== userId), ...mine]));
}

function explain(e: { code?: string; message?: string } | null, fallback: string): Error {
  const msg = `${e?.message ?? ''}`.toLowerCase();
  if (e?.code === '42P01' || e?.code === 'PGRST205' || msg.includes('does not exist') || msg.includes('schema cache')) {
    return new Error('Tabel rencana belum ada di Supabase. Jalankan isi supabase/schema.sql yang terbaru.');
  }
  const detail = e?.message ? ` (${e.message})` : '';
  return new Error(`${fallback}${detail}`);
}

export async function listTrips(userId: string): Promise<Trip[]> {
  if (!supabase) return (await readDemo(userId)).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const { data, error } = await supabase.from('trips').select('*').order('created_at', { ascending: false });
  if (error) {
    const c = await cacheGet<Trip[]>(`trips_${userId}`);
    if (c) return c.data;
    throw explain(error, 'Gagal memuat rencana perjalanan.');
  }
  void cacheSet(`trips_${userId}`, data ?? []);
  return (data ?? []) as Trip[];
}

export async function getTrip(userId: string, id: string): Promise<Trip | null> {
  if (!supabase) return (await readDemo(userId)).find((t) => t.id === id) ?? null;
  const { data, error } = await supabase.from('trips').select('*').eq('id', id).maybeSingle();
  if (error) {
    const c = await cacheGet<Trip[]>(`trips_${userId}`);
    const hit = c?.data.find((t) => t.id === id);
    if (hit) return hit;
    throw explain(error, 'Gagal memuat rencana ini.');
  }
  return (data as Trip | null) ?? null;
}

export async function createTrip(
  userId: string,
  input: { title: string; start_date: string | null; days: number },
): Promise<Trip> {
  if (!supabase) {
    const trip: Trip = { id: `t-${Date.now()}`, user_id: userId, items: [], created_at: new Date().toISOString(), ...input };
    await writeDemo(userId, [...(await readDemo(userId)), trip]);
    return trip;
  }
  const { data, error } = await supabase.from('trips').insert({ ...input, items: [] }).select('*').single();
  if (error) throw explain(error, 'Rencana belum tersimpan. Coba lagi.');
  return data as Trip;
}

export async function saveTrip(userId: string, trip: Trip): Promise<void> {
  if (!supabase) {
    const mine = await readDemo(userId);
    await writeDemo(userId, mine.map((t) => (t.id === trip.id ? trip : t)));
    return;
  }
  const { error } = await supabase
    .from('trips')
    .update({ title: trip.title, start_date: trip.start_date, days: trip.days, items: trip.items })
    .eq('id', trip.id);
  if (error) throw explain(error, 'Perubahan belum tersimpan. Coba lagi.');
}

export async function deleteTrip(userId: string, id: string): Promise<void> {
  if (!supabase) {
    await writeDemo(userId, (await readDemo(userId)).filter((t) => t.id !== id));
    return;
  }
  const { error } = await supabase.from('trips').delete().eq('id', id);
  if (error) throw explain(error, 'Rencana belum terhapus. Coba lagi.');
}

export function toItem(place: Place, day: number): TripItem {
  return {
    xid: place.xid,
    name: place.name,
    category: place.category,
    lat: place.lat,
    lon: place.lon,
    imageUrl: place.imageUrl,
    day,
  };
}

export function itemToPlace(i: TripItem): Place {
  return { xid: i.xid, name: i.name, category: i.category, lat: i.lat, lon: i.lon, imageUrl: i.imageUrl };
}

/** Menambah tempat ke sebuah hari. Tempat yang sudah ada di rencana itu tidak ditambah dua kali. */
export async function addPlaceToTrip(userId: string, tripId: string, place: Place, day: number): Promise<'added' | 'exists'> {
  const trip = await getTrip(userId, tripId);
  if (!trip) throw new Error('Rencana tidak ditemukan.');
  if (trip.items.some((i) => i.xid === place.xid)) return 'exists';
  trip.items.push(toItem(place, Math.min(Math.max(day, 1), trip.days)));
  await saveTrip(userId, trip);
  return 'added';
}

/** Urutan terdekat: mulai dari tempat pertama, lalu selalu ke tempat terdekat berikutnya. */
export function nearestOrder<T extends { lat: number; lon: number }>(list: T[]): T[] {
  if (list.length < 3) return list;
  const rest = [...list];
  const out = [rest.shift() as T];
  const dist = (a: T, b: T) => (a.lat - b.lat) ** 2 + ((a.lon - b.lon) * Math.cos((a.lat * Math.PI) / 180)) ** 2;
  while (rest.length) {
    const last = out[out.length - 1];
    let best = 0;
    for (let i = 1; i < rest.length; i++) if (dist(last, rest[i]) < dist(last, rest[best])) best = i;
    out.push(rest.splice(best, 1)[0]);
  }
  return out;
}

export function formatDate(iso: string | null): string {
  if (!iso) return 'Tanggal belum ditentukan';
  const d = new Date(`${iso}T12:00:00`);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

export function dateOfDay(start: string | null, day: number): string | null {
  if (!start) return null;
  const d = new Date(`${start}T12:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  d.setDate(d.getDate() + day - 1);
  return d.toISOString().slice(0, 10);
}
