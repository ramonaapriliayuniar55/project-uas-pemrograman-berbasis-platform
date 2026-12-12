import { Link } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { AuthShell } from '../../components/AuthShell';
import { Button } from '../../components/Button';
import { DemoBanner } from '../../components/DemoBanner';
import { TextField } from '../../components/TextField';
import { useAuth } from '../../context/AuthContext';
import { colors, themed } from '../../lib/theme';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async () => {
    if (!email.trim() || !password) {
      setError('Isi email dan kata sandi terlebih dahulu');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await signIn(email, password);
      // Setelah berhasil, penjaga rute di _layout otomatis membuka Beranda.
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Terjadi kesalahan. Coba lagi.');
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Selamat datang kembali"
      subtitle="Masuk untuk menyimpan favorit dan menyusun rencana perjalanan."
      footer={
        <>
          <Text style={styles.footerText}>Belum punya akun? </Text>
          <Link href="/register" style={styles.link}>
            Daftar
          </Link>
        </>
      }
    >
      <DemoBanner />
      <TextField
        label="Email"
        placeholder="nama@email.com"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
        error={error}
      />
      <TextField
        label="Kata sandi"
        placeholder="Masukkan kata sandi"
        secure
        value={password}
        onChangeText={setPassword}
        onSubmitEditing={onSubmit}
      />
      <Button title="Masuk" onPress={onSubmit} loading={loading} />
    </AuthShell>
  );
}

const styles = themed(() => ({
  footerText: { color: colors.muted, fontSize: 14 },
  link: { color: colors.primary, fontWeight: '700', fontSize: 14, textDecorationLine: 'underline' },
}));
