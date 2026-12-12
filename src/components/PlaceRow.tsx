import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { colors, radius, themed } from '../lib/theme';
import type { Place } from '../lib/types';
import { PlaceImage } from './PlaceImage';

type Props = { place: Place; onPress: () => void };

export function PlaceRow({ place, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={`Buka detail ${place.name}`}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.85 }]}
    >
      <PlaceImage place={place} iconSize={24} style={styles.thumb} />
      <View style={styles.text}>
        <Text style={styles.name} numberOfLines={1}>
          {place.name}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {place.category}
          {place.subtitle ? ` · ${place.subtitle}` : ''}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.muted} />
    </Pressable>
  );
}

const styles = themed(() => ({
  row: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 8,
    marginBottom: 8,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  thumb: { width: 56, height: 56, borderRadius: radius.sm },
  text: { flex: 1 },
  name: { fontSize: 15, fontWeight: '700', color: colors.text },
  meta: { fontSize: 12, color: colors.muted, marginTop: 4 },
}));
