import 'react-native-url-polyfill/auto';
import { Stack, useRootNavigationState, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { LoadingScreen } from '../components/LoadingScreen';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';
import { FavoritesProvider } from '../context/FavoritesContext';
import { LocationProvider } from '../context/LocationContext';
import { colors, themed } from '../lib/theme';

function RootNavigator() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const segments = useSegments();
  const navState = useRootNavigationState();
  const inAuth = segments[0] === '(auth)';
  const navReady = Boolean(navState?.key);

  // Pengguna yang belum login diarahkan ke Login; yang sudah login dibawa keluar dari grup (auth).
  useEffect(() => {
    if (loading || !navReady) return;
    if (!user && !inAuth) router.replace('/login');
    else if (user && inAuth) router.replace('/');
  }, [user, loading, inAuth, navReady, router]);

  const ready = !loading && navReady && (user ? !inAuth : inAuth);

  return (
    <View style={styles.root}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="add-place" options={{ presentation: 'modal' }} />
        <Stack.Screen name="write-review" options={{ presentation: 'modal' }} />
        <Stack.Screen name="area" options={{ presentation: 'modal' }} />
        <Stack.Screen name="add-photo" options={{ presentation: 'modal' }} />
        <Stack.Screen name="trip-new" options={{ presentation: 'modal' }} />
        <Stack.Screen name="add-to-trip" options={{ presentation: 'modal' }} />
        <Stack.Screen name="edit-profile" options={{ presentation: 'modal' }} />
      </Stack>
      {!ready ? (
        <View style={styles.splash}>
          <LoadingScreen />
        </View>
      ) : null}
    </View>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      {(scheme) => (
        <AuthProvider>
          <FavoritesProvider>
            <LocationProvider>
              <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
              {/* key: seluruh layar digambar ulang saat tema berganti */}
              <RootNavigator key={scheme} />
            </LocationProvider>
          </FavoritesProvider>
        </AuthProvider>
      )}
    </ThemeProvider>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: colors.bg },
  splash: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0F766E',
  },
}));
