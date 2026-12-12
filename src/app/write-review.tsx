import { goBack } from '../lib/navigation';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { Button } from '../components/Button';
import { PhotoPicker } from '../components/PhotoPicker';
import { ScreenHeader } from '../components/ScreenHeader';
import { StarRating } from '../components/StarRating';
import { useAuth } from '../context/AuthContext';
import { addReview, type PickedPhoto } from '../lib/community';
import { notify } from '../lib/confirm';
import { colors, radius, themed } from '../lib/theme';

const LABELS = ['', 'Kurang', 'Biasa saja', 'Bagus', 'Sangat bagus', 'Luar biasa'];

export default function TulisUlasanScreen() {
  const { xid, name } = useLocalSearchParams<{ xid: string; name?: string }>();
  const { user } = useAuth();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [photos, setPhotos] = useState<PickedPhoto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!user || !xid) return;
    if (rating < 1) return setError('Pilih jumlah bintang dulu');
    if (comment.trim().length < 10) return setError('Tulis ulasan minimal 10 huruf');
    setError(null);
    setSaving(true);
    try {
      await addReview({ placeId: String(xid), user: { id: user.id, nama: user.nama }, rating, comment: comment.trim(), photos });
      goBack();
    } catch (e) {
      notify('Ulasan belum terkirim', e instanceof Error ? e.message : 'Coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.root}>
      <ScreenHeader title="Tulis ulasan" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.place}>{name}</Text>

          <Text style={styles.label}>Penilaianmu</Text>
          <StarRating value={rating} size={36} onChange={setRating} />
          <Text style={styles.ratingLabel}>{LABELS[rating]}</Text>

          <Text style={[styles.label, { marginTop: 20 }]}>Ulasan</Text>
          <TextInput
            value={comment}
            onChangeText={setComment}
            placeholder="Ceritakan pengalamanmu: suasana, fasilitas, harga, tips untuk pengunjung lain."
            placeholderTextColor={colors.muted}
            multiline
            textAlignVertical="top"
            style={styles.textarea}
          />

          <Text style={[styles.label, { marginTop: 20 }]}>Foto (opsional, maksimal 4)</Text>
          <PhotoPicker photos={photos} onChange={setPhotos} max={4} />

          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button title="Kirim ulasan" loading={saving} onPress={() => void submit()} style={{ marginTop: 24 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingBottom: 48 },
  place: { fontSize: 20, fontWeight: '800', color: colors.text, marginBottom: 20 },
  label: { fontSize: 13, color: colors.muted, marginBottom: 8 },
  ratingLabel: { fontSize: 13, color: colors.muted, marginTop: 6, minHeight: 18 },
  textarea: {
    minHeight: 120,
    padding: 12,
    fontSize: 15,
    color: colors.text,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
  },
  error: { color: colors.danger, fontSize: 13, marginTop: 12 },
}));
