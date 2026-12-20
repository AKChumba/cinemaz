import { ScrollView, Text, View } from 'react-native';
import { useLocations } from '../locations';
import { c } from '../theme';
import { Button, Eyebrow } from '../ui';

export default function Cinemas() {
  const loc = useLocations();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Text style={{ color: c.muted, lineHeight: 20 }}>Pick the cinemas you want to see showtimes for. You can choose several at once.</Text>
      {loc.all.map((l) => {
        const on = loc.selected.includes(l.id);
        return (
          <View key={l.id} style={{ borderWidth: 1, borderColor: on ? c.accent : c.line, backgroundColor: c.surface, padding: 16 }}>
            <Eyebrow>{l.city ?? 'Cinema'}</Eyebrow>
            <Text style={{ color: '#fff', fontSize: 18, fontWeight: '800', marginTop: 4 }}>{l.name}</Text>
            {l.address ? <Text style={{ color: c.muted, marginTop: 4 }}>{l.address}</Text> : null}
            {l.phone ? <Text style={{ color: c.muted, marginTop: 2 }}>{l.phone}</Text> : null}
            <Button title={on ? '✓ Selected' : 'Show this cinema'} variant={on ? 'primary' : 'ghost'} style={{ marginTop: 12 }}
              onPress={() => loc.setSelected(on ? loc.selected.filter((x) => x !== l.id) : [...loc.selected, l.id])} />
          </View>
        );
      })}
      <Button title="Show all cinemas" variant="ghost" onPress={() => loc.setSelected([])} />
    </ScrollView>
  );
}
