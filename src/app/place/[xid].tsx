import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/Button';
import { PhotoGallery } from '../../components/PhotoGallery';
import { StarRating } from '../../components/StarRating';
import { useAuth } from '../../context/AuthContext';
import { useFavorites } from '../../context/FavoritesContext';
import { useLocation } from '../../context/LocationContext';
import { deleteReview, deleteUserPlace, listReviews, type Review } from '../../lib/community';
import { confirmAction, notify } from '../../lib/confirm';
import { emitPlacesChanged } from '../../lib/events';
import type { GalleryPhoto } from '../../lib/gallery';
import { formatDuration, formatKm } from '../../lib/geo';
import { loadDetail, loadGallery } from '../../lib/places';
import { fetchEta, type Eta } from '../../lib/route';
import { colors, radius, shadow, themed } from '../../lib/theme';
import { sourceOfXid, type Place, type PlaceDetail } from '../../lib/types';
import { StaticMap } from '../../components/StaticMap';
import { WeatherCard } from '../../components/WeatherCard';
import { Avatar } from '../../components/Avatar';
import { SectionHeader } from '../../components/SectionHeader';
import { fetchWeather, type Weather } from '../../lib/weather';

export default function DetailWisataScreen() {
  const params = useLocalSearchParams<{ xid: string; name?: string; kategori?: string; lat?: string; lon?: string }>();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { coords, status, refresh } = useLocation();
  const { isFavorite, toggle } = useFavorites();

  const { xid, name, kategori, lat, lon } = params;
  const base = useMemo<Place>(
    () => ({
      xid: String(xid),
      name: name ?? 'Tempat wisata',
      category: kategori ?? 'Wisata',
      lat: Number(lat),
      lon: Number(lon),
      source: sourceOfXid(String(xid)),
    }),
    [xid, name, kategori, lat, lon],
  );

  const [detail, setDetail] = useState<PlaceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [gallery, setGallery] = useState<GalleryPhoto[] | null>(null);
  const [reviews, setReviews] = useState<Review[] | null>(null);
  const [reviewsError, setReviewsError] = useState<string | null>(null);
  const [eta, setEta] = useState<Eta | null>(null);
  const [etaLoading, setEtaLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [mode, setMode] = useState<'car' | 'motor' | 'transit'>('car');
  const [weather, setWeather] = useState<Weather | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(true);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [weatherTry, setWeatherTry] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    loadDetail(base)
      .then((d) => active && setDetail(d))
      .catch((e: unknown) => active && setError(e instanceof Error ? e.message : 'Gagal memuat detail.'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [base, attempt]);

  const place: PlaceDetail = detail ?? base;
  const hasCoords = Number.isFinite(place.lat) && Number.isFinite(place.lon);
  const favorite = isFavorite(place.xid);

  // Estimasi waktu tempuh dari lokasi pengguna.
  const myLat = coords?.lat;
  const myLon = coords?.lon;
  useEffect(() => {
    if (myLat === undefined || myLon === undefined || !hasCoords) {
      setEta(null);
      return;
    }
    let active = true;
    setEtaLoading(true);
    fetchEta({ lat: myLat, lon: myLon }, { lat: place.lat, lon: place.lon })
      .then((r) => active && setEta(r))
      .finally(() => active && setEtaLoading(false));
    return () => {
      active = false;
    };
  }, [myLat, myLon, hasCoords, place.lat, place.lon]);

  // Cuaca dan fasilitas di lokasi wisata.
  useEffect(() => {
    if (!hasCoords) return;
    let active = true;
    setWeatherLoading(true);
    setWeatherError(null);
    fetchWeather({ lat: place.lat, lon: place.lon })
      .then((w) => active && setWeather(w))
      .catch((e: unknown) => active && setWeatherError(e instanceof Error ? e.message : 'Gagal memuat cuaca.'))
      .finally(() => active && setWeatherLoading(false));
    return () => {
      active = false;
    };
  }, [hasCoords, place.lat, place.lon, weatherTry]);


  // Foto dimuat tiap layar ini tampil, jadi foto yang baru ditambahkan langsung muncul.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      loadGallery(base)
        .then((g) => active && setGallery(g))
        .catch(() => active && setGallery((cur) => cur ?? []));
      return () => {
        active = false;
      };
    }, [base]),
  );


  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const onToggle = async () => {
    setSaving(true);
    await toggle(place);
    setSaving(false);
  };

  const openRoute = () => {
    void Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lon}`);
  };

  const openTransit = () => {
    const from = myLat !== undefined && myLon !== undefined ? `&origin=${myLat},${myLon}` : '';
    void Linking.openURL(`https://www.google.com/maps/dir/?api=1${from}&destination=${place.lat},${place.lon}&travelmode=transit`);
  };

  const addPhoto = () => {
    if (!user) return;
    router.push({ pathname: '/add-photo', params: { xid: place.xid, name: place.name } });
  };

  const addToTrip = () =>
    router.push({
      pathname: '/add-to-trip',
      params: {
        xid: place.xid,
        name: place.name,
        kategori: place.category,
        lat: String(place.lat),
        lon: String(place.lon),
        imageUrl: (gallery?.[0]?.source as { uri?: string } | undefined)?.uri ?? '',
      },
    });


  const writeReview = () =>
    router.push({ pathname: '/write-review', params: { xid: place.xid, name: place.name } });

  const removeReview = (id: string) =>
    confirmAction('Hapus ulasan?', 'Ulasanmu akan dihapus.', 'Hapus', () => {
      deleteReview(id)
        .then(() => setReviews((list) => (list ?? []).filter((r) => r.id !== id)))
        .catch((e: unknown) => notify('Belum terhapus', e instanceof Error ? e.message : 'Coba lagi.'));
    });

  const removePlace = () =>
    confirmAction('Hapus tempat ini?', 'Tempat yang kamu tambahkan akan dihapus untuk semua pengguna.', 'Hapus', () => {
      deleteUserPlace(place.xid)
        .then(() => {
          emitPlacesChanged();
          goBack();
        })
        .catch((e: unknown) => notify('Belum terhapus', e instanceof Error ? e.message : 'Coba lagi.'));
    });

  const sections = place.sections ?? [];
  const fullLength = sections.reduce((n, s) => n + s.text.length, 0);
  const collapsible = fullLength > 900;
  const shownSections = collapsible && !expanded ? sections.slice(0, 1) : sections;

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 + insets.bottom }}>
        <PhotoGallery place={place} photos={gallery} height={340}>
          <Pressable
            onPress={goBack}
            style={[styles.circle, { top: insets.top + 8, left: 16 }]}
            accessibilityRole="button"
            accessibilityLabel="Kembali"
          >
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </Pressable>
          <Pressable
            onPress={onToggle}
            style={[styles.circle, { top: insets.top + 8, right: 16 }]}
            accessibilityRole="button"
            accessibilityLabel={favorite ? 'Hapus dari favorit' : 'Simpan ke favorit'}
          >
            <Ionicons name={favorite ? 'heart' : 'heart-outline'} size={22} color={favorite ? colors.danger : colors.text} />
          </Pressable>
        </PhotoGallery>

        <View style={styles.body}>
          <Text style={styles.name}>{place.name}</Text>
          {place.subtitle ? <Text style={styles.subtitle}>{place.subtitle}</Text> : null}
          <View style={styles.meta}>
            <View style={styles.pill}>
              <Text style={styles.pillText}>{place.category}</Text>
            </View>
            <Pressable
              onPress={addPhoto}
              style={styles.addPhoto}
              accessibilityRole="button"
              accessibilityLabel="Tambah foto tempat ini"
            >
              <Ionicons name="camera-outline" size={16} color={colors.primaryDark} />
              <Text style={styles.addPhotoText}>Tambah foto</Text>
            </Pressable>
          </View>
          {place.source === 'featured' ? <Text style={styles.address}>Koordinat perkiraan; gunakan peta untuk memastikan titiknya.</Text> : null}
          {place.address ? <Text style={styles.address}>{place.address}</Text> : null}

          <Text style={styles.section}>Tentang tempat ini</Text>
          {loading ? (
            <ActivityIndicator color={colors.primary} style={{ alignSelf: 'flex-start' }} />
          ) : error ? (
            <View>
              <Text style={styles.muted}>{error}</Text>
              <Button title="Coba Lagi" variant="secondary" compact onPress={() => setAttempt((n) => n + 1)} style={styles.retry} />
            </View>
          ) : sections.length === 0 ? (
            <Text style={styles.muted}>Deskripsi belum tersedia.</Text>
          ) : (
            <View>
              {shownSections.map((s, i) => (
                <View key={i}>
                  {s.title ? <Text style={styles.subSection}>{s.title}</Text> : null}
                  <Text style={styles.desc}>{s.text}</Text>
                </View>
              ))}
              {collapsible ? (
                <Pressable onPress={() => setExpanded((v) => !v)} accessibilityRole="button">
                  <Text style={styles.link}>{expanded ? 'Tampilkan lebih sedikit' : 'Baca selengkapnya'}</Text>
                </Pressable>
              ) : null}
              {place.sourceLabel ? (
                <Text style={styles.source}>
                  Sumber: {place.sourceLabel}
                  {place.sourceUrl ? (
                    <Text style={styles.link} onPress={() => void Linking.openURL(place.sourceUrl as string)}>
                      {' '}
                      · Buka artikel
                    </Text>
                  ) : null}
                </Text>
              ) : null}
            </View>
          )}

          {gallery && gallery.length > 1 ? (
            <>
              <SectionHeader title={`Galeri foto (${gallery.length})`} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.thumbs}>
                {gallery.slice(0, 14).map((g, i) => (
                  <Image key={i} source={g.source} style={styles.thumb} resizeMode="cover" />
                ))}
              </ScrollView>
            </>
          ) : null}

          <SectionHeader title="Cuaca di lokasi" />
          <WeatherCard weather={weather} loading={weatherLoading} error={weatherError} onRetry={() => setWeatherTry((n) => n + 1)} />

          <Text style={styles.section}>Lokasi dan estimasi perjalanan</Text>
          {hasCoords ? (
            <>
              <View style={styles.locCard}>
                <StaticMap lat={place.lat} lon={place.lon} onPress={openRoute} />
          <View style={styles.modes}>
            {(
              [
                ['car', 'Mobil'],
                ['motor', 'Motor'],
                ['transit', 'Transportasi umum'],
              ] as const
            ).map(([key, label]) => (
              <Pressable
                key={key}
                onPress={() => setMode(key)}
                style={[styles.modeChip, mode === key && styles.modeChipOn]}
                accessibilityRole="button"
                accessibilityState={{ selected: mode === key }}
              >
                <Text style={[styles.modeText, mode === key && styles.modeTextOn]}>{label}</Text>
              </Pressable>
            ))}
          </View>
          {mode === 'transit' ? (
            <View style={[styles.etaBox, styles.etaInCard]}>
              <Ionicons name="bus-outline" size={24} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.etaTitle}>Transportasi umum</Text>
                <Text style={styles.etaSub}>
                  Waktu dan jadwal bus atau kereta berbeda tiap kota dan jam, jadi dihitung langsung oleh Google Maps.
                </Text>
                <Pressable onPress={openTransit} accessibilityRole="button">
                  <Text style={styles.etaLink}>Lihat rute transportasi umum</Text>
                </Pressable>
              </View>
            </View>
          ) : hasCoords ? (
            <View style={[styles.etaBox, styles.etaInCard]}>
              {mode === 'motor' ? (
                <MaterialCommunityIcons name="motorbike" size={26} color={colors.primary} />
              ) : (
                <Ionicons name="car-outline" size={24} color={colors.primary} />
              )}
              <View style={{ flex: 1 }}>
                {myLat === undefined ? (
                  <>
                    <Text style={styles.etaTitle}>Estimasi waktu tempuh</Text>
                    <Text style={styles.etaSub}>
                      {status === 'denied'
                        ? 'Izin lokasi ditolak. Aktifkan izin lokasi untuk melihat estimasi.'
                        : status === 'loading'
                          ? 'Mencari lokasimu...'
                          : 'Lokasimu belum didapat.'}
                    </Text>
                    {status !== 'loading' ? (
                      <Pressable onPress={() => void refresh()} accessibilityRole="button">
                        <Text style={styles.etaLink}>Coba lagi</Text>
                      </Pressable>
                    ) : null}
                  </>
                ) : etaLoading || !eta ? (
                  <>
                    <Text style={styles.etaTitle}>Menghitung estimasi...</Text>
                    <ActivityIndicator color={colors.primary} style={{ alignSelf: 'flex-start', marginTop: 4 }} />
                  </>
                ) : eta.kind === 'far' ? (
                  <>
                    <Text style={styles.etaTitle}>Jauh dari lokasimu</Text>
                    <Text style={styles.etaSub}>
                      Sekitar {formatKm(eta.km)} garis lurus. Perjalanan darat tidak praktis, pertimbangkan pesawat.
                    </Text>
                  </>
                ) : eta.kind === 'none' ? (
                  <>
                    <Text style={styles.etaTitle}>Rute darat tidak ditemukan</Text>
                    <Text style={styles.etaSub}>
                      Jarak garis lurus {formatKm(eta.km)}. Mungkin berbeda pulau; butuh kapal atau pesawat.
                    </Text>
                  </>
                ) : (
                  <>
                    <Text style={styles.etaTitle}>
                      {eta.kind === 'estimate' || mode === 'motor' ? '± ' : ''}
                      {formatDuration(mode === 'motor' ? Math.max(1, Math.round(eta.minutes * 0.85)) : eta.minutes)} naik {mode === 'motor' ? 'motor' : 'mobil'}
                    </Text>
                    <Text style={styles.etaSub}>
                      {formatKm(eta.km)} dari lokasimu
                      {eta.kind === 'estimate' ? ' (perkiraan kasar, rute jalan belum bisa dihitung)' : mode === 'motor' ? ' · perkiraan, motor biasanya sedikit lebih cepat dari mobil' : ' · belum memperhitungkan kemacetan'}
                    </Text>
                  </>
                )}
              </View>
            </View>
          ) : null}

              </View>
              <Text style={styles.coords}>
                Lat {place.lat.toFixed(4)}, Lon {place.lon.toFixed(4)}
              </Text>
              <Button title="Buka rute di aplikasi peta" variant="secondary" compact onPress={openRoute} style={styles.retry} />
            </>
          ) : (
            <Text style={styles.muted}>Koordinat belum tersedia.</Text>
          )}

          {place.source === 'user' && user?.id === place.ownerId ? (
            <Button title="Hapus tempat ini" variant="secondary" compact onPress={removePlace} style={[styles.retry, { marginTop: 24 }]} />
          ) : null}

          <Text style={styles.attribution}>
            Deskripsi: Wikipedia (CC BY-SA) · Foto: Wikimedia Commons dan pengguna · Peta: Esri · Rute: OpenStreetMap
          </Text>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: 12 + insets.bottom }]}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Button title="+ Rencana" variant="secondary" onPress={addToTrip} style={{ flex: 1 }} />
          <Button
            title={favorite ? 'Favorit ✓' : 'Favorit'}
            variant={favorite ? 'secondary' : 'primary'}
            loading={saving}
            onPress={onToggle}
            style={{ flex: 1 }}
          />
        </View>
      </View>
    </View>
  );
}

const styles = themed(() => ({
  addPhoto: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, height: 30, borderRadius: radius.pill, backgroundColor: colors.tealSoft },
  addPhotoText: { fontSize: 12, fontWeight: '800', color: colors.primaryDark },
  modes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 10 },
  modeChip: { paddingHorizontal: 14, height: 36, justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  modeChipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  modeText: { fontSize: 13, fontWeight: '600', color: colors.text },
  modeTextOn: { color: '#fff', fontWeight: '800' },
  locCard: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.card, ...shadow.card },
  etaInCard: { marginTop: 0, marginBottom: 0, borderWidth: 0, borderRadius: 0 },
  thumbs: { marginHorizontal: -20, paddingLeft: 20 },
  thumb: { width: 150, height: 104, borderRadius: radius.md, marginRight: 10, backgroundColor: colors.soft },
  root: { flex: 1, backgroundColor: colors.bg },
  circle: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { padding: 20, marginTop: -28, backgroundColor: colors.bg, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl },
  name: { fontSize: 22, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 14, color: colors.muted, marginTop: 4 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10 },
  pill: { backgroundColor: colors.tealSoft, paddingHorizontal: 10, height: 24, borderRadius: radius.pill, justifyContent: 'center' },
  pillText: { fontSize: 12, color: colors.primary, fontWeight: '600' },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ratingText: { fontSize: 13, color: colors.muted },
  address: { fontSize: 13, color: colors.muted, marginTop: 8 },
  etaBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    marginTop: 16,
    backgroundColor: colors.tealSoft,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  etaTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  etaSub: { fontSize: 12, color: colors.muted, marginTop: 2, lineHeight: 17 },
  etaLink: { fontSize: 13, fontWeight: '600', color: colors.primary, marginTop: 6 },
  section: { fontSize: 18, fontWeight: '700', color: colors.text, marginTop: 24, marginBottom: 8 },
  subSection: { fontSize: 15, fontWeight: '700', color: colors.text, marginTop: 14, marginBottom: 4 },
  desc: { fontSize: 14, lineHeight: 22, color: colors.text },
  muted: { fontSize: 14, color: colors.muted },
  link: { fontSize: 13, fontWeight: '600', color: colors.primary, marginTop: 10 },
  source: { fontSize: 12, color: colors.muted, marginTop: 14 },
  coords: { fontSize: 13, color: colors.muted, marginTop: 8 },
  retry: { alignSelf: 'flex-start', marginTop: 10 },
  reviewHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 28 },
  review: {
    padding: 12,
    marginTop: 12,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  reviewTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontWeight: '800' },
  reviewName: { fontSize: 14, fontWeight: '700', color: colors.text },
  reviewMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  reviewDate: { fontSize: 11, color: colors.muted },
  reviewText: { fontSize: 14, lineHeight: 20, color: colors.text, marginTop: 10 },
  reviewPhotos: { gap: 8, marginTop: 10 },
  reviewPhoto: { width: 96, height: 96, borderRadius: radius.sm, backgroundColor: colors.soft },
  attribution: { fontSize: 11, color: colors.muted, marginTop: 28, textAlign: 'center', lineHeight: 16 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 14, marginTop: 12, backgroundColor: colors.card, borderRadius: radius.lg, ...shadow.card },
  big: { fontSize: 34, fontWeight: '800', color: colors.text },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  barLabel: { width: 10, fontSize: 11, color: colors.muted },
  barTrack: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.soft, overflow: 'hidden' },
  barFill: { height: 6, backgroundColor: colors.star },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: colors.bg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
}));
