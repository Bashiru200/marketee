#!/usr/bin/env bash
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
state="${OSM_IMPORT_STATE_DIR:-$PWD/.cache/osm-import}"
category="${1:?Specify the category}"
case "$category" in
  beauty|fashion|crafts|music|herbs|services) ;;
  *) echo "Unknown category" >&2; exit 2 ;;
esac
case "${2:-}" in
  ''|--publish) ;;
  *) exit 2 ;;
esac
mkdir -p "$state"
exec 9>"$state/import.lock"
flock -w 3600 9 || { echo "Timed out waiting for the import lock" >&2; exit 1; }
if [[ ${2:-} == --publish ]]; then
  exec >>"$state/$category.log" 2>&1
  echo "[$(date --iso-8601=seconds)] Starting $category"
fi
snapshot=$(mktemp "$state/candidates.XXXXXXXX")
trap 'rm -f "$snapshot"' EXIT
PYTHONPATH="$state/python${PYTHONPATH:+:$PYTHONPATH}" python3 scripts/category-listings.py "$state/extracts" "$category" >"$snapshot"
"${NODE_BIN:-node}" --env-file=.env.local scripts/import-category.mts "$snapshot" "$category" "${2:-}"
