/**
 * Local test backend. When appConfig.useFirebaseEmulators is on AND the app was built by
 * scripts/run-ios-sim-only.command (LOCAL_BACKEND_BUILD), Auth / Firestore / Functions talk
 * to the Firebase emulators on this Mac instead of the live project. Phone / store builds
 * never connect: LOCAL_BACKEND_BUILD is false for them.
 *
 * Start the emulators with: firebase emulators:start --only auth,firestore,functions
 */
import { Platform } from 'react-native';
import { appConfig } from '../config/appConfig';
import { LOCAL_BACKEND_BUILD } from '../config/buildTarget';

export const EMULATORS_ACTIVE =
  LOCAL_BACKEND_BUILD && appConfig.useFirebaseEmulators && Platform.OS === 'ios';

if (EMULATORS_ACTIVE) {
  try {
    /* eslint-disable @typescript-eslint/no-var-requires */
    const auth = require('@react-native-firebase/auth').default;
    const firestore = require('@react-native-firebase/firestore').default;
    const functions = require('@react-native-firebase/functions').default;
    /* eslint-enable @typescript-eslint/no-var-requires */
    auth().useEmulator('http://localhost:9099');
    firestore().useEmulator('localhost', 8080);
    functions().useEmulator('localhost', 5001);
    console.log('[firebase] Using local emulators (auth 9099, firestore 8080, functions 5001)');
  } catch (e) {
    console.warn('[firebase] Emulator setup failed:', e);
  }
}
