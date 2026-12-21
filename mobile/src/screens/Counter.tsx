import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { api } from '../api';
import { c } from '../theme';
import { StaffShow } from '../types';
import { ErrorBox, Eyebrow, Poster } from '../ui';
import { kes, when } from '../util';

/** Cashier: pick a showing, then seats, then take payment. */
export default function Counter() {
  const nav = useNavigation<any>();
  const [shows, setShows] = useState<StaffShow[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    setBusy(true); setErr(null);
    try { setShows(await api<StaffShow[]>('/staff/showtimes', { auth: true })); } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  if (err && !shows) return <ErrorBox message={err} onRetry={load} />;
  return (
    <FlatList style={{ backgroundColor: c.bg }} data={shows ?? []} keyExtractor={(s) => String(s.id)} contentContainerStyle={{ padding: 16, gap: 12 }}
      refreshControl={<RefreshControl refreshing={busy} onRefresh={load} tintColor={c.text} />}
      ListHeaderComponent={<Eyebrow>Counter sales · today and tomorrow</Eyebrow>}
      ListEmptyComponent={shows ? <Text style={{ color: c.muted, textAlign: 'center', marginTop: 40 }}>No showings to sell right now.</Text> : undefined}
      renderItem={({ item: s }) => (
        <Pressable onPress={() => nav.navigate('Seats', { showtimeId: s.id, counter: true })} disabled={s.left === 0} accessibilityRole="button"
          style={{ flexDirection: 'row', gap: 12, backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, padding: 12, opacity: s.left === 0 ? 0.5 : 1 }}>
          <Poster url={s.poster_url} title={s.movie} style={{ width: 54, aspectRatio: 2 / 3 }} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.text, fontWeight: '800', fontSize: 16 }} numberOfLines={1}>{s.movie}</Text>
            <Text style={{ color: c.muted, marginTop: 2 }}>{when(s.starts_at)}</Text>
            <Text style={{ color: c.muted, fontSize: 12 }}>{s.location ? `${s.location} · ` : ''}{s.hall} · {s.format}</Text>
            <Text style={{ color: s.left < 10 ? c.accentSoft : c.dim, fontSize: 12, marginTop: 4, fontWeight: '700' }}>{s.left === 0 ? 'Sold out' : `${s.left} seats left · from ${kes(s.price)}`}</Text>
          </View>
        </Pressable>
      )} />
  );
}
