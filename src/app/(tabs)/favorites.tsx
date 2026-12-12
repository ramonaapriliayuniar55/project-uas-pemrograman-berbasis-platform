import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { FlatList, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { PlaceImage } from '../../components/PlaceImage';
import { useFavorites } from '../../context/FavoritesContext';
import { openPlace } from '../../lib/navigation';
import { confirmAction } from '../../lib/confirm';
import { colors, radius, shadow, TAB_SPACE, themed } from '../../lib/theme';
import { favoriteToPlace } from '../../lib/types';

export default function FavoritScreen() {
  const { favorites, loading, error, reload, remove } = useFavorites();

  const confirmRemove = (xid: string) =>
    confirmAction('Hapus dari favorit?', 'Tempat ini akan dihapus dari daftar favoritmu.', 'Hapus', () => void remove(xid));

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <FlatList
        data={favorites}
        keyExtractor={(f) => String(f.xid)}
        contentContainerStyle={styles.list}
        refreshing={loading}
        onRefresh={reload}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.title}>Favorit Saya</Text>
            {favorites.length > 0 ? <Text style={styles.count}>{favorites.length} tempat tersimpan</Text> : null}
          </View>
        }
        renderItem={({ item }) => {
          const place = favoriteToPlace(item);
          return (
            <Pressable
              onPress={() => openPlace(place)}
              accessibilityRole="link"
              accessibilityLabel={`Buka detail ${place.name}`}
              style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
            >
              <PlaceImage place={place} iconSize={28} style={styles.thumb} />
              <View style={styles.info}>
                <Text style={styles.name} numberOfLines={2}>
                  {place.name}
                </Text>
                <Text style={styles.meta} numberOfLines={1}>
                  {place.category}
                </Text>
              </View>
              <Button title="Hapus" variant="secondary" compact onPress={() => confirmRemove(item.xid)} />
            </Pressable>
          );
        }}
        ListEmptyComponent={
          loading ? undefined : error ? (
            <EmptyState
              icon="alert-circle-outline"
              title="Gagal memuat favorit"
              message={error}
              actionLabel="Coba Lagi"
              onAction={() => void reload()}
            />
          ) : (
            <EmptyState
              icon="heart-outline"
              title="Belum ada favorit"
              message="Belum ada favorit. Cari tempat wisata dulu."
              actionLabel="Cari Wisata"
              onAction={() => router.navigate('/search')}
            />
          )
        }
      />
    </SafeAreaView>
  );
}

const styles = themed(() => ({
  safe: { flex: 1, backgroundColor: colors.bg },
  list: { paddingHorizontal: 20, paddingBottom: TAB_SPACE + 16 },
  header: { paddingTop: 12, paddingBottom: 12 },
  title: { fontSize: 24, fontWeight: '800', color: colors.text },
  count: { fontSize: 12, color: colors.muted, marginTop: 4 },
  card: {
    minHeight: 96,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    marginBottom: 12,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    ...shadow.card,
  },
  thumb: { width: 76, height: 76, borderRadius: radius.md },
  info: { flex: 1 },
  name: { fontSize: 15, fontWeight: '700', color: colors.text },
  meta: { fontSize: 12, color: colors.muted, marginTop: 4 },
}));
