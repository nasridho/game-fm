import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import GameView from './src/GameView';

// Warna awal = layar judul game (selalu gelap)
const INITIAL_CHROME = { top: '#070B14', bottom: '#0A1612', bar: 'light' };

export default function App() {
  return (
    <SafeAreaProvider>
      <Shell />
    </SafeAreaProvider>
  );
}

// Game tampil di antara area status bar (atas) dan area navigasi sistem (bawah).
// Warna kedua area itu dikirim oleh game sesuai layar yang sedang tampil.
function Shell() {
  const insets = useSafeAreaInsets();
  const [chrome, setChrome] = useState(INITIAL_CHROME);
  return (
    <View style={[styles.root, { backgroundColor: chrome.bottom }]}>
      <View style={{ height: insets.top, backgroundColor: chrome.top }} />
      <View style={[styles.game, { paddingLeft: insets.left, paddingRight: insets.right, backgroundColor: chrome.top }]}>
        <GameView onChrome={setChrome} />
      </View>
      <View style={{ height: insets.bottom, backgroundColor: chrome.bottom }} />
      <StatusBar style={chrome.bar} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  game: { flex: 1 },
});
