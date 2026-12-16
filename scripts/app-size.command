#!/bin/bash
# Measures the size of the latest iPhone build and the Android builds.
# Result: builds/APP_SIZE.txt
cd "$(dirname "$0")/.." || exit 1
OUT=builds/APP_SIZE.txt
APP=$(ls -dt ~/Library/Developer/Xcode/DerivedData/WellnessShift-device/Build/Products/Release-iphoneos/*.app 2>/dev/null | head -1)
{
  echo "Measured $(date)"
  if [ -n "$APP" ]; then
    echo "iOS app (installed size, uncompressed): $(du -sh "$APP" | cut -f1)  [$(du -sk "$APP" | cut -f1) KB]"
    TMP=$(mktemp -d); mkdir -p "$TMP/Payload"; cp -R "$APP" "$TMP/Payload/"; (cd "$TMP" && zip -qry app.ipa Payload)
    echo "iOS download (zipped .ipa, approx): $(du -sh "$TMP/app.ipa" | cut -f1)  [$(du -sk "$TMP/app.ipa" | cut -f1) KB]"
    rm -rf "$TMP"
    echo; echo "Largest parts of the iOS app:"
    find "$APP" -type f -exec du -k {} + | sort -rn | head -25 | sed "s|$APP/||"
    echo; echo "By folder:"; du -sk "$APP"/* | sort -rn | head -15 | sed "s|$APP/||"
  else
    echo "No iPhone build found"
  fi
  echo
  for f in builds/android/app-release.apk builds/android/app-release.aab; do [ -f "$f" ] && echo "Android $(basename $f): $(du -sh "$f" | cut -f1)"; done
  echo DONE
} > "$OUT" 2>&1
