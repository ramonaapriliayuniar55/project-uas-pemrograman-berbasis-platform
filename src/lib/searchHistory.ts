import AsyncStorage from '@react-native-async-storage/async-storage';

// Riwayat pencarian: maksimal 10, yang terbaru di atas, tersimpan di perangkat.
const KEY = 'tw_search_history';
export const MAX_HISTORY = 10;

export async function loadHistory(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string').slice(0, MAX_HISTORY) : [];
  } catch {
    return [];
  }
}

async function write(list: string[]): Promise<string[]> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* abaikan */
  }
  return list;
}

/** Menambah kata kunci ke riwayat; kata yang sama (tanpa membedakan huruf besar/kecil) dipindah ke atas. */
export async function addHistory(query: string): Promise<string[]> {
  const q = query.trim();
  if (q.length < 2) return loadHistory();
  const list = (await loadHistory()).filter((x) => x.toLowerCase() !== q.toLowerCase());
  return write([q, ...list].slice(0, MAX_HISTORY));
}

export async function removeHistory(query: string): Promise<string[]> {
  return write((await loadHistory()).filter((x) => x !== query));
}

export async function clearHistory(): Promise<string[]> {
  return write([]);
}
