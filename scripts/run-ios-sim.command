#!/bin/zsh
# Builds Wellness Shift and opens it in the iPhone 17 Pro simulator.
cd "$(dirname "$0")/.." || exit 1
[ -s "$HOME/.nvm/nvm.sh" ] && . "$HOME/.nvm/nvm.sh"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
echo "▶ Installing packages (first run only takes a moment)…"
npm install --no-audit --no-fund --loglevel=error
echo "▶ Building Wellness Shift for the iPhone simulator…"
npx react-native run-ios --simulator "iPhone 17 Pro"
echo "✅ Done. Leave the Metro window open while you use the app."
