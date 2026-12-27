import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { EnterScreen } from './EnterScreen';
import { NotesScreen } from './NotesScreen';
import { tokenStore } from './tokenStore';

export default function App() {
  // undefined: still reading the store. null: signed out.
  const [token, setToken] = useState<string | null>();

  useEffect(() => {
    tokenStore.read().then(setToken, () => setToken(null));
  }, []);

  const enter = useCallback(async (value: string) => {
    await tokenStore.save(value);
    setToken(value);
  }, []);

  const leave = useCallback(async () => {
    await tokenStore.clear();
    setToken(null);
  }, []);

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.fill}>
        <StatusBar style="dark" />
        <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {token === null && <EnterScreen onEnter={enter} />}
          {token && <NotesScreen token={token} onLeave={leave} />}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1, backgroundColor: '#fafaf8' } });
