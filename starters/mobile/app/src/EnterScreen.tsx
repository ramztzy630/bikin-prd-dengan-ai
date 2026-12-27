import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { api, ApiError } from './api';
import { Button, ErrorText, Field } from './ui';

export function EnterScreen({ onEnter }: { onEnter: (token: string) => Promise<void> }) {
  const [signUp, setSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit() {
    setPending(true);
    setError(null);
    try {
      await onEnter((await api.enter(signUp, email, password)).token);
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : 'Terjadi kesalahan. Coba lagi.');
      setPending(false);
    }
  }

  return (
    <View style={styles.screen}>
      <Text accessibilityRole="header" style={styles.title}>
        {signUp ? 'Daftar' : 'Masuk'}
      </Text>
      <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
      <Field label="Kata sandi" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" />
      <ErrorText message={error} />
      <Button label={signUp ? 'Buat akun' : 'Masuk'} onPress={submit} disabled={pending || !email || !password} />
      <Button plain label={signUp ? 'Sudah punya akun' : 'Buat akun baru'} onPress={() => setSignUp(!signUp)} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', padding: 20, gap: 12 },
  title: { fontSize: 28, fontWeight: '600', marginBottom: 8 },
});
