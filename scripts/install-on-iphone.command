#!/bin/zsh
# Builds Wellness Shift (Release, JS bundled in) and installs + launches it on Afras' iPhone.
# Runs in the background; progress in builds/PHONE_STATUS.txt, log in builds/logs/phone.log
cd "$(dirname "$0")/.." || exit 1
mkdir -p builds/logs
nohup /bin/zsh -c '
  [ -s "$HOME/.nvm/nvm.sh" ] && . "$HOME/.nvm/nvm.sh"
  export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
  DEVICE="FC735653-0042-5B9E-A72C-F0ABC96A7601"
  DD="$HOME/Library/Developer/Xcode/DerivedData/WellnessShift-device"
  S=builds/PHONE_STATUS.txt
  # Phone builds embed the 3D model packs so the anatomy viewer works without the App Store.
  echo "Started $(date)" > $S
  echo "RUNNING: build for iPhone" >> $S
  if xcodebuild -workspace ios/WellnessShift.xcworkspace -scheme WellnessShift -configuration Release \
       -destination "generic/platform=iOS" -derivedDataPath "$DD" -allowProvisioningUpdates EMBED_ASSET_PACKS_IN_PRODUCT_BUNDLE=YES ${CLEAN:+clean} build > builds/logs/phone.log 2>&1; then
    echo "OK: build" >> $S
    APP="$DD/Build/Products/Release-iphoneos/WellnessShift.app"
    if xcrun devicectl device install app --device "$DEVICE" "$APP" >> builds/logs/phone.log 2>&1; then
      echo "OK: installed on iPhone" >> $S
      xcrun devicectl device process launch --device "$DEVICE" afras.wellnessshiftrn.ios >> builds/logs/phone.log 2>&1 \
        && echo "OK: launched" >> $S || echo "NOTE: installed but could not launch (unlock the phone and open it)" >> $S
    else
      echo "FAILED: install (see builds/logs/phone.log)" >> $S
    fi
  else
    echo "FAILED: build (see builds/logs/phone.log)" >> $S
  fi
  echo "Finished $(date)" >> $S
' > /dev/null 2>&1 < /dev/null &
disown
echo "Installing on iPhone in the background. Progress: builds/PHONE_STATUS.txt"
