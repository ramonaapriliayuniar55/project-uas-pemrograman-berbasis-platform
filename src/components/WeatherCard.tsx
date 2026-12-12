import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { colors, radius, themed } from '../lib/theme';
import { describeWeather, shortDay, weatherTip, type Weather } from '../lib/weather';
import { Button } from './Button';

type Props = { weather: Weather | null; loading: boolean; error: string | null; onRetry: () => void };

/** Cuaca saat ini dan prakiraan 7 hari di lokasi wisata. */
export function WeatherCard({ weather, loading, error, onRetry }: Props) {
  if (loading) {
    return (
      <View style={[styles.card, styles.center]}>
        <ActivityIndicator color={colors.primary} />
        <Text style={styles.muted}>Memuat cuaca...</Text>
      </View>
    );
  }
  if (error || !weather) {
    return (
      <View style={styles.card}>
        <Text style={styles.muted}>{error ?? 'Cuaca belum tersedia.'}</Text>
        <Button title="Coba Lagi" variant="secondary" compact onPress={onRetry} style={{ alignSelf: 'flex-start', marginTop: 10 }} />
      </View>
    );
  }
  const now = describeWeather(weather.code);
  return (
    <LinearGradient colors={['#0EA5E9', '#38BDF8']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
      <View style={styles.nowRow}>
        <Ionicons name={now.icon} size={52} color="#fff" />
        <View style={{ flex: 1 }}>
          <Text style={styles.temp}>{weather.temp}°C</Text>
          <Text style={styles.label}>{now.label}</Text>
        </View>
        <View style={styles.side}>
          <Text style={styles.sideText}>Angin {weather.wind} km/j</Text>
          <Text style={styles.sideText}>Lembap {weather.humidity}%</Text>
        </View>
      </View>
      <Text style={styles.tip}>{weatherTip(weather)}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.days}>
        {weather.days.map((d, i) => {
          const w = describeWeather(d.code);
          return (
            <View key={d.date} style={styles.day}>
              <Text style={styles.dayName}>{shortDay(d.date, i)}</Text>
              <Ionicons name={w.icon} size={22} color="#fff" />
              <Text style={styles.dayTemp}>
                {d.max}° <Text style={styles.dayMin}>{d.min}°</Text>
              </Text>
              <Text style={styles.rain}>{d.rain}%</Text>
            </View>
          );
        })}
      </ScrollView>
    </LinearGradient>
  );
}

const styles = themed(() => ({
  card: { padding: 16, borderRadius: radius.lg, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  center: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  muted: { fontSize: 14, color: colors.muted },
  hero: { borderRadius: radius.lg, padding: 16 },
  nowRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  temp: { fontSize: 36, fontWeight: '800', color: '#fff' },
  label: { fontSize: 14, color: '#E0F2FE', fontWeight: '600' },
  side: { alignItems: 'flex-end', gap: 2 },
  sideText: { fontSize: 12, color: '#E0F2FE' },
  tip: { fontSize: 13, color: '#fff', marginTop: 12, lineHeight: 18 },
  days: { gap: 10, marginTop: 14 },
  day: {
    width: 62,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 10,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  dayName: { fontSize: 11, color: '#fff', fontWeight: '700' },
  dayTemp: { fontSize: 13, color: '#fff', fontWeight: '800' },
  dayMin: { color: '#BAE6FD', fontWeight: '600' },
  rain: { fontSize: 11, color: '#BAE6FD' },
}));
