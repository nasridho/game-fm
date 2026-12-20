// Android & iOS: game dimuat di WebView dari HTML yang sudah digabung (src/game-html.js).
import { useCallback, useEffect, useRef } from 'react';
import { BackHandler, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import html from './game-html';

// baseUrl memberi dokumen asal (origin) https yang tetap, sehingga localStorage
// (simpanan karier dan pengaturan) tersimpan permanen di perangkat.
const SOURCE = { html, baseUrl: 'https://tanggajuara.local/' };

// Tombol Back Android: minta game menangani dulu (tutup dialog / mundur layar).
const BACK_JS = `(function () {
  var handled = false;
  try { handled = window.TJ_back ? !!window.TJ_back() : false; } catch (e) {}
  window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'back', handled: handled }));
})(); true;`;

export default function GameView({ onChrome }) {
  const ref = useRef(null);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!ref.current) return false;
      ref.current.injectJavaScript(BACK_JS);
      return true;
    });
    return () => sub.remove();
  }, []);

  const onMessage = useCallback((e) => {
    let msg;
    try { msg = JSON.parse(e.nativeEvent.data); } catch (err) { return; }
    if (msg.type === 'chrome' && onChrome) onChrome(msg);
    else if (msg.type === 'back' && !msg.handled) BackHandler.exitApp();
  }, [onChrome]);

  return (
    <WebView
      ref={ref}
      style={styles.web}
      originWhitelist={['*']}
      source={SOURCE}
      onMessage={onMessage}
      domStorageEnabled
      javaScriptEnabled
      mediaPlaybackRequiresUserAction={false}
      allowsInlineMediaPlayback
      setSupportMultipleWindows={false}
      setBuiltInZoomControls={false}
      textZoom={100}
      overScrollMode="never"
      bounces={false}
      scrollEnabled={false}
      contentInsetAdjustmentBehavior="never"
      automaticallyAdjustContentInsets={false}
      hideKeyboardAccessoryView
      webviewDebuggingEnabled={__DEV__}
    />
  );
}

const styles = StyleSheet.create({
  web: { flex: 1, backgroundColor: '#070B14' },
});
