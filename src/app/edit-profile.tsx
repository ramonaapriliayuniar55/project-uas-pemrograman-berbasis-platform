import { goBack } from '../lib/navigation';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { PhotoPicker } from '../components/PhotoPicker';
import { ScreenHeader } from '../components/ScreenHeader';
import { TextField } from '../components/TextField';
import { useAuth } from '../context/AuthContext';
import type { PickedPhoto } from '../lib/community';
import { notify } from '../lib/confirm';
import { colors, themed } from '../lib/theme';

export default function EditProfilScreen() {
  const { user, updateProfile } = useAuth();
  const [nama, setNama] = useState(user?.nama ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [city, setCity] = useState(user?.city ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [photo, setPhoto] = useState<PickedPhoto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (nama.trim().length < 2) {
      setError('Nama minimal 2 huruf');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await updateProfile({ nama: nama.trim(), phone: phone.trim(), city: city.trim(), bio: bio.trim(), avatar: photo[0] ?? null });
      goBack();
    } catch (e) {
      notify('Belum tersimpan', e instanceof Error ? e.message : 'Coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.root}>
      <ScreenHeader title="Edit profil" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.avatarRow}>
            <Avatar name={nama} uri={photo[0]?.uri ?? user?.avatarUrl} size={72} />
            <Text style={styles.hint}>Pilih foto baru di bawah untuk mengganti foto profil.</Text>
          </View>
          <PhotoPicker photos={photo} onChange={setPhoto} max={1} />
          <View style={{ height: 16 }} />
          <TextField label="Nama lengkap" value={nama} onChangeText={setNama} error={error ?? undefined} autoCapitalize="words" />
          <TextField label="Nomor HP (opsional)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="08xxxxxxxxxx" />
          <TextField label="Kota asal (opsional)" value={city} onChangeText={setCity} placeholder="Pekalongan" autoCapitalize="words" />
          <TextField label="Tentang saya (opsional)" value={bio} onChangeText={setBio} multiline placeholder="Ceritakan singkat tentang dirimu atau gaya liburanmu" style={{ minHeight: 90, textAlignVertical: 'top' }} />
          <Text style={styles.hint}>Email tidak bisa diubah di sini.</Text>
          <Button title="Simpan" loading={saving} onPress={() => void save()} style={{ marginTop: 20 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingBottom: 48 },
  avatarRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 12 },
  hint: { flex: 1, fontSize: 12, color: colors.muted },
}));
