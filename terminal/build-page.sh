#!/usr/bin/env bash
# Makes the terminal page: ttyd's own page plus the keys for a phone (page.css, page.js, terminal-tools.js).
#   build-page.sh <ttyd> <terminal-tools.js> <new page>
set -euo pipefail
[[ $# -eq 3 ]] || { sed -n '2,3s/^# *//p' "$0"; exit 2; }
ttyd=$1 tools=$2 out=$3
here=$(cd "$(dirname "$0")" && pwd)
folder=$(mktemp -d) # its socket is in here, so nobody else on this machine can answer in its place

"$ttyd" --interface "$folder/page.sock" true >/dev/null 2>&1 &
trap 'kill $! 2>/dev/null || true; rm -rf "$folder"' EXIT
page=''
for _ in {1..50}; do
  page=$(curl -fsS --max-time 2 --unix-socket "$folder/page.sock" http://ttyd/ 2>/dev/null) && break
  sleep 0.1
done
[[ $page == *'</body>'* ]] || { echo "ttyd did not hand over its page" >&2; exit 1; }

{
  printf '%s\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n<style>\n' "${page%'</body>'*}"
  cat "$here/page.css"
  printf '</style>\n<script type="module">\n'
  cat "$tools"
  grep -v '^import ' "$here/page.js"
  printf '</script>\n</body>%s\n' "${page##*'</body>'}"
} > "$out"
