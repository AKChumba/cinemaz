import { useNavigation } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { useLocations } from '../locations';
import { c, themed } from '../theme';
import { HomeFeed } from '../types';
import { Cert, ErrorBox, Poster } from '../ui';
import { mins } from '../util';

export default function ComingSoon() {
  const nav = useNavigation<any>();
  const loc = useLocations();
  const [feed, setFeed] = useState<HomeFeed | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    setBusy(true); setErr(null);
    try { setFeed(await api<HomeFeed>(`/home${loc.query}`)); } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }, [loc.query]);
  useEffect(() => { load(); }, [load]);
  if (err && !feed) return <ErrorBox message={err} onRetry={load} />;
  return (
    <FlatList style={{ backgroundColor: c.bg }} data={feed?.coming_soon ?? []} keyExtractor={(m) => String(m.id)} contentContainerStyle={{ padding: 16, gap: 16 }}
      refreshControl={<RefreshControl refreshing={busy} onRefresh={load} tintColor={c.text} />}
      ListEmptyComponent={feed ? <Text style={{ color: c.muted, textAlign: 'center', marginTop: 40 }}>Nothing announced yet. Check back soon.</Text> : undefined}
      renderItem={({ item: m }) => (
        <Pressable onPress={() => nav.navigate('Movie', { slug: m.slug, title: m.title })} style={{ flexDirection: 'row', gap: 14 }} accessibilityRole="button">
          <Poster url={m.poster_url} title={m.title} style={{ width: 96, aspectRatio: 2 / 3 }} />
          <View style={{ flex: 1 }}>
            <Text style={st.title}>{m.title}</Text>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 6 }}><Cert value={m.age_rating} /><Text style={st.sub}>{mins(m.duration_min)}</Text></View>
            {m.release_date ? <Text style={st.date}>Opens {new Date(m.release_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</Text> : null}
            {m.synopsis ? <Text numberOfLines={3} style={[st.sub, { marginTop: 8, lineHeight: 18 }]}>{m.synopsis}</Text> : null}
          </View>
        </Pressable>
      )} />
  );
}
const st = themed(() => StyleSheet.create({
  title: { color: c.text, fontSize: 17, fontWeight: '800' }, sub: { color: c.muted, fontSize: 12 },
  date: { color: c.accentSoft, fontSize: 12, fontWeight: '700', marginTop: 8 },
}));
