import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Button } from '../components/Button';
import { PhotoPicker } from '../components/PhotoPicker';
import { ScreenHeader } from '../components/ScreenHeader';
import { TextField } from '../components/TextField';
import { useAuth } from '../context/AuthContext';
import { useLocation } from '../context/LocationContext';
import { CATEGORIES } from '../lib/category';
import { addUserPlace, type PickedPhoto } from '../lib/community';
import { notify } from '../lib/confirm';
import { emitPlacesChanged } from '../lib/events';
import { openPlace, goBack } from '../lib/navigation';
import { FACILITY_OPTIONS } from '../lib/facilities';
import { colors, radius, themed } from '../lib/theme';

type Errors = Partial<Record<'name' | 'category' | 'description' | 'location', string>>;

export default function TambahWisataScreen() {
  const { user } = useAuth();
  const { area, coords } = useLocation();
  const [name, setName] = useState('');
  const [category, setCategory] = useState<string>('');
  const [description, setDescription] = useState('');
  const [address, setAddress] = useState('');
  const [lat, setLat] = useState('');
  const [lon, setLon] = useState('');
  const [facilities, setFacilities] = useState<string[]>([]);
  const [info, setInfo] = useState('');
  const [photos, setPhotos] = useState<PickedPhoto[]>([]);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);

  const latNum = lat.trim() === '' ? NaN : Number(lat.replace(',', '.'));
  const lonNum = lon.trim() === '' ? NaN : Number(lon.replace(',', '.'));
  const hasCoord = Number.isFinite(latNum) && Number.isFinite(lonNum);

  const setCoord = (a: number, b: number) => {
    setLat(a.toFixed(6));
    setLon(b.toFixed(6));
  };

  const useMyLocation = async () => {
    setLocating(true);
    try {
      if (coords) {
        setCoord(coords.lat, coords.lon);
      } else {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.status !== 'granted') {
          notify('Izin lokasi ditolak', 'Tandai lokasi di peta, atau isi lintang dan bujur secara manual.');
          return;
        }
        const cur = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        setCoord(cur.coords.latitude, cur.coords.longitude);
      }
    } catch {
      notify('Lokasi belum didapat', 'Coba lagi, atau tandai lokasi di peta.');
    } finally {
      setLocating(false);
    }
  };

  const validate = (): boolean => {
    const e: Errors = {};
    if (name.trim().length < 3) e.name = 'Nama tempat minimal 3 huruf';
    if (!category) e.category = 'Pilih salah satu kategori';
    if (description.trim().length < 20) e.description = 'Ceritakan tempatnya minimal 20 huruf (apa yang menarik, cara ke sana)';
    if (!hasCoord) e.location = 'Tandai lokasi di peta atau tekan "Pakai lokasi saya"';
    else if (Math.abs(latNum) > 90 || Math.abs(lonNum) > 180) e.location = 'Lintang harus -90..90 dan bujur -180..180';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const save = async () => {
    if (!user || !validate()) return;
    setSaving(true);
    try {
      const place = await addUserPlace({
        user: { id: user.id, nama: user.nama },
        name: name.trim(),
        category,
        description: description.trim(),
        address: address.trim(),
        lat: latNum,
        lon: lonNum,
        facilities: [],
        info: '',
        photos,
      });
      emitPlacesChanged();
      goBack();
      setTimeout(() => openPlace(place), 50);
    } catch (e) {
      notify('Belum tersimpan', e instanceof Error ? e.message : 'Coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.root}>
      <ScreenHeader title="Tambah tempat wisata" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.intro}>
            Tahu tempat bagus yang belum banyak orang tahu? Tambahkan di sini supaya pengguna lain bisa menemukannya.
          </Text>

          <TextField
            label="Nama tempat"
            value={name}
            onChangeText={setName}
            placeholder="Contoh: Curug Tersembunyi Desa X"
            autoCapitalize="words"
            error={errors.name}
          />

          <Text style={styles.label}>Kategori</Text>
          <View style={styles.wrap}>
            {CATEGORIES.map((c) => (
              <Pressable
                key={c}
                onPress={() => setCategory(c)}
                accessibilityRole="button"
                accessibilityState={{ selected: category === c }}
                style={[styles.chip, category === c && styles.chipActive]}
              >
                <Text style={[styles.chipText, category === c && styles.chipTextActive]}>{c}</Text>
              </Pressable>
            ))}
          </View>
          {errors.category ? <Text style={styles.error}>{errors.category}</Text> : null}

          <Text style={[styles.label, { marginTop: 16 }]}>Deskripsi</Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="Ceritakan keindahannya, kegiatan yang bisa dilakukan, harga tiket, jam buka, dan cara menuju ke sana."
            placeholderTextColor={colors.muted}
            multiline
            textAlignVertical="top"
            style={[styles.textarea, Boolean(errors.description) && styles.textareaError]}
          />
          {errors.description ? <Text style={styles.error}>{errors.description}</Text> : null}

          <TextField
            label="Alamat atau petunjuk arah (opsional)"
            value={address}
            onChangeText={setAddress}
            placeholder="Desa, kecamatan, kabupaten"
            autoCapitalize="sentences"
          />

          <Text style={styles.label}>Lokasi</Text>
          <Text style={styles.hint}>Berdiri di lokasi wisata lalu tekan "Pakai lokasi saya", atau salin koordinat dari Google Maps (tekan lama pada titik, lalu salin angkanya).</Text>
          <Button
            title="Pakai lokasi saya"
            variant="secondary"
            compact
            loading={locating}
            onPress={() => void useMyLocation()}
            style={styles.locBtn}
          />
          <View style={styles.coordRow}>
            <View style={{ flex: 1 }}>
              <TextField label="Lintang" value={lat} onChangeText={setLat} keyboardType="numbers-and-punctuation" placeholder="-6.8886" />
            </View>
            <View style={{ flex: 1 }}>
              <TextField label="Bujur" value={lon} onChangeText={setLon} keyboardType="numbers-and-punctuation" placeholder="109.6753" />
            </View>
          </View>
          {errors.location ? <Text style={[styles.error, { marginTop: -8, marginBottom: 12 }]}>{errors.location}</Text> : null}

          <Text style={styles.label}>Foto (disarankan, maksimal 6)</Text>
          <PhotoPicker photos={photos} onChange={setPhotos} max={6} />

          <Button title="Simpan tempat" loading={saving} onPress={() => void save()} style={{ marginTop: 24 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = themed(() => ({
  hint: { fontSize: 12, color: colors.muted, marginBottom: 8, lineHeight: 18 },
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingBottom: 48 },
  intro: { fontSize: 14, color: colors.muted, lineHeight: 20, marginBottom: 20 },
  label: { fontSize: 13, color: colors.muted, marginBottom: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 14,
    height: 36,
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 14, color: colors.text },
  chipTextActive: { color: '#fff', fontWeight: '600' },
  error: { color: colors.danger, fontSize: 12, marginTop: 6 },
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
  textareaError: { borderColor: colors.danger, borderWidth: 2 },
  locBtn: { alignSelf: 'flex-start', marginTop: 10, marginBottom: 16 },
  coordRow: { flexDirection: 'row', gap: 12 },
}));
