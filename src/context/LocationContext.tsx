import * as Location from 'expo-location';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { DEFAULT_AREA } from '../lib/config';
import type { Coord } from '../lib/geo';
import type { Area } from '../lib/types';
import { useAuth } from './AuthContext';

type Status = 'idle' | 'loading' | 'granted' | 'denied' | 'error';

type LocationContextValue = {
  /** Lokasi pengguna saat ini (null bila belum diizinkan / belum didapat). */
  coords: Coord | null;
  status: Status;
  refresh: () => Promise<void>;
  /** Wilayah yang sedang dijelajahi di Beranda. */
  area: Area;
  /** true bila memilih "Dekat saya" tetapi lokasi belum ada, jadi memakai wilayah awal. */
  usingFallback: boolean;
  isHere: boolean;
  chooseHere: () => void;
  chooseArea: (a: Area) => void;
};

const LocationContext = createContext<LocationContextValue | null>(null);

export function LocationProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [coords, setCoords] = useState<Coord | null>(null);
  const [status, setStatus] = useState<Status>('idle');
  const [choice, setChoice] = useState<'here' | Area>('here');
  const asked = useRef(false);

  const refresh = useCallback(async () => {
    setStatus('loading');
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        setStatus('denied');
        return;
      }
      let got = false;
      const last = await Location.getLastKnownPositionAsync().catch(() => null);
      if (last) {
        setCoords({ lat: last.coords.latitude, lon: last.coords.longitude });
        got = true;
      }
      try {
        const cur = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        setCoords({ lat: cur.coords.latitude, lon: cur.coords.longitude });
        got = true;
      } catch {
        /* pakai lokasi terakhir bila ada */
      }
      setStatus(got ? 'granted' : 'error');
    } catch {
      setStatus('error');
    }
  }, []);

  // Minta izin lokasi sekali, setelah pengguna masuk.
  useEffect(() => {
    if (user && !asked.current) {
      asked.current = true;
      void refresh();
    }
    if (!user) asked.current = false;
  }, [user, refresh]);

  const value = useMemo<LocationContextValue>(() => {
    const here = choice === 'here';
    const area: Area = here
      ? coords
        ? { name: 'Dekat saya', label: 'sekitarmu', lat: coords.lat, lon: coords.lon, here: true }
        : { ...DEFAULT_AREA }
      : choice;
    return {
      coords,
      status,
      refresh,
      area,
      usingFallback: here && !coords,
      isHere: here,
      chooseHere: () => setChoice('here'),
      chooseArea: (a) => setChoice(a),
    };
  }, [coords, status, choice, refresh]);

  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>;
}

export function useLocation(): LocationContextValue {
  const ctx = useContext(LocationContext);
  if (!ctx) throw new Error('useLocation harus dipakai di dalam LocationProvider');
  return ctx;
}
