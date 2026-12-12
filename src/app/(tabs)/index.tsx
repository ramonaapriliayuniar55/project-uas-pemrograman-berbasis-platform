import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar } from '../../components/Avatar';
import { DestinationRail } from '../../components/DestinationRail';
import { DemoBanner } from '../../components/DemoBanner';
import { EmptyState } from '../../components/EmptyState';
import { PlaceCard, SkeletonCard } from '../../components/PlaceCard';
import { SectionHeader } from '../../components/SectionHeader';
import { useAuth } from '../../context/AuthContext';
import { useFavorites } from '../../context/FavoritesContext';
import { useLocation } from '../../context/LocationContext';
import { fetchRatings, type RatingInfo } from '../../lib/community';
import { onPlacesChanged } from '../../lib/events';
import { haversineKm } from '../../lib/geo';
import { clearCache } from '../../lib/http';
import { openPlace } from '../../lib/navigation';
import { cacheGet, cacheSet } from '../../lib/offline';
import { loadNearby, OfflineError } from '../../lib/places';
import { colors, gradient, radius, shadow, TAB_SPACE, themed } from '../../lib/theme';
import type { Place } from '../../lib/types';

export default function BerandaScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { isFavorite, toggle } = useFavorites();
  const { area, coords, status, usingFallback, refresh, chooseArea } = useLocation();
  const [places, setPlaces] = useState<Place[]>([]);
  const [ratings, setRatings] = useState<Record<string, RatingInfo>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [radiusKm, setRadiusKm] = useState(10);
  const [widening, setWidening] = useState(false);

  // Titik pencarian dibulatkan (~1 km) agar pergeseran kecil GPS tidak memicu muat ulang.
  const key = `${area.lat.toFixed(2)},${area.lon.toFixed(2)}`;
  const center = useMemo(() => ({ lat: area.lat, lon: area.lon }), [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const load = useCallback(
    async (force = false) => {
      setError(null);
      if (force) clearCache();
      try {
        let list: Place[];
        try {
          list = await loadNearby(center, radiusKm);
        } catch (first) {
          // Server sempat menolak (terlalu banyak permintaan / sinyal putus-putus): coba sekali lagi.
          await new Promise((r) => setTimeout(r, 1500));
          try {
            list = await loadNearby(center, radiusKm);
          } catch {
            throw first;
          }
        }
        setPlaces(list);
        void cacheSet(`nearby_${key}_${radiusKm}`, list);
        fetchRatings(list.map((p) => p.xid))
          .then(setRatings)
          .catch(() => setRatings({}));
      } catch (e) {
        // Tanpa internet: pakai daftar terakhir yang tersimpan; bila belum ada, pakai tempat yang tersedia lokal.
        const cached = await cacheGet<Place[]>(`nearby_${key}_${radiusKm}`);
        const fallback = cached?.data ?? (e instanceof OfflineError ? e.partial : []);
        if (fallback.length > 0) {
          setPlaces(fallback);
          return;
        }
        setPlaces([]);
        setError(e instanceof Error ? e.message : 'Periksa koneksi internetmu lalu coba lagi.');
      }
    },
    [center, radiusKm, key],
  );

  // Pindah wilayah: kembali ke radius awal.
  useEffect(() => setRadiusKm(10), [key]);

  useEffect(() => {
    setLoading(true);
    void load().finally(() => setLoading(false));
  }, [load]);

  // Muat ulang bila pengguna baru saja menambah atau menghapus tempat.
  useEffect(() => onPlacesChanged(() => void load(true)), [load]);

  const retry = () => {
    setLoading(true);
    void load(true).finally(() => setLoading(false));
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await load(true);
    setRefreshing(false);
  };

  const data = places;
  const origin = coords ?? center;
  // Tempat yang sudah punya foto (lokal / dari Wikipedia / pengguna) didahulukan di carousel.
  const picks = useMemo(
    () => [...data].sort((a, b) => Number(Boolean(b.imageUrl) || b.source === 'featured') - Number(Boolean(a.imageUrl) || a.source === 'featured')).slice(0, 8),
    [data],
  );
  const pickIds = useMemo(() => new Set(picks.map((p) => p.xid)), [picks]);
  // Tempat yang sudah dinilai pengguna, urut dari rating tertinggi.
  const topRated = useMemo(
    () =>
      data
        .filter((p) => ratings[p.xid])
        .sort((a, b) => ratings[b.xid].avg - ratings[a.xid].avg || ratings[b.xid].count - ratings[a.xid].count)
        .slice(0, 8),
    [data, ratings],
  );
  const rest = useMemo(() => data.filter((p) => !pickIds.has(p.xid)), [data, pickIds]);

  const renderCard = (item: Place, variant: 'wide' | 'tall' = 'wide') => (
    <PlaceCard
      place={item}
      variant={variant}
      favorite={isFavorite(item.xid)}
      distanceKm={haversineKm(origin, item)}
      rating={ratings[item.xid]}
      onPress={() => openPlace(item)}
      onToggleFavorite={() => void toggle(item)}
    />
  );

  return (
    <View style={styles.root}>
      <FlatList
        data={loading ? [] : rest}
        keyExtractor={(p) => p.xid}
        contentContainerStyle={{ paddingBottom: TAB_SPACE + 16 }}
        refreshing={refreshing}
        onRefresh={onRefresh}
        ListHeaderComponent={
          <View>
            <LinearGradient
              colors={gradient.brand}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.hero, { paddingTop: insets.top + 14 }]}
            >
              <View style={styles.heroTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.greeting}>Halo, {user?.nama?.split(' ')[0] ?? 'Teman'}</Text>
                  <Text style={styles.heroTitle}>Mau jelajah ke mana hari ini?</Text>
                </View>
                <Pressable onPress={() => router.navigate('/profile')} accessibilityRole="button" accessibilityLabel="Buka profil">
                  <Avatar name={user?.nama} uri={user?.avatarUrl} size={44} ring />
                </Pressable>
              </View>

              <Pressable
                onPress={() => router.push('/search')}
                style={styles.search}
                accessibilityRole="button"
                accessibilityLabel="Cari tempat wisata"
              >
                <Ionicons name="search" size={20} color={colors.muted} />
                <Text style={styles.searchText}>Cari pantai, candi, kota, atau tempat...</Text>
              </Pressable>

              <Pressable
                onPress={() => router.push('/area')}
                style={styles.areaPill}
                accessibilityRole="button"
                accessibilityLabel="Ganti wilayah"
              >
                <Ionicons name={area.here ? 'locate' : 'location'} size={16} color="#fff" />
                <Text style={styles.areaText} numberOfLines={1}>
                  {area.here ? 'Sekitarmu' : area.label}
                </Text>
                <Ionicons name="chevron-down" size={14} color="#fff" />
              </Pressable>
            </LinearGradient>

            <View style={styles.body}>
              {usingFallback ? (
                <Pressable onPress={() => void refresh()} style={styles.notice} accessibilityRole="button">
                  <Text style={styles.noticeText}>
                    {status === 'denied'
                      ? 'Izin lokasi ditolak, jadi ditampilkan wisata di Pekalongan. Ketuk untuk meminta izin lagi, atau pilih kota lewat tombol di atas.'
                      : status === 'loading'
                        ? 'Mencari lokasimu...'
                        : 'Lokasimu belum didapat, jadi ditampilkan wisata di Pekalongan. Ketuk untuk mencoba lagi.'}
                  </Text>
                </Pressable>
              ) : null}
              <DemoBanner />

              <SectionHeader title="Jelajahi dunia" subtitle="Pilih destinasi, atau cari kota mana pun di kolom cari" />
              <DestinationRail activeName={area.name} onPick={(d) => chooseArea({ name: d.name, label: d.label, lat: d.lat, lon: d.lon })} />

              {!loading && picks.length > 0 ? (
                <>
                  <SectionHeader title="Pilihan untukmu" subtitle="Tempat berfoto bagus di sekitarmu" />
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.carousel}>
                    {picks.map((p) => (
                      <View key={p.xid}>{renderCard(p, 'tall')}</View>
                    ))}
                  </ScrollView>
                </>
              ) : null}

              <Pressable onPress={() => router.push('/add-place')} style={styles.addBox} accessibilityRole="button">
                <View style={styles.addIcon}>
                  <Ionicons name="add" size={22} color="#fff" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.addTitle}>Tahu tempat tersembunyi?</Text>
                  <Text style={styles.addText}>Tambahkan wisata yang belum banyak orang tahu</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.primary} />
              </Pressable>

              {!loading && rest.length > 0 ? <SectionHeader title="Jelajahi lebih banyak" /> : null}
            </View>
          </View>
        }
        ListFooterComponent={
          !loading && places.length > 0 ? (
            <View style={styles.more}>
              <Text style={styles.moreInfo}>
                {places.length} tempat ditemukan dalam radius {radiusKm} km
              </Text>
              {radiusKm < 50 ? (
                <Pressable
                  onPress={() => {
                    setWidening(true);
                    setRadiusKm(radiusKm < 25 ? 25 : 50);
                    setTimeout(() => setWidening(false), 600);
                  }}
                  style={styles.moreBtn}
                  accessibilityRole="button"
                >
                  <Ionicons name="expand-outline" size={18} color={colors.primary} />
                  <Text style={styles.moreText}>{widening ? 'Memuat...' : `Cari lebih jauh sampai ${radiusKm < 25 ? 25 : 50} km (pelosok)`}</Text>
                </Pressable>
              ) : (
                <Text style={styles.moreInfo}>Mau wilayah lain? Ganti lewat tombol wilayah di atas atau kolom cari.</Text>
              )}
            </View>
          ) : undefined
        }
        renderItem={({ item }) => <View style={styles.cardWrap}>{renderCard(item)}</View>}
        ListEmptyComponent={<View>{
          loading ? (
            <View style={styles.cardWrap}>
              <SkeletonCard />
              <SkeletonCard />
            </View>
          ) : picks.length > 0 ? null : error ? (
            <EmptyState icon="alert-circle-outline" title="Gagal memuat data" message={error} actionLabel="Coba Lagi" onAction={retry} />
          ) : (
            <EmptyState
              icon="location-outline"
              title="Belum ada tempat"
              message='Tidak ada tempat wisata di sekitar sini. Pilih kota lain, atau tambahkan tempat yang kamu tahu.'
              actionLabel="Pilih wilayah lain"
              onAction={() => router.push('/area')}
            />
          )
        }</View>}
      />
    </View>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: colors.bg },
  more: { alignItems: 'center', paddingHorizontal: 20, paddingTop: 8, gap: 12 },
  moreInfo: { fontSize: 12, color: colors.muted, textAlign: 'center' },
  moreBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 18, height: 46, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.primary, backgroundColor: colors.card },
  moreText: { fontSize: 14, fontWeight: '700', color: colors.primary },
  hero: { paddingHorizontal: 20, paddingBottom: 24, borderBottomLeftRadius: radius.xl, borderBottomRightRadius: radius.xl },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  greeting: { fontSize: 14, color: '#CCFBF1', fontWeight: '600' },
  heroTitle: { fontSize: 24, fontWeight: '800', color: '#fff', marginTop: 4, letterSpacing: -0.5 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 52,
    paddingHorizontal: 16,
    marginTop: 18,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    ...shadow.card,
  },
  searchText: { flex: 1, fontSize: 14, color: colors.muted },
  areaPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 14,
    paddingHorizontal: 12,
    height: 32,
    maxWidth: '100%',
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  areaText: { flexShrink: 1, color: '#fff', fontSize: 13, fontWeight: '700' },
  body: { paddingHorizontal: 20 },
  notice: { backgroundColor: colors.tealSoft, borderRadius: radius.sm, padding: 12, marginTop: 16 },
  noticeText: { fontSize: 12, color: colors.text, lineHeight: 17 },
  carousel: { marginHorizontal: -20, paddingLeft: 20 },
  addBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 8,
    padding: 14,
    borderRadius: radius.lg,
    backgroundColor: colors.tealSoft,
  },
  addIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  addTitle: { fontSize: 14, fontWeight: '800', color: colors.text },
  addText: { fontSize: 12, color: colors.muted, marginTop: 2 },
  cardWrap: { paddingHorizontal: 20 },
}));
