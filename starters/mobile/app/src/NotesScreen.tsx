import { useCallback, useEffect, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { api, ApiError, type Note } from './api';
import { Button, ErrorText, Field } from './ui';

export function NotesScreen({ token, onLeave }: { token: string; onLeave: () => Promise<void> }) {
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const run = useCallback(
    async (work: () => Promise<void>) => {
      setPending(true);
      setError(null);
      try {
        await work();
      } catch (reason) {
        if (reason instanceof ApiError && reason.status === 401) return void onLeave();
        setError(reason instanceof ApiError ? reason.message : 'Terjadi kesalahan. Coba lagi.');
      } finally {
        setPending(false);
      }
    },
    [onLeave]
  );

  const load = useCallback(() => run(async () => setNotes((await api.list(token)).notes)), [run, token]);

  useEffect(() => void load(), [load]);

  const add = () =>
    run(async () => {
      const { note } = await api.add(token, body);
      setNotes((current) => [note, ...(current ?? [])]);
      setBody('');
    });

  const remove = (id: string) =>
    run(async () => {
      await api.remove(token, id);
      setNotes((current) => (current ?? []).filter((note) => note.id !== id));
    });

  return (
    <View style={styles.screen}>
      <View style={styles.row}>
        <Text accessibilityRole="header" style={styles.title}>
          Catatan
        </Text>
        <Button plain label="Keluar" onPress={() => void api.leave(token).catch(() => {}).then(onLeave)} />
      </View>
      <View style={styles.row}>
        <View style={styles.grow}>
          <Field label="Tulis catatan" value={body} onChangeText={setBody} maxLength={1000} />
        </View>
        <Button label="Simpan" onPress={add} disabled={pending || !body.trim()} />
      </View>
      <ErrorText message={error} />
      <FlatList
        data={notes ?? []}
        keyExtractor={(note) => note.id}
        refreshing={pending}
        onRefresh={load}
        ListEmptyComponent={notes ? <Text style={styles.empty}>Belum ada catatan</Text> : undefined}
        renderItem={({ item }) => (
          <View style={styles.note}>
            <Text style={[styles.grow, styles.body]}>{item.body}</Text>
            <Button plain label="Hapus" onPress={() => remove(item.id)} disabled={pending} />
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 20, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  grow: { flex: 1 },
  title: { fontSize: 28, fontWeight: '600' },
  note: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderColor: '#e7e5e0', paddingVertical: 6 },
  body: { fontSize: 16 },
  empty: { color: '#6b6b66', fontSize: 16, paddingVertical: 20 },
});
