import AsyncStorage from '@react-native-async-storage/async-storage';

// Salinan data terakhir di perangkat, dipakai saat tidak ada internet.
const PREFIX = 'tw_cache_';

export async function cacheSet(key: string, data: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(PREFIX + key, JSON.stringify({ at: Date.now(), data }));
  } catch {
    /* penyimpanan penuh atau tidak tersedia: abaikan */
  }
}

export async function cacheGet<T>(key: string): Promise<{ data: T; at: number } | null> {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as { data: T; at: number }) : null;
  } catch {
    return null;
  }
}

export function formatCacheTime(at: number): string {
  return new Date(at).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}
