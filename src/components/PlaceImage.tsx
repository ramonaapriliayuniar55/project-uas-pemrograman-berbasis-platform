import { Ionicons } from '@expo/vector-icons';
import { useState, type ReactNode } from 'react';
import { Image, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { iconForCategory, tintForCategory } from '../lib/category';
import { colors, themed } from '../lib/theme';
import type { Place } from '../lib/types';
import { usePlacePhoto } from '../lib/usePlacePhoto';

type Props = {
  place: Place;
  style?: StyleProp<ViewStyle>;
  iconSize?: number;
  /** URL foto bila sudah diketahui. */
  imageUrl?: string;
  /** Teks kecil di bawah ikon saat tidak ada foto. */
  emptyLabel?: string;
  /** Elemen yang ditumpuk di atas foto (tombol hati, dll). */
  children?: ReactNode;
};

/** Kotak foto tempat wisata. Bila tidak ada foto atau gagal dimuat, tampil ikon kategori. */
export function PlaceImage({ place, style, iconSize = 40, imageUrl, emptyLabel, children }: Props) {
  const source = usePlacePhoto(place, imageUrl);
  const [failedFor, setFailedFor] = useState<string | null>(null);
  const showImage = Boolean(source) && failedFor !== place.xid;

  return (
    <View style={[styles.box, { backgroundColor: tintForCategory(place.category) }, style]}>
      {showImage && source ? (
        <Image
          source={source}
          style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]}
          resizeMode="cover"
          onError={() => setFailedFor(place.xid)}
          accessibilityLabel={`Foto ${place.name}`}
        />
      ) : (
        <>
          <Ionicons name={iconForCategory(place.category)} size={iconSize} color={colors.muted} />
          {emptyLabel ? <Text style={styles.label}>{emptyLabel}</Text> : null}
        </>
      )}
      {children}
    </View>
  );
}

const styles = themed(() => ({
  box: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  label: { color: colors.muted, fontSize: 13, marginTop: 8 },
}));
