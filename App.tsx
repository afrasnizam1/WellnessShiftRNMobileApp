// App.tsx
import React, { useEffect } from 'react';
import { InteractionManager, LogBox, StatusBar, StyleSheet, Text, View } from 'react-native';
import { EMULATORS_ACTIVE } from './src/services/firebaseEmulators';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { enableFreeze } from 'react-native-screens';
import RootNavigator from './src/navigation/RootNavigator';
import { subscriptionService } from './src/services/subscriptionService';
import { notificationService } from './src/services/notifications';
import { registerBackgroundNotificationHandler } from './src/services/localNotifications';
import { setupGoogleSignIn } from './src/services/socialAuth';
import { crashlyticsService, installGlobalErrorHandler } from './src/services/crashlyticsService';
import { appCheckService } from './src/services/appCheckService';
import { contentsquareService } from './src/services/contentsquareService';
import { firebaseAnalytics } from './src/services/firebaseAnalytics';
import { ensureFirestoreSettings } from './src/services/firestoreHelpers';
import { useAppStore } from './src/store';
import { appConfig, isGoogleSignInConfigured } from './src/config/appConfig';
import { Colors } from './src/theme';
import AppErrorBoundary from './src/components/common/AppErrorBoundary';

enableFreeze(true);

if (__DEV__) {
  LogBox.ignoreLogs([
    'HeapReactNativeBridgeModule requires main queue setup',
    'Heap start did not become ready before timeout',
    'InteractionManager has been deprecated',
  ]);
}

export default function App() {
  const setSubscriptionTier = useAppStore((s) => s.setSubscriptionTier);

  useEffect(() => {
    let cleanupIap = () => {};
    let cancelled = false;

    // Contentsquare in-app QR deeplinks must be wired ASAP (before delayed init).
    contentsquareService.init();

    const initApp = async () => {
      registerBackgroundNotificationHandler();

      if (isGoogleSignInConfigured()) {
        setupGoogleSignIn(appConfig.googleWebClientId);
      }

      cleanupIap = await subscriptionService.init(setSubscriptionTier);

      if (appConfig.isFirebaseConfigured) {
        ensureFirestoreSettings();
        await crashlyticsService.init();
        installGlobalErrorHandler();
        await appCheckService.init();
        await firebaseAnalytics.init();
      }

      try {
        if (appConfig.isFirebaseConfigured) {
          notificationService.setBackgroundHandler();
        }
        await notificationService.init();
        // Permission prompt deferred — requesting at startup races RCTEventEmitter on RN 0.86 iOS.
      } catch (e) {
        console.warn('Notifications init failed:', e);
      }
    };

    const task = InteractionManager.runAfterInteractions(() => {
      setTimeout(() => {
        if (!cancelled) initApp();
      }, 300);
    });

    return () => {
      cancelled = true;
      task.cancel();
      cleanupIap();
    };
  }, [setSubscriptionTier]);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: Colors.background }}>
      <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />
      <SafeAreaProvider>
        <AppErrorBoundary>
          <RootNavigator />
        </AppErrorBoundary>
        {EMULATORS_ACTIVE ? (
          <View pointerEvents="none" style={localBadge.wrap}>
            <Text style={localBadge.text}>LOCAL TEST BACKEND</Text>
          </View>
        ) : null}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const localBadge = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: 54,
    alignSelf: 'center',
    backgroundColor: '#E8833A',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  text: { color: '#FFFFFF', fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
});
