import { getJson, qs } from './http';
import type { Area } from './types';

type Raw = {
  results?: Array<{ name: string; latitude: number; longitude: number; country?: string; admin1?: string }>;
};

/** Mencari kota/wilayah/negara di seluruh dunia (Open-Meteo Geocoding, gratis tanpa API key). */
export async function searchAreas(query: string, count = 6): Promise<Area[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const data = await getJson<Raw>(
    `https://geocoding-api.open-meteo.com/v1/search?${qs({ name: q, count, language: 'id', format: 'json' })}`,
  );
  return (data.results ?? []).map((r) => ({
    name: r.name,
    label: [r.name, r.admin1, r.country].filter((x, i, a) => x && a.indexOf(x) === i).join(', '),
    lat: r.latitude,
    lon: r.longitude,
  }));
}

/** Tujuan populer yang bisa dipilih tanpa mengetik. */
export const POPULAR_AREAS: Area[] = [
  { name: 'Pekalongan', label: 'Pekalongan, Jawa Tengah, Indonesia', lat: -6.8886, lon: 109.6753 },
  { name: 'Yogyakarta', label: 'Yogyakarta, Indonesia', lat: -7.7956, lon: 110.3695 },
  { name: 'Bali (Ubud)', label: 'Ubud, Bali, Indonesia', lat: -8.5069, lon: 115.2625 },
  { name: 'Jakarta', label: 'Jakarta, Indonesia', lat: -6.2088, lon: 106.8456 },
  { name: 'Bandung', label: 'Bandung, Jawa Barat, Indonesia', lat: -6.9175, lon: 107.6191 },
  { name: 'Labuan Bajo', label: 'Labuan Bajo, NTT, Indonesia', lat: -8.4964, lon: 119.8877 },
  { name: 'Tokyo', label: 'Tokyo, Jepang', lat: 35.6762, lon: 139.6503 },
  { name: 'Seoul', label: 'Seoul, Korea Selatan', lat: 37.5665, lon: 126.978 },
  { name: 'Singapura', label: 'Singapura', lat: 1.3521, lon: 103.8198 },
  { name: 'Paris', label: 'Paris, Prancis', lat: 48.8566, lon: 2.3522 },
  { name: 'Roma', label: 'Roma, Italia', lat: 41.9028, lon: 12.4964 },
  { name: 'London', label: 'London, Inggris', lat: 51.5072, lon: -0.1276 },
  { name: 'New York', label: 'New York, Amerika Serikat', lat: 40.7128, lon: -74.006 },
  { name: 'Istanbul', label: 'Istanbul, Turki', lat: 41.0082, lon: 28.9784 },
  { name: 'Mekah', label: 'Mekah, Arab Saudi', lat: 21.3891, lon: 39.8579 },
];
