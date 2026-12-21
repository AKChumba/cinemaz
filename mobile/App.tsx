import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { useRef } from 'react';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/auth';
import { LocationsProvider } from './src/locations';
import { HeaderActions } from './src/Menu';
import { Wordmark } from './src/ui';
import Cinemas from './src/screens/Cinemas';
import ComingSoon from './src/screens/ComingSoon';
import Counter from './src/screens/Counter';
import CounterSale from './src/screens/CounterSale';
import SaleDone from './src/screens/SaleDone';
import Scanner from './src/screens/Scanner';
import Auth from './src/screens/Auth';
import Account from './src/screens/Account';
import Booking from './src/screens/Booking';
import Checkout from './src/screens/Checkout';
import Home from './src/screens/Home';
import Movie from './src/screens/Movie';
import Seats from './src/screens/Seats';
import Tickets from './src/screens/Tickets';
import { c, ThemeProvider, useTheme } from './src/theme';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const icon = (glyph: string) => ({ color }: { color: string }) => <Text style={{ color, fontSize: 18 }}>{glyph}</Text>;

function Tabs() {
  return (
    <Tab.Navigator screenOptions={{ headerShown: true, headerStyle: { backgroundColor: c.bg, borderBottomColor: c.line, borderBottomWidth: 1 }, headerShadowVisible: false, headerTitle: () => <Wordmark />, headerTitleAlign: 'left', headerRight: () => <HeaderActions />, tabBarActiveTintColor: c.text, tabBarInactiveTintColor: c.dim, tabBarStyle: { backgroundColor: c.bg, borderTopColor: c.line },
      tabBarLabelStyle: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1 } }}>
      <Tab.Screen name="Films" component={Home} options={{ tabBarIcon: icon('▤') }} />
      <Tab.Screen name="Tickets" component={Tickets} options={{ tabBarIcon: icon('🎟') }} />
      <Tab.Screen name="Account" component={Account} options={{ tabBarIcon: icon('●') }} />
    </Tab.Navigator>
  );
}

function Navigation() {
  const { mode } = useTheme();
  const saved = useRef<any>(undefined);   // keeps the current screen across a theme change
  const base = mode === 'dark' ? DarkTheme : DefaultTheme;
  const theme = { ...base, colors: { ...base.colors, background: c.bg, card: c.bg, border: c.line, primary: c.accent, text: c.text } };
  return (
    <NavigationContainer key={mode} theme={theme} initialState={saved.current} onStateChange={(s) => { saved.current = s; }}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <Stack.Navigator screenOptions={{ headerStyle: { backgroundColor: c.bg }, headerTintColor: c.text, headerTitleStyle: { fontWeight: '800' }, headerRight: () => <HeaderActions />, contentStyle: { backgroundColor: c.bg } }}>
              <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false }} />
              <Stack.Screen name="Movie" component={Movie} options={({ route }: any) => ({ title: route.params?.title ?? '' })} />
              <Stack.Screen name="Seats" component={Seats} options={{ title: 'Choose seats' }} />
              <Stack.Screen name="Checkout" component={Checkout} options={{ title: 'Pay with M-Pesa' }} />
              <Stack.Screen name="Booking" component={Booking} options={{ title: 'Your tickets', headerBackVisible: false }} />
              <Stack.Screen name="ComingSoon" component={ComingSoon} options={{ title: 'Coming soon' }} />
              <Stack.Screen name="Cinemas" component={Cinemas} options={{ title: 'Cinemas' }} />
              <Stack.Screen name="Counter" component={Counter} options={{ title: 'Counter sales' }} />
              <Stack.Screen name="CounterSale" component={CounterSale} options={{ title: 'Take payment' }} />
              <Stack.Screen name="SaleDone" component={SaleDone} options={{ title: 'Sale', headerBackVisible: false }} />
              <Stack.Screen name="Scanner" component={Scanner} options={{ title: 'Scan tickets' }} />
              <Stack.Screen name="Auth" component={Auth} options={{ title: 'Account', presentation: 'modal', headerRight: () => null }} />
            </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <ThemeProvider>
    <SafeAreaProvider>
      <AuthProvider>
        <LocationsProvider>
          <Navigation />
        </LocationsProvider>
      </AuthProvider>
    </SafeAreaProvider>
    </ThemeProvider>
  );
}
