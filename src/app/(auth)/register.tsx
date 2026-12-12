import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Alert, Text } from 'react-native';
import { AuthShell } from '../../components/AuthShell';
import { Button } from '../../components/Button';
import { TextField } from '../../components/TextField';
import { useAuth } from '../../context/AuthContext';
import { colors, themed } from '../../lib/theme';

export default function RegisterScreen() {
  const { signUp } = useAuth();
  const [nama, setNama] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ nama?: string; email?: string; password?: string; form?: string }>({});
  const [loading, setLoading] = useState(false);

  const onSubmit = async () => {
    const next: typeof errors = {};
    if (!nama.trim()) next.nama = 'Nama wajib diisi';
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = 'Format email tidak valid';
    if (password.length < 8) next.password = 'Kata sandi minimal 8 karakter';
    setErrors(next);
    if (Object.keys(next).length) return;

    setLoading(true);
    try {
      const { needsConfirm } = await signUp(nama, email, password);
      if (needsConfirm) {
        Alert.alert('Cek emailmu', 'Kami mengirim tautan konfirmasi. Setelah dikonfirmasi, silakan masuk.');
        router.replace('/login');
        return;
      }
      // Bila langsung login, penjaga rute di _layout membuka Beranda.
    } catch (e) {
      setErrors({ form: e instanceof Error ? e.message : 'Terjadi kesalahan. Coba lagi.' });
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Buat akun"
      subtitle="Simpan tempat wisata yang ingin dikunjungi."
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/login'))}
      footer={
        <>
          <Text style={styles.footerText}>Sudah punya akun? </Text>
          <Link href="/login" replace style={styles.link}>
            Masuk
          </Link>
        </>
      }
    >
      <TextField label="Nama" placeholder="Nama lengkap" autoCapitalize="words" value={nama} onChangeText={setNama} error={errors.nama} />
      <TextField
        label="Email"
        placeholder="nama@email.com"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
        error={errors.email ?? errors.form}
      />
      <TextField
        label="Kata sandi"
        placeholder="Minimal 8 karakter"
        secure
        value={password}
        onChangeText={setPassword}
        onSubmitEditing={onSubmit}
        error={errors.password}
      />
      <Button title="Daftar" onPress={onSubmit} loading={loading} />
    </AuthShell>
  );
}

const styles = themed(() => ({
  footerText: { color: colors.muted, fontSize: 14 },
  link: { color: colors.primary, fontWeight: '700', fontSize: 14, textDecorationLine: 'underline' },
}));
