export type Place = {
  xid: string; // wp-id-123 / wp-en-123 (Wikipedia), user-<id> (pengguna), fx-<nama> (pilihan Pekalongan), osm-<n|w|r>-<id> (OpenStreetMap)
  name: string;
  category: string;
  lat: number;
  lon: number;
  subtitle?: string;
  imageUrl?: string;
  source?: 'wiki' | 'user' | 'featured' | 'osm';
};

export type Section = { title?: string; text: string };

export type PlaceDetail = Place & {
  sections?: Section[];
  sourceUrl?: string;
  sourceLabel?: string;
  address?: string;
  ownerId?: string;
  ownerName?: string;
  /** Fasilitas yang dicatat pemilik (hanya tempat dari pengguna). */
  facilities?: string[];
  /** Jam buka dan harga tiket (hanya tempat dari pengguna). */
  info?: string;
};

// Sesuai tabel `favorites` di Supabase.
export type Favorite = {
  id: number | string;
  xid: string;
  nama_tempat: string;
  kategori: string | null;
  latitude: number | null;
  longitude: number | null;
};

export type Area = { name: string; label: string; lat: number; lon: number; here?: boolean };

export function sourceOfXid(xid: string): Place['source'] {
  if (xid.startsWith('user-')) return 'user';
  if (xid.startsWith('fx-')) return 'featured';
  if (xid.startsWith('osm-')) return 'osm';
  return 'wiki';
}

export function favoriteToPlace(f: Favorite): Place {
  return {
    xid: f.xid,
    name: f.nama_tempat,
    category: f.kategori ?? 'Wisata',
    lat: f.latitude ?? NaN,
    lon: f.longitude ?? NaN,
    source: sourceOfXid(f.xid),
  };
}
