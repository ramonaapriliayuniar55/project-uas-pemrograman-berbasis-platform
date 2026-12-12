import AsyncStorage from '@react-native-async-storage/async-storage';
import type { User } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { uploadPhotos, type PickedPhoto } from '../lib/community';
import { supabase } from '../lib/supabase';

export type AppUser = {
  id: string;
  email: string;
  nama: string;
  phone?: string;
  city?: string;
  bio?: string;
  avatarUrl?: string;
};

export type ProfileInput = { nama: string; phone: string; city: string; bio: string; avatar?: PickedPhoto | null };

type AuthContextValue = {
  loading: boolean;
  user: AppUser | null;
  /** true bila Supabase belum dikonfigurasi (akun disimpan di perangkat). */
  demo: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  /** needsConfirm = true bila Supabase meminta konfirmasi email dulu. */
  signUp: (nama: string, email: string, password: string) => Promise<{ needsConfirm: boolean }>;
  signOut: () => Promise<void>;
  /** Mengubah data pribadi (nama, nomor HP, kota, bio, foto profil). */
  updateProfile: (input: ProfileInput) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const DEMO_USER_KEY = 'tw_demo_user';
const DEMO_ACCOUNTS_KEY = 'tw_demo_accounts';
type DemoAccounts = Record<string, { nama: string; password: string }>;

function fromSupabase(u: User | null | undefined): AppUser | null {
  if (!u) return null;
  const nama = (u.user_metadata?.nama as string | undefined) || u.email?.split('@')[0] || 'Pengguna';
  const m = u.user_metadata ?? {};
  return {
    id: u.id,
    email: u.email ?? '',
    nama,
    phone: (m.phone as string | undefined) || undefined,
    city: (m.city as string | undefined) || undefined,
    bio: (m.bio as string | undefined) || undefined,
    avatarUrl: (m.avatar_url as string | undefined) || undefined,
  };
}

function translateError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login')) return 'Email atau kata sandi salah';
  if (m.includes('already registered')) return 'Email sudah terdaftar';
  if (m.includes('not confirmed')) return 'Email belum dikonfirmasi. Cek kotak masuk emailmu.';
  if (m.includes('rate limit')) return 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.';
  if (m.includes('password')) return 'Kata sandi tidak memenuhi syarat (minimal 8 karakter).';
  if (m.includes('network') || m.includes('fetch')) return 'Tidak dapat terhubung. Periksa koneksi internetmu.';
  return 'Terjadi kesalahan. Coba lagi.';
}

async function readDemoAccounts(): Promise<DemoAccounts> {
  const raw = await AsyncStorage.getItem(DEMO_ACCOUNTS_KEY);
  return raw ? (JSON.parse(raw) as DemoAccounts) : {};
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const client = supabase;

    if (client) {
      client.auth
        .getSession()
        .then(({ data }) => {
          if (active) setUser(fromSupabase(data.session?.user));
        })
        .catch(() => undefined)
        .finally(() => {
          if (active) setLoading(false);
        });
      const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
        if (active) setUser(fromSupabase(session?.user));
      });
      // Hentikan pembaruan token otomatis saat aplikasi di latar belakang.
      const appState = AppState.addEventListener('change', (state) => {
        if (state === 'active') client.auth.startAutoRefresh();
        else client.auth.stopAutoRefresh();
      });
      return () => {
        active = false;
        sub.subscription.unsubscribe();
        appState.remove();
      };
    }

    AsyncStorage.getItem(DEMO_USER_KEY)
      .then((raw) => {
        if (active) setUser(raw ? (JSON.parse(raw) as AppUser) : null);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const mail = email.trim().toLowerCase();
    if (supabase) {
      const { error } = await supabase.auth.signInWithPassword({ email: mail, password });
      if (error) throw new Error(translateError(error.message));
      return;
    }
    const accounts = await readDemoAccounts();
    const acc = accounts[mail];
    if (!acc || acc.password !== password) throw new Error('Email atau kata sandi salah');
    const demoUser: AppUser = { id: `demo-${mail}`, email: mail, nama: acc.nama };
    await AsyncStorage.setItem(DEMO_USER_KEY, JSON.stringify(demoUser));
    setUser(demoUser);
  }, []);

  const signUp = useCallback(async (nama: string, email: string, password: string) => {
    const mail = email.trim().toLowerCase();
    const name = nama.trim();
    if (supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: mail,
        password,
        options: { data: { nama: name } },
      });
      if (error) throw new Error(translateError(error.message));
      return { needsConfirm: !data.session };
    }
    const accounts = await readDemoAccounts();
    if (accounts[mail]) throw new Error('Email sudah terdaftar');
    accounts[mail] = { nama: name, password };
    await AsyncStorage.setItem(DEMO_ACCOUNTS_KEY, JSON.stringify(accounts));
    const demoUser: AppUser = { id: `demo-${mail}`, email: mail, nama: name };
    await AsyncStorage.setItem(DEMO_USER_KEY, JSON.stringify(demoUser));
    setUser(demoUser);
    return { needsConfirm: false };
  }, []);

  const signOut = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut();
      return;
    }
    await AsyncStorage.removeItem(DEMO_USER_KEY);
    setUser(null);
  }, []);

  const updateProfile = useCallback(
    async (input: ProfileInput) => {
      if (!user) return;
      let avatarUrl = user.avatarUrl;
      if (input.avatar) avatarUrl = (await uploadPhotos(user.id, [input.avatar]))[0];
      const next: AppUser = {
        ...user,
        nama: input.nama.trim() || user.nama,
        phone: input.phone.trim() || undefined,
        city: input.city.trim() || undefined,
        bio: input.bio.trim() || undefined,
        avatarUrl,
      };
      if (supabase) {
        const { error } = await supabase.auth.updateUser({
          data: { nama: next.nama, phone: next.phone ?? '', city: next.city ?? '', bio: next.bio ?? '', avatar_url: next.avatarUrl ?? '' },
        });
        if (error) throw new Error(translateError(error.message));
      } else {
        await AsyncStorage.setItem(DEMO_USER_KEY, JSON.stringify(next));
        const accounts = await readDemoAccounts();
        if (accounts[user.email]) {
          accounts[user.email].nama = next.nama;
          await AsyncStorage.setItem(DEMO_ACCOUNTS_KEY, JSON.stringify(accounts));
        }
      }
      setUser(next);
    },
    [user],
  );

  const value = useMemo<AuthContextValue>(
    () => ({ loading, user, demo: !supabase, signIn, signUp, signOut, updateProfile }),
    [loading, user, signIn, signUp, signOut, updateProfile],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus dipakai di dalam AuthProvider');
  return ctx;
}
