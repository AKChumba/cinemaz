import { Text, View } from 'react-native';
import { useAuth } from '../auth';
import { API_URL } from '../config';
import { c } from '../theme';
import { Button, Centered, Wordmark } from '../ui';

export default function Account() {
  const { user, signIn, signOut, busy, error } = useAuth();
  return (
    <Centered>
      <Wordmark size={30} />
      {user ? (
        <>
          <Text style={{ color: '#fff', fontSize: 20, fontWeight: '800', marginTop: 24 }}>{user.name}</Text>
          <Text style={{ color: c.muted, marginBottom: 24 }}>{user.email}</Text>
          <Button title="Sign out" variant="ghost" onPress={signOut} />
        </>
      ) : (
        <>
          <Text style={{ color: c.muted, textAlign: 'center', marginVertical: 20, lineHeight: 21 }}>Sign in or create an account to book seats and keep your tickets on this phone.</Text>
          <Button title="Sign in or create account" onPress={signIn} busy={busy} />
          {error ? <Text style={{ color: c.accentSoft, marginTop: 14, textAlign: 'center' }}>{error}</Text> : null}
        </>
      )}
      <View style={{ position: 'absolute', bottom: 24 }}><Text style={{ color: c.dim, fontSize: 11 }}>{API_URL.replace('https://', '')} · a Kitocha Technologies product</Text></View>
    </Centered>
  );
}
