import type { IconName } from './category';
import { haversineKm, type Coord } from './geo';
import { getJson } from './http';

// Fasilitas di sekitar tempat wisata, dari data OpenStreetMap lewat Overpass API (gratis, tanpa API key).
export type FacilityKey = 'parking' | 'toilet' | 'worship' | 'food' | 'lodging' | 'atm' | 'fuel' | 'market' | 'health' | 'playground';

export const FACILITY_META: Record<FacilityKey, { label: string; icon: IconName }> = {
  parking: { label: 'Parkir', icon: 'car-outline' },
  toilet: { label: 'Toilet', icon: 'water-outline' },
  worship: { label: 'Masjid / ibadah', icon: 'moon-outline' },
  food: { label: 'Makan & minum', icon: 'restaurant-outline' },
  lodging: { label: 'Penginapan', icon: 'bed-outline' },
  atm: { label: 'ATM', icon: 'card-outline' },
  fuel: { label: 'SPBU', icon: 'speedometer-outline' },
  market: { label: 'Pasar / toko', icon: 'basket-outline' },
  health: { label: 'Kesehatan', icon: 'medkit-outline' },
  playground: { label: 'Taman bermain', icon: 'happy-outline' },
};
export const FACILITY_ORDER = Object.keys(FACILITY_META) as FacilityKey[];

export type FacilityResult = Partial<Record<FacilityKey, { count: number; nearestM: number }>>;

type El = { lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };
type Raw = { elements?: El[] };

function classify(tags: Record<string, string>): FacilityKey | null {
  const a = tags.amenity;
  const t = tags.tourism;
  const s = tags.shop;
  if (a === 'parking' || a === 'parking_space') return 'parking';
  if (a === 'toilets') return 'toilet';
  if (a === 'place_of_worship') return 'worship';
  if (a === 'restaurant' || a === 'cafe' || a === 'fast_food' || a === 'food_court' || a === 'ice_cream') return 'food';
  if (t === 'hotel' || t === 'guest_house' || t === 'hostel' || t === 'motel' || t === 'camp_site') return 'lodging';
  if (a === 'atm' || a === 'bank') return 'atm';
  if (a === 'fuel') return 'fuel';
  if (a === 'marketplace' || s === 'convenience' || s === 'supermarket') return 'market';
  if (a === 'clinic' || a === 'pharmacy' || a === 'hospital' || a === 'doctors') return 'health';
  if (tags.leisure === 'playground') return 'playground';
  return null;
}

const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];

export async function fetchFacilities(at: Coord, radiusM = 500): Promise<FacilityResult> {
  const around = `(around:${radiusM},${at.lat.toFixed(5)},${at.lon.toFixed(5)})`;
  const query =
    `[out:json][timeout:25];(` +
    `nwr${around}[amenity~"^(parking|toilets|place_of_worship|restaurant|cafe|fast_food|food_court|ice_cream|atm|bank|fuel|marketplace|clinic|pharmacy|hospital|doctors)$"];` +
    `nwr${around}[tourism~"^(hotel|guest_house|hostel|motel|camp_site)$"];` +
    `nwr${around}[shop~"^(convenience|supermarket)$"];` +
    `nwr${around}[leisure=playground];` +
    `);out center tags 80;`;

  // Server Overpass publik sering penuh: tanya semuanya sekaligus, pakai jawaban yang pertama berhasil.
  let data: Raw;
  try {
    data = await Promise.any(
      ENDPOINTS.map((base) => getJson<Raw>(`${base}?data=${encodeURIComponent(query)}`, { timeoutMs: 28000 })),
    );
  } catch {
    throw new Error('Data fasilitas dari OpenStreetMap sedang sibuk. Coba lagi beberapa saat lagi.');
  }

  const out: FacilityResult = {};
  for (const el of data.elements ?? []) {
    const key = el.tags ? classify(el.tags) : null;
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (!key || lat === undefined || lon === undefined) continue;
    const dist = Math.round(haversineKm(at, { lat, lon }) * 1000);
    const prev = out[key];
    out[key] = { count: (prev?.count ?? 0) + 1, nearestM: Math.min(prev?.nearestM ?? Infinity, dist) };
  }
  return out;
}

/** Pilihan fasilitas yang dicentang pemilik saat menambah tempat sendiri. */
export const FACILITY_OPTIONS = ['Parkir', 'Toilet', 'Mushola', 'Warung makan', 'Penginapan', 'Spot foto', 'Wi-Fi', 'Ramah anak'] as const;
