import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { colors, radius, themed } from '../lib/theme';
import { Button } from './Button';
import { TextField } from './TextField';

export type TripFormValues = { title: string; start_date: string | null; days: number };

type Props = { submitLabel: string; loading?: boolean; onSubmit: (v: TripFormValues) => void };

const iso = (d: Date) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};
const inDays = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return iso(d);
};
const nextSaturday = () => {
  const d = new Date();
  d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7));
  return iso(d);
};

const QUICK = [
  { label: 'Hari ini', value: () => inDays(0) },
  { label: 'Besok', value: () => inDays(1) },
  { label: 'Akhir pekan', value: nextSaturday },
  { label: 'Tanpa tanggal', value: () => '' },
];

/** Formulir rencana perjalanan: judul, tanggal mulai (opsional), dan jumlah hari. */
export function TripForm({ submitLabel, loading, onSubmit }: Props) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [days, setDays] = useState(1);
  const [errors, setErrors] = useState<{ title?: string; date?: string }>({});

  const submit = () => {
    const e: typeof errors = {};
    if (title.trim().length < 3) e.title = 'Judul minimal 3 huruf';
    const d = date.trim();
    if (d && (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(new Date(`${d}T12:00:00`).getTime()))) {
      e.date = 'Gunakan format TAHUN-BULAN-TANGGAL, misalnya 2026-12-20';
    }
    setErrors(e);
    if (Object.keys(e).length) return;
    onSubmit({ title: title.trim(), start_date: d || null, days });
  };

  return (
    <View>
      <TextField label="Judul rencana" value={title} onChangeText={setTitle} placeholder="Contoh: Liburan akhir tahun di Pekalongan" autoCapitalize="sentences" error={errors.title} />

      <Text style={styles.label}>Tanggal mulai (opsional)</Text>
      <View style={styles.wrap}>
        {QUICK.map((q) => (
          <Pressable key={q.label} onPress={() => setDate(q.value())} style={styles.chip} accessibilityRole="button">
            <Text style={styles.chipText}>{q.label}</Text>
          </Pressable>
        ))}
      </View>
      <View style={{ height: 12 }} />
      <TextField label="" value={date} onChangeText={setDate} placeholder="2026-12-20" keyboardType="numbers-and-punctuation" error={errors.date} />

      <Text style={styles.label}>Lama perjalanan</Text>
      <View style={styles.stepper}>
        <Pressable onPress={() => setDays((n) => Math.max(1, n - 1))} style={styles.stepBtn} accessibilityRole="button" accessibilityLabel="Kurangi hari">
          <Ionicons name="remove" size={22} color={colors.primary} />
        </Pressable>
        <Text style={styles.days}>{days} hari</Text>
        <Pressable onPress={() => setDays((n) => Math.min(14, n + 1))} style={styles.stepBtn} accessibilityRole="button" accessibilityLabel="Tambah hari">
          <Ionicons name="add" size={22} color={colors.primary} />
        </Pressable>
      </View>

      <Button title={submitLabel} loading={loading} onPress={submit} style={{ marginTop: 24 }} />
    </View>
  );
}

const styles = themed(() => ({
  label: { fontSize: 13, color: colors.muted, marginBottom: 8, marginTop: 4 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, height: 36, justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.tealSoft },
  chipText: { fontSize: 13, color: colors.primaryDark, fontWeight: '700' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  stepBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  days: { fontSize: 18, fontWeight: '800', color: colors.text, minWidth: 80, textAlign: 'center' },
}));
