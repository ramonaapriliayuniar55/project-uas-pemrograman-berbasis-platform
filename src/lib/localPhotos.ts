import type { ImageSourcePropType } from 'react-native';
import { DEFAULT_AREA } from './config';
import { haversineKm } from './geo';
import type { Place } from './types';

// FOTO LOKAL: semua gambar di folder assets/places/ dimuat otomatis, tanpa perlu mengedit kode.
//
// Aturan nama file (huruf kecil, ekstensi .jpg/.jpeg/.png/.webp):
//   - museum-batik.jpg, kauman.jpg, slamaran.jpg, pasir-kencana.jpg, wonokerto.jpg,
//     curug-bidadari.jpg, petungkriyono.jpg  -> dipakai bila nama tempat memuat kata-kata itu
//     DAN tempatnya berada di sekitar Pekalongan (dalam 45 km).
//   - Nama file yang sama persis dengan xid tempat (misalnya wp-id-12345.jpg) selalu cocok.
//
// Foto lokal selalu tampil lebih dulu, sebelum foto dari Wikimedia Commons.
// Setelah menambah atau mengganti foto, jalankan ulang: npx expo start -c
const context = require.context('../../assets/places', false, /\.(jpe?g|png|webp)$/);

const byName: Record<string, ImageSourcePropType> = {};
for (const key of context.keys()) {
  const name = key.replace(/^\.\//, '').replace(/\.[^.]+$/, '').toLowerCase();
  byName[name] = context(key) as ImageSourcePropType;
}

export function localPhotoFor(place: Pick<Place, 'xid' | 'name' | 'lat' | 'lon'>): ImageSourcePropType | undefined {
  const exact = byName[place.xid.toLowerCase()];
  if (exact) return exact;

  const near =
    Number.isFinite(place.lat) && Number.isFinite(place.lon) && haversineKm(DEFAULT_AREA, place) < 45;
  if (!near) return undefined;
  const text = place.name.toLowerCase().replace(/[-_]/g, ' ');
  for (const [file, photo] of Object.entries(byName)) {
    if (file.split('-').every((token) => text.includes(token))) return photo;
  }
  return undefined;
}
