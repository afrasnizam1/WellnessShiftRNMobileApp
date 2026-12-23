#!/bin/zsh
# Worker: run via scripts/build-all.command. Builds Wellness Shift for iOS and Android:
#   1. Android signed release .aab + .apk          -> builds/android/
#   2. iOS Release archive (shows in Xcode Organizer) -> ~/Library/Developer/Xcode/Archives
#   3. Debug run in the iPhone simulator and the Android emulator
# Logs go to builds/logs/, a summary to builds/STATUS.txt. Nothing is uploaded.
cd "$(dirname "$0")/.." || exit 1
ROOT="$PWD"
[ -s "$HOME/.nvm/nvm.sh" ] && . "$HOME/.nvm/nvm.sh"
export ANDROID_HOME="$HOME/Library/Android/sdk"
export PATH="/opt/homebrew/bin:/usr/local/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
if [ -z "$JAVA_HOME" ] && [ -d "/Applications/Android Studio.app/Contents/jbr/Contents/Home" ]; then
  export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
fi
LOCK="$ROOT/builds/.lock"; mkdir -p "$ROOT/builds"
if ! mkdir "$LOCK" 2>/dev/null; then echo "Another build is already running. Exiting."; exit 0; fi
trap 'rmdir "$LOCK" 2>/dev/null' EXIT
LOGS="$ROOT/builds/logs"; mkdir -p "$LOGS" "$ROOT/builds/android"
STATUS="$ROOT/builds/STATUS.txt"
echo "Build started $(date)" > "$STATUS"
step() { echo "\n▶ $1"; echo "RUNNING: $1" >> "$STATUS"; }
ok()   { echo "OK: $1" >> "$STATUS"; }
bad()  { echo "FAILED: $1 (see $2)" >> "$STATUS"; }

if [ ! -d node_modules ]; then
  step "npm install"
  npm install --no-audit --no-fund --loglevel=error --legacy-peer-deps > "$LOGS/npm.log" 2>&1 && ok "npm install" || bad "npm install" "builds/logs/npm.log"
fi

step "pod install"
(cd ios && (pod install || pod install --repo-update)) > "$LOGS/pods.log" 2>&1 && ok "pod install" || bad "pod install" "builds/logs/pods.log"

step "Android release (.aab + .apk)"
rm -rf android/app/.cxx
if (cd android && ./gradlew bundleRelease --console=plain && ./gradlew assembleRelease -PbundleModelsInApk --console=plain) > "$LOGS/android-release.log" 2>&1; then
  cp android/app/build/outputs/bundle/release/*.aab builds/android/ 2>/dev/null
  cp android/app/build/outputs/apk/release/*.apk builds/android/ 2>/dev/null
  ok "Android release -> builds/android/"
else
  bad "Android release" "builds/logs/android-release.log"
fi

step "iOS Release archive"
ARCH_DIR="$HOME/Library/Developer/Xcode/Archives/$(date +%Y-%m-%d)"
mkdir -p "$ARCH_DIR"
ARCH="$ARCH_DIR/WellnessShift $(date +%d-%m-%Y,\ %H.%M).xcarchive"
if xcodebuild -workspace ios/WellnessShift.xcworkspace -scheme WellnessShift \
     -configuration Release -destination 'generic/platform=iOS' \
     -archivePath "$ARCH" -allowProvisioningUpdates archive > "$LOGS/ios-archive.log" 2>&1; then
  ok "iOS archive -> $ARCH (open Xcode > Window > Organizer)"
else
  bad "iOS archive" "builds/logs/ios-archive.log"
fi

step "iOS simulator (debug)"
npx react-native run-ios --simulator "iPhone 17 Pro" > "$LOGS/ios-sim.log" 2>&1 && ok "iOS simulator" || bad "iOS simulator" "builds/logs/ios-sim.log"

step "Android emulator (debug)"
if ! adb devices | grep -qw "device$"; then
  AVD="$(emulator -list-avds 2>/dev/null | head -1)"
  if [ -n "$AVD" ]; then
    echo "Starting emulator $AVD"; (emulator -avd "$AVD" > "$LOGS/emulator.log" 2>&1 &)
    adb wait-for-device; until [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ]; do sleep 3; done
  fi
fi
adb reverse tcp:8081 tcp:8081 2>/dev/null
npx react-native run-android > "$LOGS/android-emu.log" 2>&1 && ok "Android emulator" || bad "Android emulator" "builds/logs/android-emu.log"

echo "Build finished $(date)" >> "$STATUS"
echo "\n===== SUMMARY ====="; cat "$STATUS"
