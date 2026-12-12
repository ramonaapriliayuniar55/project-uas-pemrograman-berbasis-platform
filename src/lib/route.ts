import { haversineKm, type Coord } from './geo';
import { getJson } from './http';

export type Eta = {
  /** route = dari OSRM (rute jalan sebenarnya), estimate = perkiraan kasar, far = terlalu jauh, none = tidak ada rute darat */
  kind: 'route' | 'estimate' | 'far' | 'none';
  minutes: number;
  km: number;
};

type Osrm = { code?: string; routes?: Array<{ duration: number; distance: number }> };

/**
 * Perkiraan waktu tempuh naik mobil dari lokasi pengguna ke tempat wisata.
 * Memakai OSRM (data jalan OpenStreetMap, gratis tanpa API key). Bila gagal, dipakai perkiraan
 * dari jarak garis lurus dikali 1,35 dengan kecepatan rata-rata 40 km/jam.
 */
export async function fetchEta(from: Coord, to: Coord): Promise<Eta> {
  const straight = haversineKm(from, to);
  if (straight > 1500) return { kind: 'far', minutes: 0, km: straight };
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${from.lon},${from.lat};${to.lon},${to.lat}?overview=false`;
    const data = await getJson<Osrm>(url, { timeoutMs: 9000 });
    const r = data.routes?.[0];
    if (data.code === 'Ok' && r) {
      return { kind: 'route', minutes: Math.max(1, Math.round(r.duration / 60)), km: r.distance / 1000 };
    }
    if (data.code === 'NoRoute') return { kind: 'none', minutes: 0, km: straight };
  } catch {
    /* jatuh ke perkiraan di bawah */
  }
  const km = straight * 1.35;
  return { kind: 'estimate', minutes: Math.max(1, Math.round((km / 40) * 60)), km };
}

export type Leg = { minutes: number; km: number };

/** Waktu tempuh antar titik berurutan (mobil). Mengembalikan satu leg per pasangan titik; null bila rute tidak ada. */
export async function fetchLegs(points: Coord[]): Promise<Leg[] | null> {
  if (points.length < 2) return [];
  try {
    const coords = points.map((p) => `${p.lon},${p.lat}`).join(';');
    const data = await getJson<{
      code?: string;
      routes?: Array<{ legs: Array<{ duration: number; distance: number }> }>;
    }>(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=false`, { timeoutMs: 10000 });
    const legs = data.routes?.[0]?.legs;
    if (data.code !== 'Ok' || !legs) return null;
    return legs.map((l) => ({ minutes: Math.max(1, Math.round(l.duration / 60)), km: l.distance / 1000 }));
  } catch {
    return null;
  }
}
