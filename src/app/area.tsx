import { Ionicons } from '@expo/vector-icons';
import { goBack } from '../lib/navigation';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { ScreenHeader } from '../components/ScreenHeader';
import { useLocation } from '../context/LocationContext';
import { POPULAR_AREAS, searchAreas } from '../lib/geocode';
import { colors, radius, themed } from '../lib/theme';
import type { Area } from '../lib/types';

export default function PilihWilayahScreen() {
  const { chooseArea, chooseHere, isHere, status, refresh } = useLocation();
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<Area[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  useEffect(() => {
    const q = query.trim();
    const id = ++requestId.current;
    if (q.length < 2) {
      setFound([]);
      setError(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const r = await searchAreas(q);
        if (id === requestId.current) {
          setFound(r);
          setError(null);
        }
      } catch (e) {
        if (id === requestId.current) setError(e instanceof Error ? e.message : 'Pencarian gagal.');
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [query]);

  const pick = (a: Area) => {
    chooseArea(a);
    goBack();
  };

  const here = () => {
    chooseHere();
    if (status !== 'granted') void refresh();
    goBack();
  };

  return (
    <View style={styles.root}>
      <ScreenHeader title="Pilih wilayah" />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable onPress={here} style={[styles.row, isHere && styles.rowActive]} accessibilityRole="button">
          <Ionicons name="locate" size={22} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Dekat saya</Text>
            <Text style={styles.rowSub}>Memakai lokasi ponselmu saat ini</Text>
          </View>
        </Pressable>

        <Text style={styles.label}>Cari kota, daerah, atau negara</Text>
        <View style={styles.inputBox}>
          <Ionicons name="search-outline" size={20} color={colors.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Contoh: Bali, Kyoto, Paris"
            placeholderTextColor={colors.muted}
            style={styles.input}
            autoCorrect={false}
          />
          {loading ? <ActivityIndicator color={colors.primary} /> : null}
        </View>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {found.map((a) => (
          <Pressable key={`${a.lat},${a.lon}`} onPress={() => pick(a)} style={styles.row} accessibilityRole="button">
            <Ionicons name="location-outline" size={22} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>{a.name}</Text>
              <Text style={styles.rowSub} numberOfLines={1}>
                {a.label}
              </Text>
            </View>
          </Pressable>
        ))}
        {!loading && !error && query.trim().length >= 2 && found.length === 0 ? (
          <Text style={styles.empty}>Wilayah tidak ditemukan. Coba ejaan lain.</Text>
        ) : null}

        <Text style={[styles.label, { marginTop: 20 }]}>Tujuan populer</Text>
        <View style={styles.wrap}>
          {POPULAR_AREAS.map((a) => (
            <Pressable key={a.name} onPress={() => pick(a)} style={styles.chip} accessibilityRole="button">
              <Text style={styles.chipText}>{a.name}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingBottom: 40 },
  label: { fontSize: 13, color: colors.muted, marginBottom: 8, marginTop: 16 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    marginBottom: 8,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowActive: { borderColor: colors.primary, borderWidth: 2 },
  rowTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  rowSub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  inputBox: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    marginBottom: 8,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
  },
  input: { flex: 1, fontSize: 15, color: colors.text },
  error: { color: colors.danger, fontSize: 13, marginBottom: 8 },
  empty: { color: colors.muted, fontSize: 13, marginTop: 4 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 14,
    height: 36,
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipText: { fontSize: 14, color: colors.text },
}));
