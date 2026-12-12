import { Ionicons } from '@expo/vector-icons';
import { useRef, useState, type ReactNode } from 'react';
import {
  FlatList,
  Image,
  Modal,
  Pressable,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { iconForCategory, tintForCategory } from '../lib/category';
import type { GalleryPhoto } from '../lib/gallery';
import { colors, themed } from '../lib/theme';
import type { Place } from '../lib/types';
import { StaticMap } from './StaticMap';

type Props = {
  place: Place;
  /** null = masih dimuat. */
  photos: GalleryPhoto[] | null;
  height?: number;
  /** Tombol-tombol yang ditumpuk di atas foto (kembali, hati). */
  children?: ReactNode;
};

/** Foto utama yang bisa digeser, dengan penghitung dan tampilan layar penuh saat diketuk. */
export function PhotoGallery({ place, photos, height = 280, children }: Props) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const [viewer, setViewer] = useState<number | null>(null);
  const [failed, setFailed] = useState<Set<number>>(new Set());
  const list = photos ?? [];
  const viewerRef = useRef<FlatList<GalleryPhoto>>(null);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    setIndex(Math.round(e.nativeEvent.contentOffset.x / width));
  };

  // Tanpa foto: tampilkan peta lokasi (selalu tersedia) lengkap dengan ajakan menambah foto.
  const placeholder = (label: string) => (
    <View style={{ width, height, backgroundColor: tintForCategory(place.category) }}>
      {Number.isFinite(place.lat) && Number.isFinite(place.lon) ? (
        <StaticMap lat={place.lat} lon={place.lon} zoom={16} height={height} />
      ) : (
        <View style={[styles.empty, { width, height }]}>
          <Ionicons name={iconForCategory(place.category)} size={56} color={colors.muted} />
        </View>
      )}
      <View style={styles.emptyBadge} pointerEvents="none">
        <Ionicons name="camera-outline" size={14} color={colors.muted} />
        <Text style={styles.emptyText}>{label}</Text>
      </View>
    </View>
  );

  return (
    <View style={{ height }}>
      {list.length === 0 ? (
        placeholder(photos === null ? 'Memuat foto...' : 'Foto belum tersedia')
      ) : (
        <FlatList
          data={list}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          keyExtractor={(_, i) => String(i)}
          onMomentumScrollEnd={onScroll}
          renderItem={({ item, index: i }) =>
            failed.has(i) ? (
              placeholder('Foto tidak dapat dimuat')
            ) : (
              <Pressable onPress={() => setViewer(i)} accessibilityRole="imagebutton" accessibilityLabel={`Foto ${i + 1} ${place.name}`}>
                <Image
                  source={item.source}
                  style={{ width, height }}
                  resizeMode="cover"
                  onError={() => setFailed((s) => new Set(s).add(i))}
                />
              </Pressable>
            )
          }
        />
      )}
      {list.length > 1 ? (
        <View style={styles.counter} pointerEvents="none">
          <Ionicons name="images-outline" size={14} color="#fff" />
          <Text style={styles.counterText}>
            {index + 1}/{list.length}
          </Text>
        </View>
      ) : null}
      {children}

      <Modal visible={viewer !== null} animationType="fade" onRequestClose={() => setViewer(null)} statusBarTranslucent>
        <View style={styles.viewer}>
          {viewer !== null ? (
            <FlatList
              ref={viewerRef}
              data={list}
              horizontal
              pagingEnabled
              initialScrollIndex={viewer}
              getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
              keyExtractor={(_, i) => String(i)}
              showsHorizontalScrollIndicator={false}
              renderItem={({ item }) => (
                <View style={{ width, flex: 1, justifyContent: 'center' }}>
                  <Image source={item.source} style={{ width, height: '70%' }} resizeMode="contain" />
                  {item.caption ? (
                    <Text style={styles.caption} numberOfLines={5}>
                      {item.caption}
                    </Text>
                  ) : null}
                </View>
              )}
            />
          ) : null}
          <Pressable
            onPress={() => setViewer(null)}
            style={[styles.close, { top: insets.top + 12 }]}
            accessibilityRole="button"
            accessibilityLabel="Tutup foto"
          >
            <Ionicons name="close" size={24} color="#fff" />
          </Pressable>
        </View>
      </Modal>
    </View>
  );
}

const styles = themed(() => ({
  emptyBadge: { position: 'absolute', left: 16, bottom: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.92)' },
  empty: { alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: colors.muted, fontSize: 13, marginTop: 8 },
  counter: {
    position: 'absolute',
    right: 16,
    bottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  counterText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  viewer: { flex: 1, backgroundColor: '#000' },
  caption: { color: '#E2E8F0', fontSize: 12, lineHeight: 17, paddingHorizontal: 20, marginTop: 12 },
  close: {
    position: 'absolute',
    right: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
