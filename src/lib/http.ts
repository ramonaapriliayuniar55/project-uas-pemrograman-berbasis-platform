const TIMEOUT_MS = 12000;

// Cache di memori: permintaan yang sama tidak dikirim ulang selama aplikasi terbuka.
const cache = new Map<string, unknown>();
export function clearCache() {
  cache.clear();
}

class ApiError extends Error {}

export function qs(params: Record<string, string | number>): string {
  return Object.entries(params)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
}

type Options = { headers?: Record<string, string>; timeoutMs?: number; cache?: boolean };

export async function getJson<T>(url: string, opts: Options = {}): Promise<T> {
  const useCache = opts.cache !== false;
  if (useCache && cache.has(url)) return cache.get(url) as T;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: opts.headers });
    if (res.status === 429) throw new ApiError('Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.');
    if (!res.ok) throw new ApiError(`Server tidak dapat dihubungi (kode ${res.status}).`);
    const data = (await res.json()) as T;
    if (useCache) cache.set(url, data);
    return data;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    if (e instanceof Error && e.name === 'AbortError') {
      throw new ApiError('Permintaan terlalu lama. Periksa koneksi lalu coba lagi.');
    }
    throw new ApiError('Tidak dapat terhubung ke server. Periksa koneksi internetmu.');
  } finally {
    clearTimeout(timer);
  }
}

// Antrean sederhana: paling banyak N permintaan berjalan bersamaan (dipakai untuk foto kecil di daftar).
export function createLimiter(max: number) {
  let running = 0;
  const waiting: Array<() => void> = [];
  return async function limited<T>(fn: () => Promise<T>): Promise<T> {
    if (running >= max) await new Promise<void>((resolve) => waiting.push(resolve));
    else running++;
    try {
      return await fn();
    } finally {
      const next = waiting.shift();
      if (next) next();
      else running--;
    }
  };
}
