import { useNavigation } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { useLocations } from '../locations';
import { c, themed } from '../theme';
import { HomeFeed } from '../types';
import { Button, Cert, ErrorBox, Eyebrow, Poster } from '../ui';
import { mins } from '../util';

export default function Home() {
  const nav = useNavigation<any>();
  const loc = useLocations();
  const [feed, setFeed] = useState<HomeFeed | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [picker, setPicker] = useState(false);

  const load = useCallback(async () => {
    setBusy(true); setErr(null);
    try { setFeed(await api<HomeFeed>(`/home${loc.query}`)); } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }, [loc.query]);
  useEffect(() => { load(); }, [load]);

  if (err && !feed) return <ErrorBox message={err} onRetry={load} />;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {loc.all.length > 1 && <View style={st.bar}>
        <Text style={{ color: c.muted, fontSize: 12 }}>Showing</Text>
        <Pressable onPress={() => setPicker(true)} style={st.chip} accessibilityRole="button"><Text style={st.chipText}>📍 {loc.label}</Text></Pressable>
      </View>}
      <FlatList
        data={feed?.now_showing ?? []}
        keyExtractor={(m) => String(m.id)}
        numColumns={2}
        columnWrapperStyle={{ gap: 14, paddingHorizontal: 16 }}
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={busy} onRefresh={load} tintColor={c.text} />}
        ListHeaderComponent={<Eyebrow style={{ margin: 16 }}>Now showing</Eyebrow>}
        renderItem={({ item: m }) => (
          <Pressable style={{ flex: 1, marginBottom: 22 }} onPress={() => nav.navigate('Movie', { slug: m.slug, title: m.title })} accessibilityRole="button">
            <Poster url={m.poster_url} title={m.title} style={{ aspectRatio: 2 / 3, width: '100%' }} />
            <Text numberOfLines={1} style={st.title}>{m.title}</Text>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 4 }}><Cert value={m.age_rating} /><Text style={st.sub}>{mins(m.duration_min)}</Text></View>
            {m.next && <Text style={st.next}>{m.next.label} · {[...new Set(m.next.times.map((t) => t.time))].slice(0, 4).join("  ")}</Text>}
          </Pressable>
        )}
        ListFooterComponent={feed && feed.coming_soon.length > 0 ? (
          <View>
            <Eyebrow style={{ margin: 16, marginTop: 8 }}>Coming soon</Eyebrow>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}>
              {feed.coming_soon.map((m) => (
                <Pressable key={m.id} style={{ width: 130 }} onPress={() => nav.navigate('Movie', { slug: m.slug, title: m.title })}>
                  <Poster url={m.poster_url} title={m.title} style={{ aspectRatio: 2 / 3, width: 130 }} />
                  <Text numberOfLines={1} style={st.title}>{m.title}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : undefined}
      />
      <LocationSheet visible={picker} onClose={() => setPicker(false)} />
    </View>
  );
}

function LocationSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const loc = useLocations();
  const [pick, setPick] = useState<number[]>([]);
  useEffect(() => { if (visible) setPick(loc.selected); }, [visible, loc.selected]);
  const toggle = (id: number) => setPick((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,.6)' }} onPress={onClose} />
      <View style={st.sheet}>
        <Eyebrow>Choose one or more</Eyebrow>
        {loc.all.map((l) => (
          <Pressable key={l.id} onPress={() => toggle(l.id)} style={st.row} accessibilityRole="checkbox" accessibilityState={{ checked: pick.includes(l.id) }}>
            <View style={[st.box, pick.includes(l.id) && { backgroundColor: c.accent, borderColor: c.accent }]}>{pick.includes(l.id) && <Text style={{ color: '#fff', fontWeight: '900' }}>✓</Text>}</View>
            <View><Text style={{ color: c.text, fontSize: 16 }}>{l.name}</Text>{l.address ? <Text style={{ color: c.dim, fontSize: 12 }}>{l.address}</Text> : null}</View>
          </Pressable>
        ))}
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
          <Button title="Show" onPress={() => { loc.setSelected(pick); onClose(); }} style={{ flex: 1 }} />
          <Button title="All" variant="ghost" onPress={() => { loc.setSelected([]); onClose(); }} />
        </View>
      </View>
    </Modal>
  );
}

const st = themed(() => StyleSheet.create({
  bar: { paddingTop: 10, paddingBottom: 10, paddingHorizontal: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: c.line, backgroundColor: c.bg },
  chip: { borderWidth: 1, borderColor: c.line, paddingHorizontal: 10, paddingVertical: 7 },
  chipText: { color: c.text, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1 },
  title: { color: c.text, fontSize: 15, fontWeight: '800', marginTop: 8 },
  sub: { color: c.muted, fontSize: 12 },
  next: { color: c.accentSoft, fontSize: 11, fontWeight: '700', marginTop: 6 },
  sheet: { backgroundColor: c.surface, padding: 20, paddingBottom: 36, borderTopWidth: 1, borderTopColor: c.line },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
  box: { width: 22, height: 22, borderWidth: 1.5, borderColor: c.dim, alignItems: 'center', justifyContent: 'center' },
}));
