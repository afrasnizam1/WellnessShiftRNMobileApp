#!/bin/zsh
# Rebuilds Wellness Shift and opens it in the iPhone 17 Pro simulator only (background).
# The simulator app uses the local Firebase emulators (local test backend) when
# appConfig.useFirebaseEmulators is true; start them first (firebase emulators:start).
# Progress: builds/SIMS_STATUS.txt, log: builds/logs/ios-sim.log
cd "$(dirname "$0")/.." || exit 1
mkdir -p builds/logs
nohup /bin/zsh -c '
  [ -s "$HOME/.nvm/nvm.sh" ] && . "$HOME/.nvm/nvm.sh"
  export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
  S=builds/SIMS_STATUS.txt; echo "Started $(date) (iOS only, local backend)" > $S
  sed -i "" "s/LOCAL_BACKEND_BUILD = false/LOCAL_BACKEND_BUILD = true/" src/config/buildTarget.ts
  npx react-native run-ios --simulator "iPhone 17 Pro" --no-packager --extra-params "EMBED_ASSET_PACKS_IN_PRODUCT_BUNDLE=YES" > builds/logs/ios-sim.log 2>&1 < /dev/null \
    && echo "OK: iOS simulator" >> $S || echo "FAILED: iOS simulator (builds/logs/ios-sim.log)" >> $S
  sed -i "" "s/LOCAL_BACKEND_BUILD = true/LOCAL_BACKEND_BUILD = false/" src/config/buildTarget.ts
  echo "Finished $(date)" >> $S
' > /dev/null 2>&1 < /dev/null &
disown
