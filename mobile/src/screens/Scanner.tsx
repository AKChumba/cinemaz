import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRef, useState } from 'react';
import { Platform, Text, TextInput, Vibration, View } from 'react-native';
import { api } from '../api';
import { c } from '../theme';
import { ScanResult } from '../types';
import { Button, Eyebrow } from '../ui';

const TONE: Record<ScanResult['result'], { label: string; bg: string; hint: string }> = {
  ok: { label: 'VALID · ADMIT', bg: '#059669', hint: 'Ticket checked in.' },
  used: { label: 'ALREADY USED', bg: '#dc2626', hint: 'This ticket was scanned before.' },
  void: { label: 'TICKET VOID', bg: '#dc2626', hint: 'Cancelled or unpaid booking.' },
  wrong_day: { label: 'WRONG SHOWING', bg: '#d97706', hint: 'Not within the entry window for this showing.' },
  wrong_location: { label: 'WRONG LOCATION', bg: '#d97706', hint: 'This ticket is for another Cinemaz location.' },
  invalid: { label: 'INVALID CODE', bg: '#dc2626', hint: 'Not a genuine Cinemaz ticket.' },
};

/** Inspector: point the camera at a ticket QR. Manual entry is there if the camera cannot read a code. */
export default function Scanner() {
  const [perm, ask] = useCameraPermissions();
  const [res, setRes] = useState<ScanResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [today, setToday] = useState(0);
  const [manual, setManual] = useState('');
  const busy = useRef(false);

  const submit = async (payload: string) => {
    if (busy.current || !payload.trim()) return;
    busy.current = true; setErr(null);
    try {
      const r = await api<ScanResult>('/staff/scan', { method: 'POST', auth: true, body: { payload: payload.trim() } });
      setRes(r); setToday(r.today); setManual('');
      if (Platform.OS !== 'web') Vibration.vibrate(r.result === 'ok' ? 80 : [0, 200, 80, 200]);
    } catch (e: any) { setErr(e.message); } finally { setTimeout(() => { busy.current = false; }, 1500); }   // pause so one ticket is not scanned twice
  };

  const tone = res ? TONE[res.result] : null;
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ height: 320, backgroundColor: '#000' }}>
        {perm?.granted ? (
          <CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={({ data }) => submit(data)} />
        ) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
            <Text style={{ color: c.muted, textAlign: 'center', marginBottom: 14 }}>{perm?.canAskAgain === false ? 'Camera access is off. Enable it in Settings, or type the code below.' : 'Allow the camera to scan tickets.'}</Text>
            {perm?.canAskAgain !== false ? <Button title="Allow camera" onPress={ask} /> : null}
          </View>
        )}
        <View pointerEvents="none" style={{ position: 'absolute', top: 60, left: '20%', right: '20%', bottom: 60, borderWidth: 2, borderColor: 'rgba(255,255,255,.7)' }} />
      </View>

      <View style={{ padding: 16, gap: 12 }}>
        <Eyebrow>Checked in today: {today}</Eyebrow>
        {tone && res ? (
          <View style={{ backgroundColor: tone.bg, padding: 16 }} accessibilityRole="alert">
            <Text style={{ color: '#fff', fontSize: 24, fontWeight: '900' }}>{tone.label}</Text>
            <Text style={{ color: 'rgba(255,255,255,.85)', marginTop: 2 }}>{tone.hint}</Text>
            {res.ticket ? (
              <View style={{ marginTop: 10 }}>
                <Text style={{ color: '#fff', fontSize: 22, fontWeight: '900' }}>Seat {res.ticket.seat}</Text>
                <Text style={{ color: '#fff' }}>{res.ticket.movie}</Text>
                <Text style={{ color: 'rgba(255,255,255,.85)', fontSize: 13 }}>{res.ticket.location ? `${res.ticket.location} · ` : ''}{res.ticket.hall} · {res.ticket.when}</Text>
                <Text style={{ color: 'rgba(255,255,255,.85)', fontSize: 13 }}>{res.ticket.customer} · {res.ticket.reference}{res.ticket.used_at ? ` · first scanned ${res.ticket.used_at}` : ''}</Text>
              </View>
            ) : null}
          </View>
        ) : <Text style={{ color: c.muted }}>Point the camera at the QR code on the ticket.</Text>}
        {err ? <Text style={{ color: c.accentSoft }} accessibilityRole="alert">{err}</Text> : null}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput value={manual} onChangeText={setManual} placeholder="Or paste the ticket code" placeholderTextColor={c.dim} autoCapitalize="none" autoCorrect={false}
            onSubmitEditing={() => submit(manual)} style={{ flex: 1, backgroundColor: c.field, color: '#fff', borderWidth: 1, borderColor: c.line, paddingHorizontal: 12, fontSize: 14 }} accessibilityLabel="Ticket code" />
          <Button title="Check" variant="ghost" onPress={() => submit(manual)} />
        </View>
      </View>
    </View>
  );
}
