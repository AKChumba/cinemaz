import { useNavigation, useRoute } from '@react-navigation/native';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { api, ApiError } from '../api';
import { c, themed } from '../theme';
import { Seat, ShowtimeInfo } from '../types';
import { Button, Eyebrow } from '../ui';
import { kes, when } from '../util';

/** Cashier: take cash or an M-Pesa prompt for the chosen seats. */
export default function CounterSale() {
  const nav = useNavigation<any>();
  const { showtimeId, seats, showtime } = useRoute<any>().params as { showtimeId: number; seats: Seat[]; showtime: ShowtimeInfo };
  const [method, setMethod] = useState<'cash' | 'mpesa'>('cash');
  const [name, setName] = useState(''); const [phone, setPhone] = useState(''); const [promo, setPromo] = useState('');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const subtotal = seats.reduce((n, s) => n + s.price, 0);

  const sell = async () => {
    if (method === 'mpesa' && phone.replace(/\D/g, '').length < 9) return setErr("Enter the customer's M-Pesa number.");
    setBusy(true); setErr(null);
    try {
      const r = await api<{ reference: string; status: string; total: number }>(`/staff/showtimes/${showtimeId}/sell`, {
        method: 'POST', auth: true, body: { seats: seats.map((s) => s.id), method, customer_name: name || undefined, phone: method === 'mpesa' ? phone : undefined, promo: promo || undefined } });
      nav.replace('SaleDone', { reference: r.reference, method });
    } catch (e: any) {
      if (e instanceof ApiError && e.body?.reference) nav.replace('SaleDone', { reference: e.body.reference, method });   // sale exists, prompt failed: retry from there
      else { setErr(e.message); setBusy(false); }
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
        <Eyebrow>Counter sale</Eyebrow>
        <Text style={st.movie}>{showtime.movie.title}</Text>
        <Text style={st.sub}>{showtime.location ? `${showtime.location} · ` : ''}{showtime.hall} · {when(showtime.starts_at)}</Text>
        <View style={st.box}>
          <Text style={{ color: c.text, fontWeight: '800' }}>{seats.map((s) => `${s.row}${s.number}`).join(', ')}</Text>
          <Text style={{ color: c.muted, marginTop: 2 }}>{seats.length} seat{seats.length === 1 ? '' : 's'} · {kes(subtotal)}{promo ? ' before promo' : ''}</Text>
        </View>

        <Text style={st.label}>Payment</Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {(['cash', 'mpesa'] as const).map((m) => (
            <Pressable key={m} onPress={() => setMethod(m)} accessibilityRole="radio" accessibilityState={{ selected: method === m }} style={[st.method, method === m && { borderColor: c.accent, backgroundColor: c.surface }]}>
              <Text style={{ color: c.text, fontWeight: '800' }}>{m === 'cash' ? 'Cash' : 'M-Pesa'}</Text>
              <Text style={{ color: c.dim, fontSize: 11 }}>{m === 'cash' ? 'Collected at the till' : 'Send a prompt to the phone'}</Text>
            </Pressable>
          ))}
        </View>

        {method === 'mpesa' ? <><Text style={st.label}>Customer phone</Text><TextInput value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="07XX XXX XXX" placeholderTextColor={c.dim} style={st.input} accessibilityLabel="Customer phone" /></> : null}
        <Text style={st.label}>Customer name (optional)</Text>
        <TextInput value={name} onChangeText={setName} placeholder="Walk-in customer" placeholderTextColor={c.dim} style={st.input} accessibilityLabel="Customer name" />
        <Text style={st.label}>Promo code (optional)</Text>
        <TextInput value={promo} onChangeText={(t) => setPromo(t.toUpperCase())} autoCapitalize="characters" placeholderTextColor={c.dim} style={st.input} accessibilityLabel="Promo code" />

        {err ? <Text style={{ color: c.accentSoft, marginTop: 14 }} accessibilityRole="alert">{err}</Text> : null}
        <Button title={method === 'cash' ? `Confirm cash · ${kes(subtotal)}` : `Send M-Pesa prompt · ${kes(subtotal)}`} onPress={sell} busy={busy} style={{ marginTop: 20 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const st = themed(() => StyleSheet.create({
  movie: { color: c.text, fontSize: 20, fontWeight: '900', marginTop: 4 }, sub: { color: c.muted, marginTop: 2, marginBottom: 14, fontSize: 13 },
  box: { backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, padding: 14 },
  label: { color: c.muted, fontSize: 11, fontWeight: '800', letterSpacing: 1.5, textTransform: 'uppercase', marginTop: 18, marginBottom: 6 },
  method: { flex: 1, borderWidth: 1, borderColor: c.line, padding: 14 },
  input: { backgroundColor: c.field, color: c.text, borderWidth: 1, borderColor: c.line, paddingHorizontal: 14, paddingVertical: 13, fontSize: 16 },
}));
