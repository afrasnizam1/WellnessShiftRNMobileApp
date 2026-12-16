#!/bin/zsh
# Live development: Debug build in the iPhone 17 Pro simulator + Metro on port 8082.
# Edits to JS/TS files appear in the simulator within a second or two (Fast Refresh).
# Leave the Metro window open while you work. Native (Swift/Obj-C/Pods) changes still need a rebuild.
cd "$(dirname "$0")/.." || exit 1
[ -s "$HOME/.nvm/nvm.sh" ] && . "$HOME/.nvm/nvm.sh"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
PORT=8082
echo "▶ Building Wellness Shift (Debug) for the iPhone 17 Pro simulator, Metro on port $PORT…"
echo "  A second Terminal window will open for Metro — keep it open."
npx react-native run-ios --simulator "iPhone 17 Pro" --mode Debug --port $PORT
echo "✅ Done. The app is running and Metro is watching your files."
echo "   Tip: press r in the Metro window to reload, d for the dev menu."
