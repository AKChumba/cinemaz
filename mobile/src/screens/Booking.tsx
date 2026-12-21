import { useNavigation, useRoute } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Text, useWindowDimensions, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { api } from '../api';
import { c } from '../theme';
import { BookingDetail } from '../types';
import { Button, ErrorBox, Eyebrow } from '../ui';
import { kes, when } from '../util';

export default function Booking() {
  const nav = useNavigation<any>();
  const { reference } = useRoute<any>().params;
  const { width } = useWindowDimensions();
  const [b, setB] = useState<BookingDetail | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(() => { setErr(null); api<BookingDetail>(`/bookings/${reference}`, { auth: true }).then(setB).catch((e) => setErr(e.message)); }, [reference]);
  useEffect(load, [load]);

  if (err && !b) return <ErrorBox message={err} onRetry={load} />;
  if (!b) return <View style={{ flex: 1, backgroundColor: c.bg }} />;
  const s = b.showtime;
  const page = width - 32;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, padding: 16 }}>
      <Eyebrow>{b.status === 'paid' ? 'Booking confirmed' : b.status === 'pending' ? 'Awaiting payment' : b.status}</Eyebrow>
      <Text style={{ color: c.text, fontSize: 22, fontWeight: '900', marginTop: 4 }}>{s.movie.title}</Text>
      <Text style={{ color: c.muted, marginTop: 2 }}>{when(s.starts_at)}</Text>
      <Text style={{ color: c.muted }}>{s.location ? `${s.location} · ` : ''}{s.hall}{s.address ? ` · ${s.address}` : ''}</Text>
      <Text style={{ color: c.dim, fontSize: 12, marginTop: 6 }}>Ref {b.reference} · {kes(b.total)}</Text>

      {b.status === 'paid' ? (
        <>
          <FlatList data={b.tickets} horizontal pagingEnabled showsHorizontalScrollIndicator={false} keyExtractor={(t) => t.qr} style={{ marginTop: 20, flexGrow: 0 }}
            renderItem={({ item: t, index }) => (
              <View style={{ width: page, alignItems: 'center' }}>
                <View style={{ backgroundColor: '#fff', padding: 18, opacity: t.status === 'used' ? 0.35 : 1 }}>
                  <QRCode value={t.qr} size={Math.min(240, page - 80)} />
                </View>
                <Text style={{ color: c.text, fontSize: 28, fontWeight: '900', marginTop: 14 }}>Seat {t.seat}</Text>
                <Text style={{ color: t.status === 'used' ? c.accentSoft : c.muted, textTransform: 'uppercase', letterSpacing: 1.5, fontSize: 12 }}>
                  {t.status === 'used' ? 'Already scanned' : `${t.type} · ticket ${index + 1} of ${b.tickets.length}`}
                </Text>
              </View>
            )} />
          <Text style={{ color: c.dim, textAlign: 'center', marginTop: 18, fontSize: 12 }}>Show this code at the entrance. Swipe for the next ticket.</Text>
        </>
      ) : b.status === 'pending' ? (
        <Button title="Complete payment" onPress={() => nav.navigate('Checkout', { reference: b.reference })} style={{ marginTop: 28 }} />
      ) : <Text style={{ color: c.muted, marginTop: 28 }}>This booking is no longer active.</Text>}
    </View>
  );
}
