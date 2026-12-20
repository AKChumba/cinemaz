import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { api } from '../api';
import { useAuth } from '../auth';
import { c } from '../theme';
import { BookingRow } from '../types';
import { Button, Centered, Poster, Wordmark } from '../ui';
import { kes, when } from '../util';

export default function Tickets() {
  const nav = useNavigation<any>();
  const { user, signIn, busy: signing } = useAuth();
  const [rows, setRows] = useState<BookingRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(async () => {
    if (!user) return;
    setBusy(true); setErr(null);
    try { setRows(await api<BookingRow[]>('/bookings', { auth: true })); } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }, [user]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!user) return <Centered><Wordmark size={28} /><Text style={{ color: c.muted, textAlign: 'center', marginVertical: 18 }}>Sign in to see your tickets.</Text><Button title="Sign in" onPress={signIn} busy={signing} /></Centered>;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Text style={{ color: '#fff', fontSize: 22, fontWeight: '900', padding: 16, paddingTop: 56 }}>My tickets</Text>
      {err ? <Text style={{ color: c.accentSoft, paddingHorizontal: 16 }}>{err}</Text> : null}
      <FlatList data={rows} keyExtractor={(r) => r.reference} refreshControl={<RefreshControl refreshing={busy} onRefresh={load} tintColor="#fff" />}
        ListEmptyComponent={!busy ? <Text style={{ color: c.muted, padding: 16 }}>No bookings yet. Pick a film and book your seats.</Text> : undefined}
        renderItem={({ item: r }) => (
          <Pressable onPress={() => nav.navigate('Booking', { reference: r.reference })} style={{ flexDirection: 'row', gap: 14, padding: 16, borderTopWidth: 1, borderTopColor: c.line }} accessibilityRole="button">
            <Poster url={r.poster} title={r.movie} style={{ width: 62, height: 92 }} />
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16, flexShrink: 1 }}>{r.movie}</Text>
                <Text style={{ color: r.status === 'paid' ? (r.upcoming ? c.ok : c.dim) : c.accentSoft, fontSize: 11, fontWeight: '800', textTransform: 'uppercase' }}>{r.status === 'paid' ? (r.upcoming ? 'Upcoming' : 'Attended') : 'Pay now'}</Text>
              </View>
              <Text style={{ color: c.muted, marginTop: 3 }}>{when(r.starts_at)}</Text>
              <Text style={{ color: c.dim, fontSize: 12, marginTop: 8 }}>{r.reference} · {r.tickets} ticket{r.tickets === 1 ? '' : 's'} · {kes(r.total)}</Text>
            </View>
          </Pressable>
        )} />
    </View>
  );
}
