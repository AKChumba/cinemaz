import { ReactNode } from 'react';
import { ActivityIndicator, Image, Pressable, StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import { c } from './theme';
import { img } from './util';

export function Button({ title, onPress, variant = 'primary', busy, disabled, style }: { title: string; onPress: () => void; variant?: 'primary' | 'ghost'; busy?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const off = disabled || busy;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={off} style={[b.base, variant === 'primary' ? b.primary : b.ghost, off && { opacity: 0.5 }, style]}>
      {busy ? <ActivityIndicator color="#fff" /> : <Text style={b.text}>{title}</Text>}
    </Pressable>
  );
}

export const Wordmark = ({ size = 22 }: { size?: number }) => (
  <Text style={{ color: '#fff', fontSize: size, fontWeight: '900', letterSpacing: 1.5 }}>CINEMA<Text style={{ color: c.accent }}>Z</Text></Text>
);

export function Poster({ url, title, style, size = 'w342' }: { url: string | null; title: string; style?: StyleProp<ViewStyle>; size?: 'w342' | 'w500' }) {
  const uri = img(url, size);
  return uri ? <Image source={{ uri }} style={[{ backgroundColor: c.field }, style as any]} resizeMode="cover" accessibilityLabel={`${title} poster`} />
    : <View style={[{ backgroundColor: c.field, alignItems: 'center', justifyContent: 'center', padding: 8 }, style]}><Text style={{ color: c.muted, textAlign: 'center', fontWeight: '700' }}>{title}</Text></View>;
}

export const Cert = ({ value }: { value: string }) => <Text style={cert}>{value}</Text>;

export const Eyebrow = ({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) => <Text style={[{ color: c.accent, fontSize: 11, fontWeight: '800', letterSpacing: 2.2, textTransform: 'uppercase' }, style]}>{children}</Text>;

export const Centered = ({ children }: { children: ReactNode }) => <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: c.bg }}>{children}</View>;

export const ErrorBox = ({ message, onRetry }: { message: string; onRetry?: () => void }) => (
  <Centered><Text style={{ color: c.text, textAlign: 'center', marginBottom: 16 }}>{message}</Text>{onRetry && <Button title="Try again" onPress={onRetry} variant="ghost" />}</Centered>
);

const cert: TextStyle = { color: '#fff', borderWidth: 1, borderColor: '#fff', paddingHorizontal: 5, paddingVertical: 1, fontSize: 11, fontWeight: '800', overflow: 'hidden' };
const b = StyleSheet.create({
  base: { paddingVertical: 14, paddingHorizontal: 22, alignItems: 'center', borderRadius: 2, minHeight: 48, justifyContent: 'center' },
  primary: { backgroundColor: c.accent },
  ghost: { borderWidth: 1, borderColor: c.dim },
  text: { color: '#fff', fontWeight: '800', letterSpacing: 1.4, textTransform: 'uppercase', fontSize: 13 },
});
