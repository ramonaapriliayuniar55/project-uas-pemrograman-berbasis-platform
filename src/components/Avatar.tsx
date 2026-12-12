import { Image, Text, View } from 'react-native';
import { colors, themed } from '../lib/theme';

type Props = { name?: string; uri?: string; size?: number; ring?: boolean };

/** Foto profil bulat; bila belum ada foto, tampil huruf pertama nama. */
export function Avatar({ name, uri, size = 48, ring }: Props) {
  const initial = (name?.trim()[0] ?? '?').toUpperCase();
  const box = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View style={[styles.box, box, ring && styles.ring]}>
      {uri ? (
        <Image source={{ uri }} style={box} accessibilityLabel={`Foto profil ${name ?? ''}`} />
      ) : (
        <Text style={[styles.initial, { fontSize: size * 0.42 }]}>{initial}</Text>
      )}
    </View>
  );
}

const styles = themed(() => ({
  box: { backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  ring: { borderWidth: 3, borderColor: 'rgba(255,255,255,0.9)' },
  initial: { color: '#fff', fontWeight: '800' },
}));
