#!/bin/zsh
# Collects the last few minutes of iPhone-simulator logs for Wellness Shift, plus a stack
# sample of the app if it is running, into builds/logs/ (for diagnosing hangs).
cd "$(dirname "$0")/.." || exit 1
mkdir -p builds/logs
OUT=builds/logs/ios-freeze.log
{
  echo "== $(date)"
  echo "== app process"; pgrep -fl "WellnessShift.app/WellnessShift" || echo "not running"
  PID=$(pgrep -f "WellnessShift.app/WellnessShift" | head -1)
  if [ -n "$PID" ]; then echo "== sample (main thread)"; sample "$PID" 3 2>&1 | head -150; fi
  echo "== log"
  xcrun simctl spawn booted log show --last 4m --style compact \
    --predicate 'process == "WellnessShift" AND (messageType == error OR messageType == fault OR subsystem == "com.facebook.react.log" OR eventMessage CONTAINS[c] "exception" OR eventMessage CONTAINS[c] "hang" OR eventMessage CONTAINS "[HealthKit]")' 2>&1 | tail -250
} > "$OUT" 2>&1
echo "Saved to $OUT"
