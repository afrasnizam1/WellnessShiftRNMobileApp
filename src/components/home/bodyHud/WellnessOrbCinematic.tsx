/**
 * Full-screen cinematic for the Wellness Orb: a silver black hole, the orb is born at 10/10
 * with an explosion, then drains to the person's real scores while the vortex turns rainbow.
 * Plays on first launch and from the ⓘ, before the "Meet your Wellness Orb" walkthrough.
 * Live 3D (three.js in a WebView) at the phone's native sharpness; see src/hologram/wellnessVortex.ts.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, Vibration, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { CSQWebView } from '@contentsquare/react-native-bridge';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WELLNESS_VORTEX_HTML } from './wellnessVortexHtml';

type Props = {
  /** The 8 slice colours, in sphere order. */
  colors: string[];
  /** Each slice's score as 0–1. */
  pcts: number[];
  onDone: () => void;
};

export default function WellnessOrbCinematic({ colors, pcts, onDone }: Props) {
  const insets = useSafeAreaInsets();
  const fade = useRef(new Animated.Value(1)).current;
  const [canContinue, setCanContinue] = useState(false);
  const finished = useRef(false);

  const injected = useMemo(
    () => `window.__WS_INTRO_INIT__=${JSON.stringify({ colors, pcts })};true;`,
    // Snapshot at mount: the film shouldn't restart if scores refresh mid-play.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const source = useMemo(() => ({ html: WELLNESS_VORTEX_HTML }), []);

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    Animated.timing(fade, { toValue: 0, duration: 600, useNativeDriver: true }).start(() => onDone());
  }, [fade, onDone]);

  // Safety net: never trap anyone here if the 3D view can't run.
  useEffect(() => {
    const t = setTimeout(() => setCanContinue(true), 9000);
    const t2 = setTimeout(finish, 20000);
    return () => {
      clearTimeout(t);
      clearTimeout(t2);
    };
  }, [finish]);

  const onMessage = useCallback(
    (e: WebViewMessageEvent) => {
      try {
        const msg = JSON.parse(e.nativeEvent.data);
        if (msg.type === 'boom') Vibration.vibrate([0, 80, 60, 120]);
        else if (msg.type === 'formed') setCanContinue(true);
        else if (msg.type === 'done') setTimeout(finish, 1400);
      } catch {
        /* ignore */
      }
    },
    [finish],
  );

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, { opacity: fade }]}>
      {/* Every WebView is wrapped so Contentsquare can stitch it into the session. */}
      <CSQWebView>
        <WebView
          source={source}
          originWhitelist={['*']}
          injectedJavaScriptBeforeContentLoaded={injected}
          onMessage={onMessage}
          javaScriptEnabled
          scrollEnabled={false}
          bounces={false}
          overScrollMode="never"
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
          allowsLinkPreview={false}
          allowsBackForwardNavigationGestures={false}
          onShouldStartLoadWithRequest={(req) => req.url.startsWith('about:') || req.url.startsWith('data:')}
          onRenderProcessGone={finish}
          onContentProcessDidTerminate={finish}
          onError={finish}
          style={styles.web}
          containerStyle={styles.web}
          accessible={false}
        />
      </CSQWebView>
      <View style={[styles.top, { top: insets.top + 8 }]} pointerEvents="box-none">
        <Pressable onPress={finish} hitSlop={12} style={styles.skip} accessibilityRole="button" accessibilityLabel="Skip intro">
          <Text style={styles.skipText}>Skip</Text>
        </Pressable>
      </View>
      {canContinue ? (
        <View style={[styles.bottom, { bottom: insets.bottom + 24 }]} pointerEvents="box-none">
          <Pressable onPress={finish} style={styles.cta} accessibilityRole="button" accessibilityLabel="Continue">
            <Text style={styles.ctaText}>Meet your orb</Text>
          </Pressable>
        </View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: '#000', zIndex: 50 },
  web: { flex: 1, backgroundColor: '#000' },
  top: { position: 'absolute', right: 18 },
  skip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  skipText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  bottom: { position: 'absolute', left: 24, right: 24 },
  cta: { height: 54, borderRadius: 27, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  ctaText: { color: '#0B0D12', fontSize: 17, fontWeight: '700' },
});
