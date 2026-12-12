import { Text, View } from 'react-native';
import { USE_SUPABASE } from '../lib/config';
import { colors, radius, themed } from '../lib/theme';

/** Pengingat bahwa Supabase belum diisi; tidak tampil bila sudah dikonfigurasi. */
export function DemoBanner() {
  if (USE_SUPABASE) return null;
  return (
    <View style={styles.box}>
      <Text style={styles.text}>
        Mode demo: akun, favorit, ulasan, dan tempat tambahan disimpan di perangkat ini. Isi file .env dengan kunci Supabase
        agar tersimpan di server.
      </Text>
    </View>
  );
}

const styles = themed(() => ({
  box: { backgroundColor: colors.warnBg, borderRadius: radius.sm, padding: 10, marginBottom: 12 },
  text: { fontSize: 12, color: colors.warnText, lineHeight: 17 },
}));
