import { useNavigation, useRoute } from '@react-navigation/native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { api } from '../api';
import { c, themed } from '../theme';
import { Hold, Seat, SeatMap } from '../types';
import { Button, ErrorBox } from '../ui';
import { kes, when } from '../util';

const MAX = 10;

export default function Seats() {
  const nav = useNavigation<any>();
  const { showtimeId, counter } = useRoute<any>().params;
  const { width } = useWindowDimensions();
  const [map, setMap] = useState<SeatMap | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [picked, setPicked] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const load = useCallback(async () => {
    setErr(null);
    try { setMap(await api<SeatMap>(`/showtimes/${showtimeId}/seats`, { auth: true })); } catch (e: any) { setErr(e.message); }
  }, [showtimeId]);
  useEffect(() => { load(); const t = setInterval(load, 8000); return () => clearInterval(t); }, [load]);   // live availability

  const rows = useMemo(() => {
    const g = new Map<string, Seat[]>();
    map?.seats.forEach((s) => g.set(s.row, [...(g.get(s.row) ?? []), s]));
    return [...g.entries()];
  }, [map]);

  if (err && !map) return <ErrorBox message={err} onRetry={load} />;
  if (!map) return <View style={{ flex: 1, backgroundColor: c.bg }} />;

  const cell = Math.max(18, Math.min(34, Math.floor((width - 32 - 24) / map.cols) - 3));
  const byId = new Map(map.seats.map((s) => [s.id, s]));
  const chosen = picked.map((id) => byId.get(id)).filter(Boolean) as Seat[];
  const total = chosen.reduce((n, s) => n + s.price, 0);

  const tap = (s: Seat) => {
    if (s.status !== 'available') return;
    setNote(null);
    setPicked((p) => (p.includes(s.id) ? p.filter((x) => x !== s.id) : p.length >= MAX ? (setNote(`You can book up to ${MAX} seats at a time.`), p) : [...p, s.id]));
  };

  const hold = async () => {
    if (counter) { nav.navigate('CounterSale', { showtimeId, seats: chosen, showtime: map.showtime }); return; }
    setBusy(true); setNote(null);
    try {
      const h = await api<Hold>(`/showtimes/${showtimeId}/hold`, { method: 'POST', auth: true, body: { seats: picked } });
      nav.navigate('Checkout', { showtimeId, hold: h, showtime: map.showtime });
    } catch (e: any) { setNote(e.message); setPicked([]); load(); } finally { setBusy(false); }
  };

  const colour = (s: Seat) => s.status === 'sold' ? 'transparent' : s.status === 'held' ? c.line : picked.includes(s.id) ? c.accent : s.type === 'vip' ? c.vip : s.type === 'accessible' ? '#38bdf8' : c.seat;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 140 }}>
        <Text style={st.movie}>{map.showtime.movie.title}</Text>
        <Text style={st.sub}>{map.showtime.location ? `${map.showtime.location} · ` : ''}{map.showtime.hall} · {when(map.showtime.starts_at)}</Text>
        <View style={st.screen}><Text style={{ color: c.dim, fontSize: 10, letterSpacing: 4 }}>SCREEN</Text></View>
        <ScrollView horizontal contentContainerStyle={{ alignItems: 'center', minWidth: '100%', justifyContent: 'center' }}>
          <View>
            {rows.map(([row, seats]) => (
              <View key={row} style={{ flexDirection: 'row', marginBottom: 4, alignItems: 'center' }}>
                <Text style={{ color: c.dim, width: 18, fontSize: 11 }}>{row}</Text>
                {Array.from({ length: map.cols }, (_, i) => i + 1).map((col) => {
                  const s = seats.find((x) => x.col === col);
                  return s ? (
                    <Pressable key={col} onPress={() => tap(s)} accessibilityRole="button" accessibilityLabel={`Seat ${s.row}${s.number}, ${s.status === 'available' ? kes(s.price) : s.status}`}
                      style={{ width: cell, height: cell, marginRight: 3, backgroundColor: colour(s), alignItems: 'center', justifyContent: 'center', borderWidth: s.status === 'sold' ? 1 : 0, borderColor: c.line, borderTopLeftRadius: 4, borderTopRightRadius: 4 }}>
                      <Text style={{ color: s.status === 'sold' ? c.dim : '#fff', fontSize: Math.max(8, cell / 3), fontWeight: '700' }}>{s.status === 'sold' ? '×' : s.number}</Text>
                    </Pressable>
                  ) : <View key={col} style={{ width: cell, height: cell, marginRight: 3 }} />;
                })}
              </View>
            ))}
          </View>
        </ScrollView>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 20 }}>
          {[[c.seat, 'Standard'], [c.vip, 'VIP'], ['#38bdf8', 'Accessible'], [c.accent, 'Yours'], [c.line, 'Held'], ['transparent', 'Sold']].map(([bg, label]) => (
            <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 14, height: 14, backgroundColor: bg, borderWidth: bg === 'transparent' ? 1 : 0, borderColor: c.line }} /><Text style={{ color: c.muted, fontSize: 11 }}>{label}</Text></View>
          ))}
        </View>
      </ScrollView>
      <View style={st.footer}>
        {note ? <Text style={{ color: c.accentSoft, marginBottom: 8 }}>{note}</Text> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.text, fontWeight: '800' }} numberOfLines={1}>{chosen.length ? chosen.map((s) => `${s.row}${s.number}`).join(', ') : 'Select your seats'}</Text>
            <Text style={{ color: c.muted, fontSize: 12 }}>{chosen.length} seat{chosen.length === 1 ? '' : 's'} · {kes(total)}</Text>
          </View>
          <Button title={counter ? 'Sell' : 'Continue'} onPress={hold} busy={busy} disabled={!chosen.length} />
        </View>
      </View>
    </View>
  );
}

const st = themed(() => StyleSheet.create({
  movie: { color: c.text, fontSize: 20, fontWeight: '900' },
  sub: { color: c.muted, marginTop: 2, marginBottom: 18, fontSize: 13 },
  screen: { borderTopWidth: 3, borderTopColor: c.text, alignItems: 'center', paddingTop: 6, marginBottom: 20, marginHorizontal: 24 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, paddingBottom: 28, backgroundColor: c.surface, borderTopWidth: 1, borderTopColor: c.line },
}));
