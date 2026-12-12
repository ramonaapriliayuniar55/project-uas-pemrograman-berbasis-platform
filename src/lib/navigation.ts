import { router } from 'expo-router';
import type { Place } from './types';

/** Buka layar Detail Wisata dengan membawa data dasar tempat agar langsung tampil. */
export function openPlace(place: Place) {
  router.push({
    pathname: '/place/[xid]',
    params: {
      xid: place.xid,
      name: place.name,
      kategori: place.category,
      lat: String(place.lat),
      lon: String(place.lon),
    },
  });
}

/** Kembali ke layar sebelumnya; kalau halaman dibuka langsung (tanpa riwayat), pindah ke layar cadangan. */
export function goBack(fallback: '/' | '/trips' = '/') {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}
