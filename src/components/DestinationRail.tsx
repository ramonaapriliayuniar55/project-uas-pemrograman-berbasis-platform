import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, gradient, radius, shadow, themed } from '../lib/theme';
import { usePageImages, WORLD_DESTINATIONS, type Destination } from '../lib/worldPhotos';

type Props = { activeName?: string; onPick: (d: Destination) => void };

/** Deretan kartu destinasi dunia (foto dari Wikipedia). Ketuk satu untuk menjelajah wisata di sana. */
export function DestinationRail({ activeName, onPick }: Props) {
  const photos = usePageImages(WORLD_DESTINATIONS.map((d) => d.wiki), 600);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rail}>
      {WORLD_DESTINATIONS.map((d) => {
        const uri = photos[d.wiki];
        const active = activeName === d.name;
        return (
          <Pressable
            key={d.name}
            onPress={() => onPick(d)}
            style={[styles.card, active && styles.cardActive]}
            accessibilityRole="button"
            accessibilityLabel={`Jelajahi ${d.label}`}
          >
            {uri ? (
              <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
            ) : (
              <LinearGradient colors={gradient.brand} style={[StyleSheet.absoluteFill, styles.empty]}>
                <Ionicons name="earth" size={32} color="rgba(255,255,255,0.7)" />
              </LinearGradient>
            )}
            <LinearGradient colors={gradient.photoFade} style={styles.fade} pointerEvents="none" />
            <View style={styles.text} pointerEvents="none">
              <Text style={styles.name} numberOfLines={1}>
                {d.name}
              </Text>
              <Text style={styles.country} numberOfLines={1}>
                {d.label.split(', ').slice(-1)[0]}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = themed(() => ({
  rail: { marginHorizontal: -20, paddingLeft: 20 },
  card: { width: 132, height: 172, borderRadius: radius.lg, overflow: 'hidden', marginRight: 12, backgroundColor: colors.soft, ...shadow.card },
  cardActive: { borderWidth: 3, borderColor: colors.accent },
  empty: { alignItems: 'center', justifyContent: 'center' },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '60%' },
  text: { position: 'absolute', left: 12, right: 12, bottom: 12 },
  name: { color: '#fff', fontSize: 16, fontWeight: '800' },
  country: { color: '#E2E8F0', fontSize: 12, marginTop: 2 },
}));
