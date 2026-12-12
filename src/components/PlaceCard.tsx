import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { RatingInfo } from '../lib/community';
import { formatKm } from '../lib/geo';
import { colors, gradient, radius, shadow, themed } from '../lib/theme';
import type { Place } from '../lib/types';
import { PlaceImage } from './PlaceImage';

type Props = {
  place: Place;
  favorite: boolean;
  /** Jarak garis lurus dari lokasi pengguna / pusat wilayah. */
  distanceKm?: number;
  rating?: RatingInfo;
  /** Kartu persegi untuk carousel (lebar tetap). */
  variant?: 'wide' | 'tall';
  onPress: () => void;
  onToggleFavorite: () => void;
};

export function RatingBadge({ rating }: { rating?: RatingInfo }) {
  if (!rating) {
    return (
      <View style={[styles.rating, styles.ratingNone]}>
        <Ionicons name="star-outline" size={12} color={colors.muted} />
        <Text style={[styles.ratingText, { color: colors.muted }]}>Belum dinilai</Text>
      </View>
    );
  }
  return (
    <View style={styles.rating}>
      <Ionicons name="star" size={12} color={colors.star} />
      <Text style={styles.ratingText}>{rating.avg.toFixed(1).replace('.', ',')}</Text>
    </View>
  );
}

/** Kartu foto besar: nama dan info ditumpuk di atas foto dengan gradasi gelap. */
export function PlaceCard({ place, favorite, distanceKm, rating, variant = 'wide', onPress, onToggleFavorite }: Props) {
  const tall = variant === 'tall';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={`Buka detail ${place.name}`}
      style={({ pressed }) => [styles.card, tall ? styles.tall : styles.wide, pressed && styles.pressed]}
    >
      <PlaceImage place={place} iconSize={56} style={StyleSheet.absoluteFill} />
      <LinearGradient colors={gradient.photoFade} style={styles.fade} pointerEvents="none" />

      <View style={styles.topRow} pointerEvents="box-none">
        <View style={styles.badges}>
          {place.source === 'user' ? (
            <View style={styles.userBadge}>
              <Text style={styles.userBadgeText}>Dari pengguna</Text>
            </View>
          ) : null}
        </View>
        <Pressable
          onPress={onToggleFavorite}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={favorite ? 'Hapus dari favorit' : 'Simpan ke favorit'}
          style={styles.heart}
        >
          <Ionicons name={favorite ? 'heart' : 'heart-outline'} size={20} color={favorite ? colors.danger : colors.text} />
        </Pressable>
      </View>

      <View style={styles.bottom} pointerEvents="none">
        <Text style={styles.name} numberOfLines={2}>
          {place.name}
        </Text>
        <View style={styles.meta}>
          <View style={styles.pill}>
            <Text style={styles.pillText}>{place.category}</Text>
          </View>
          {distanceKm !== undefined ? (
            <View style={styles.distance}>
              <Ionicons name="navigate" size={12} color="#E2E8F0" />
              <Text style={styles.distanceText}>{formatKm(distanceKm)}</Text>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

export function SkeletonCard() {
  return <View style={[styles.card, styles.wide, { backgroundColor: colors.soft }]} />;
}

const styles = themed(() => ({
  ratingNone: { opacity: 0.95 },
  card: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.soft, ...shadow.card },
  wide: { height: 210, marginBottom: 16 },
  tall: { width: 226, height: 300, marginRight: 14 },
  pressed: { transform: [{ scale: 0.985 }], opacity: 0.95 },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '65%' },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', padding: 12 },
  badges: { flexDirection: 'row', gap: 6, flexShrink: 1 },
  rating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.95)',
  },
  ratingText: { fontSize: 12, fontWeight: '800', color: colors.text },
  userBadge: { paddingHorizontal: 9, height: 26, borderRadius: 13, backgroundColor: colors.accent, justifyContent: 'center' },
  userBadgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  heart: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottom: { position: 'absolute', left: 14, right: 14, bottom: 14 },
  name: { fontSize: 19, fontWeight: '800', color: '#fff', letterSpacing: -0.3 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  pill: { paddingHorizontal: 10, height: 24, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.22)', justifyContent: 'center' },
  pillText: { fontSize: 12, color: '#fff', fontWeight: '600' },
  distance: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  distanceText: { fontSize: 12, color: '#E2E8F0', fontWeight: '600' },
}));
