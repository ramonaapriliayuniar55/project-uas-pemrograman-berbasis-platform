import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { colors, themed } from '../lib/theme';

type Props = { lat: number; lon: number; zoom?: number; height?: number; onPress?: () => void };

const TILE = 256;

/** Satu tile peta (Esri World Street Map, gratis tanpa kunci). Bila gagal dimuat, kotaknya dibiarkan kosong. */
function Tile({ uri, left, top }: { uri: string; left: number; top: number }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return <Image source={{ uri }} onError={() => setFailed(true)} style={[styles.tile, { left, top }]} />;
}

/**
 * Gambar peta statis (Esri World Street Map), ditumpuk sebagai gambar biasa.
 * Tidak butuh paket peta, kunci API, atau WebView, jadi tampil di Expo Go maupun browser.
 */
export function StaticMap({ lat, lon, zoom = 15, height = 190, onPress }: Props) {
  const [width, setWidth] = useState(0);

  // Koordinat titik di "dunia tile" (satuan: tile).
  const n = 2 ** zoom;
  const x = ((lon + 180) / 360) * n;
  const latRad = (lat * Math.PI) / 180;
  const y = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;

  const tiles: Array<{ key: string; uri: string; left: number; top: number }> = [];
  if (width > 0) {
    const kx = Math.ceil(width / 2 / TILE) + 1;
    const ky = Math.ceil(height / 2 / TILE) + 1;
    for (let dx = -kx; dx <= kx; dx++) {
      for (let dy = -ky; dy <= ky; dy++) {
        const tx = Math.floor(x) + dx;
        const ty = Math.floor(y) + dy;
        if (ty < 0 || ty >= n) continue;
        const wrapped = ((tx % n) + n) % n;
        tiles.push({
          key: `${tx}/${ty}`,
          uri: `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${zoom}/${ty}/${wrapped}`,
          left: Math.round(width / 2 + (tx - x) * TILE),
          top: Math.round(height / 2 + (ty - y) * TILE),
        });
      }
    }
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[styles.box, { height }]}
      accessibilityRole="imagebutton"
      accessibilityLabel="Peta lokasi. Ketuk untuk membuka rute"
    >
      {tiles.map((t) => (
        <Tile key={t.key} uri={t.uri} left={t.left} top={t.top} />
      ))}
      <View style={[styles.pin, { left: width / 2 - 18, top: height / 2 - 36 }]} pointerEvents="none">
        <Ionicons name="location-sharp" size={36} color="#DC2626" />
      </View>
      <View style={styles.credit} pointerEvents="none">
        <Text style={styles.creditText}>© Esri, OpenStreetMap</Text>
      </View>
    </Pressable>
  );
}

const styles = themed(() => ({
  box: { width: '100%', overflow: 'hidden', backgroundColor: '#E8F0F2' },
  tile: { position: 'absolute', width: TILE, height: TILE },
  pin: { position: 'absolute', width: 36, height: 36 },
  credit: { position: 'absolute', right: 6, bottom: 4, paddingHorizontal: 6, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.85)' },
  creditText: { fontSize: 10, color: colors.muted },
}));
