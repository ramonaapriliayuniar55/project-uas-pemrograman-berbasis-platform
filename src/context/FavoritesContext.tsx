import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Alert } from 'react-native';
import { cacheGet, cacheSet } from '../lib/offline';
import { supabase } from '../lib/supabase';
import type { Favorite, Place } from '../lib/types';
import { useAuth } from './AuthContext';

type FavoritesContextValue = {
  favorites: Favorite[];
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  isFavorite: (xid: string) => boolean;
  /** Simpan atau hapus. Mengembalikan false (dan menampilkan peringatan) bila gagal. */
  toggle: (place: Place) => Promise<boolean>;
  remove: (xid: string) => Promise<boolean>;
};

const FavoritesContext = createContext<FavoritesContextValue | null>(null);

const COLUMNS = 'id,xid,nama_tempat,kategori,latitude,longitude';
const demoKey = (userId: string) => `tw_demo_fav_${userId}`;

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id;
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Salinan terbaru agar beberapa ketukan cepat tidak memakai data usang.
  const ref = useRef<Favorite[]>([]);

  const commit = useCallback(
    (next: Favorite[]) => {
      ref.current = next;
      setFavorites(next);
      if (userId && supabase) void cacheSet(`fav_${userId}`, next);
    },
    [userId],
  );

  const reload = useCallback(async () => {
    if (!userId) {
      commit([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      if (supabase) {
        const { data, error: e } = await supabase.from('favorites').select(COLUMNS).order('id', { ascending: false });
        if (e) throw e;
        commit((data ?? []) as Favorite[]);
        void cacheSet(`fav_${userId}`, data ?? []);
      } else {
        const raw = await AsyncStorage.getItem(demoKey(userId));
        commit(raw ? (JSON.parse(raw) as Favorite[]) : []);
      }
    } catch {
      // Tanpa internet: tampilkan favorit terakhir yang tersimpan di perangkat.
      const c = await cacheGet<Favorite[]>(`fav_${userId}`);
      if (c) commit(c.data);
      else setError('Gagal memuat favorit. Periksa koneksi lalu coba lagi.');
    } finally {
      setLoading(false);
    }
  }, [userId, commit]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const add = useCallback(
    async (p: Place) => {
      if (!userId) return;
      const row = { xid: p.xid, nama_tempat: p.name, kategori: p.category, latitude: p.lat, longitude: p.lon };
      if (supabase) {
        const { data, error: e } = await supabase
          .from('favorites')
          .insert({ ...row, user_id: userId })
          .select(COLUMNS)
          .single();
        // 23505 = sudah ada (unique user_id + xid): dianggap berhasil, tidak ada data ganda.
        if (e && e.code !== '23505') throw e;
        if (data) commit([data as Favorite, ...ref.current.filter((f) => f.xid !== p.xid)]);
        else await reload();
        return;
      }
      const next: Favorite[] = [{ id: Date.now(), ...row }, ...ref.current.filter((f) => f.xid !== p.xid)];
      await AsyncStorage.setItem(demoKey(userId), JSON.stringify(next));
      commit(next);
    },
    [userId, commit, reload],
  );

  const removeRaw = useCallback(
    async (xid: string) => {
      if (!userId) return;
      if (supabase) {
        const { error: e } = await supabase.from('favorites').delete().eq('xid', xid).eq('user_id', userId);
        if (e) throw e;
      }
      const next = ref.current.filter((f) => f.xid !== xid);
      if (!supabase) await AsyncStorage.setItem(demoKey(userId), JSON.stringify(next));
      commit(next);
    },
    [userId, commit],
  );

  const fail = () => {
    Alert.alert('Favorit belum tersimpan', 'Menambah atau menghapus favorit butuh internet. Periksa koneksimu lalu coba lagi.');
    return false;
  };

  const toggle = useCallback(
    async (p: Place) => {
      try {
        if (ref.current.some((f) => f.xid === p.xid)) await removeRaw(p.xid);
        else await add(p);
        return true;
      } catch {
        return fail();
      }
    },
    [add, removeRaw],
  );

  const remove = useCallback(
    async (xid: string) => {
      try {
        await removeRaw(xid);
        return true;
      } catch {
        return fail();
      }
    },
    [removeRaw],
  );

  const isFavorite = useCallback((xid: string) => favorites.some((f) => f.xid === xid), [favorites]);

  const value = useMemo<FavoritesContextValue>(
    () => ({ favorites, loading, error, reload, isFavorite, toggle, remove }),
    [favorites, loading, error, reload, isFavorite, toggle, remove],
  );
  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export function useFavorites(): FavoritesContextValue {
  const ctx = useContext(FavoritesContext);
  if (!ctx) throw new Error('useFavorites harus dipakai di dalam FavoritesProvider');
  return ctx;
}
