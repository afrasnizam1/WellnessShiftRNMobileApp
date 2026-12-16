#!/bin/zsh
# Debug-runs Wellness Shift in the iPhone simulator and Android emulator, reusing
# a Metro bundler already on port 8081 (or starting one). Log: builds/logs/sims.log
cd "$(dirname "$0")/.." || exit 1
[ -s "$HOME/.nvm/nvm.sh" ] && . "$HOME/.nvm/nvm.sh"
export ANDROID_HOME="$HOME/Library/Android/sdk"
export PATH="/opt/homebrew/bin:/usr/local/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
if [ -z "$JAVA_HOME" ] && [ -d "/Applications/Android Studio.app/Contents/jbr/Contents/Home" ]; then
  export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
fi
STATUS=builds/SIMS_STATUS.txt; echo "Started $(date)" > $STATUS
echo "Port 8081: $(lsof -nP -iTCP:8081 -sTCP:LISTEN 2>/dev/null | tail -n +2 | awk '{print $1, $2}')" >> $STATUS
if ! curl -s --max-time 3 http://localhost:8081/status | grep -q packager-status:running; then
  echo "Starting Metro" >> $STATUS
  nohup npx react-native start > builds/logs/metro.log 2>&1 < /dev/null &
  sleep 15
else
  echo "Reusing Metro on 8081" >> $STATUS
fi
npx react-native run-ios --simulator "iPhone 17 Pro" --no-packager > builds/logs/ios-sim.log 2>&1 < /dev/null \
  && echo "OK: iOS simulator" >> $STATUS || echo "FAILED: iOS simulator (builds/logs/ios-sim.log)" >> $STATUS
if ! adb devices | grep -qw "device$"; then
  AVD="$(emulator -list-avds 2>/dev/null | head -1)"
  echo "Booting emulator: $AVD" >> $STATUS
  [ -n "$AVD" ] && (nohup emulator -avd "$AVD" > builds/logs/emulator.log 2>&1 &)
  adb wait-for-device
  until [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ]; do sleep 3; done
fi
adb reverse tcp:8081 tcp:8081
npx react-native run-android --no-packager > builds/logs/android-emu.log 2>&1 < /dev/null \
  && echo "OK: Android emulator" >> $STATUS || echo "FAILED: Android emulator (builds/logs/android-emu.log)" >> $STATUS
echo "Finished $(date)" >> $STATUS
