#!/bin/zsh
# Runs scripts/mac-task.sh on this Mac in the background (used by Claude for one-off tasks
# such as deploys and local emulators). Status: builds/MAC_TASK_STATUS.txt, log: builds/logs/mac-task.log
cd "$(dirname "$0")/.." || exit 1
mkdir -p builds/logs
nohup /bin/zsh -c '
  [ -s "$HOME/.nvm/nvm.sh" ] && . "$HOME/.nvm/nvm.sh"
  export PATH="/opt/homebrew/bin:/usr/local/bin:/opt/homebrew/opt/openjdk/bin:$PATH"
  S=builds/MAC_TASK_STATUS.txt; echo "Started $(date)" > $S; echo "RUNNING" >> $S
  /bin/zsh scripts/mac-task.sh > builds/logs/mac-task.log 2>&1 < /dev/null \
    && echo "OK" >> $S || echo "FAILED (builds/logs/mac-task.log)" >> $S
  echo "Finished $(date)" >> $S
' > /dev/null 2>&1 < /dev/null &
disown
