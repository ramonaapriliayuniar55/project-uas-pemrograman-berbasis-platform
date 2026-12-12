import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import { themed } from '../lib/theme';

const native = Platform.OS !== 'web';

/** Layar pembuka: gradasi teal, logo pin berdenyut, dan tiga titik animasi. */
export function LoadingScreen({ message = 'Menyiapkan petualanganmu…' }: { message?: string }) {
  const pulse = useRef(new Animated.Value(0)).current;
  const dots = useRef([0, 1, 2].map(() => new Animated.Value(0.25))).current;
  const enter = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 500, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
        Animated.timing(pulse, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
      ]),
    );
    const dotLoops = dots.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 180),
          Animated.timing(v, { toValue: 1, duration: 350, useNativeDriver: native }),
          Animated.timing(v, { toValue: 0.25, duration: 350, useNativeDriver: native }),
          Animated.delay((2 - i) * 180),
        ]),
      ),
    );
    loop.start();
    dotLoops.forEach((l) => l.start());
    return () => {
      loop.stop();
      dotLoops.forEach((l) => l.stop());
    };
  }, [pulse, dots, enter]);

  const ringScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.35] });
  const ringOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0] });
  const bob = pulse.interpolate({ inputRange: [0, 1], outputRange: [0, -8] });

  return (
    <LinearGradient colors={['#0F766E', '#0E9AA7', '#0EA5C8']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.root}>
      <View style={[styles.blob, { top: -120, left: -100, width: 320, height: 320 }]} />
      <View style={[styles.blob, { bottom: -140, right: -110, width: 360, height: 360 }]} />

      <Animated.View style={[styles.center, { opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }]}>
        <View style={styles.logoWrap}>
          <Animated.View style={[styles.ring, { opacity: ringOpacity, transform: [{ scale: ringScale }] }]} />
          <Animated.View style={[styles.logo, { transform: [{ translateY: bob }] }]}>
            <Ionicons name="location-sharp" size={54} color="#0F766E" />
          </Animated.View>
        </View>
        <Text style={styles.title}>TemuWisata</Text>
        <Text style={styles.tagline}>Temukan wisata impianmu di seluruh dunia</Text>
      </Animated.View>

      <View style={styles.bottom}>
        <View style={styles.dots}>
          {dots.map((v, i) => (
            <Animated.View key={i} style={[styles.dot, { opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0.25, 1], outputRange: [0.8, 1.2] }) }] }]} />
          ))}
        </View>
        <Text style={styles.message}>{message}</Text>
      </View>
    </LinearGradient>
  );
}

const styles = themed(() => ({
  root: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  blob: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.08)' },
  center: { alignItems: 'center' },
  logoWrap: { width: 130, height: 130, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 104, height: 104, borderRadius: 52, backgroundColor: '#FFFFFF' },
  logo: {
    width: 104,
    height: 104,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#06323A',
    shadowOpacity: 0.28,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  title: { marginTop: 22, fontSize: 32, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.5 },
  tagline: { marginTop: 8, fontSize: 14, color: 'rgba(255,255,255,0.85)', textAlign: 'center', paddingHorizontal: 40 },
  bottom: { position: 'absolute', bottom: 70, alignItems: 'center' },
  dots: { flexDirection: 'row', gap: 8 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#FFFFFF' },
  message: { marginTop: 14, fontSize: 12, color: 'rgba(255,255,255,0.75)' },
}));
