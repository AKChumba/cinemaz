import { useNavigation, useRoute } from '@react-navigation/native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Trailer } from '../Trailer';
import { api } from '../api';
import { useAuth } from '../auth';
import { useLocations } from '../locations';
import { c, themed } from '../theme';
import { Day, Movie } from '../types';
import { Button, Cert, ErrorBox, Eyebrow, Poster } from '../ui';
import { img, kes, mins } from '../util';

export default function MovieScreen() {
  const nav = useNavigation<any>();
  const { slug } = useRoute<any>().params;
  const loc = useLocations();
  const auth = useAuth();
  const [data, setData] = useState<{ movie: Movie; days: Day[] } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [day, setDay] = useState(0);
  const [trailer, setTrailer] = useState(false);
  const [pending, setPending] = useState<number | null>(null);   // time tapped before signing in
  useEffect(() => { if (pending && auth.user) { nav.navigate('Seats', { showtimeId: pending }); setPending(null); } }, [pending, auth.user, nav]);

  const load = useCallback(async () => {
    setErr(null);
    try { setData(await api(`/movies/${slug}${loc.query}`)); setDay(0); } catch (e: any) { setErr(e.message); }
  }, [slug, loc.query]);
  useEffect(() => { load(); }, [load]);

  const groups = useMemo(() => {
    const g = new Map<string, Day['times']>();
    (data?.days[day]?.times ?? []).forEach((t) => g.set(`${t.location}|${t.hall}|${t.format}`, [...(g.get(`${t.location}|${t.hall}|${t.format}`) ?? []), t]));
    return [...g.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [data, day]);

  if (err && !data) return <ErrorBox message={err} onRetry={load} />;
  if (!data) return <View style={{ flex: 1, backgroundColor: c.bg }} />;
  const m = data.movie;
  const backdrop = img(m.backdrop_url, 'w780');

  const book = (showtimeId: number) => {
    if (!auth.user) { setPending(showtimeId); nav.navigate('Auth'); return; }
    nav.navigate('Seats', { showtimeId });
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ paddingBottom: 40 }}>
      <Trailer url={trailer ? m.trailer_url : null} onClose={() => setTrailer(false)} />
      {backdrop ? <Image source={{ uri: backdrop }} style={{ height: 210, width: '100%' }} resizeMode="cover" /> : <View style={{ height: 120, backgroundColor: c.surface }} />}
      <View style={{ flexDirection: 'row', gap: 14, paddingHorizontal: 16, marginTop: -60 }}>
        <Poster url={m.poster_url} title={m.title} size="w342" style={{ width: 110, aspectRatio: 2 / 3, borderWidth: 1, borderColor: c.line }} />
        <View style={{ flex: 1, justifyContent: 'flex-end' }}>
          <Eyebrow>{m.status === 'now_showing' ? 'Now showing' : 'Coming soon'}</Eyebrow>
          <Text style={st.h1}>{m.title}</Text>
        </View>
      </View>
      <View style={{ paddingHorizontal: 16, marginTop: 14 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <Cert value={m.age_rating} /><Text style={st.meta}>{mins(m.duration_min)}</Text>
          {m.genre ? <Text style={st.meta}>{m.genre}</Text> : null}{m.score ? <Text style={[st.meta, { color: c.text, fontWeight: '800' }]}>★ {m.score.toFixed(1)}</Text> : null}
        </View>
        {m.tagline ? <Text style={{ color: c.muted, fontStyle: 'italic', marginTop: 10 }}>{m.tagline}</Text> : null}
        {m.trailer_url ? <Button title="▶  Watch trailer" variant="ghost" onPress={() => setTrailer(true)} style={{ marginTop: 14 }} /> : null}

        <Text style={st.h2}>Showtimes</Text>
        {data.days.length === 0 ? <Text style={{ color: c.muted }}>{m.status === 'coming_soon' ? 'Showtimes will appear here once scheduled.' : 'No upcoming showtimes at the selected locations.'}</Text> : (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
              {data.days.map((d, i) => {
                const dt = new Date(`${d.date}T00:00`);
                return (
                  <Pressable key={d.date} onPress={() => setDay(i)} style={[st.day, i === day && { backgroundColor: c.text, borderColor: c.text }]} accessibilityRole="tab" accessibilityState={{ selected: i === day }}>
                    <Text style={[st.dayS, i === day && { color: c.bg }]}>{dt.toLocaleDateString('en-GB', { weekday: 'short' }).toUpperCase()}</Text>
                    <Text style={[st.dayN, i === day && { color: c.bg }]}>{dt.getDate()}</Text>
                    <Text style={[st.dayS, i === day && { color: c.bg }]}>{dt.toLocaleDateString('en-GB', { month: 'short' }).toUpperCase()}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            {groups.map(([key, times]) => {
              const [place, hall, format] = key.split('|');
              return (
                <View key={key} style={{ borderTopWidth: 1, borderTopColor: c.line, paddingVertical: 14 }}>
                  <Text style={{ color: c.accent, fontSize: 10, fontWeight: '800', letterSpacing: 2 }}>{place.toUpperCase()}</Text>
                  <Text style={{ color: c.text, fontWeight: '800', fontSize: 15, textTransform: 'uppercase' }}>{hall}</Text>
                  <Text style={{ color: c.dim, fontSize: 12, marginBottom: 10 }}>{format} · from {kes(Math.min(...times.map((t) => t.price)))}</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                    {times.map((t) => (
                      <Pressable key={t.id} disabled={!t.seats_left} onPress={() => book(t.id)} style={[st.time, !t.seats_left && { borderColor: c.line }]} accessibilityRole="button" accessibilityLabel={`${t.time}, ${t.seats_left ? `${t.seats_left} seats left` : 'sold out'}`}>
                        <Text style={[st.timeT, !t.seats_left && { color: c.dim, textDecorationLine: 'line-through' }]}>{t.time}</Text>
                        <Text style={{ color: !t.seats_left ? c.dim : t.seats_left < 15 ? c.accentSoft : c.dim, fontSize: 10, fontWeight: '700', textTransform: 'uppercase' }}>{t.seats_left ? (t.seats_left < 15 ? `${t.seats_left} left` : 'Available') : 'Sold out'}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              );
            })}
            {!auth.user && <Text style={{ color: c.dim, fontSize: 12, marginTop: 6 }}>You'll be asked to sign in when you pick a time.</Text>}
          </>
        )}
        <Text style={st.h2}>Synopsis</Text>
        <Text style={{ color: c.body, lineHeight: 22 }}>{m.synopsis}</Text>
        {m.director ? <Text style={{ color: c.muted, marginTop: 16 }}>Director: <Text style={{ color: c.text }}>{m.director}</Text></Text> : null}
      </View>
    </ScrollView>
  );
}

const st = themed(() => StyleSheet.create({
  h1: { color: c.text, fontSize: 26, fontWeight: '900', lineHeight: 29, marginTop: 4 },
  h2: { color: c.text, fontSize: 18, fontWeight: '900', textTransform: 'uppercase', marginTop: 26, marginBottom: 12 },
  meta: { color: c.muted, fontSize: 13 },
  day: { width: 62, borderWidth: 1, borderColor: c.line, paddingVertical: 8, alignItems: 'center', marginRight: 8 },
  dayS: { color: c.muted, fontSize: 9, fontWeight: '800', letterSpacing: 1.5 },
  dayN: { color: c.text, fontSize: 22, fontWeight: '900' },
  time: { minWidth: 92, borderWidth: 1, borderColor: c.dim, paddingVertical: 8, paddingHorizontal: 12, alignItems: 'center' },
  timeT: { color: c.text, fontSize: 17, fontWeight: '800' },
}));
