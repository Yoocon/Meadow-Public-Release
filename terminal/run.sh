#!/usr/bin/env bash
# The terminal behind the hub's own login: ttyd on a socket file, never on a port. All it can start is login.sh.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
socket=${TERMINAL_SOCKET:-/run/meadow-terminal/terminal.sock}
[[ ${TERMINAL_USER:-} =~ ^[a-z_][a-z0-9_-]{0,31}$ && $TERMINAL_USER != root ]] || { echo "TERMINAL_USER has to be a login name on the server, and not root" >&2; exit 2; }
[[ -n ${TERMINAL_KEY:-} ]] || { echo "TERMINAL_KEY is missing: the server's own SSH key, so that nobody can stand in for it" >&2; exit 2; }
rm -f "$socket"
index=()
page=$(mktemp)
if "$here/build-page.sh" ttyd "$here/../page/js/terminal-tools.js" "$page"; then
  index=(--index "$page")
else
  echo "The keys for a phone are missing. The terminal works all the same" >&2
fi
exec ttyd --interface "$socket" --base-path /terminal --writable --check-origin --max-clients 4 "${index[@]}" -t fontSize=15 -t disableLeaveAlert=true "$here/login.sh"
