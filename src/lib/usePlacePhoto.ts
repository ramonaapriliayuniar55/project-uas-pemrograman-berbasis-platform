import { useEffect, useMemo, useState } from 'react';
import type { ImageSourcePropType } from 'react-native';
import { localPhotoFor } from './localPhotos';
import { loadThumb } from './places';
import type { Place } from './types';

/**
 * Sumber foto sebuah tempat, urutan prioritas:
 * foto lokal (assets/places) > imageUrl yang sudah diketahui > foto kecil dari Wikipedia / pengguna.
 * Mengembalikan undefined bila belum ada / tidak ada foto.
 */
export function usePlacePhoto(place: Place, imageUrl?: string): ImageSourcePropType | undefined {
  const local = localPhotoFor(place);
  const known = imageUrl ?? place.imageUrl;
  const [remote, setRemote] = useState<string | null>(null);

  useEffect(() => {
    setRemote(null);
    if (local || known) return;
    let active = true;
    void loadThumb(place.xid, place.name, { lat: place.lat, lon: place.lon }).then((url) => {
      if (active) setRemote(url);
    });
    return () => {
      active = false;
    };
  }, [place.xid, local, known]);

  const url = known ?? remote;
  return useMemo(() => local ?? (url ? { uri: url } : undefined), [local, url]);
}
