import { Modal, Platform, Pressable, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { c } from './theme';

/** Plays a YouTube embed inside the app (full-screen modal) instead of opening the browser. */
export function Trailer({ url, onClose }: { url: string | null; onClose: () => void }) {
  const src = url ? `${url}${url.includes('?') ? '&' : '?'}autoplay=1&playsinline=1&rel=0` : null;
  return (
    <Modal visible={!!src} animationType="slide" onRequestClose={onClose} supportedOrientations={['portrait', 'landscape']}>
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close trailer" style={{ padding: 18, paddingTop: 44 }}>
          <Text style={{ color: '#fff', fontWeight: '800' }}>✕  Close</Text>
        </Pressable>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          {src ? Platform.OS === 'web'
            ? (<iframe src={src} style={{ border: 0, width: '100%', aspectRatio: '16/9' } as any} allow="autoplay; encrypted-media; fullscreen" title="Trailer" />)
            : (<WebView source={{ uri: src }} style={{ flex: 1, backgroundColor: '#000' }} allowsInlineMediaPlayback allowsFullscreenVideo mediaPlaybackRequiresUserAction={false} javaScriptEnabled />)
            : null}
        </View>
      </View>
    </Modal>
  );
}
