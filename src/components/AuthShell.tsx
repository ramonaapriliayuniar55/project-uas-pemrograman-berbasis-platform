import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, themed } from '../lib/theme';
import { LANDMARKS, usePageImages } from '../lib/worldPhotos';

// Foto latar: satu foto lokal sebagai cadangan, lalu landmark dunia dari Wikipedia bila internet tersedia.
const LOCAL = require('../../assets/places/slamaran.jpg');

const HERO_HEIGHT = 330;

type Props = {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
  onBack?: () => void;
};

/** Kerangka halaman masuk / daftar: foto wisata besar di atas, formulir di lembar putih membulat. */
export function AuthShell({ title, subtitle, children, footer, onBack }: Props) {
  const insets = useSafeAreaInsets();
  const landmarks = usePageImages(LANDMARKS, 1000);
  const PHOTOS = useMemo(() => [LOCAL, ...LANDMARKS.filter((t) => landmarks[t]).map((t) => ({ uri: landmarks[t] }))], [landmarks]);
  const [index, setIndex] = useState(0);
  const fade = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const timer = setInterval(() => {
      Animated.timing(fade, { toValue: 0, duration: 900, useNativeDriver: Platform.OS !== 'web' }).start(() => {
        setIndex((n) => (n + 1) % PHOTOS.length);
        fade.setValue(1);
      });
    }, 4500);
    return () => clearInterval(timer);
  }, [fade, PHOTOS.length]);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={styles.hero}>
            <Image source={PHOTOS[(index + 1) % PHOTOS.length]} style={styles.photo} resizeMode="cover" />
            <Animated.Image source={PHOTOS[index]} style={[styles.photo, { opacity: fade }]} resizeMode="cover" />
            <LinearGradient colors={['rgba(8,47,43,0.55)', 'rgba(8,47,43,0.05)', 'rgba(8,47,43,0.85)']} style={StyleSheet.absoluteFill} pointerEvents="none" />

            {onBack ? (
              <Pressable onPress={onBack} style={[styles.back, { top: insets.top + 10 }]} accessibilityRole="button" accessibilityLabel="Kembali">
                <Ionicons name="arrow-back" size={22} color="#fff" />
              </Pressable>
            ) : null}

            <View style={styles.heroText} pointerEvents="none">
              <View style={styles.brandRow}>
                <View style={styles.logo}>
                  <Text style={styles.logoText}>TW</Text>
                </View>
                <Text style={styles.brand}>TemuWisata</Text>
              </View>
              <Text style={styles.tagline}>Temukan tempat wisata impianmu di seluruh dunia, lengkap dengan foto, rating, dan cuaca.</Text>
              <View style={styles.chips}>
                {['Seluruh dunia', 'Rating', 'Cuaca', 'Rencana'].map((c) => (
                  <View key={c} style={styles.chip}>
                    <Text style={styles.chipText}>{c}</Text>
                  </View>
                ))}
              </View>
            </View>
          </View>

          <View style={styles.sheet}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
            {children}
            <View style={styles.footer}>{footer}</View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: colors.bg },
  scroll: { flexGrow: 1 },
  hero: { height: HERO_HEIGHT, backgroundColor: colors.primaryDark },
  photo: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  back: {
    position: 'absolute',
    left: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroText: { position: 'absolute', left: 24, right: 24, bottom: 52 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  logoText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  brand: { color: '#fff', fontSize: 28, fontWeight: '800', letterSpacing: -0.5 },
  tagline: { color: '#E6FFFA', fontSize: 14, lineHeight: 20, marginTop: 10 },
  chips: { flexDirection: 'row', gap: 8, marginTop: 12 },
  chip: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.2)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' },
  chipText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  sheet: {
    flexGrow: 1,
    marginTop: -28,
    padding: 24,
    paddingBottom: 40,
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
  },
  title: { fontSize: 24, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 14, color: colors.muted, marginTop: 4, marginBottom: 20 },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 20 },
}));
