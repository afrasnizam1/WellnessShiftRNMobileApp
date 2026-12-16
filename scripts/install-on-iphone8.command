#!/bin/zsh
# Builds Wellness Shift for the iPhone 8 (iOS 16) and installs it. Project stays at iOS 17.
cd "$(dirname "$0")/.." || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
[ -s "$HOME/.nvm/nvm.sh" ] && . "$HOME/.nvm/nvm.sh"
UDID="6fbee528aff67d1661fcfdc8b6347e5ccdef597d"
DD="$HOME/Library/Developer/Xcode/DerivedData/WellnessShift-iphone8"
step() { echo "STEP: $*" | tee -a builds/PHONE8_STATUS.txt; }
echo "Started $(date)" > builds/PHONE8_STATUS.txt
echo "Branch: $(git branch --show-current) @ $(git rev-parse --short HEAD)"

step "1/3 ideviceinstaller"
command -v ideviceinstaller >/dev/null || brew install ideviceinstaller || { step "FAILED: brew install ideviceinstaller"; exit 1; }
ideviceinfo -u "$UDID" -k ProductVersion || { step "FAILED: iPhone 8 not reachable over USB (unlock it and tap Trust)"; exit 1; }

step "2/3 build for iOS 16 (first build takes ~10 min)"
# Xcode checks the phone against the project's target before command-line overrides,
# so lower it in the project file for this build only and restore it afterwards.
PBX=ios/WellnessShift.xcodeproj/project.pbxproj
sed -i '' 's/IPHONEOS_DEPLOYMENT_TARGET = 17.0;/IPHONEOS_DEPLOYMENT_TARGET = 16.0;/g' "$PBX"
PLIST=ios/WellnessShift/Info.plist
sed -i '' '/<key>MinimumOSVersion<\/key>/{n;s/17.0/16.0/;}' "$PLIST"
trap 'git checkout -- "$PBX" "$PLIST"' EXIT
xcodebuild -workspace ios/WellnessShift.xcworkspace -scheme WellnessShift -configuration Release \
  -destination "id=$UDID" -derivedDataPath "$DD" -allowProvisioningUpdates -allowProvisioningDeviceRegistration \
  IPHONEOS_DEPLOYMENT_TARGET=16.0 EMBED_ASSET_PACKS_IN_PRODUCT_BUNDLE=YES build > builds/logs/iphone8-build.log 2>&1 \
  || { step "FAILED: build (builds/logs/iphone8-build.log)"; grep -E "error:|requires a provisioning|not registered" builds/logs/iphone8-build.log | sort -u | head -25; exit 1; }
APP="$DD/Build/Products/Release-iphoneos/WellnessShift.app"
step "OK: build"
/usr/libexec/PlistBuddy -c "Print :MinimumOSVersion" "$APP/Info.plist"

step "3/3 install on iPhone 8"
if ideviceinstaller -u "$UDID" install "$APP" 2>&1; then
  step "OK: installed on iPhone 8 — open Wellness Shift on the phone"
else
  step "FAILED: install"; exit 1
fi
