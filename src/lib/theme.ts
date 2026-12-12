import { StyleSheet, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';

export type Scheme = 'light' | 'dark';

const light = {
  primary: '#0F766E',
  primaryDark: '#115E59',
  primaryLight: '#14B8A6',
  accent: '#F97316',
  bg: '#F6F8FA',
  card: '#FFFFFF',
  text: '#0F172A',
  muted: '#64748B',
  border: '#E2E8F0',
  soft: '#E2E8F0',
  danger: '#DC2626',
  star: '#F59E0B',
  warnBg: '#FEF3C7',
  warnText: '#92400E',
  tealSoft: '#E6F6F4',
  surface: '#FFFFFF', // permukaan terang (kolom isian, chip)
};
type Palette = typeof light;

const dark: Palette = {
  primary: '#0D9488',
  primaryDark: '#0F766E',
  primaryLight: '#2DD4BF',
  accent: '#FB923C',
  bg: '#0B1220',
  card: '#151E31',
  text: '#E8EEF7',
  muted: '#94A3B8',
  border: '#26324A',
  soft: '#1E293B',
  danger: '#F87171',
  star: '#FBBF24',
  warnBg: '#3A2D0B',
  warnText: '#FCD34D',
  tealSoft: '#0E2B2B',
  surface: '#1B2740',
};

const palettes: Record<Scheme, Palette> = { light, dark };

// Tema aktif. Diatur oleh ThemeProvider sebelum layar digambar.
let current: Scheme = 'light';
export const getScheme = () => current;
export function setSchemeNow(s: Scheme) {
  current = s;
}

/** Warna sesuai tema aktif: dibaca saat digambar, jadi otomatis berganti ketika tema berubah. */
export const colors = new Proxy({} as Palette, {
  get: (_t, key: string) => palettes[current][key as keyof Palette],
}) as Palette;

/** Gradasi utama (header, tombol besar). */
export const gradient = {
  get brand(): readonly [string, string] {
    return current === 'dark' ? ['#0B4F4A', '#0B6F7D'] : ['#0F766E', '#0E9AA7'];
  },
  photoFade: ['rgba(0,0,0,0)', 'rgba(0,0,0,0.72)'] as const,
};

export const radius = { sm: 10, md: 16, lg: 22, xl: 30, pill: 999 };

/** Bayangan lembut untuk kartu dan elemen melayang (iOS shadow + Android elevation). */
export const shadow: { card: ViewStyle; float: ViewStyle } = {
  get card(): ViewStyle {
    return {
      shadowColor: current === 'dark' ? '#000' : '#0F172A',
      shadowOpacity: current === 'dark' ? 0.4 : 0.08,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 6 },
      elevation: 3,
    };
  },
  get float(): ViewStyle {
    return {
      shadowColor: current === 'dark' ? '#000' : '#0F172A',
      shadowOpacity: current === 'dark' ? 0.5 : 0.16,
      shadowRadius: 20,
      shadowOffset: { width: 0, height: 10 },
      elevation: 10,
    };
  },
};

/** Ruang di bawah daftar agar tidak tertutup tab bar yang melayang. */
export const TAB_SPACE = 104;

type StyleMap = Record<string, ViewStyle | TextStyle | ImageStyle>;
/**
 * Seperti StyleSheet.create, tetapi dihitung ulang untuk tiap tema.
 * Dipakai sebagai: const styles = themed(() => ({ ... }));
 */
export function themed<S extends StyleMap>(factory: () => S & StyleMap): Readonly<S> {
  const cache: Partial<Record<Scheme, Readonly<S>>> = {};
  const get = (): Readonly<S> => (cache[current] ??= StyleSheet.create(factory()) as Readonly<S>);
  return new Proxy({} as Readonly<S>, {
    get: (_t, key: string) => (get() as Record<string, unknown>)[key],
  });
}
