import { useNavigation } from '@react-navigation/native';
import { Text, View } from 'react-native';
import { useAuth } from '../auth';
import { API_URL } from '../config';
import { c } from '../theme';
import { Button, Centered, ThemePicker, Wordmark } from '../ui';

export default function Account() {
  const { user, signOut } = useAuth();
  const nav = useNavigation<any>();
  return (
    <Centered>
      <Wordmark size={30} />
      {user ? (
        <>
          <Text style={{ color: c.text, fontSize: 20, fontWeight: '800', marginTop: 24 }}>{user.name}</Text>
          <Text style={{ color: c.muted, marginBottom: 24 }}>{user.email}</Text>
          <Button title="Sign out" variant="ghost" onPress={signOut} />
        </>
      ) : (
        <>
          <Text style={{ color: c.muted, textAlign: 'center', marginVertical: 20, lineHeight: 21 }}>Sign in or create an account to book seats and keep your tickets on this phone.</Text>
          <Button title="Sign in" onPress={() => nav.navigate('Auth')} />
          <Button title="Create account" variant="ghost" onPress={() => nav.navigate('Auth', { mode: 'up' })} style={{ marginTop: 10 }} />
        </>
      )}
      <View style={{ alignSelf: 'stretch', marginTop: 32 }}><ThemePicker /></View>
      <View style={{ position: 'absolute', bottom: 24 }}><Text style={{ color: c.dim, fontSize: 11 }}>{API_URL.replace('https://', '')} · a Kitocha Technologies product</Text></View>
    </Centered>
  );
}
