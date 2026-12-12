import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar } from '../../components/Avatar';
import { DemoBanner } from '../../components/DemoBanner';
import { useAuth } from '../../context/AuthContext';
import { useFavorites } from '../../context/FavoritesContext';
import { useTheme, type ThemeMode } from '../../context/ThemeContext';
import { countMine } from '../../lib/community';
import { confirmAction } from '../../lib/confirm';
import { onPlacesChanged, onTripsChanged } from '../../lib/events';
import { colors, gradient, radius, shadow, TAB_SPACE, themed } from '../../lib/theme';
import { listTrips } from '../../lib/trips';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

function InfoRow({ icon, label, value }: { icon: IconName; label: string; value?: string }) {
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon} size={18} color={colors.primary} />
      <View style={{ flex: 1 }}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={[styles.infoValue, !value && { color: colors.muted }]}>{value || 'Belum diisi'}</Text>
      </View>
    </View>
  );
}

function MenuRow({ icon, label, onPress, danger }: { icon: IconName; label: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable onPress={onPress} style={styles.menu} accessibilityRole="button" accessibilityLabel={label}>
      <Ionicons name={icon} size={20} color={danger ? colors.danger : colors.primary} />
      <Text style={[styles.menuText, danger && { color: colors.danger }]}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </Pressable>
  );
}

const THEME_OPTIONS: Array<{ mode: ThemeMode; label: string; icon: IconName }> = [
  { mode: 'light', label: 'Terang', icon: 'sunny-outline' },
  { mode: 'dark', label: 'Gelap', icon: 'moon-outline' },
  { mode: 'system', label: 'Ikuti HP', icon: 'phone-portrait-outline' },
];

export default function ProfilScreen() {
  const { mode, setMode } = useTheme();
  const insets = useSafeAreaInsets();
  const { user, signOut } = useAuth();
  const { favorites } = useFavorites();
  const [stats, setStats] = useState({ reviews: 0, places: 0, trips: 0 });

  const load = useCallback(async () => {
    if (!user) return;
    const [mine, trips] = await Promise.all([
      countMine(user.id).catch(() => ({ reviews: 0, places: 0 })),
      listTrips(user.id).catch(() => []),
    ]);
    setStats({ ...mine, trips: trips.length });
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    const a = onPlacesChanged(() => void load());
    const b = onTripsChanged(() => void load());
    return () => {
      a();
      b();
    };
  }, [load]);

  const logout = () =>
    confirmAction('Keluar dari akun?', 'Kamu perlu masuk lagi untuk membuka favorit dan menulis ulasan.', 'Keluar', () => {
      void signOut();
    });

  const items: [string, number][] = [
    ['Favorit', favorites.length],
    ['Ulasan', stats.reviews],
    ['Rencana', stats.trips],
    ['Tempat', stats.places],
  ];

  return (
    <ScrollView style={styles.root} contentContainerStyle={{ paddingBottom: TAB_SPACE + 16 }}>
      <LinearGradient colors={gradient.brand} style={[styles.header, { paddingTop: insets.top + 20 }]}>
        <Avatar name={user?.nama} uri={user?.avatarUrl} size={88} ring />
        <Text style={styles.name} numberOfLines={1}>
          {user?.nama}
        </Text>
        <Text style={styles.email} numberOfLines={1}>
          {user?.email}
        </Text>
      </LinearGradient>

      <View style={styles.body}>
        <View style={styles.stats}>
          {items.map(([label, n]) => (
            <View key={label} style={styles.stat}>
              <Text style={styles.statNumber}>{n}</Text>
              <Text style={styles.statLabel}>{label}</Text>
            </View>
          ))}
        </View>

        <DemoBanner />

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Informasi pribadi</Text>
          <InfoRow icon="person-outline" label="Nama" value={user?.nama} />
          <InfoRow icon="mail-outline" label="Email" value={user?.email} />
          <InfoRow icon="call-outline" label="Nomor HP" value={user?.phone} />
          <InfoRow icon="location-outline" label="Kota asal" value={user?.city} />
          <InfoRow icon="chatbubble-ellipses-outline" label="Tentang saya" value={user?.bio} />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Tampilan</Text>
          <View style={styles.themeRow}>
            {THEME_OPTIONS.map((o) => (
              <Pressable
                key={o.mode}
                onPress={() => setMode(o.mode)}
                style={[styles.themeChip, mode === o.mode && styles.themeChipOn]}
                accessibilityRole="button"
                accessibilityState={{ selected: mode === o.mode }}
                accessibilityLabel={`Tema ${o.label}`}
              >
                <Ionicons name={o.icon} size={18} color={mode === o.mode ? '#fff' : colors.muted} />
                <Text style={[styles.themeText, mode === o.mode && { color: '#fff' }]}>{o.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.card}>
          <MenuRow icon="create-outline" label="Edit profil" onPress={() => router.push('/edit-profile')} />
          <MenuRow icon="calendar-outline" label="Rencana perjalanan" onPress={() => router.push('/trips')} />
          <MenuRow icon="add-circle-outline" label="Tambah tempat wisata baru" onPress={() => router.push('/add-place')} />
          <MenuRow icon="log-out-outline" label="Keluar" danger onPress={logout} />
        </View>

        <View style={styles.about}>
          <Ionicons name="information-circle-outline" size={18} color={colors.muted} />
          <Text style={styles.aboutText}>
            Sumber data: Wikipedia (CC BY-SA), foto dari Wikimedia Commons dan pengguna, peta dan fasilitas dari OpenStreetMap,
            cuaca dari Open-Meteo. Perkiraan waktu tempuh bersifat kasar.
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { alignItems: 'center', paddingBottom: 56, paddingHorizontal: 20, borderBottomLeftRadius: radius.xl, borderBottomRightRadius: radius.xl },
  name: { fontSize: 22, fontWeight: '800', color: '#fff', marginTop: 12 },
  email: { fontSize: 13, color: '#CCFBF1', marginTop: 2 },
  body: { paddingHorizontal: 20, marginTop: -36 },
  stats: { flexDirection: 'row', backgroundColor: colors.card, borderRadius: radius.lg, paddingVertical: 14, marginBottom: 16, ...shadow.card },
  stat: { flex: 1, alignItems: 'center' },
  statNumber: { fontSize: 20, fontWeight: '800', color: colors.primary },
  statLabel: { fontSize: 11, color: colors.muted, marginTop: 2 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, marginBottom: 16, ...shadow.card },
  cardTitle: { fontSize: 15, fontWeight: '800', color: colors.text, marginBottom: 8 },
  infoRow: { flexDirection: 'row', gap: 12, paddingVertical: 8 },
  infoLabel: { fontSize: 11, color: colors.muted },
  infoValue: { fontSize: 14, color: colors.text, marginTop: 1 },
  menu: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13 },
  menuText: { flex: 1, fontSize: 15, color: colors.text, fontWeight: '600' },
  themeRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  themeChip: { flex: 1, height: 64, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: 4, backgroundColor: colors.soft },
  themeChipOn: { backgroundColor: colors.primary },
  themeText: { fontSize: 12, fontWeight: '700', color: colors.muted },
  about: { flexDirection: 'row', gap: 8 },
  aboutText: { flex: 1, fontSize: 12, color: colors.muted, lineHeight: 18 },
}));
