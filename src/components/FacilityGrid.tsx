import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Text, View } from 'react-native';
import { FACILITY_META, FACILITY_ORDER, type FacilityResult } from '../lib/facilities';
import { colors, radius, themed } from '../lib/theme';
import { Button } from './Button';

type Props = {
  /** Data OpenStreetMap di sekitar tempat (tempat dari Wikipedia / pilihan). */
  nearby: FacilityResult | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  /** Fasilitas yang dicatat pemilik (tempat dari pengguna). Bila ada, dipakai menggantikan data OSM. */
  declared?: string[];
  info?: string;
};

function distance(m: number): string {
  return m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`;
}

export function FacilityGrid({ nearby, loading, error, onRetry, declared, info }: Props) {
  if (declared) {
    return (
      <View>
        {info ? (
          <View style={styles.infoBox}>
            <Ionicons name="time-outline" size={18} color={colors.primary} />
            <Text style={styles.infoText}>{info}</Text>
          </View>
        ) : null}
        {declared.length === 0 ? (
          <Text style={styles.muted}>Pemilik belum mencatat fasilitas.</Text>
        ) : (
          <View style={styles.wrap}>
            {declared.map((f) => (
              <View key={f} style={styles.tag}>
                <Ionicons name="checkmark-circle" size={16} color={colors.primary} />
                <Text style={styles.tagText}>{f}</Text>
              </View>
            ))}
          </View>
        )}
        <Text style={styles.note}>Fasilitas dicatat oleh penambah tempat ini.</Text>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.primary} />
        <Text style={styles.muted}>Mencari fasilitas di sekitar...</Text>
      </View>
    );
  }
  if (error || !nearby) {
    return (
      <View>
        <Text style={styles.muted}>{error ?? 'Data fasilitas belum tersedia.'}</Text>
        <Button title="Coba Lagi" variant="secondary" compact onPress={onRetry} style={{ alignSelf: 'flex-start', marginTop: 10 }} />
      </View>
    );
  }
  return (
    <View>
      <View style={styles.grid}>
        {FACILITY_ORDER.map((key) => {
          const meta = FACILITY_META[key];
          const f = nearby[key];
          return (
            <View key={key} style={[styles.tile, f ? styles.tileOn : styles.tileOff]}>
              <Ionicons name={meta.icon} size={22} color={f ? colors.primary : '#94A3B8'} />
              <Text style={[styles.tileLabel, !f && { color: '#94A3B8' }]} numberOfLines={1}>
                {meta.label}
              </Text>
              <Text style={[styles.tileSub, !f && { color: '#94A3B8' }]}>{f ? `${distance(f.nearestM)} · ${f.count}` : 'Belum tercatat'}</Text>
            </View>
          );
        })}
      </View>
      <Text style={styles.note}>Dalam radius 500 m, data OpenStreetMap. Bisa belum lengkap; jarak dihitung garis lurus.</Text>
    </View>
  );
}

const styles = themed(() => ({
  muted: { fontSize: 14, color: colors.muted },
  loading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: '31%', flexGrow: 1, minWidth: 98, padding: 12, borderRadius: radius.md, gap: 4 },
  tileOn: { backgroundColor: colors.tealSoft },
  tileOff: { backgroundColor: colors.soft },
  tileLabel: { fontSize: 12, fontWeight: '700', color: colors.text },
  tileSub: { fontSize: 11, color: colors.muted },
  note: { fontSize: 11, color: colors.muted, marginTop: 10, lineHeight: 16 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 34, borderRadius: radius.pill, backgroundColor: colors.tealSoft },
  tagText: { fontSize: 13, color: colors.primaryDark, fontWeight: '600' },
  infoBox: { flexDirection: 'row', gap: 8, padding: 12, marginBottom: 12, borderRadius: radius.md, backgroundColor: colors.tealSoft },
  infoText: { flex: 1, fontSize: 13, color: colors.text, lineHeight: 19 },
}));
