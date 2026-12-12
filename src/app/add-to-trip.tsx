import { Ionicons } from '@expo/vector-icons';
import { goBack } from '../lib/navigation';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { ScreenHeader } from '../components/ScreenHeader';
import { TripForm, type TripFormValues } from '../components/TripForm';
import { useAuth } from '../context/AuthContext';
import { notify } from '../lib/confirm';
import { emitTripsChanged } from '../lib/events';
import { colors, radius, themed } from '../lib/theme';
import { addPlaceToTrip, createTrip, formatDate, listTrips, type Trip } from '../lib/trips';
import { sourceOfXid, type Place } from '../lib/types';

/** Memilih rencana dan hari untuk menambahkan sebuah tempat; bisa sekaligus membuat rencana baru. */
export default function TambahKeRencanaScreen() {
  const { xid, name, kategori, lat, lon, imageUrl } = useLocalSearchParams<{
    xid: string;
    name: string;
    kategori?: string;
    lat: string;
    lon: string;
    imageUrl?: string;
  }>();
  const { user } = useAuth();
  const place = useMemo<Place>(
    () => ({
      xid: String(xid),
      name: name ?? 'Tempat wisata',
      category: kategori ?? 'Wisata',
      lat: Number(lat),
      lon: Number(lon),
      imageUrl: imageUrl || undefined,
      source: sourceOfXid(String(xid)),
    }),
    [xid, name, kategori, lat, lon, imageUrl],
  );

  const [trips, setTrips] = useState<Trip[] | null>(null);
  const [tripId, setTripId] = useState<string | null>(null);
  const [day, setDay] = useState(1);
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    listTrips(user.id)
      .then((list) => {
        setTrips(list);
        if (list[0]) setTripId(list[0].id);
        else setCreating(true);
      })
      .catch((e: unknown) => {
        setTrips([]);
        setError(e instanceof Error ? e.message : 'Gagal memuat rencana.');
        setCreating(true);
      });
  }, [user]);

  const selected = trips?.find((t) => t.id === tripId) ?? null;

  const finish = (title: string) => {
    emitTripsChanged();
    notify('Ditambahkan', `${place.name} masuk ke "${title}".`);
    goBack('/trips');
  };

  const add = async () => {
    if (!user || !selected) return;
    setSaving(true);
    try {
      const r = await addPlaceToTrip(user.id, selected.id, place, day);
      if (r === 'exists') notify('Sudah ada', `${place.name} sudah ada di rencana ini.`);
      else finish(selected.title);
    } catch (e) {
      notify('Belum bisa ditambahkan', e instanceof Error ? e.message : 'Coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  const createAndAdd = async (v: TripFormValues) => {
    if (!user) return;
    setSaving(true);
    try {
      const trip = await createTrip(user.id, v);
      await addPlaceToTrip(user.id, trip.id, place, 1);
      finish(trip.title);
    } catch (e) {
      notify('Belum tersimpan', e instanceof Error ? e.message : 'Coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.root}>
      <ScreenHeader title="Tambah ke rencana" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.place}>{place.name}</Text>
          {error ? <Text style={styles.error}>{error}</Text> : null}

          {!creating && trips ? (
            <>
              <Text style={styles.label}>Pilih rencana</Text>
              {trips.map((t) => (
                <Pressable
                  key={t.id}
                  onPress={() => {
                    setTripId(t.id);
                    setDay(1);
                  }}
                  style={[styles.row, t.id === tripId && styles.rowOn]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: t.id === tripId }}
                >
                  <Ionicons name={t.id === tripId ? 'radio-button-on' : 'radio-button-off'} size={22} color={colors.primary} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{t.title}</Text>
                    <Text style={styles.rowSub}>
                      {formatDate(t.start_date)} · {t.days} hari · {t.items.length} tempat
                    </Text>
                  </View>
                </Pressable>
              ))}

              {selected ? (
                <>
                  <Text style={styles.label}>Masukkan ke hari</Text>
                  <View style={styles.wrap}>
                    {Array.from({ length: selected.days }, (_, i) => i + 1).map((d) => (
                      <Pressable key={d} onPress={() => setDay(d)} style={[styles.chip, day === d && styles.chipOn]} accessibilityRole="button" accessibilityState={{ selected: day === d }}>
                        <Text style={[styles.chipText, day === d && styles.chipTextOn]}>Hari {d}</Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              ) : null}

              <Button title="Tambahkan" loading={saving} onPress={() => void add()} style={{ marginTop: 24 }} />
              <Button title="Buat rencana baru" variant="secondary" onPress={() => setCreating(true)} style={{ marginTop: 12 }} />
            </>
          ) : (
            <>
              <Text style={styles.label}>Buat rencana baru</Text>
              <TripForm submitLabel="Buat dan tambahkan" loading={saving} onSubmit={(v) => void createAndAdd(v)} />
              {trips && trips.length > 0 ? (
                <Button title="Pilih rencana yang ada" variant="secondary" onPress={() => setCreating(false)} style={{ marginTop: 12 }} />
              ) : null}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingBottom: 48 },
  place: { fontSize: 20, fontWeight: '800', color: colors.text, marginBottom: 16 },
  label: { fontSize: 13, color: colors.muted, marginBottom: 8, marginTop: 12 },
  error: { color: colors.danger, fontSize: 13, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, marginBottom: 8, borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  rowOn: { borderColor: colors.primary, borderWidth: 2 },
  rowTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  rowSub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 16, height: 38, justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 14, color: colors.text },
  chipTextOn: { color: '#fff', fontWeight: '700' },
}));
