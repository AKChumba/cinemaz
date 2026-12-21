import { CommonActions, useNavigation, useRoute } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { api, ApiError } from '../api';
import { useAuth } from '../auth';
import { c, themed } from '../theme';
import { BookingDetail, Hold, PayStatus, ShowtimeInfo } from '../types';
import { Button } from '../ui';
import { kes, store, when } from '../util';

type Phase = 'form' | 'waiting' | 'failed';

/** Two entry points: a fresh seat hold (hold + showtime) or an unpaid booking being completed (reference). */
export default function Checkout() {
  const nav = useNavigation<any>();
  const { user } = useAuth();
  const p = useRoute<any>().params as { showtimeId?: number; hold?: Hold; showtime?: ShowtimeInfo; reference?: string };
  const [booking, setBooking] = useState<BookingDetail | null>(null);
  const [phone, setPhone] = useState('');
  const [promo, setPromo] = useState('');
  const [phase, setPhase] = useState<Phase>('form');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [ref, setRef] = useState<string | null>(p.reference ?? null);
  const [left, setLeft] = useState<number | null>(p.hold ? Math.max(0, Math.floor((new Date(p.hold.expires_at).getTime() - Date.now()) / 1000)) : null);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  useEffect(() => { store.get('cinemaz.phone').then((v) => v && setPhone(v)); }, []);
  useEffect(() => { if (p.reference) api<BookingDetail>(`/bookings/${p.reference}`, { auth: true }).then(setBooking).catch((e) => setMsg(e.message)); }, [p.reference]);
  useEffect(() => {
    if (left === null || phase !== 'form') return;
    const t = setInterval(() => setLeft((x) => (x === null ? x : Math.max(0, x - 1))), 1000);
    return () => clearInterval(t);
  }, [left === null, phase]);
  useEffect(() => () => clearInterval(timer.current), []);

  const poll = useCallback((reference: string) => {
    setPhase('waiting'); setMsg(null);
    let tries = 0;
    clearInterval(timer.current);
    timer.current = setInterval(async () => {
      tries++;
      try {
        const s = await api<PayStatus>(`/bookings/${reference}/status`, { auth: true });
        if (s.status === 'paid') { clearInterval(timer.current); nav.dispatch(CommonActions.reset({ index: 1, routes: [{ name: 'Tabs' }, { name: 'Booking', params: { reference } }] })); }
        else if (s.payment === 'failed' || s.payment === 'cancelled' || s.status === 'expired' || s.status === 'cancelled') { clearInterval(timer.current); setMsg(s.message ?? 'Payment was not completed.'); setPhase('failed'); }
        else if (tries > 60) { clearInterval(timer.current); setMsg('We have not received a confirmation yet. If M-Pesa took your money, your tickets will appear under Tickets shortly.'); setPhase('failed'); }
      } catch { /* keep trying */ }
    }, 3000);
  }, [nav]);

  const pay = async () => {
    if (phone.replace(/\D/g, '').length < 9) { setMsg('Enter the M-Pesa number to charge, e.g. 0712 345 678.'); return; }
    setBusy(true); setMsg(null);
    try {
      let reference = ref;
      if (reference) await api(`/bookings/${reference}/pay`, { method: 'POST', auth: true, body: { phone } });
      else {
        const r = await api<{ reference: string }>('/bookings', { method: 'POST', auth: true, body: { showtime_id: p.showtimeId, hold_token: p.hold!.hold_token, phone, promo: promo || undefined } });
        reference = r.reference; setRef(reference);
      }
      store.set('cinemaz.phone', phone).catch(() => {});
      poll(reference);
    } catch (e: any) {
      if (e instanceof ApiError && e.body?.reference) setRef(e.body.reference);   // booking exists; retry pays on it
      if (e instanceof ApiError && e.status === 409) { nav.replace('Seats', { showtimeId: e.body?.showtime_id ?? p.showtimeId }); return; }
      setMsg(e.message);
    } finally { setBusy(false); }
  };

  const st = p.showtime ?? booking?.showtime;
  const lines = p.hold?.seats ?? [];
  const total = booking?.total ?? p.hold?.subtotal ?? 0;
  const mm = left === null ? '' : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {st && <><Text style={{ color: c.text, fontSize: 20, fontWeight: '900' }}>{st.movie.title}</Text><Text style={{ color: c.muted, marginTop: 2 }}>{st.location ? `${st.location} · ` : ''}{st.hall} · {when(st.starts_at)}</Text></>}
        <View style={{ borderTopWidth: 1, borderBottomWidth: 1, borderColor: c.line, marginVertical: 16, paddingVertical: 12 }}>
          {lines.map((s) => <View key={s.id} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 }}><Text style={{ color: c.text }}>Seat {s.label} <Text style={{ color: c.dim }}>{s.type}</Text></Text><Text style={{ color: c.text }}>{kes(s.price)}</Text></View>)}
          {booking && booking.discount > 0 && <Text style={{ color: c.ok }}>Promo applied: −{kes(booking.discount)}</Text>}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}><Text style={{ color: c.text, fontWeight: '900' }}>Total</Text><Text style={{ color: c.text, fontWeight: '900' }}>{kes(total)}</Text></View>
        </View>

        {phase === 'form' && (
          <>
            {left !== null && <Text style={{ color: left < 60 ? c.accentSoft : c.muted, marginBottom: 12 }}>{left > 0 ? `Seats held for ${mm}` : 'Your hold has run out. Go back and choose seats again.'}</Text>}
            <Text style={f.lbl}>M-Pesa number</Text>
            <TextInput value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="0712 345 678" placeholderTextColor={c.dim} style={f.inp} accessibilityLabel="M-Pesa phone number" />
            {!ref && <><Text style={[f.lbl, { marginTop: 14 }]}>Promo code (optional)</Text><TextInput value={promo} onChangeText={(t) => setPromo(t.toUpperCase())} autoCapitalize="characters" placeholder="WELCOME10" placeholderTextColor={c.dim} style={f.inp} /></>}
            {msg && <Text style={{ color: c.accentSoft, marginTop: 14 }}>{msg}</Text>}
            <Button title={`Pay ${kes(total)} with M-Pesa`} onPress={pay} busy={busy} disabled={left === 0 || !user} style={{ marginTop: 20 }} />
          </>
        )}
        {phase === 'waiting' && (
          <View style={{ alignItems: 'center', paddingVertical: 30 }}>
            <Text style={{ color: c.text, fontSize: 18, fontWeight: '900', textAlign: 'center' }}>Check your phone</Text>
            <Text style={{ color: c.muted, textAlign: 'center', marginTop: 8, lineHeight: 20 }}>Enter your M-Pesa PIN on the prompt we sent to {phone}. This page updates by itself once the payment is confirmed.</Text>
          </View>
        )}
        {phase === 'failed' && (
          <View>
            <Text style={{ color: c.accentSoft, marginBottom: 14 }}>{msg}</Text>
            <Button title="Try again" onPress={() => { setPhase('form'); setMsg(null); }} />
            <Button title="Back to tickets" variant="ghost" onPress={() => nav.dispatch(CommonActions.reset({ index: 0, routes: [{ name: 'Tabs', params: { screen: 'Tickets' } }] }))} style={{ marginTop: 10 }} />
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const f = themed(() => ({ lbl: { color: c.muted, fontSize: 11, fontWeight: '700' as const, letterSpacing: 1.6, textTransform: 'uppercase' as const, marginBottom: 6 }, inp: { backgroundColor: c.field, borderWidth: 1, borderColor: c.line, color: c.text, paddingHorizontal: 12, paddingVertical: 13, fontSize: 16, borderRadius: 2 } }));
