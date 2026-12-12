import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, Text, TextInput, View, type TextInputProps } from 'react-native';
import { colors, radius, themed } from '../lib/theme';

type Props = TextInputProps & {
  label: string;
  error?: string;
  /** Tampilkan tombol mata untuk menyembunyikan/menampilkan isi. */
  secure?: boolean;
};

export function TextField({ label, error, secure, ...rest }: Props) {
  const [hidden, setHidden] = useState(true);
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.box, Boolean(error) && styles.boxError]}>
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          placeholderTextColor={colors.muted}
          {...rest}
          secureTextEntry={secure ? hidden : false}
          style={styles.input}
        />
        {secure ? (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Tampilkan kata sandi' : 'Sembunyikan kata sandi'}
          >
            <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = themed(() => ({
  wrap: { marginBottom: 16 },
  label: { fontSize: 13, color: colors.muted, marginBottom: 6 },
  box: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    backgroundColor: colors.card,
  },
  boxError: { borderColor: colors.danger, borderWidth: 2 },
  input: { flex: 1, fontSize: 15, color: colors.text, paddingVertical: 10 },
  error: { color: colors.danger, fontSize: 12, marginTop: 6 },
}));
