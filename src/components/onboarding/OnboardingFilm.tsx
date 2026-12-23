import React, { useState } from 'react';
import { Pressable, StatusBar, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Video from 'react-native-video';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DnaLoader from '../ui/DnaLoader';

/** The Wellness Shift welcome film (rendered at 1080x2340, the iPhone's own shape). */
const FILM = require('../../assets/video/onboarding-film.mp4');
export const FILM_BG = '#03040A';

const FILM_SEEN_KEY = 'welcomeFilmSeen';
/** True once the welcome film has started playing on this device (first open or later). */
export async function hasSeenWelcomeFilm(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(FILM_SEEN_KEY)) === '1';
  } catch {
    return false;
  }
}
function markWelcomeFilmSeen() {
  AsyncStorage.setItem(FILM_SEEN_KEY, '1').catch(() => {});
}

type Props = {
  onDone: () => void;
  /** Called if the film cannot play; defaults to onDone so nobody gets stuck. */
  onError?: () => void;
  doneLabel?: string;
};

export default function OnboardingFilm({ onDone, onError, doneLabel = 'Get started' }: Props) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [ready, setReady] = useState(false);
  const [ended, setEnded] = useState(false);
  // Fill the screen on modern iPhones; fit the whole frame on shorter screens (SE, iPad).
  const tall = height / width >= 2.0;

  return (
    <View style={styles.root} testID="onboarding_film">
      <StatusBar barStyle="light-content" />
      <Video
        source={FILM}
        style={StyleSheet.absoluteFill}
        resizeMode={tall ? 'cover' : 'contain'}
        repeat={false}
        muted
        controls={false}
        playInBackground={false}
        ignoreSilentSwitch="obey"
        onReadyForDisplay={() => {
          setReady(true);
          markWelcomeFilmSeen();
        }}
        onEnd={() => setEnded(true)}
        onError={() => (onError ? onError() : onDone())}
      />
      {!ready ? <DnaLoader style={StyleSheet.absoluteFill} size="large" /> : null}
      {!ended ? (
        <Pressable
          onPress={onDone}
          style={[styles.skip, { top: insets.top + 10 }]}
          hitSlop={14}
          accessibilityRole="button"
          accessibilityLabel="Skip the welcome film"
          testID="film_skip"
        >
          <Text style={styles.skipText}>Skip</Text>
        </Pressable>
      ) : (
        <Pressable
          onPress={onDone}
          style={[styles.cta, { bottom: insets.bottom + 28 }]}
          accessibilityRole="button"
          testID="film_done"
        >
          <Text style={styles.ctaText}>{doneLabel}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: FILM_BG },
  skip: {
    position: 'absolute',
    right: 18,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  skipText: { color: 'rgba(255,255,255,0.85)', fontSize: 14, fontWeight: '600' },
  cta: {
    position: 'absolute',
    left: 28,
    right: 28,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  ctaText: { color: '#0B0F1E', fontSize: 17, fontWeight: '700' },
});
