import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import type { PickedPhoto } from '../lib/community';
import { notify } from '../lib/confirm';
import { colors, radius, themed } from '../lib/theme';

type Props = {
  photos: PickedPhoto[];
  onChange: (photos: PickedPhoto[]) => void;
  max?: number;
};

/** Memilih foto dari galeri ponsel (beberapa sekaligus), dengan tombol hapus di tiap foto. */
export function PhotoPicker({ photos, onChange, max = 6 }: Props) {
  const remaining = max - photos.length;

  const pick = async () => {
    if (remaining <= 0) return;
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: remaining,
        quality: 0.5, // dikompres agar unggahan tidak berat
        base64: true,
      });
      if (res.canceled) return;
      const added = res.assets.slice(0, remaining).map((a) => ({ uri: a.uri, base64: a.base64, mime: a.mimeType }));
      onChange([...photos, ...added]);
    } catch {
      notify('Foto tidak dapat dibuka', 'Izinkan akses foto untuk aplikasi ini di pengaturan ponsel, lalu coba lagi.');
    }
  };

  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {photos.map((p, i) => (
          <View key={`${p.uri}-${i}`} style={styles.thumbWrap}>
            <Image source={{ uri: p.uri }} style={styles.thumb} />
            <Pressable
              onPress={() => onChange(photos.filter((_, idx) => idx !== i))}
              style={styles.remove}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Hapus foto"
            >
              <Ionicons name="close" size={14} color="#fff" />
            </Pressable>
          </View>
        ))}
        {remaining > 0 ? (
          <Pressable onPress={pick} style={styles.add} accessibilityRole="button" accessibilityLabel="Tambah foto">
            <Ionicons name="camera-outline" size={26} color={colors.primary} />
            <Text style={styles.addText}>Tambah foto</Text>
          </Pressable>
        ) : null}
      </ScrollView>
      <Text style={styles.hint}>
        {photos.length}/{max} foto
      </Text>
    </View>
  );
}

const styles = themed(() => ({
  row: { gap: 10, paddingVertical: 4 },
  thumbWrap: { width: 88, height: 88 },
  thumb: { width: 88, height: 88, borderRadius: radius.sm, backgroundColor: colors.soft },
  remove: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  add: {
    width: 88,
    height: 88,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  addText: { fontSize: 11, color: colors.primary, fontWeight: '600' },
  hint: { fontSize: 12, color: colors.muted, marginTop: 6 },
}));
