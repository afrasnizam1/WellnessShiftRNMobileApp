#!/bin/zsh
# Simulator only: clears Wellness Shift's saved app state (AsyncStorage) in the booted
# simulator and relaunches it, so it opens like a brand-new install. Doesn't touch a phone.
cd "$(dirname "$0")/.." || exit 1
mkdir -p builds
S=builds/SIM_RESET.txt
BUNDLE=afras.wellnessshiftrn.ios
echo "Reset $(date)" > $S
xcrun simctl terminate booted $BUNDLE 2>/dev/null
DATA=$(xcrun simctl get_app_container booted $BUNDLE data 2>>$S) || { echo "FAILED: app not installed in booted simulator" >> $S; exit 1; }
find "$DATA/Library" -maxdepth 3 -name 'RCTAsyncLocalStorage*' -print >> $S
find "$DATA/Library" -maxdepth 3 -name 'RCTAsyncLocalStorage*' -exec rm -rf {} + 2>>$S
sleep 1
xcrun simctl launch booted $BUNDLE >> $S 2>&1 && echo "OK: relaunched" >> $S
