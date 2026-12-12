import type { ImageSourcePropType } from 'react-native';
import { API_UA } from './config';
import { getJson, qs } from './http';
import { localPhotoFor } from './localPhotos';
import type { Place } from './types';
import { parseXid } from './wikipedia';

export type GalleryPhoto = {
  source: ImageSourcePropType;
  /** Keterangan singkat dan sumber foto, ditampilkan di tampilan layar penuh. */
  caption?: string;
};

type Info = {
  url?: string;
  thumburl?: string;
  mime?: string;
  width?: number;
  extmetadata?: {
    Artist?: { value?: string };
    LicenseShortName?: { value?: string };
    ImageDescription?: { value?: string };
  };
};
type Page = { title: string; imageinfo?: Info[] };
type Resp = { query?: { pages?: Page[] } };

const HEADERS = { 'Api-User-Agent': API_UA };
const SKIP_TITLE =
  /(logo|icon|flag|bendera|map|peta|locator|symbol|coat of arms|lambang|commons-|wiki|stub|pictogram|blank|disambig|edit-|ambox|portal|question|ikon)/i;
const OK_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);

const strip = (html?: string) =>
  (html ?? '')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

const IMAGE_PARAMS = {
  action: 'query',
  format: 'json',
  formatversion: 2,
  origin: '*',
  prop: 'imageinfo',
  iiprop: 'url|mime|size|extmetadata',
  iiurlwidth: 900,
  iiextmetadatafilter: 'Artist|LicenseShortName|ImageDescription',
};

function toPhotos(pages: Page[]): Array<{ url: string; caption: string }> {
  const out: Array<{ url: string; caption: string }> = [];
  for (const p of pages) {
    const info = p.imageinfo?.[0];
    const url = info?.thumburl ?? info?.url;
    if (!url || !info?.mime || !OK_MIME.has(info.mime)) continue;
    if ((info.width ?? 0) < 500 || SKIP_TITLE.test(p.title)) continue;
    const meta = info.extmetadata;
    const parts = [strip(meta?.ImageDescription?.value).slice(0, 140), [strip(meta?.Artist?.value), meta?.LicenseShortName?.value].filter(Boolean).join(' · ')];
    out.push({ url, caption: `${parts.filter(Boolean).join('\n')}\nSumber: Wikimedia Commons`.trim() });
  }
  return out;
}

/** Judul file Commons harus memuat kata utama nama tempat, supaya foto yang tampil benar-benar tempat itu. */
function nameMatches(placeName: string, fileTitle: string): boolean {
  const words = placeName
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4 && !['pantai', 'museum', 'kampung', 'taman', 'curug', 'candi', 'hutan', 'beach', 'park'].includes(w));
  if (words.length === 0) return true;
  const t = fileTitle.toLowerCase();
  return words.some((w) => t.includes(w));
}

async function safe<T>(job: Promise<T>, fallback: T): Promise<T> {
  try {
    return await job;
  } catch {
    return fallback;
  }
}

/**
 * Kumpulan foto sebuah tempat, urutannya:
 * 1) foto milikmu di assets/places, 2) foto yang dilampirkan pengguna, 3) foto dari artikel Wikipedia,
 * 4) foto Wikimedia Commons yang diambil di sekitar koordinat tempat itu.
 */
export async function fetchGallery(place: Place, userPhotos: string[] = [], reviewPhotos: string[] = []): Promise<GalleryPhoto[]> {
  const result: GalleryPhoto[] = [];
  const seen = new Set<string>();
  const push = (url: string, caption?: string) => {
    if (seen.has(url)) return;
    seen.add(url);
    result.push({ source: { uri: url }, caption });
  };

  const local = localPhotoFor(place);
  if (local) result.push({ source: local, caption: 'Foto koleksi aplikasi' });
  userPhotos.forEach((u) => push(u, 'Foto dari pengguna TemuWisata'));
  reviewPhotos.forEach((u) => push(u, 'Foto dari ulasan pengguna'));

  const id = parseXid(place.xid);
  const jobs: Array<Promise<Array<{ url: string; caption: string }>>> = [];
  if (id) {
    jobs.push(
      safe(
        getJson<Resp>(
          `https://${id.lang}.wikipedia.org/w/api.php?${qs({ ...IMAGE_PARAMS, generator: 'images', titles: place.name, gimlimit: 40 })}`,
          { headers: HEADERS },
        ).then((r) => toPhotos(r.query?.pages ?? [])),
        [],
      ),
    );
  }
  // Pencarian berdasarkan nama tempat di Commons (mengisi galeri untuk tempat yang artikelnya minim foto).
  if (place.source !== 'user') {
    jobs.push(
      safe(
        getJson<Resp>(
          `https://commons.wikimedia.org/w/api.php?${qs({
            ...IMAGE_PARAMS,
            generator: 'search',
            gsrsearch: `${place.name} filetype:bitmap`,
            gsrnamespace: 6,
            gsrlimit: 20,
          })}`,
          { headers: HEADERS },
        ).then((r) => toPhotos((r.query?.pages ?? []).filter((p) => nameMatches(place.name, p.title)))),
        [],
      ),
    );
  }
  // Koordinat tempat pilihan hanya perkiraan, jadi foto "di sekitar koordinat" tidak dipakai untuknya.
  if (place.source !== 'featured' && Number.isFinite(place.lat) && Number.isFinite(place.lon)) {
    jobs.push(
      safe(
        getJson<Resp>(
          `https://commons.wikimedia.org/w/api.php?${qs({
            ...IMAGE_PARAMS,
            generator: 'geosearch',
            ggscoord: `${place.lat}|${place.lon}`,
            ggsradius: 600,
            ggslimit: 30,
            ggsnamespace: 6,
          })}`,
          { headers: HEADERS },
        ).then((r) => toPhotos(r.query?.pages ?? [])),
        [],
      ),
    );
  }
  for (const list of await Promise.all(jobs)) list.forEach((p) => push(p.url, p.caption));

  if (result.length === 0 && place.imageUrl) push(place.imageUrl);
  return result.slice(0, 24);
}
