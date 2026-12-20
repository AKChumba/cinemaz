import { useNavigation, useRoute } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, Text, useWindowDimensions, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { api } from '../api';
import { c } from '../theme';
import { SaleStatus } from '../types';
import { Button, Eyebrow } from '../ui';
import { kes } from '../util';

/** Cashier: shows the sale result. M-Pesa sales poll until the customer pays or the prompt fails. */
export default function SaleDone() {
  const nav = useNavigation<any>();
  const { reference } = useRoute<any>().params;
  const { width } = useWindowDimensions();
  const [s, setS] = useState<SaleStatus | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  const check = useCallback(async () => {
    try { const r = await api<SaleStatus>(`/staff/sales/${reference}/status`, { auth: true }); setS(r); setErr(null); if (r.status !== 'pending') clearInterval(timer.current); }
    catch (e: any) { setErr(e.message); }
  }, [reference]);
  useEffect(() => { check(); timer.current = setInterval(check, 3000); return () => clearInterval(timer.current); }, [check]);

  const paid = s?.status === 'paid';
  const failed = s && s.status !== 'paid' && s.status !== 'pending';
  const size = Math.min(220, width - 100);
  return (
    <ScrollView contentContainerStyle={{ padding: 20, alignItems: 'center' }} style={{ backgroundColor: c.bg }}>
      <Eyebrow>{paid ? 'Sale complete' : failed ? 'Not paid' : 'Waiting for M-Pesa'}</Eyebrow>
      <Text style={{ color: paid ? '#34d399' : '#fff', fontSize: 30, fontWeight: '900', marginTop: 6 }}>{paid ? '✓ Paid' : failed ? 'Cancelled' : 'Waiting…'}</Text>
      <Text style={{ color: c.muted, marginTop: 4 }}>Ref {reference}{s ? ` · ${kes(s.total)}` : ''}</Text>
      {s?.message ? <Text style={{ color: c.accentSoft, marginTop: 10, textAlign: 'center' }}>{s.message}</Text> : null}
      {err && !s ? <Text style={{ color: c.accentSoft, marginTop: 10 }}>{err}</Text> : null}
      {!paid && !failed ? <Text style={{ color: c.dim, marginTop: 14, textAlign: 'center' }}>Ask the customer to enter their M-Pesa PIN. This updates by itself.</Text> : null}

      {paid ? s!.tickets.map((t) => (
        <View key={t.qr} style={{ alignItems: 'center', marginTop: 22 }}>
          <View style={{ backgroundColor: '#fff', padding: 14 }}><QRCode value={t.qr} size={size} /></View>
          <Text style={{ color: '#fff', fontSize: 22, fontWeight: '900', marginTop: 8 }}>Seat {t.seat}</Text>
        </View>
      )) : null}
      <Button title={paid || failed ? 'New sale' : 'Back to showings'} variant={paid ? 'primary' : 'ghost'} onPress={() => nav.navigate('Counter')} style={{ marginTop: 28, alignSelf: 'stretch' }} />
    </ScrollView>
  );
}
