import { ADMIN_RE, categoryFromText, isEventPage } from './category';
import { API_UA } from './config';
import { haversineKm, type Coord } from './geo';
import { createLimiter, getJson, qs } from './http';
import type { Place, Section } from './types';

// Sumber data wisata: Wikipedia (bahasa Indonesia dan Inggris) lewat MediaWiki API.
// Gratis, tanpa API key, dan mencakup tempat di seluruh dunia.
type Lang = 'id' | 'en';
const LANGS: Lang[] = ['id', 'en'];
const endpoint = (lang: Lang) => `https://${lang}.wikipedia.org/w/api.php`;
const HEADERS = { 'Api-User-Agent': API_UA };

type RawPage = {
  pageid: number;
  title: string;
  index?: number;
  missing?: boolean;
  coordinates?: Array<{ lat: number; lon: number }>;
  thumbnail?: { source: string };
  original?: { source: string };
  extract?: string;
  description?: string;
  fullurl?: string;
  langlinks?: Array<{ lang: string; title?: string; '*'?: string }>;
};
type Resp = { query?: { pages?: RawPage[] } };

const LIST_PROPS = {
  action: 'query',
  format: 'json',
  formatversion: 2,
  origin: '*',
  prop: 'coordinates|pageimages|extracts|description',
  colimit: 'max',
  piprop: 'thumbnail',
  pithumbsize: 640,
  pilimit: 'max',
  exintro: 1,
  explaintext: 1,
  exchars: 240,
  exlimit: 'max',
  desclimit: 'max',
};

export const xidOf = (lang: Lang, pageid: number) => `wp-${lang}-${pageid}`;
export function parseXid(xid: string): { lang: Lang; pageid: number } | null {
  const m = /^wp-(id|en)-(\d+)$/.exec(xid);
  return m ? { lang: m[1] as Lang, pageid: Number(m[2]) } : null;
}

function toPlace(raw: RawPage, lang: Lang, strict: boolean): Place | null {
  const c = raw.coordinates?.[0];
  if (!c || raw.missing) return null;
  const desc = raw.description ?? '';
  const first = (raw.extract ?? '').slice(0, 160);
  // Buang artikel peristiwa (perang, pengepungan, bencana, dst): bukan tempat wisata.
  if (isEventPage(raw.title, desc, first)) return null;
  const strong = categoryFromText(`${raw.title} ${desc}`);
  const category = strong ?? categoryFromText(first);
  if (strict) {
    // Untuk daftar di Beranda, buang halaman yang bukan tempat wisata (desa, sekolah, stasiun, dst).
    if (!category) return null;
    if (!strong && ADMIN_RE.test(`${desc} ${first}`.toLowerCase())) return null;
  }
  return {
    xid: xidOf(lang, raw.pageid),
    name: raw.title,
    category: category ?? 'Wisata',
    lat: c.lat,
    lon: c.lon,
    subtitle: desc || undefined,
    imageUrl: raw.thumbnail?.source,
    source: 'wiki',
  };
}

/** Gabungkan daftar dari dua bahasa: tempat yang sama (jarak < 100 m) hanya muncul sekali, versi Indonesia didahulukan. */
function mergePlaces(lists: Place[][]): Place[] {
  const out: Place[] = [];
  for (const p of lists.flat()) {
    const dup = out.find((q) => q.xid === p.xid || haversineKm(q, p) < 0.1);
    if (!dup) out.push(p);
    else if (!dup.imageUrl && p.imageUrl) dup.imageUrl = p.imageUrl;
  }
  return out;
}

async function pagesOf(lang: Lang, params: Record<string, string | number>): Promise<RawPage[]> {
  const data = await getJson<Resp>(`${endpoint(lang)}?${qs({ ...LIST_PROPS, ...params })}`, { headers: HEADERS });
  return data.query?.pages ?? [];
}

// Radius pencarian koordinat Wikipedia maksimal 10 km. Agar cakupan lebih luas,
// dicari di titik pusat dan empat titik di sekelilingnya (sekitar 11 km).
const GRID: Array<[number, number]> = [
  [0, 0],
  [0.1, 0.1],
  [0.1, -0.1],
  [-0.1, 0.1],
  [-0.1, -0.1],
];

/** Titik pencarian untuk radius tertentu: 5 titik (≤10 km), 9 titik (≤25 km), 25 titik (lebih jauh). */
function gridFor(radiusKm: number): Array<[number, number]> {
  if (radiusKm <= 10) return GRID;
  const n = radiusKm <= 25 ? 1 : 2;
  const step = 0.17;
  const out: Array<[number, number]> = [];
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) out.push([i * step, j * step]);
  return out;
}
const wikiLimited = createLimiter(6);

export async function nearbyWiki(center: Coord, radiusKm = 10): Promise<Place[]> {
  const jobs: Array<Promise<Place[]>> = [];
  for (const lang of LANGS) {
    for (const [dLat, dLon] of gridFor(radiusKm)) {
      jobs.push(
        wikiLimited(() => pagesOf(lang, {
          generator: 'geosearch',
          ggscoord: `${center.lat + dLat}|${center.lon + dLon}`,
          ggsradius: 10000,
          ggslimit: 30,
          ggsnamespace: 0,
        })).then((pages) => pages.map((p) => toPlace(p, lang, true)).filter((p): p is Place => p !== null)),
      );
    }
  }
  const settled = await Promise.allSettled(jobs);
  const ok = settled.filter((s): s is PromiseFulfilledResult<Place[]> => s.status === 'fulfilled');
  if (ok.length === 0) {
    const reason = (settled[0] as PromiseRejectedResult).reason;
    throw reason instanceof Error ? reason : new Error('Tidak dapat memuat data wisata.');
  }
  // Bahasa Indonesia dulu (urutan jobs), lalu Inggris.
  return mergePlaces(ok.map((s) => s.value)).sort((a, b) => haversineKm(center, a) - haversineKm(center, b));
}

export async function searchWiki(query: string): Promise<Place[]> {
  const results = await Promise.allSettled(
    LANGS.map(async (lang) => {
      const pages = await pagesOf(lang, { generator: 'search', gsrsearch: query, gsrlimit: 15, gsrnamespace: 0 });
      return pages
        .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
        .map((p) => toPlace(p, lang, false))
        .filter((p): p is Place => p !== null);
    }),
  );
  const ok = results.filter((r): r is PromiseFulfilledResult<Place[]> => r.status === 'fulfilled');
  if (ok.length === 0) {
    const reason = (results[0] as PromiseRejectedResult).reason;
    throw reason instanceof Error ? reason : new Error('Pencarian gagal. Coba lagi.');
  }
  return mergePlaces(ok.map((r) => r.value));
}

// --- Foto kecil untuk daftar (dibatasi 3 permintaan bersamaan) -------------------------------
const limited = createLimiter(3);
const thumbCache = new Map<string, string | null>();

export async function fetchWikiThumb(xid: string, title?: string): Promise<string | null> {
  const id = parseXid(xid);
  if (!id) return null;
  if (thumbCache.has(xid)) return thumbCache.get(xid) ?? null;
  try {
    const pages = await limited(() =>
      getJson<Resp>(
        `${endpoint(id.lang)}?${qs({
          action: 'query',
          format: 'json',
          formatversion: 2,
          origin: '*',
          prop: 'pageimages',
          piprop: 'thumbnail',
          pithumbsize: 640,
          pageids: id.pageid,
        })}`,
        { headers: HEADERS },
      ),
    );
    let url = pages.query?.pages?.[0]?.thumbnail?.source ?? null;
    // Artikel tanpa foto utama: cari foto di Wikimedia Commons berdasarkan judulnya.
    if (!url && title) url = await limited(() => commonsThumbByTitle(title));
    thumbCache.set(xid, url);
    return url;
  } catch {
    return null;
  }
}

type CommonsResp = {
  query?: { pages?: Array<{ title: string; imageinfo?: Array<{ thumburl?: string; url?: string; mime?: string; width?: number }> }> };
};

/** Foto pertama yang cocok dengan judul tempat di Wikimedia Commons (untuk artikel tanpa foto utama). */
export async function commonsThumbByTitle(title: string): Promise<string | null> {
  try {
    const data = await getJson<CommonsResp>(
      `https://commons.wikimedia.org/w/api.php?${qs({
        action: 'query',
        format: 'json',
        formatversion: 2,
        origin: '*',
        generator: 'search',
        gsrsearch: `${title} filetype:bitmap`,
        gsrnamespace: 6,
        gsrlimit: 6,
        prop: 'imageinfo',
        iiprop: 'url|mime|size',
        iiurlwidth: 640,
      })}`,
      { headers: HEADERS },
    );
    for (const p of data.query?.pages ?? []) {
      const info = p.imageinfo?.[0];
      if (info?.mime === 'image/jpeg' && (info.width ?? 0) >= 500 && !/(logo|flag|map|peta|icon)/i.test(p.title)) {
        return info.thumburl ?? info.url ?? null;
      }
    }
  } catch {
    /* tanpa foto */
  }
  return null;
}

/** Foto Commons di sekitar koordinat (untuk tempat dari OpenStreetMap yang tidak punya artikel Wikipedia). */
export async function commonsThumbNear(c: Coord, name: string): Promise<string | null> {
  const ok = (p: NonNullable<NonNullable<CommonsResp['query']>['pages']>[number]) => {
    const info = p.imageinfo?.[0];
    return info?.mime === 'image/jpeg' && (info.width ?? 0) >= 500 && !/(logo|flag|map|peta|icon|sign)/i.test(p.title);
  };
  try {
    const data = await getJson<CommonsResp>(
      `https://commons.wikimedia.org/w/api.php?${qs({
        action: 'query',
        format: 'json',
        formatversion: 2,
        origin: '*',
        generator: 'geosearch',
        ggscoord: `${c.lat}|${c.lon}`,
        ggsradius: 250,
        ggslimit: 10,
        ggsnamespace: 6,
        prop: 'imageinfo',
        iiprop: 'url|mime|size',
        iiurlwidth: 640,
      })}`,
      { headers: HEADERS },
    );
    const hit = (data.query?.pages ?? []).find(ok);
    if (hit) return hit.imageinfo?.[0]?.thumburl ?? hit.imageinfo?.[0]?.url ?? null;
  } catch {
    /* lanjut ke pencarian nama */
  }
  return commonsThumbByTitle(name);
}

// --- Deskripsi lengkap ---------------------------------------------------------------------
const NOISE =
  /^(referensi|pranala luar|catatan kaki|lihat pula|bacaan lanjutan|pustaka|daftar pustaka|rujukan|catatan|galeri|sumber|bibliografi|references|external links|see also|notes|further reading|bibliography|footnotes|gallery|sources|citations)$/i;

/** Memecah teks artikel Wikipedia (format "== Judul ==") menjadi bagian-bagian, dibatasi panjangnya. */
export function parseSections(raw: string, maxChars = 4500): Section[] {
  const parts = raw.split(/^={2,}\s*(.+?)\s*={2,}\s*$/m);
  const pairs: Array<{ title?: string; text: string }> = [{ text: parts[0] ?? '' }];
  for (let i = 1; i < parts.length; i += 2) pairs.push({ title: parts[i], text: parts[i + 1] ?? '' });

  const out: Section[] = [];
  let used = 0;
  for (const p of pairs) {
    if (p.title && NOISE.test(p.title.trim())) continue;
    const text = p.text.replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
    if (!text) continue;
    const room = maxChars - used;
    if (room < 200) break;
    if (text.length <= room) {
      out.push({ title: p.title?.trim(), text });
      used += text.length;
    } else {
      const cut = text.slice(0, room);
      const end = Math.max(cut.lastIndexOf('\n\n'), cut.lastIndexOf('. '));
      out.push({ title: p.title?.trim(), text: (end > 120 ? cut.slice(0, end + 1) : cut).trim() });
      break;
    }
  }
  return out;
}

export type WikiDetail = {
  sections: Section[];
  url?: string;
  imageUrl?: string;
  subtitle?: string;
  lang: Lang;
};

async function articleOf(lang: Lang, key: { pageids: number } | { titles: string }, withLinks: boolean): Promise<RawPage | null> {
  const data = await getJson<Resp>(
    `${endpoint(lang)}?${qs({
      action: 'query',
      format: 'json',
      formatversion: 2,
      origin: '*',
      prop: withLinks ? 'extracts|pageimages|info|description|langlinks' : 'extracts|pageimages|info|description',
      explaintext: 1,
      exsectionformat: 'wiki',
      piprop: 'thumbnail',
      pithumbsize: 1000,
      inprop: 'url',
      ...(withLinks ? { lllang: 'en', lllimit: 1 } : {}),
      ...key,
    })}`,
    { headers: HEADERS },
  );
  const page = data.query?.pages?.[0];
  return page && !page.missing ? page : null;
}

export async function fetchWikiDetail(xid: string): Promise<WikiDetail | null> {
  const id = parseXid(xid);
  if (!id) return null;
  const page = await articleOf(id.lang, { pageids: id.pageid }, id.lang === 'id');
  if (!page) return null;

  let sections = parseSections(page.extract ?? '');
  let url = page.fullurl;
  let lang: Lang = id.lang;

  // Artikel bahasa Indonesia sering pendek. Bila ada padanan bahasa Inggris yang lebih lengkap, dipakai sebagai gantinya.
  const total = sections.reduce((n, s) => n + s.text.length, 0);
  const enTitle = page.langlinks?.find((l) => l.lang === 'en')?.title ?? page.langlinks?.find((l) => l.lang === 'en')?.['*'];
  if (id.lang === 'id' && total < 600 && enTitle) {
    try {
      const en = await articleOf('en', { titles: enTitle }, false);
      const enSections = en ? parseSections(en.extract ?? '') : [];
      const enTotal = enSections.reduce((n, s) => n + s.text.length, 0);
      if (enTotal > total * 1.5) {
        sections = enSections;
        url = en?.fullurl ?? url;
        lang = 'en';
      }
    } catch {
      /* tetap pakai versi Indonesia */
    }
  }
  return { sections, url, imageUrl: page.thumbnail?.source, subtitle: page.description, lang };
}
