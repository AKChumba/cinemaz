import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from './auth';
import { c, themed } from './theme';
import { Eyebrow, ThemePicker } from './ui';

/** Header actions: "Sign in" while signed out, plus the hamburger that opens the navigation drawer. */
export function HeaderActions() {
  const nav = useNavigation<any>();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginRight: 4 }}>
      {!user ? <Pressable onPress={() => nav.navigate('Auth')} hitSlop={8} accessibilityRole="button" style={st.signin}><Text style={st.signinText}>Sign in</Text></Pressable> : null}
      <Pressable onPress={() => setOpen(true)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Open menu" style={st.burger}>
        <View style={st.bar} /><View style={st.bar} /><View style={st.bar} />
      </Pressable>
      <Drawer visible={open} onClose={() => setOpen(false)} />
    </View>
  );
}

function Drawer({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const nav = useNavigation<any>();
  const { user, signOut } = useAuth();
  const go = (name: string, params?: object) => { onClose(); nav.navigate(name, params); };
  const role = user?.role ?? '';
  const canSell = ['cashier', 'manager', 'super_admin'].includes(role);
  const canScan = ['inspector', 'manager', 'super_admin'].includes(role);
  const tab = (screen: string) => go('Tabs', { screen });
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, flexDirection: 'row' }}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,.6)' }} onPress={onClose} accessibilityLabel="Close menu" />
        <View style={st.drawer}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ color: c.text, fontSize: 20, fontWeight: '900', letterSpacing: 1.5 }}>CINEMA<Text style={{ color: c.accent }}>Z</Text></Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close menu"><Text style={{ color: c.muted, fontSize: 22 }}>✕</Text></Pressable>
          </View>

          {user ? (
            <View style={st.who}><Text style={{ color: c.text, fontWeight: '800', fontSize: 16 }}>{user.name}</Text><Text style={{ color: c.muted, fontSize: 12 }}>{user.email}</Text></View>
          ) : (
            <View style={{ marginTop: 20, gap: 10 }}>
              <Pressable onPress={() => go('Auth')} style={st.primary} accessibilityRole="button"><Text style={st.primaryText}>Sign in</Text></Pressable>
              <Pressable onPress={() => go('Auth', { mode: 'up' })} style={st.ghost} accessibilityRole="button"><Text style={[st.primaryText, { color: c.text }]}>Create account</Text></Pressable>
            </View>
          )}

          <Eyebrow style={{ marginTop: 28, marginBottom: 4 }}>Browse</Eyebrow>
          <Item label="Now showing" onPress={() => tab('Films')} />
          <Item label="Coming soon" onPress={() => go('ComingSoon')} />
          <Item label="Cinemas & locations" onPress={() => go('Cinemas')} />
          {canSell || canScan ? <Eyebrow style={{ marginTop: 20, marginBottom: 4 }}>Staff</Eyebrow> : null}
          {canSell ? <Item label="Counter sales" onPress={() => go('Counter')} /> : null}
          {canScan ? <Item label="Scan tickets" onPress={() => go('Scanner')} /> : null}
          <Eyebrow style={{ marginTop: 20, marginBottom: 4 }}>Me</Eyebrow>
          <Item label="My tickets" onPress={() => tab('Tickets')} />
          <Item label="Account" onPress={() => tab('Account')} />
          {user ? <Item label="Sign out" onPress={() => { onClose(); signOut(); }} /> : null}
          <View style={{ flex: 1 }} />
          <Eyebrow style={{ marginBottom: 8 }}>Appearance</Eyebrow>
          <View style={{ marginBottom: 14 }}><ThemePicker /></View>
          <Text style={{ color: c.dim, fontSize: 11 }}>A product of Kitocha Technologies</Text>
        </View>
      </View>
    </Modal>
  );
}

const Item = ({ label, onPress }: { label: string; onPress: () => void }) => (
  <Pressable onPress={onPress} accessibilityRole="button" style={st.item}><Text style={{ color: c.text, fontSize: 16 }}>{label}</Text><Text style={{ color: c.dim }}>›</Text></Pressable>
);

const st = themed(() => StyleSheet.create({
  burger: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', gap: 5 },
  bar: { width: 22, height: 2.5, backgroundColor: c.text, borderRadius: 2 },
  signin: { borderWidth: 1, borderColor: c.line, paddingHorizontal: 12, paddingVertical: 7 },
  signinText: { color: c.text, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1 },
  drawer: { width: 290, maxWidth: '84%', backgroundColor: c.surface, padding: 22, paddingTop: 56, borderLeftWidth: 1, borderLeftColor: c.line },
  who: { marginTop: 20, paddingVertical: 12, borderTopWidth: 1, borderBottomWidth: 1, borderColor: c.line },
  primary: { backgroundColor: c.accent, paddingVertical: 13, alignItems: 'center' },
  ghost: { borderWidth: 1, borderColor: c.line, paddingVertical: 13, alignItems: 'center' },
  primaryText: { color: '#fff', fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1 },
  item: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: c.line },
}));
