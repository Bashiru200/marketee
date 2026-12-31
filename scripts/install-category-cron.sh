#!/usr/bin/env bash
# Run as the directory service user. Keep all unrelated crontab entries.
set -euo pipefail
umask 077
repo=$(cd "$(dirname "$0")/.." && pwd)
node_bin="${NODE_BIN:-$(command -v node)}"
test -x "$node_bin"
test -f "$repo/.env.local"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
crontab -l >"$tmp/original"
grep -v ' # markeetee-category-' "$tmp/original" >"$tmp/new" || test "$?" = 1
minute=0
for category in beauty fashion crafts music services herbs; do
  printf '%s 6 * * 2,4,0 NODE_BIN="%s" /bin/bash "%s/scripts/run-category-import.sh" %s --publish # markeetee-category-%s\n' \
    "$minute" "$node_bin" "$repo" "$category" "$category" >>"$tmp/new"
  minute=$((minute+10))
done
crontab -l | cmp - "$tmp/original"
crontab "$tmp/new"
crontab -l | grep ' # markeetee-category-'
