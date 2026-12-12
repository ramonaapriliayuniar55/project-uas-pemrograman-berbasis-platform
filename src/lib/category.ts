import type { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { getScheme } from './theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

/** Kategori yang bisa dipilih pengguna (filter dan formulir tambah wisata). */
export const CATEGORIES = ['Alam', 'Pantai', 'Budaya', 'Museum', 'Religi', 'Taman', 'Hiburan', 'Kuliner'] as const;

// Urutan penting: yang lebih spesifik dicek lebih dulu ("kebun binatang" sebelum "kebun").
const RULES: Array<[string, RegExp]> = [
  ['Hiburan', /\b(pusat perbelanjaan|shopping mall|shopping center|shopping centre|mal|mall)\b/],
  ['Hiburan', /\b(kebun binatang|zoo|akuarium|aquarium|theme park|taman hiburan|waterpark|water park|taman bermain|amusement|safari)\b/],
  ['Museum', /\b(museum|galeri|gallery)\b/],
  ['Pantai', /\b(pantai|beach|teluk|bay|coast|pesisir)\b/],
  [
    'Alam',
    /\b(air terjun|waterfall|curug|gunung|mount|mountain|volcano|gunung berapi|bukit|hill|danau|lake|hutan|forest|goa|gua|cave|pulau|island|sungai|river|ngarai|canyon|savana|savanna|taman nasional|national park|cagar alam|nature reserve|kawah|crater|sumber air panas|hot spring|waduk|reservoir|telaga|situ|lembah|valley|glacier|geopark)\b/,
  ],
  ['Religi', /\b(masjid|mosque|gereja|church|katedral|cathedral|pura|vihara|klenteng|shrine|makam|basilica|mausoleum|pesantren)\b/],
  ['Taman', /\b(taman|park|garden|kebun|alun-alun|square|plaza)\b/],
  [
    'Budaya',
    /\b(candi|temple|keraton|istana|palace|benteng|fort|fortress|castle|monumen|monument|situs|heritage|kampung|old town|kota tua|bersejarah|historic|archaeological|arkeologi|pasar|market|jembatan|bridge|menara|tower|mercusuar|lighthouse|tugu|batik|pagoda|ancient)\b/,
  ],
  ['Kuliner', /\b(kuliner|restoran|restaurant|cafe|kafe|warung|food)\b/],
];

/** Menebak kategori dari teks (judul + deskripsi singkat). null bila tidak terlihat seperti tempat wisata. */
export function categoryFromText(text: string): string | null {
  const t = text.toLowerCase();
  for (const [name, re] of RULES) if (re.test(t)) return name;
  return null;
}

/** Kata yang menandakan halaman bukan tempat wisata (wilayah administratif, sekolah, dll). */
export const ADMIN_RE =
  /\b(desa|kelurahan|kecamatan|kabupaten|village|district|municipality|commune|sekolah|school|universitas|university|stasiun|station|airport|bandara|rumah sakit|hospital|dusun)\b/;

const ICONS: Record<string, IconName> = {
  Pantai: 'water-outline',
  Museum: 'business-outline',
  Alam: 'leaf-outline',
  Taman: 'flower-outline',
  Religi: 'moon-outline',
  Budaya: 'library-outline',
  Hiburan: 'happy-outline',
  Kuliner: 'restaurant-outline',
};

export function iconForCategory(category: string): IconName {
  return ICONS[category] ?? 'location-outline';
}

const TINTS: Record<string, string> = {
  Pantai: '#E0F2FE',
  Museum: '#EDE9FE',
  Alam: '#DCFCE7',
  Taman: '#FCE7F3',
  Religi: '#FEF3C7',
  Budaya: '#FFEDD5',
  Hiburan: '#FEE2E2',
  Kuliner: '#FEF9C3',
};

/** Warna latar lembut untuk kotak foto yang belum/tidak punya foto. */
const TINTS_DARK: Record<string, string> = {
  Pantai: '#0C2A3D',
  Museum: '#241F3D',
  Alam: '#10301D',
  Taman: '#35142A',
  Religi: '#33280C',
  Budaya: '#35210F',
  Hiburan: '#36151A',
  Kuliner: '#33300D',
};

export function tintForCategory(category: string): string {
  if (getScheme() === 'dark') return TINTS_DARK[category] ?? '#1E293B';
  return TINTS[category] ?? '#F1F5F9';
}
