import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Keyboard, Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { PlaceRow } from '../components/PlaceRow';
import { useAuth } from '../context/AuthContext';
import { useLocation } from '../context/LocationContext';
import { notify } from '../lib/confirm';
import { emitTripsChanged } from '../lib/events';
import { addPlaceToTrip } from '../lib/trips';
import { addHistory, clearHistory, loadHistory, removeHistory } from '../lib/searchHistory';
import { searchAreas } from '../lib/geocode';
import { openPlace, goBack } from '../lib/navigation';
import { searchAll } from '../lib/places';
import { colors, radius, themed } from '../lib/theme';
import type { Area, Place } from '../lib/types';

export default function CariScreen() {
  const { chooseArea } = useLocation();
  const { user } = useAuth();
  // Mode "tambah ke rencana": dibuka dari halaman rencana dengan tripId dan day.
  const { tripId, day } = useLocalSearchParams<{ tripId?: string; day?: string }>();
  const picking = Boolean(tripId);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[] | null>(null);
  const [areas, setAreas] = useState<Area[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const requestId = useRef(0);

  const run = useCallback(async (text: string) => {
    const q = text.trim();
    const id = ++requestId.current;
    if (q.length < 2) {
      setResults(null);
      setAreas([]);
      setError(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      // Nama kota/wilayah dicari terpisah; kegagalannya tidak mengganggu hasil tempat.
      const [found, cities] = await Promise.all([searchAll(q), searchAreas(q, 3).catch(() => [] as Area[])]);
      if (id === requestId.current) {
        setResults(found);
        setAreas(cities);
      }
    } catch (e) {
      if (id === requestId.current) setError(e instanceof Error ? e.message : 'Pencarian gagal. Coba lagi.');
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, []);

  // Pencarian dikirim setelah pengguna berhenti mengetik (0,6 detik), bukan di setiap ketukan.
  useEffect(() => {
    const timer = setTimeout(() => void run(query), 600);
    return () => clearTimeout(timer);
  }, [query, run]);

  useEffect(() => {
    void loadHistory().then(setHistory);
  }, []);

  const submit = () => {
    Keyboard.dismiss();
    void run(query);
    if (query.trim().length >= 2) void addHistory(query).then(setHistory);
  };

  const useHistory = (q: string) => {
    setQuery(q);
    Keyboard.dismiss();
    void run(q);
    void addHistory(q).then(setHistory);
  };

  const shown = useMemo(() => results ?? [], [results]);

  const choose = async (p: Place) => {
    if (query.trim().length >= 2) void addHistory(query).then(setHistory);
    if (!picking || !user || !tripId) return openPlace(p);
    try {
      const r = await addPlaceToTrip(user.id, String(tripId), p, Number(day) || 1);
      emitTripsChanged();
      if (r === 'exists') notify('Sudah ada', `${p.name} sudah ada di rencana ini.`);
      else goBack();
    } catch (e) {
      notify('Belum bisa ditambahkan', e instanceof Error ? e.message : 'Coba lagi.');
    }
  };

  const explore = (a: Area) => {
    if (query.trim().length >= 2) void addHistory(query);
    chooseArea(a);
    router.navigate('/');
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.top}>
        <View style={styles.titleRow}>
          <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} hitSlop={10} accessibilityRole="button" accessibilityLabel="Kembali">
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </Pressable>
          <Text style={styles.title}>{picking ? `Tambah ke Hari ${day ?? 1}` : 'Cari Wisata'}</Text>
        </View>
        <View style={styles.searchRow}>
          <View style={styles.inputBox}>
            <Ionicons name="search-outline" size={20} color={colors.muted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Nama tempat atau kota di seluruh dunia"
              placeholderTextColor={colors.muted}
              style={styles.input}
              returnKeyType="search"
              onSubmitEditing={submit}
              autoCorrect={false}
            />
          </View>
          <Button title="Cari" compact onPress={submit} />
        </View>
      </View>

      <FlatList
        data={loading ? [] : shown}
        keyExtractor={(p) => p.xid}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          results && !loading && !error ? (
            <View>
              {(picking ? [] : areas).map((a) => (
                <Pressable
                  key={`${a.lat},${a.lon}`}
                  onPress={() => (picking ? undefined : explore(a))}
                  style={styles.areaRow}
                  accessibilityRole="button"
                  accessibilityLabel={`Jelajahi wisata di ${a.label}`}
                >
                  <Ionicons name="earth-outline" size={20} color={colors.primary} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.areaTitle}>Jelajahi wisata di {a.name}</Text>
                    <Text style={styles.areaSub} numberOfLines={1}>
                      {a.label}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.muted} />
                </Pressable>
              ))}
              <Text style={styles.count}>{shown.length} tempat ditemukan</Text>
            </View>
          ) : undefined
        }
        renderItem={({ item }) => <PlaceRow place={item} onPress={() => void choose(item)} />}
        ListEmptyComponent={
          loading ? (
            <Text style={styles.status}>Mencari...</Text>
          ) : error ? (
            <EmptyState
              icon="alert-circle-outline"
              title="Pencarian gagal"
              message={error}
              actionLabel="Coba Lagi"
              onAction={submit}
            />
          ) : results === null ? (
            history.length > 0 ? (
              <View>
                <View style={styles.histHead}>
                  <Text style={styles.histTitle}>Riwayat pencarian</Text>
                  <Pressable onPress={() => void clearHistory().then(setHistory)} hitSlop={8} accessibilityRole="button">
                    <Text style={styles.histClear}>Hapus semua</Text>
                  </Pressable>
                </View>
                {history.map((h) => (
                  <Pressable key={h} onPress={() => useHistory(h)} style={styles.histRow} accessibilityRole="button" accessibilityLabel={`Cari lagi ${h}`}>
                    <Ionicons name="time-outline" size={18} color={colors.muted} />
                    <Text style={styles.histText} numberOfLines={1}>
                      {h}
                    </Text>
                    <Pressable onPress={() => void removeHistory(h).then(setHistory)} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Hapus ${h} dari riwayat`}>
                      <Ionicons name="close" size={18} color={colors.muted} />
                    </Pressable>
                  </Pressable>
                ))}
              </View>
            ) : (
              <EmptyState
                icon="search-outline"
                title="Mulai mencari"
                message="Ketik nama tempat (misalnya Borobudur, Pantai Kuta, Eiffel) atau nama kota."
              />
            )
          ) : (
            <EmptyState
              icon="search-outline"
              title="Tempat tidak ditemukan"
              message="Coba kata kunci lain, ejaan lain, atau nama dalam bahasa Inggris. Tempat yang belum ada bisa kamu tambahkan sendiri dari Beranda."
            />
          )
        }
      />
    </SafeAreaView>
  );
}

const styles = themed(() => ({
  safe: { flex: 1, backgroundColor: colors.bg },
  top: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  title: { fontSize: 24, fontWeight: '800', color: colors.text },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  inputBox: {
    flex: 1,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
  },
  input: { flex: 1, fontSize: 15, color: colors.text },
  list: { paddingHorizontal: 20, paddingBottom: 24 },
  count: { fontSize: 12, color: colors.muted, marginBottom: 8 },
  status: { textAlign: 'center', color: colors.muted, marginTop: 32 },
  areaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    marginBottom: 8,
    backgroundColor: colors.tealSoft,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  histHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, marginBottom: 6 },
  histTitle: { fontSize: 15, fontWeight: '800', color: colors.text },
  histClear: { fontSize: 13, fontWeight: '700', color: colors.primary },
  histRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: colors.border },
  histText: { flex: 1, fontSize: 15, color: colors.text },
  areaTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  areaSub: { fontSize: 12, color: colors.muted, marginTop: 2 },
}));
