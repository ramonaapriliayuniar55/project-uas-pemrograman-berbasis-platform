import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { setSchemeNow, type Scheme } from '../lib/theme';

export type ThemeMode = 'system' | 'light' | 'dark';
const KEY = 'tw_theme_mode';

type Value = { mode: ThemeMode; scheme: Scheme; setMode: (m: ThemeMode) => void };
const ThemeContext = createContext<Value | null>(null);

export function ThemeProvider({ children }: { children: (scheme: Scheme) => ReactNode }) {
  const system = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => {
        if (v === 'light' || v === 'dark' || v === 'system') setModeState(v);
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  const scheme: Scheme = mode === 'system' ? (system === 'dark' ? 'dark' : 'light') : mode;
  // Harus diatur sebelum anak-anaknya digambar agar warna yang dibaca sudah sesuai.
  setSchemeNow(scheme);

  const setMode = useCallback((m: ThemeMode) => {
    setModeState(m);
    AsyncStorage.setItem(KEY, m).catch(() => {});
  }, []);

  const value = useMemo<Value>(() => ({ mode, scheme, setMode }), [mode, scheme, setMode]);
  if (!loaded) return null;
  return <ThemeContext.Provider value={value}>{children(scheme)}</ThemeContext.Provider>;
}

export function useTheme(): Value {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme harus dipakai di dalam ThemeProvider');
  return ctx;
}
