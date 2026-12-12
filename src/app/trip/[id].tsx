import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, Share, Text, TextInput, View } from 'react-native';
import { Button } from '../../components/Button';
import { PlaceImage } from '../../components/PlaceImage';
import { ScreenHeader } from '../../components/ScreenHeader';
import { useAuth } from '../../context/AuthContext';
import { confirmAction, notify } from '../../lib/confirm';
import { emitTripsChanged, onTripsChanged } from '../../lib/events';
import { formatDuration, formatKm } from '../../lib/geo';
import { openPlace, goBack } from '../../lib/navigation';
import { fetchLegs, type Leg } from '../../lib/route';
import { colors, gradient, radius, shadow, themed } from '../../lib/theme';
import { dateOfDay, deleteTrip, formatDate, getTrip, itemToPlace, nearestOrder, saveTrip, type Trip, type TripItem } from '../../lib/trips';

/** Durasi singkat untuk kotak ringkasan, misalnya 5j 49m. */
function compact(min: number): string {
  const m = Math.round(min);
  const h = Math.floor(m / 60);
  return h > 0 ? `${h}j ${m % 60}m` : `${m}m`;
}

export default function RencanaDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [legs, setLegs] = useState<Record<number, Leg[] | null>>({});
  const [editing, setEditing] = useState<string | null>(null);
  const [draftTime, setDraftTime] = useState('');
  const [draftNote, setDraftNote] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const t = await getTrip(user.id, String(id));
      setTrip(t);
      setError(t ? null : 'Rencana tidak ditemukan.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat rencana.');
    } finally {
      setLoading(false);
    }
  }, [user, id]);

  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => onTripsChanged(() => void load()), [load]);

  const byDay = useMemo(() => {
    const out: Record<number, TripItem[]> = {};
    if (trip) for (let d = 1; d <= trip.days; d++) out[d] = trip.items.filter((i) => i.day === d);
    return out;
  }, [trip]);

  // Waktu tempuh antar tempat pada tiap hari (OSRM). Gagal = tidak ditampilkan.
  useEffect(() => {
    if (!trip) return;
    let alive = true;
    Object.entries(byDay).forEach(([d, list]) => {
      if (list.length < 2) {
        setLegs((l) => ({ ...l, [Number(d)]: null }));
        return;
      }
      fetchLegs(list)
        .then((r) => alive && setLegs((l) => ({ ...l, [Number(d)]: r })))
        .catch(() => alive && setLegs((l) => ({ ...l, [Number(d)]: null })));
    });
    return () => {
      alive = false;
    };
  }, [byDay, trip]);

  const update = async (next: Trip) => {
    if (!user) return;
    setTrip(next);
    try {
      await saveTrip(user.id, next);
      emitTripsChanged();
    } catch (e) {
      notify('Belum tersimpan', e instanceof Error ? e.message : 'Coba lagi.');
      void load();
    }
  };

  const setDayItems = (day: number, list: TripItem[]) => {
    if (!trip) return;
    const others = trip.items.filter((i) => i.day !== day);
    void update({ ...trip, items: [...others, ...list.map((i) => ({ ...i, day }))].sort((a, b) => a.day - b.day) });
  };

  const move = (day: number, index: number, dir: -1 | 1) => {
    const list = [...byDay[day]];
    const j = index + dir;
    if (j < 0 || j >= list.length) return;
    [list[index], list[j]] = [list[j], list[index]];
    setDayItems(day, list);
  };

  const remove = (day: number, xid: string) => setDayItems(day, byDay[day].filter((i) => i.xid !== xid));

  const startEdit = (it: TripItem) => {
    setEditing(it.xid);
    setDraftTime(it.time ?? '');
    setDraftNote(it.note ?? '');
  };
  const saveEdit = (day: number) => {
    if (!editing) return;
    const digits = draftTime.replace(/[^0-9]/g, '').slice(0, 4);
    let time = '';
    if (digits.length >= 3) {
      const h = Math.min(Number(digits.slice(0, digits.length - 2)), 23);
      const m = Math.min(Number(digits.slice(-2)), 59);
      time = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    } else if (digits.length > 0) {
      time = `${String(Math.min(Number(digits), 23)).padStart(2, '0')}:00`;
    }
    const note = draftNote.trim();
    setDayItems(
      day,
      byDay[day].map((i) => (i.xid === editing ? { ...i, time: time || undefined, note: note || undefined } : i)),
    );
    setEditing(null);
  };

  const shareTrip = () => {
    if (!trip) return;
    const lines: string[] = [`*${trip.title}*`, `${formatDate(trip.start_date)} · ${trip.days} hari · ${trip.items.length} tempat`, ''];
    Object.entries(byDay).forEach(([d, list]) => {
      const date = dateOfDay(trip.start_date, Number(d));
      lines.push(`Hari ${d}${date ? ` (${formatDate(date)})` : ''}`);
      if (list.length === 0) lines.push('- belum ada tempat');
      list.forEach((i, n) => lines.push(`${n + 1}. ${i.time ? i.time + ' ' : ''}${i.name}${i.note ? ` - ${i.note}` : ''}`));
      lines.push('');
    });
    lines.push('Dibuat dengan TemuWisata');
    void Share.share({ message: lines.join('\n') });
  };

  const totals = useMemo(() => {
    let km = 0;
    let minutes = 0;
    Object.values(legs).forEach((l) => l?.forEach((x) => { km += x.km; minutes += x.minutes; }));
    return { km, minutes };
  }, [legs]);

  const addDay = () => trip && trip.days < 14 && void update({ ...trip, days: trip.days + 1 });
  const dropDay = () => {
    if (!trip || trip.days <= 1) return;
    const last = trip.days;
    const doIt = () => void update({ ...trip, days: last - 1, items: trip.items.filter((i) => i.day !== last) });
    if (byDay[last]?.length) confirmAction(`Hapus hari ${last}?`, 'Tempat di hari itu ikut terhapus dari rencana.', 'Hapus', doIt);
    else doIt();
  };

  const routeLink = (list: TripItem[]) => {
    const pts = list.map((i) => `${i.lat},${i.lon}`);
    const url =
      `https://www.google.com/maps/dir/?api=1&destination=${pts[pts.length - 1]}` +
      (pts.length > 1 ? `&waypoints=${encodeURIComponent(pts.slice(0, -1).join('|'))}` : '');
    void Linking.openURL(url);
  };

  const saveAndClose = async () => {
    if (!user || !trip) return;
    setSaving(true);
    try {
      await saveTrip(user.id, trip);
      emitTripsChanged();
      notify('Berhasil', 'Rencana berhasil disimpan.');
      goBack('/trips');
    } catch (e) {
      notify('Belum tersimpan', e instanceof Error ? e.message : 'Coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  const remove_trip = () =>
    confirmAction('Hapus rencana ini?', 'Rencana tidak bisa dikembalikan.', 'Hapus', () => {
      if (!user || !trip) return;
      deleteTrip(user.id, trip.id)
        .then(() => {
          emitTripsChanged();
          goBack('/trips');
        })
        .catch((e: unknown) => notify('Belum terhapus', e instanceof Error ? e.message : 'Coba lagi.'));
    });

  if (loading) {
    return (
      <View style={styles.root}>
        <ScreenHeader title="Rencana" />
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      </View>
    );
  }
  if (!trip) {
    return (
      <View style={styles.root}>
        <ScreenHeader title="Rencana" />
        <Text style={styles.err}>{error ?? 'Rencana tidak ditemukan.'}</Text>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <ScreenHeader title={trip.title} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <LinearGradient colors={gradient.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <View style={styles.heroTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroLabel}>Rencana perjalanan</Text>
              <Text style={styles.heroTitle} numberOfLines={2}>
                {trip.title}
              </Text>
              <Text style={styles.heroDate}>
                {trip.start_date ? `${formatDate(trip.start_date)} - ${formatDate(dateOfDay(trip.start_date, trip.days))}` : 'Tanggal belum diatur'}
              </Text>
            </View>
            <Pressable onPress={shareTrip} style={styles.shareBtn} accessibilityRole="button" accessibilityLabel="Bagikan rencana">
              <Ionicons name="share-social-outline" size={20} color="#fff" />
            </Pressable>
          </View>
          <View style={styles.stats}>
            <View style={styles.stat}>
              <Text style={styles.statNum}>{trip.days}</Text>
              <Text style={styles.statLabel}>Hari</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statNum}>{trip.items.length}</Text>
              <Text style={styles.statLabel}>Tempat</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statNum}>{totals.km > 0 ? Math.round(totals.km) : '-'}</Text>
              <Text style={styles.statLabel}>km</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statNum} numberOfLines={1}>{totals.minutes > 0 ? compact(totals.minutes) : '-'}</Text>
              <Text style={styles.statLabel}>di jalan</Text>
            </View>
          </View>
        </LinearGradient>

        {Object.entries(byDay).map(([d, list]) => {
          const day = Number(d);
          const date = dateOfDay(trip.start_date, day);
          const dl = legs[day];
          const dayKm = dl?.reduce((n, x) => n + x.km, 0) ?? 0;
          const dayMin = dl?.reduce((n, x) => n + x.minutes, 0) ?? 0;
          return (
            <View key={d} style={styles.day}>
              <View style={styles.dayHead}>
                <View style={styles.dayBadge}>
                  <Text style={styles.dayBadgeText}>Hari {day}</Text>
                </View>
                {date ? <Text style={styles.dayDate}>{formatDate(date)}</Text> : null}
                {dayMin > 0 ? (
                  <Text style={styles.dayTotal}>
                    {formatDuration(dayMin)} · {formatKm(dayKm)}
                  </Text>
                ) : null}
              </View>

              {list.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Ionicons name="map-outline" size={22} color={colors.muted} />
                  <Text style={styles.empty}>Belum ada tempat di hari ini. Tambahkan dari tombol di bawah.</Text>
                </View>
              ) : null}

              {list.map((it, i) => (
                <View key={it.xid} style={styles.row}>
                  <View style={styles.rail}>
                    <View style={styles.dot}>
                      <Text style={styles.dotText}>{i + 1}</Text>
                    </View>
                    {i < list.length - 1 ? <View style={styles.line} /> : null}
                  </View>

                  <View style={{ flex: 1, paddingBottom: i < list.length - 1 ? 6 : 0 }}>
                    <View style={styles.itemCard}>
                      <View style={styles.item}>
                        <Pressable onPress={() => openPlace(itemToPlace(it))} style={styles.itemMain} accessibilityRole="button" accessibilityLabel={`Buka ${it.name}`}>
                          <PlaceImage place={itemToPlace(it)} imageUrl={it.imageUrl} iconSize={22} style={styles.thumb} />
                          <View style={{ flex: 1 }}>
                            <Text style={styles.itemName} numberOfLines={2}>
                              {it.name}
                            </Text>
                            <Text style={styles.itemCat}>{it.category}</Text>
                          </View>
                        </Pressable>
                        <View style={styles.ctrl}>
                          <Pressable onPress={() => move(day, i, -1)} disabled={i === 0} hitSlop={6} accessibilityLabel="Naikkan urutan">
                            <Ionicons name="chevron-up" size={20} color={i === 0 ? colors.border : colors.primary} />
                          </Pressable>
                          <Pressable onPress={() => move(day, i, 1)} disabled={i === list.length - 1} hitSlop={6} accessibilityLabel="Turunkan urutan">
                            <Ionicons name="chevron-down" size={20} color={i === list.length - 1 ? colors.border : colors.primary} />
                          </Pressable>
                          <Pressable onPress={() => remove(day, it.xid)} hitSlop={6} accessibilityLabel={`Hapus ${it.name}`}>
                            <Ionicons name="close-circle" size={20} color={colors.danger} />
                          </Pressable>
                        </View>
                      </View>

                      {editing === it.xid ? (
                        <View style={styles.editBox}>
                          <View style={styles.editRow}>
                            <Ionicons name="time-outline" size={18} color={colors.primary} />
                            <TextInput
                              value={draftTime}
                              onChangeText={setDraftTime}
                              placeholder="Jam, misal 08:00"
                              placeholderTextColor={colors.muted}
                              keyboardType="numbers-and-punctuation"
                              maxLength={5}
                              style={[styles.input, { width: 140 }]}
                            />
                          </View>
                          <View style={styles.editRow}>
                            <Ionicons name="create-outline" size={18} color={colors.primary} />
                            <TextInput
                              value={draftNote}
                              onChangeText={setDraftNote}
                              placeholder="Catatan, misal: bawa bekal"
                              placeholderTextColor={colors.muted}
                              maxLength={120}
                              style={[styles.input, { flex: 1 }]}
                            />
                          </View>
                          <View style={styles.editActions}>
                            <Pressable onPress={() => setEditing(null)} style={styles.editCancel} accessibilityRole="button">
                              <Text style={styles.editCancelText}>Batal</Text>
                            </Pressable>
                            <Pressable onPress={() => saveEdit(day)} style={styles.editSave} accessibilityRole="button">
                              <Text style={styles.editSaveText}>Simpan</Text>
                            </Pressable>
                          </View>
                        </View>
                      ) : (
                        <Pressable onPress={() => startEdit(it)} style={styles.metaRow} accessibilityRole="button" accessibilityLabel="Atur jam dan catatan">
                          <Ionicons name={it.time ? 'time' : 'time-outline'} size={14} color={it.time ? colors.primary : colors.muted} />
                          <Text style={[styles.metaText, it.time && { color: colors.primary, fontWeight: '700' }]}>{it.time ?? 'Atur jam'}</Text>
                          <Text style={styles.metaDot}>·</Text>
                          <Text style={[styles.metaText, { flex: 1 }]} numberOfLines={2}>
                            {it.note ?? 'Tambah catatan'}
                          </Text>
                          <Ionicons name="pencil" size={13} color={colors.muted} />
                        </Pressable>
                      )}
                    </View>

                    {i < list.length - 1 && dl?.[i] ? (
                      <View style={styles.leg}>
                        <Ionicons name="car-outline" size={14} color={colors.muted} />
                        <Text style={styles.legText}>
                          {formatDuration(dl[i].minutes)} · {formatKm(dl[i].km)}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              ))}

              <View style={styles.actions}>
                <Pressable
                  onPress={() => router.push({ pathname: '/search', params: { tripId: trip.id, day: String(day) } })}
                  style={styles.chip}
                  accessibilityRole="button"
                >
                  <Ionicons name="add" size={16} color={colors.primary} />
                  <Text style={styles.chipText}>Tambah tempat</Text>
                </Pressable>
                {list.length > 2 ? (
                  <Pressable onPress={() => setDayItems(day, nearestOrder(list))} style={styles.chip} accessibilityRole="button">
                    <Ionicons name="swap-vertical" size={16} color={colors.primary} />
                    <Text style={styles.chipText}>Urutkan terdekat</Text>
                  </Pressable>
                ) : null}
                {list.length > 0 ? (
                  <Pressable onPress={() => routeLink(list)} style={styles.chip} accessibilityRole="button">
                    <Ionicons name="navigate" size={16} color={colors.primary} />
                    <Text style={styles.chipText}>Buka rute</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          );
        })}

        <View style={styles.dayCtrl}>
          <Button title="Tambah hari" variant="secondary" compact onPress={addDay} disabled={trip.days >= 14} style={{ flex: 1 }} />
          <Button title="Kurangi hari" variant="secondary" compact onPress={dropDay} disabled={trip.days <= 1} style={{ flex: 1 }} />
        </View>
        <Button title="Simpan rencana" loading={saving} onPress={() => void saveAndClose()} style={{ marginTop: 20 }} />
        <Button title="Hapus rencana" variant="secondary" onPress={remove_trip} style={{ marginTop: 12 }} />
      </ScrollView>
    </View>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingBottom: 48 },
  err: { margin: 24, color: colors.danger, fontSize: 14 },
  hero: { borderRadius: radius.xl, padding: 18, marginBottom: 18, ...shadow.card },
  heroTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  heroLabel: { fontSize: 12, color: '#CCFBF1', fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 },
  heroTitle: { fontSize: 22, fontWeight: '800', color: '#fff', marginTop: 4, letterSpacing: -0.3 },
  heroDate: { fontSize: 13, color: '#E6FFFA', marginTop: 4 },
  shareBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.2)' },
  stats: { flexDirection: 'row', marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.25)' },
  stat: { flex: 1, alignItems: 'center' },
  statNum: { fontSize: 18, fontWeight: '800', color: '#fff' },
  statLabel: { fontSize: 11, color: '#CCFBF1', marginTop: 2 },
  day: { padding: 14, marginBottom: 16, borderRadius: radius.lg, backgroundColor: colors.card, ...shadow.card },
  dayHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  dayBadge: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: colors.primary },
  dayBadgeText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  dayDate: { fontSize: 12, color: colors.muted },
  dayTotal: { marginLeft: 'auto', fontSize: 12, fontWeight: '700', color: colors.primary },
  emptyBox: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: radius.md, backgroundColor: colors.soft },
  empty: { flex: 1, fontSize: 13, color: colors.muted },
  row: { flexDirection: 'row', gap: 10 },
  rail: { width: 26, alignItems: 'center' },
  dot: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary },
  dotText: { fontSize: 12, fontWeight: '800', color: '#fff' },
  line: { flex: 1, width: 2, marginTop: 4, marginBottom: -2, backgroundColor: colors.border },
  itemCard: { padding: 10, borderRadius: radius.md, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  itemMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  thumb: { width: 56, height: 56, borderRadius: radius.sm },
  itemName: { fontSize: 14, fontWeight: '700', color: colors.text },
  itemCat: { fontSize: 12, color: colors.primary, marginTop: 2 },
  ctrl: { alignItems: 'center', gap: 4 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.border },
  metaText: { fontSize: 12, color: colors.muted },
  metaDot: { fontSize: 12, color: colors.muted },
  editBox: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border, gap: 8 },
  editRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { height: 40, paddingHorizontal: 12, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, color: colors.text, fontSize: 14 },
  editActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  editCancel: { paddingHorizontal: 16, height: 36, borderRadius: radius.pill, justifyContent: 'center', backgroundColor: colors.soft },
  editCancelText: { fontSize: 13, fontWeight: '700', color: colors.muted },
  editSave: { paddingHorizontal: 18, height: 36, borderRadius: radius.pill, justifyContent: 'center', backgroundColor: colors.primary },
  editSaveText: { fontSize: 13, fontWeight: '700', color: '#fff' },
  leg: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 8, paddingLeft: 4 },
  legText: { fontSize: 12, color: colors.muted },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, height: 36, borderRadius: radius.pill, backgroundColor: colors.tealSoft },
  chipText: { fontSize: 13, fontWeight: "700", color: colors.primary },
  dayCtrl: { flexDirection: 'row', gap: 12 },
}));
