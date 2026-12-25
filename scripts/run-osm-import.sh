#!/usr/bin/env bash
set -euo pipefail

repo_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
state_dir="${OSM_IMPORT_STATE_DIR:-$repo_dir/.cache/osm-import}"
mkdir -p "$state_dir"
exec >>"$state_dir/weekly.log" 2>&1

exec 9>"$state_dir/import.lock"
if ! flock -n 9; then
  printf '[%s] Skipped because another import is running.\n' "$(date --iso-8601=seconds)"
  exit 0
fi

cd "$repo_dir"
export PYTHONPATH="$state_dir/python${PYTHONPATH:+:$PYTHONPATH}"
printf '[%s] Started scheduled business import.\n' "$(date --iso-8601=seconds)"
status=0
"${NODE_BIN:-node}" --env-file="$repo_dir/.env.local" scripts/import-osm-businesses.mts \
  --cities scripts/osm-cities.json --extracts "$state_dir/extracts" --refresh-extracts --publish || status=$?
printf '[%s] Finished scheduled business import (exit %s).\n' "$(date --iso-8601=seconds)" "$status"
exit "$status"
