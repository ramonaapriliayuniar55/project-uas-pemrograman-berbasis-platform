import { goBack } from '../lib/navigation';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { PhotoPicker } from '../components/PhotoPicker';
import { ScreenHeader } from '../components/ScreenHeader';
import { useAuth } from '../context/AuthContext';
import { addPlacePhotos, type PickedPhoto } from '../lib/community';
import { notify } from '../lib/confirm';
import { colors, themed } from '../lib/theme';

/** Menambahkan foto sendiri ke tempat wisata mana pun, supaya galerinya makin lengkap. */
export default function TambahFotoScreen() {
  const { xid, name } = useLocalSearchParams<{ xid: string; name?: string }>();
  const { user } = useAuth();
  const [photos, setPhotos] = useState<PickedPhoto[]>([]);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!user || photos.length === 0) return;
    setSaving(true);
    try {
      await addPlacePhotos({ placeId: String(xid), userId: user.id, photos });
      notify('Berhasil', 'Foto berhasil ditambahkan.');
      goBack();
    } catch (e) {
      notify('Foto belum tersimpan', e instanceof Error ? e.message : 'Coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.root}>
      <ScreenHeader title="Tambah foto" />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.place}>{name ?? 'Tempat wisata'}</Text>
        <Text style={styles.hint}>Pilih foto tempat ini dari galeri HP-mu (maksimal 6). Foto akan tampil di galeri untuk semua pengguna.</Text>
        <PhotoPicker photos={photos} onChange={setPhotos} max={6} />
        <Button title="Unggah foto" loading={saving} disabled={photos.length === 0} onPress={() => void save()} style={{ marginTop: 24 }} />
      </ScrollView>
    </View>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingBottom: 48 },
  place: { fontSize: 20, fontWeight: '800', color: colors.text },
  hint: { fontSize: 13, color: colors.muted, marginTop: 6, marginBottom: 16, lineHeight: 19 },
}));
