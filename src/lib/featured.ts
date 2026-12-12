import { haversineKm, type Coord } from './geo';
import type { Place } from './types';

// DESTINASI PILIHAN PEKALONGAN
// Tujuh tempat ini selalu tersedia (dengan foto dari folder assets/places), supaya Pekalongan
// tetap tampil lengkap walaupun artikel Wikipedia-nya tidak ada atau tidak punya foto.
// Koordinat adalah PERKIRAAN; ubah di sini bila kamu punya angka yang lebih tepat.
// "match" = kata-kata yang harus ada di nama tempat dari Wikipedia agar dianggap tempat yang sama.
export type Featured = Place & { about: string; match: string[] };

export const FEATURED: Featured[] = [
  {
    xid: 'fx-museum-batik',
    name: 'Museum Batik Pekalongan',
    category: 'Museum',
    lat: -6.8857,
    lon: 109.6766,
    subtitle: 'Koleksi batik dari berbagai daerah',
    about:
      'Museum yang menyimpan koleksi kain batik dari berbagai daerah di Indonesia dan menjadi tempat belajar tentang sejarah serta proses membatik. Cocok untuk memulai perjalanan mengenal Pekalongan sebagai Kota Batik.',
    match: ['museum', 'batik'],
  },
  {
    xid: 'fx-kauman',
    name: 'Kampung Batik Kauman',
    category: 'Budaya',
    lat: -6.8878,
    lon: 109.674,
    subtitle: 'Kampung pengrajin batik',
    about:
      'Kampung pengrajin batik di Kota Pekalongan tempat pengunjung bisa melihat proses membatik dan membeli batik langsung dari pembuatnya.',
    match: ['kauman'],
  },
  {
    xid: 'fx-slamaran',
    name: 'Pantai Slamaran',
    category: 'Pantai',
    lat: -6.8646,
    lon: 109.6683,
    subtitle: 'Pantai senja di pesisir utara',
    about:
      'Pantai di pesisir utara Kota Pekalongan dengan tanggul batu, jalan setapak di tepi laut, dan deretan warung. Banyak dikunjungi sore hari untuk menikmati matahari terbenam.',
    match: ['slamaran'],
  },
  {
    xid: 'fx-pasir-kencana',
    name: 'Pantai Pasir Kencana',
    category: 'Pantai',
    lat: -6.8613,
    lon: 109.6504,
    subtitle: 'Kawasan pantai yang tertata',
    about:
      'Kawasan pantai di Kota Pekalongan yang sudah ditata dengan area taman, jalur pejalan kaki, dan bangunan lengkung khas di tepi laut.',
    match: ['pasir', 'kencana'],
  },
  {
    xid: 'fx-wonokerto',
    name: 'Pantai Wonokerto',
    category: 'Pantai',
    lat: -6.8672,
    lon: 109.6128,
    subtitle: 'Pantai dengan hutan cemara',
    about:
      'Pantai di Kabupaten Pekalongan dengan deretan pohon cemara di tepinya, dikelola sebagai kawasan wisata bahari.',
    match: ['pantai', 'wonokerto'],
  },
  {
    xid: 'fx-curug-bidadari',
    name: 'Curug Bidadari',
    category: 'Alam',
    lat: -7.12,
    lon: 109.58,
    subtitle: 'Air terjun di hutan Petungkriyono',
    about:
      'Air terjun di tengah hutan Petungkriyono, Kabupaten Pekalongan, dengan kolam alami di bawahnya yang jernih dan sejuk.',
    match: ['curug', 'bidadari'],
  },
  {
    xid: 'fx-petungkriyono',
    name: 'Hutan Petungkriyono',
    category: 'Alam',
    lat: -7.13,
    lon: 109.58,
    subtitle: 'Hutan pinus dan hutan hujan',
    about:
      'Hutan pinus dan hutan hujan di dataran tinggi Kabupaten Pekalongan yang sejuk, cocok untuk berjalan kaki dan menikmati alam.',
    match: ['petungkriyono'],
  },
].map((f) => ({ ...f, source: 'featured' as const }));

/** Tempat pilihan yang berada dalam 45 km dari titik pusat. */
export function featuredNear(center: Coord): Featured[] {
  return FEATURED.filter((f) => haversineKm(center, f) < 45);
}

/** Apakah sebuah nama (misalnya dari Wikipedia) adalah salah satu tempat pilihan? */
export function isFeaturedDuplicate(name: string): boolean {
  const n = name.toLowerCase();
  return FEATURED.some((f) => f.match.every((t) => n.includes(t)));
}

export function featuredByXid(xid: string): Featured | undefined {
  return FEATURED.find((f) => f.xid === xid);
}

export function searchFeatured(query: string): Featured[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  return FEATURED.filter((f) => f.name.toLowerCase().includes(q) || f.match.some((m) => q.includes(m)));
}
