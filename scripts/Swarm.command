#!/bin/bash
set -eu
cd "$(dirname "$0")/app"
case "$(uname -m)" in
  arm64) runtime=./bin/node-arm64 ;;
  x86_64) runtime=./bin/node-x64 ;;
  *) echo "Nieobsługiwany procesor."; exit 1 ;;
esac
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
export SWARM_DATA="$HOME/Library/Application Support/Swarm"
export PORT="${PORT:-5173}"
echo "Swarm działa lokalnie. Aby zakończyć, naciśnij Ctrl+C."
exec "$runtime" server/index.js --open
