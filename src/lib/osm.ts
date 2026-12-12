import { categoryFromText } from './category';
import { haversineKm, type Coord } from './geo';
import { getJson, qs } from './http';
import type { Place } from './types';

// Sumber kedua: data OpenStreetMap (gratis, tanpa API key, mencakup tempat di seluruh dunia).
// - Pencarian nama: Photon (komoot) dengan cadangan Nominatim.
// - Tempat wisata di sekitar: Overpass API.
// Tempat yang tidak punya artikel Wikipedia (mal, taman kota, plaza, wisata lokal) tetap bisa ditemukan.

export const osmXid = (type: string, id: number | string) => `osm-${type.toLowerCase().slice(0, 1)}-${id}`;

// ---------- Kategori dari tag OSM ----------
export function categoryFromTags(key?: string, value?: string, name = ''): string {
  const v = value ?? '';
  const k = key ?? '';
  if (k === 'tourism') {
    if (v === 'museum' || v === 'gallery') return 'Museum';
    if (['zoo', 'theme_park', 'aquarium', 'water_park'].includes(v)) return 'Hiburan';
    if (v === 'viewpoint') return 'Alam';
  }
  if (k === 'leisure') {
    if (['park', 'garden', 'playground'].includes(v)) return 'Taman';
    if (['nature_reserve', 'beach_resort'].includes(v)) return 'Alam';
    if (['water_park', 'amusement_arcade', 'miniature_golf', 'stadium', 'sports_centre'].includes(v)) return 'Hiburan';
  }
  if (k === 'natural') return v === 'beach' ? 'Pantai' : 'Alam';
  if (k === 'historic') return 'Budaya';
  if (k === 'amenity') {
    if (v === 'place_of_worship') return 'Religi';
    if (['restaurant', 'cafe', 'fast_food', 'food_court', 'bar', 'pub', 'ice_cream'].includes(v)) return 'Kuliner';
    if (['theatre', 'cinema', 'arts_centre', 'planetarium'].includes(v)) return 'Hiburan';
    if (v === 'marketplace') return 'Budaya';
  }
  if (k === 'shop' && ['mall', 'department_store'].includes(v)) return 'Hiburan';
  if (k === 'place' && v === 'island') return 'Alam';
  return categoryFromText(name) ?? 'Wisata';
}

// ---------- Pencarian nama ----------
type PhotonFeature = {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    osm_id?: number;
    osm_type?: string;
    osm_key?: string;
    osm_value?: string;
    name?: string;
    street?: string;
    district?: string;
    city?: string;
    county?: string;
    state?: string;
    country?: string;
  };
};
type NominatimItem = {
  osm_type?: string;
  osm_id?: number;
  lat?: string;
  lon?: string;
  name?: string;
  display_name?: string;
  category?: string;
  type?: string;
  address?: Record<string, string>;
};

const SKIP_KEYS = new Set(['highway', 'railway', 'boundary', 'building', 'landuse', 'waterway', 'office', 'craft']);
const SKIP_PLACE = new Set(['house', 'street', 'postcode', 'neighbourhood', 'locality', 'quarter', 'allotments', 'plot']);

function area(parts: Array<string | undefined>): string | undefined {
  const out: string[] = [];
  for (const p of parts) if (p && !out.includes(p)) out.push(p);
  return out.length ? out.slice(0, 3).join(', ') : undefined;
}

async function photon(query: string, near?: Coord): Promise<Place[]> {
  const bias: Record<string, string | number> = near ? { lat: near.lat, lon: near.lon, location_bias_scale: 0.3 } : {};
  const data = await getJson<{ features?: PhotonFeature[] }>(`https://photon.komoot.io/api/?${qs({ q: query, limit: 25, lang: 'en', ...bias })}`, {
    timeoutMs: 10000,
  });
  const out: Place[] = [];
  for (const f of data.features ?? []) {
    const p = f.properties;
    const c = f.geometry?.coordinates;
    if (!p?.name || !c || p.osm_id == null || !p.osm_type) continue;
    if (SKIP_KEYS.has(p.osm_key ?? '')) continue;
    if (p.osm_key === 'place' && SKIP_PLACE.has(p.osm_value ?? '')) continue;
    out.push({
      xid: osmXid(p.osm_type, p.osm_id),
      name: p.name,
      category: categoryFromTags(p.osm_key, p.osm_value, p.name),
      lat: c[1],
      lon: c[0],
      subtitle: area([p.street ? undefined : p.district, p.city ?? p.county, p.state, p.country]),
      source: 'osm',
    });
  }
  return out;
}

async function nominatim(query: string): Promise<Place[]> {
  const data = await getJson<NominatimItem[]>(
    `https://nominatim.openstreetmap.org/search?${qs({ q: query, format: 'jsonv2', limit: 20, addressdetails: 1, 'accept-language': 'id' })}`,
    { timeoutMs: 10000 },
  );
  const out: Place[] = [];
  for (const r of data) {
    const name = r.name || r.display_name?.split(',')[0];
    if (!name || !r.osm_type || r.osm_id == null || !r.lat || !r.lon) continue;
    if (SKIP_KEYS.has(r.category ?? '')) continue;
    const a = r.address ?? {};
    out.push({
      xid: osmXid(r.osm_type, r.osm_id),
      name,
      category: categoryFromTags(r.category, r.type, name),
      lat: Number(r.lat),
      lon: Number(r.lon),
      subtitle: area([a.city ?? a.town ?? a.county, a.state, a.country]),
      source: 'osm',
    });
  }
  return out;
}

export async function searchOsm(query: string, near?: Coord): Promise<Place[]> {
  try {
    const r = await photon(query, near);
    if (r.length > 0) return r;
  } catch {
    /* coba Nominatim */
  }
  return nominatim(query);
}

// ---------- Tempat wisata di sekitar (Overpass) ----------
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];

type El = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };

export async function nearbyOsm(center: Coord, radiusKm = 10): Promise<Place[]> {
  const a = `(around:${Math.round(radiusKm * 1000)},${center.lat},${center.lon})`;
  const query = `[out:json][timeout:25];(
nwr["tourism"~"^(attraction|museum|zoo|theme_park|aquarium|viewpoint|gallery|picnic_site|camp_site|artwork)$"]["name"]${a};
nwr["leisure"~"^(park|garden|water_park|nature_reserve|resort|beach_resort|marina)$"]["name"]${a};
nwr["historic"~"^(monument|castle|temple|memorial|ruins|archaeological_site|fort|palace|manor|tomb|building|city_gate|lighthouse)$"]["name"]${a};
nwr["natural"~"^(beach|peak|volcano|waterfall|cave_entrance|hot_spring|spring|bay|cliff|rock|geyser)$"]["name"]${a};
nwr["waterway"="waterfall"]["name"]${a};
nwr["boundary"~"^(national_park|protected_area)$"]["name"]${a};
nwr["man_made"~"^(lighthouse|tower|pier)$"]["tourism"]["name"]${a};
nwr["shop"="mall"]["name"]${a};
nwr["amenity"~"^(marketplace|place_of_worship)$"]["tourism"]["name"]${a};
);out center ${radiusKm > 25 ? 500 : radiusKm > 10 ? 350 : 220};`;
  const url = (base: string) => `${base}?data=${encodeURIComponent(query)}`;
  const data = await Promise.any(OVERPASS.map((b) => getJson<{ elements?: El[] }>(url(b), { timeoutMs: 28000 })));
  const out: Place[] = [];
  for (const e of data.elements ?? []) {
    const t = e.tags ?? {};
    const lat = e.lat ?? e.center?.lat;
    const lon = e.lon ?? e.center?.lon;
    if (!t.name || lat == null || lon == null) continue;
    const key = (['tourism', 'natural', 'waterway', 'leisure', 'historic', 'boundary', 'man_made', 'shop', 'amenity'] as const).find((k) => t[k]);
    const value = key === 'waterway' ? 'waterfall' : key ? t[key] : undefined;
    const cat = key === 'waterway' || key === 'boundary' ? 'Alam' : categoryFromTags(key === 'man_made' ? 'historic' : key, value, t.name);
    out.push({
      xid: osmXid(e.type, e.id),
      name: t.name,
      category: cat,
      lat,
      lon,
      subtitle: t['addr:city'] ?? t['addr:suburb'] ?? t['addr:village'] ?? undefined,
      source: 'osm',
    });
  }
  return out.sort((x, y) => haversineKm(center, x) - haversineKm(center, y));
}

// ---------- Pencarian per kategori (Overpass) ----------
/** Filter OSM untuk tiap kategori di aplikasi. */
const CATEGORY_QUERY: Record<string, string[]> = {
  Pantai: ['["natural"="beach"]', '["leisure"="beach_resort"]'],
  Alam: [
    '["natural"~"^(peak|volcano|waterfall|cave_entrance|hot_spring|spring|bay|cliff|geyser)$"]',
    '["waterway"="waterfall"]',
    '["leisure"="nature_reserve"]',
    '["boundary"~"^(national_park|protected_area)$"]',
    '["tourism"="viewpoint"]',
  ],
  Budaya: [
    '["historic"~"^(monument|castle|temple|memorial|ruins|archaeological_site|fort|palace|manor|tomb|city_gate)$"]',
    '["tourism"~"^(museum|gallery|artwork)$"]',
    '["amenity"="marketplace"]',
    '["amenity"="place_of_worship"]["tourism"]',
  ],
  Museum: ['["tourism"~"^(museum|gallery)$"]'],
  Religi: ['["amenity"="place_of_worship"]'],
  Taman: ['["leisure"~"^(park|garden)$"]'],
  Hiburan: [
    '["tourism"~"^(theme_park|zoo|aquarium|attraction)$"]',
    '["leisure"~"^(water_park|park|garden)$"]',
    '["shop"="mall"]',
    '["amenity"~"^(cinema|theatre)$"]',
  ],
  Kuliner: ['["amenity"~"^(restaurant|cafe|food_court)$"]'],
};

/** Tempat bernama dengan kategori tertentu di sekitar titik. Dipakai saat pengguna memilih kategori di Beranda. */
export async function nearbyOsmCategory(center: Coord, category: string, radiusKm = 15): Promise<Place[]> {
  const filters = CATEGORY_QUERY[category];
  if (!filters) return [];
  const a = `(around:${Math.round(radiusKm * 1000)},${center.lat},${center.lon})`;
  const body = filters.map((f) => `nwr${f}["name"]${a};`).join('\n');
  const query = `[out:json][timeout:25];(\n${body}\n);out center 200;`;
  const url = (base: string) => `${base}?data=${encodeURIComponent(query)}`;
  const data = await Promise.any(OVERPASS.map((b) => getJson<{ elements?: El[] }>(url(b), { timeoutMs: 28000 })));
  const out: Place[] = [];
  for (const e of data.elements ?? []) {
    const t = e.tags ?? {};
    const lat = e.lat ?? e.center?.lat;
    const lon = e.lon ?? e.center?.lon;
    if (!t.name || lat == null || lon == null) continue;
    out.push({
      xid: osmXid(e.type, e.id),
      name: t.name,
      category,
      lat,
      lon,
      subtitle: t['addr:city'] ?? t['addr:suburb'] ?? t['addr:village'] ?? undefined,
      source: 'osm',
    });
  }
  return out.sort((x, y) => haversineKm(center, x) - haversineKm(center, y));
}

// ---------- Gabung dengan sumber lain tanpa dobel ----------
const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').trim();

/** Tambahkan tempat OSM ke daftar yang sudah ada; yang namanya mirip dan berdekatan dianggap dobel. */
export function mergeOsm(base: Place[], osm: Place[]): Place[] {
  const out = [...base];
  for (const p of osm) {
    const n = norm(p.name);
    const dup = out.some((q) => {
      const d = haversineKm(q, p);
      if (d < 0.05) return true;
      const m = norm(q.name);
      return d < 1.5 && (m === n || m.includes(n) || n.includes(m));
    });
    if (!dup) out.push(p);
  }
  return out;
}
