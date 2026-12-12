import { goBack } from '../lib/navigation';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { ScreenHeader } from '../components/ScreenHeader';
import { TripForm, type TripFormValues } from '../components/TripForm';
import { useAuth } from '../context/AuthContext';
import { notify } from '../lib/confirm';
import { emitTripsChanged } from '../lib/events';
import { colors, themed } from '../lib/theme';
import { createTrip } from '../lib/trips';

export default function RencanaBaruScreen() {
  const { user } = useAuth();
  const [saving, setSaving] = useState(false);

  const submit = async (v: TripFormValues) => {
    if (!user) return;
    setSaving(true);
    try {
      const trip = await createTrip(user.id, v);
      emitTripsChanged();
      goBack('/trips');
      setTimeout(() => router.push({ pathname: '/trip/[id]', params: { id: trip.id } }), 50);
    } catch (e) {
      notify('Belum tersimpan', e instanceof Error ? e.message : 'Coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.root}>
      <ScreenHeader title="Rencana baru" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <TripForm submitLabel="Buat rencana" loading={saving} onSubmit={(v) => void submit(v)} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingBottom: 48 },
}));
