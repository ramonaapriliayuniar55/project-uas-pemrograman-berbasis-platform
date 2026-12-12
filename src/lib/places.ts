import { getUserPlace, listPlacePhotos, listUserPlaces, userPlaceToDetail, userPlaceToPlace } from './community';
import { featuredByXid, featuredNear, isFeaturedDuplicate, searchFeatured } from './featured';
import { cacheGet, cacheSet } from './offline';
import { fetchGallery, type GalleryPhoto } from './gallery';
import { haversineKm, type Coord } from './geo';
import type { Place, PlaceDetail } from './types';
import { mergeOsm, nearbyOsm, searchOsm } from './osm';
import { commonsThumbNear, fetchWikiDetail, fetchWikiThumb, nearbyWiki, searchWiki } from './wikipedia';

/** Dilempar saat internet bermasalah; `partial` berisi tempat yang tersedia tanpa internet (pilihan Pekalongan, dll.). */
export class OfflineError extends Error {
  partial: Place[];
  constructor(partial: Place[]) {
    super('Tidak dapat terhubung ke server. Periksa koneksi internetmu.');
    this.partial = partial;
  }
}

/** Beranda & Peta: destinasi pilihan Pekalongan + Wikipedia di sekitar titik + tempat tambahan dari pengguna. */
export async function loadNearby(center: Coord, radiusKm = 10): Promise<Place[]> {
  const [wiki, users, osm] = await Promise.allSettled([
    nearbyWiki(center, radiusKm),
    listUserPlaces({ near: center }).then((l) => l.map(userPlaceToPlace)),
    nearbyOsm(center, radiusKm),
  ]);
  const featured = featuredNear(center) as Place[];
  const osmOk = osm.status === 'fulfilled' && osm.value.length > 0;
  const userPlaces = users.status === 'fulfilled' ? users.value : [];
  const wikiPlaces = (wiki.status === 'fulfilled' ? wiki.value : []).filter((p) => !isFeaturedDuplicate(p.name));
  const osmPlaces = (osm.status === 'fulfilled' ? osm.value : []).filter((p) => !isFeaturedDuplicate(p.name));
  const all = mergeOsm([...userPlaces, ...featured, ...wikiPlaces], osmPlaces).sort((a, b) => haversineKm(center, a) - haversineKm(center, b));
  // Wikipedia dan OpenStreetMap sama-sama gagal = tidak ada internet.
  if (wiki.status === 'rejected' && !osmOk) throw new OfflineError(all);
  return all;
}

/** Cari: nama tempat di seluruh dunia (Wikipedia) + destinasi pilihan + tempat tambahan dari pengguna. */
export async function searchAll(query: string, near?: Coord): Promise<Place[]> {
  const [wiki, users, osm] = await Promise.allSettled([
    searchWiki(query),
    listUserPlaces({ query }).then((l) => l.map(userPlaceToPlace)),
    searchOsm(query, near),
  ]);
  const featured = searchFeatured(query) as Place[];
  if (wiki.status === 'rejected' && users.status === 'rejected' && osm.status === 'rejected' && featured.length === 0) throw wiki.reason;
  const wikiPlaces = (wiki.status === 'fulfilled' ? wiki.value : []).filter((p) => !isFeaturedDuplicate(p.name));
  const osmPlaces = (osm.status === 'fulfilled' ? osm.value : []).filter((p) => !isFeaturedDuplicate(p.name));
  return mergeOsm([...(users.status === 'fulfilled' ? users.value : []), ...featured, ...wikiPlaces], osmPlaces);
}

/** Detail tempat; disalin ke perangkat agar bisa dibuka lagi tanpa internet. */
export async function loadDetail(base: Place): Promise<PlaceDetail> {
  try {
    const d = await loadDetailOnline(base);
    void cacheSet(`detail_${base.xid}`, d);
    return d;
  } catch (e) {
    const c = await cacheGet<PlaceDetail>(`detail_${base.xid}`);
    if (c) return c.data;
    throw e;
  }
}

async function loadDetailOnline(base: Place): Promise<PlaceDetail> {
  if (base.xid.startsWith('user-')) {
    const u = await getUserPlace(base.xid);
    if (!u) throw new Error('Tempat ini sudah dihapus.');
    return userPlaceToDetail(u);
  }

  if (base.xid.startsWith('fx-')) {
    const f = featuredByXid(base.xid);
    const own: PlaceDetail = {
      ...base,
      ...(f ? { subtitle: f.subtitle } : {}),
      sections: f ? [{ text: f.about }] : undefined,
      sourceLabel: 'Ringkasan TemuWisata',
    };
    // Coba lengkapi dengan artikel Wikipedia yang cocok; bila gagal, pakai ringkasan di atas.
    try {
      const hits = await searchWiki(base.name);
      const first = hits.find((h) => f?.match.every((t) => h.name.toLowerCase().includes(t)));
      const d = first ? await fetchWikiDetail(first.xid) : null;
      if (d && d.sections.length > 0) {
        return {
          ...own,
          sections: d.sections,
          sourceUrl: d.url,
          sourceLabel: d.lang === 'id' ? 'Wikipedia (bahasa Indonesia)' : 'Wikipedia (bahasa Inggris)',
        };
      }
    } catch {
      /* tetap pakai ringkasan */
    }
    return own;
  }

  if (base.xid.startsWith('osm-')) return loadOsmDetail(base);

  const d = await fetchWikiDetail(base.xid);
  if (!d) return base;
  return {
    ...base,
    subtitle: d.subtitle ?? base.subtitle,
    imageUrl: base.imageUrl ?? d.imageUrl,
    sections: d.sections,
    sourceUrl: d.url,
    sourceLabel: d.lang === 'id' ? 'Wikipedia (bahasa Indonesia)' : 'Wikipedia (bahasa Inggris)',
  };
}

/** Tempat dari OpenStreetMap: lengkapi dengan artikel Wikipedia yang cocok (nama mirip dan berdekatan), bila ada. */
async function loadOsmDetail(base: Place): Promise<PlaceDetail> {
  const [, kind, id] = base.xid.split('-');
  const osmUrl = `https://www.openstreetmap.org/${kind === 'n' ? 'node' : kind === 'w' ? 'way' : 'relation'}/${id}`;
  const own: PlaceDetail = { ...base, address: base.subtitle, sourceUrl: osmUrl, sourceLabel: 'OpenStreetMap' };
  try {
    const n = base.name.toLowerCase();
    const hits = await searchWiki(base.name);
    const hit = hits.find((h) => haversineKm(h, base) < 5 && (h.name.toLowerCase().includes(n) || n.includes(h.name.toLowerCase())));
    const d = hit ? await fetchWikiDetail(hit.xid) : null;
    if (d && d.sections.length > 0) {
      return {
        ...own,
        imageUrl: base.imageUrl ?? d.imageUrl,
        subtitle: d.subtitle ?? base.subtitle,
        sections: d.sections,
        sourceUrl: d.url ?? osmUrl,
        sourceLabel: d.lang === 'id' ? 'Wikipedia (bahasa Indonesia)' : 'Wikipedia (bahasa Inggris)',
      };
    }
  } catch {
    /* cukup data OpenStreetMap */
  }
  return own;
}

export async function loadGallery(place: Place): Promise<GalleryPhoto[]> {
  const [owner, extra] = await Promise.allSettled([
    place.xid.startsWith('user-') ? getUserPlace(place.xid) : Promise.resolve(null),
    listPlacePhotos(place.xid),
  ]);
  const userPhotos = owner.status === 'fulfilled' ? (owner.value?.photos ?? []) : [];
  const reviewPhotos = extra.status === 'fulfilled' ? extra.value : [];
  return fetchGallery(place, userPhotos, reviewPhotos);
}

/** URL foto kecil untuk kartu/daftar bila belum diketahui. */
export async function loadThumb(xid: string, name?: string, at?: Coord): Promise<string | null> {
  if (xid.startsWith('osm-')) return at && name ? commonsThumbNear(at, name) : null;
  if (xid.startsWith('user-')) {
    try {
      return (await getUserPlace(xid))?.photos[0] ?? null;
    } catch {
      return null;
    }
  }
  if (xid.startsWith('fx-')) return null; // memakai foto di assets/places
  return fetchWikiThumb(xid, name);
}
