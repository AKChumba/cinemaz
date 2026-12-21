import { useNavigation } from '@react-navigation/native';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useAuth } from '../auth';
import { c, themed } from '../theme';
import { Button, Eyebrow, Wordmark } from '../ui';

export default function Auth({ route }: any) {
  const nav = useNavigation<any>();
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<'in' | 'up'>(route.params?.mode ?? 'in');
  const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const emailRef = useRef<any>(null); const pwRef = useRef<any>(null);
  const up = mode === 'up';

  const submit = async () => {
    if (busy) return;
    if (up && name.trim().length < 2) return setErr('Enter your name.');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErr('Enter a valid email address.');
    if (password.length < (up ? 8 : 1)) return setErr(up ? 'Use at least 8 characters for your password.' : 'Enter your password.');
    setBusy(true); setErr(null);
    try {
      await (up ? signUp(name, email, password) : signIn(email, password));
      nav.goBack();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 40 }} keyboardShouldPersistTaps="handled">
        <Wordmark size={30} />
        <Eyebrow style={{ marginTop: 28 }}>{up ? 'Create account' : 'Welcome back'}</Eyebrow>
        <Text style={st.h1}>{up ? 'Book seats, keep tickets' : 'Sign in to book'}</Text>

        {up ? <Field label="Full name" value={name} onChangeText={setName} autoComplete="name" textContentType="name" returnKeyType="next" onSubmitEditing={() => emailRef.current?.focus()} /> : null}
        <Field ref={emailRef} label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" textContentType="emailAddress" returnKeyType="next" onSubmitEditing={() => pwRef.current?.focus()} />
        <Field ref={pwRef} label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete={up ? 'new-password' : 'current-password'} textContentType={up ? 'newPassword' : 'password'} returnKeyType="go" onSubmitEditing={submit} />

        {err ? <Text style={st.err} accessibilityRole="alert">{err}</Text> : null}
        <Button title={up ? 'Create account' : 'Sign in'} onPress={submit} busy={busy} style={{ marginTop: 20 }} />
        <Text style={st.switch} onPress={() => { setMode(up ? 'in' : 'up'); setErr(null); }}>
          {up ? 'Already have an account? ' : 'New to Cinemaz? '}<Text style={{ color: c.text, fontWeight: '800' }}>{up ? 'Sign in' : 'Create an account'}</Text>
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

import { forwardRef } from 'react';
import { TextInputProps } from 'react-native';
const Field = forwardRef<any, TextInputProps & { label: string }>(({ label, ...p }, ref) => (
  <View style={{ marginTop: 16 }}>
    <Text style={st.label}>{label}</Text>
    <TextInput ref={ref} placeholderTextColor={c.dim} style={st.input} accessibilityLabel={label} {...p} />
  </View>
));

const st = themed(() => StyleSheet.create({
  h1: { color: c.text, fontSize: 26, fontWeight: '900', marginTop: 6, marginBottom: 8 },
  label: { color: c.muted, fontSize: 11, fontWeight: '800', letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 6 },
  input: { backgroundColor: c.field, color: c.text, borderWidth: 1, borderColor: c.line, paddingHorizontal: 14, paddingVertical: 13, fontSize: 16 },
  err: { color: c.accentSoft, marginTop: 14, lineHeight: 20 },
  switch: { color: c.muted, textAlign: 'center', marginTop: 22 },
}));
