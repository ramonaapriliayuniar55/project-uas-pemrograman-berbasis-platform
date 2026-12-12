import { Ionicons } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';
import { themed } from '../lib/theme';

type Props = {
  value: number;
  size?: number;
  /** Bila diisi, bintang bisa diketuk untuk memilih nilai. */
  onChange?: (value: number) => void;
};

const GOLD = '#F59E0B';

export function StarRating({ value, size = 16, onChange }: Props) {
  return (
    <View style={styles.row}>
      {[1, 2, 3, 4, 5].map((n) => {
        const name = value >= n ? 'star' : value >= n - 0.5 ? 'star-half' : 'star-outline';
        const icon = <Ionicons name={name} size={size} color={GOLD} />;
        return onChange ? (
          <Pressable
            key={n}
            onPress={() => onChange(n)}
            hitSlop={4}
            accessibilityRole="button"
            accessibilityLabel={`Beri ${n} bintang`}
          >
            {icon}
          </Pressable>
        ) : (
          <View key={n}>{icon}</View>
        );
      })}
    </View>
  );
}

const styles = themed(() => ({ row: { flexDirection: 'row', gap: 2 } }));
