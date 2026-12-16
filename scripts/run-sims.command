#!/bin/zsh
cd "$(dirname "$0")/.." || exit 1
mkdir -p builds/logs
nohup /bin/zsh scripts/run-sims-worker.sh > builds/logs/sims.log 2>&1 < /dev/null &
disown
echo "Simulator + emulator run started in the background (see builds/SIMS_STATUS.txt)."
