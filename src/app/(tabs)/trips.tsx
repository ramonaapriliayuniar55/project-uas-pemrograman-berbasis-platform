import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState } from '../../components/EmptyState';
import { PlaceImage } from '../../components/PlaceImage';
import { useAuth } from '../../context/AuthContext';
import { onTripsChanged } from '../../lib/events';
import { colors, gradient, radius, shadow, TAB_SPACE, themed } from '../../lib/theme';
import { formatDate, itemToPlace, listTrips, type Trip } from '../../lib/trips';

export default function RencanaScreen() {
  const { user } = useAuth();
  const [trips, setTrips] = useState<Trip[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      setTrips(await listTrips(user.id));
      setError(null);
    } catch (e) {
      setTrips([]);
      setError(e instanceof Error ? e.message : 'Gagal memuat rencana.');
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => onTripsChanged(() => void load()), [load]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <FlatList
        data={trips ?? []}
        keyExtractor={(t) => t.id}
        contentContainerStyle={styles.list}
        refreshing={trips === null}
        onRefresh={load}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Rencana Perjalanan</Text>
              <Text style={styles.sub}>Susun tempat wisata per hari dan lihat estimasi waktunya</Text>
            </View>
            <Pressable onPress={() => router.push('/trip-new')} style={styles.addBtn} accessibilityRole="button" accessibilityLabel="Buat rencana baru">
              <Ionicons name="add" size={26} color="#fff" />
            </Pressable>
          </View>
        }
        renderItem={({ item }) => {
          const first = item.items[0];
          return (
            <Pressable
              onPress={() => router.push({ pathname: '/trip/[id]', params: { id: item.id } })}
              style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}
              accessibilityRole="button"
              accessibilityLabel={`Buka rencana ${item.title}`}
            >
              {first ? (
                <PlaceImage place={itemToPlace(first)} iconSize={40} style={StyleSheet.absoluteFill} imageUrl={first.imageUrl} />
              ) : (
                <LinearGradient colors={gradient.brand} style={StyleSheet.absoluteFill} />
              )}
              <LinearGradient colors={gradient.photoFade} style={styles.fade} pointerEvents="none" />
              <View style={styles.cardText} pointerEvents="none">
                <Text style={styles.cardTitle} numberOfLines={2}>
                  {item.title}
                </Text>
                <Text style={styles.cardMeta}>
                  {formatDate(item.start_date)} · {item.days} hari · {item.items.length} tempat
                </Text>
              </View>
            </Pressable>
          );
        }}
        ListEmptyComponent={<View>{
          trips === null ? null : error ? (
            <EmptyState icon="alert-circle-outline" title="Gagal memuat rencana" message={error} actionLabel="Coba Lagi" onAction={() => void load()} />
          ) : (
            <EmptyState
              icon="calendar-outline"
              title="Belum ada rencana"
              message="Buat rencana perjalanan, lalu tambahkan tempat wisata dari halaman detail tiap tempat."
              actionLabel="Buat rencana"
              onAction={() => router.push('/trip-new')}
            />
          )
        }</View>}
      />
    </SafeAreaView>
  );
}

const styles = themed(() => ({
  safe: { flex: 1, backgroundColor: colors.bg },
  list: { paddingHorizontal: 20, paddingBottom: TAB_SPACE + 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 12, paddingBottom: 16 },
  title: { fontSize: 24, fontWeight: '800', color: colors.text, letterSpacing: -0.4 },
  sub: { fontSize: 13, color: colors.muted, marginTop: 4 },
  addBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', ...shadow.card },
  card: { height: 150, borderRadius: radius.lg, overflow: 'hidden', marginBottom: 14, backgroundColor: colors.soft, ...shadow.card },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '70%' },
  cardText: { position: 'absolute', left: 16, right: 16, bottom: 14 },
  cardTitle: { fontSize: 18, fontWeight: '800', color: '#fff' },
  cardMeta: { fontSize: 12, color: '#E2E8F0', marginTop: 4, fontWeight: '600' },
}));
