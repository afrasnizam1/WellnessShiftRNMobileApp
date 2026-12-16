#!/bin/zsh
# Starts the Wellness Shift iOS + Android build in the background, so it keeps
# going even if this Terminal window is closed. Progress: builds/STATUS.txt
cd "$(dirname "$0")/.." || exit 1
mkdir -p builds/logs
nohup /bin/zsh scripts/build-all-worker.sh > builds/logs/run.log 2>&1 < /dev/null &
disown
echo "Build started in the background. Follow progress with:"
echo "  tail -f \"$PWD/builds/STATUS.txt\""
