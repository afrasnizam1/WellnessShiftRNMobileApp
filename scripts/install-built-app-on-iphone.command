#!/bin/zsh
# Installs the already-built Release app on Afras' iPhone and opens it (no rebuild).
cd "$(dirname "$0")/.." || exit 1
DEVICE="FC735653-0042-5B9E-A72C-F0ABC96A7601"
APP="$HOME/Library/Developer/Xcode/DerivedData/WellnessShift-device/Build/Products/Release-iphoneos/WellnessShift.app"
S=builds/PHONE_STATUS.txt
echo "Install retry $(date)" > $S
if xcrun devicectl device install app --device "$DEVICE" "$APP" > builds/logs/phone-install.log 2>&1; then
  echo "OK: installed on iPhone" >> $S
  xcrun devicectl device process launch --device "$DEVICE" afras.wellnessshiftrn.ios >> builds/logs/phone-install.log 2>&1 \
    && echo "OK: launched" >> $S || echo "NOTE: installed; open it on the phone" >> $S
else
  echo "FAILED: install (builds/logs/phone-install.log)" >> $S
fi
