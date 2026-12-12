import { useEffect, useState } from 'react';
import { cacheGet, cacheSet } from './offline';
import { API_UA } from './config';
import { getJson, qs } from './http';
import type { Area } from './types';

// Foto destinasi dunia diambil langsung dari Wikipedia (gratis, tanpa kunci), jadi tidak ada file foto yang perlu disimpan.

/** Destinasi dunia yang bisa dipilih dari Beranda. `wiki` = artikel Wikipedia berbahasa Inggris tentang landmark ikonik kota itu, supaya fotonya foto asli (bukan peta). */
export type Destination = Area & { wiki: string };

export const WORLD_DESTINATIONS: Destination[] = [
  { name: 'Bali', label: 'Bali, Indonesia', lat: -8.4095, lon: 115.1889, wiki: 'Tanah Lot' },
  { name: 'Tokyo', label: 'Tokyo, Jepang', lat: 35.6762, lon: 139.6503, wiki: 'Shibuya Crossing' },
  { name: 'Paris', label: 'Paris, Prancis', lat: 48.8566, lon: 2.3522, wiki: 'Eiffel Tower' },
  { name: 'Roma', label: 'Roma, Italia', lat: 41.9028, lon: 12.4964, wiki: 'Colosseum' },
  { name: 'London', label: 'London, Inggris', lat: 51.5072, lon: -0.1276, wiki: 'Tower Bridge' },
  { name: 'New York', label: 'New York, Amerika Serikat', lat: 40.7128, lon: -74.006, wiki: 'Statue of Liberty' },
  { name: 'Istanbul', label: 'Istanbul, Turki', lat: 41.0082, lon: 28.9784, wiki: 'Hagia Sophia' },
  { name: 'Seoul', label: 'Seoul, Korea Selatan', lat: 37.5665, lon: 126.978, wiki: 'Gyeongbokgung' },
  { name: 'Dubai', label: 'Dubai, Uni Emirat Arab', lat: 25.2048, lon: 55.2708, wiki: 'Burj Khalifa' },
  { name: 'Kyoto', label: 'Kyoto, Jepang', lat: 35.0116, lon: 135.7681, wiki: 'Fushimi Inari-taisha' },
  { name: 'Singapura', label: 'Singapura', lat: 1.3521, lon: 103.8198, wiki: 'Marina Bay Sands' },
  { name: 'Yogyakarta', label: 'Yogyakarta, Indonesia', lat: -7.7956, lon: 110.3695, wiki: 'Prambanan' },
];

/** Landmark terkenal untuk foto latar halaman masuk. */
export const LANDMARKS = ['Borobudur', 'Eiffel Tower', 'Taj Mahal', 'Machu Picchu', 'Mount Fuji', 'Colosseum', 'Santorini', 'Statue of Liberty'];

type Raw = { query?: { pages?: Array<{ title: string; thumbnail?: { source: string } }>; redirects?: Array<{ from: string; to: string }>; normalized?: Array<{ from: string; to: string }> } };

/** Mengambil foto utama beberapa artikel Wikipedia sekaligus. Hasil: judul asli -> URL foto. */
export async function fetchPageImages(titles: string[], size = 900): Promise<Record<string, string>> {
  const url =
    'https://en.wikipedia.org/w/api.php?' +
    qs({
      action: 'query',
      format: 'json',
      formatversion: 2,
      origin: '*',
      prop: 'pageimages',
      piprop: 'thumbnail',
      pithumbsize: size,
      redirects: 1,
      titles: titles.join('|'),
    });
  const data = await getJson<Raw>(url, { headers: { 'Api-User-Agent': API_UA } });
  const q = data.query;
  const byTitle: Record<string, string> = {};
  for (const p of q?.pages ?? []) if (p.thumbnail?.source) byTitle[p.title] = p.thumbnail.source;
  const out: Record<string, string> = {};
  for (const t of titles) {
    const n = q?.normalized?.find((x) => x.from === t)?.to ?? t;
    const r = q?.redirects?.find((x) => x.from === n)?.to ?? n;
    if (byTitle[r]) out[t] = byTitle[r];
  }
  return out;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Foto untuk daftar judul. Foto yang pernah dimuat disimpan di perangkat (langsung tampil), lalu diperbarui dari internet dengan satu kali coba ulang. */
export function usePageImages(titles: string[], size = 900): Record<string, string> {
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const key = titles.join('|');
  useEffect(() => {
    let alive = true;
    const cacheKey = `photos_${size}_${key}`;
    void cacheGet<Record<string, string>>(cacheKey).then((c) => {
      if (alive && c) setPhotos((cur) => (Object.keys(cur).length ? cur : c.data));
    });
    (async () => {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const r = await fetchPageImages(titles, size);
          if (Object.keys(r).length > 0) {
            if (alive) setPhotos(r);
            void cacheSet(cacheKey, r);
            return;
          }
        } catch {
          /* coba lagi */
        }
        await sleep(1200 * (attempt + 1));
        if (!alive) return;
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, size]);
  return photos;
}
