/**
 * The website's 3D wellness sphere (three.js) in a WebView.
 * Source: src/hologram/wellnessSphere.ts → `npm run bundle:sphere`.
 */
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, Text, Platform } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { CSQWebView } from '@contentsquare/react-native-bridge';
import { WELLNESS_SPHERE_HTML } from './wellnessSphereHtml';

type Props = {
  /** Category fills, 0–1, in home wellness-category order. */
  pcts: number[];
  colors: string[];
  selected: number;
  paused: boolean;
  /** False when Home is off screen — the render loop stops. */
  active: boolean;
  onPick?: (index: number) => void;
  /** The person tapped the middle and the opening animation replayed. */
  onReplay?: () => void;
  /** The Pulse: today's progress 0–1. */
  pulse?: number;
  /** Changes on each category tap: that segment fills to 100%, then settles to its score. */
  fill?: { index: number; n: number; label?: string } | null;
  /** Overall score as shown (e.g. "5.3"). A tap in the middle of the sphere spells it in dots. */
  scoreLabel?: string;
  /** Facts from the person's data the dots show between scores (icon + short value). */
  facts?: SphereFact[];
  /** A fact started (index into facts, -1 = overall score, -2 = live reading) or ended (null). */
  onFact?: (index: number | null) => void;
  /** Live reading shown instead of the usual facts while set (e.g. heart rate mid-workout). */
  live?: SphereFact | null;
  /** Changes → a burst of shooting stars (e.g. step goal reached). */
  burstKey?: number;
  /** Changes → a big celebration: flash, shockwave and stars flying out of the globe. */
  explodeKey?: number;
};

export type SphereFact = {
  label: string;
  icon?: 'heart' | 'steps' | 'moon' | 'flame' | 'drop' | 'bolt' | 'star' | 'target' | 'pin';
  color?: string;
  /** Live heart rate: the sphere's core beats at this pace. */
  bpm?: number;
};

const NO_FACTS: SphereFact[] = [];

function WellnessSphereView({ pcts, colors, selected, paused, active, onPick, onReplay, pulse = 0, fill, scoreLabel = '', facts = NO_FACTS, onFact, live = null, burstKey = 0, explodeKey = 0 }: Props) {
  const ref = useRef<WebView>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  // Initial state goes in before the page script runs, so the first frame is already right.
  // Later changes are pushed through wsSphere.update(); the HTML itself never changes.
  const initRef = useRef({ pcts, colors, sel: selected, paused, active, pulse, scoreLabel, facts, live });
  const injectedBefore = useMemo(
    () => `window.__WS_SPHERE_INIT__=${JSON.stringify(initRef.current)};true;`,
    [],
  );
  const source = useMemo(() => ({ html: WELLNESS_SPHERE_HTML }), []);

  useEffect(() => {
    if (!ready) return;
    const patch = JSON.stringify({ pcts, colors, sel: selected, paused, active, pulse, scoreLabel, facts, live });
    ref.current?.injectJavaScript(`window.wsSphere&&window.wsSphere.update(${patch});true;`);
  }, [ready, pcts, colors, selected, paused, active, pulse, scoreLabel, facts, live]);

  useEffect(() => {
    if (!ready || !burstKey) return;
    ref.current?.injectJavaScript('window.wsSphere&&window.wsSphere.burst&&window.wsSphere.burst();true;');
  }, [ready, burstKey]);

  useEffect(() => {
    if (!ready || !explodeKey) return;
    ref.current?.injectJavaScript('window.wsSphere&&window.wsSphere.explode&&window.wsSphere.explode();true;');
  }, [ready, explodeKey]);

  useEffect(() => {
    if (!ready || !fill) return;
    ref.current?.injectJavaScript(`window.wsSphere&&window.wsSphere.fill&&window.wsSphere.fill(${fill.index},${JSON.stringify(fill.label ?? '')});true;`);
  }, [ready, fill]);

  const onMessage = useCallback(
    (e: WebViewMessageEvent) => {
      try {
        const msg = JSON.parse(e.nativeEvent.data);
        if (msg.type === 'ready') setReady(true);
        else if (msg.type === 'pick' && typeof msg.index === 'number') onPick?.(msg.index);
        else if (msg.type === 'replay') onReplay?.();
        else if (msg.type === 'fact' && typeof msg.index === 'number') onFact?.(msg.index);
        else if (msg.type === 'factEnd') onFact?.(null);
        else if (msg.type === 'error') setFailed(true);
      } catch {
        /* ignore */
      }
    },
    [onPick, onReplay, onFact],
  );

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {/* Every WebView is wrapped so Contentsquare can stitch it into the session. */}
      <CSQWebView>
        <WebView
          ref={ref}
          source={source}
          originWhitelist={['*']}
          injectedJavaScriptBeforeContentLoaded={injectedBefore}
          onMessage={onMessage}
          javaScriptEnabled
          scrollEnabled={false}
          bounces={false}
          overScrollMode="never"
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
          setSupportMultipleWindows={false}
          allowsLinkPreview={false}
          allowsBackForwardNavigationGestures={false}
          // Nothing in the page should navigate; block anything that tries.
          onShouldStartLoadWithRequest={(req) => req.url.startsWith('about:') || req.url.startsWith('data:')}
          androidLayerType={Platform.OS === 'android' ? 'hardware' : undefined}
          onRenderProcessGone={() => setFailed(true)}
          onContentProcessDidTerminate={() => ref.current?.reload()}
          style={styles.web}
          containerStyle={styles.web}
          accessible={false}
          importantForAccessibility="no-hide-descendants"
        />
      </CSQWebView>
      {failed ? (
        <View style={styles.fallback} pointerEvents="none">
          <Text style={styles.fallbackText}>3D view isn't available on this device.</Text>
        </View>
      ) : null}
    </View>
  );
}

export default memo(WellnessSphereView);

const styles = StyleSheet.create({
  web: { flex: 1, backgroundColor: 'transparent' },
  fallback: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  fallbackText: { color: '#A3ACB9', fontSize: 13 },
});
