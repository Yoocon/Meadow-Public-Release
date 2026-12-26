#!/usr/bin/env bash
# One SSH login to the server, with a password every single time. Nothing from the page's address gets in here.
set -euo pipefail
known=$(mktemp)
trap 'rm -f "$known"' EXIT
echo "meadow-server $TERMINAL_KEY" > "$known"
ssh -tt -F none -e none -l "$TERMINAL_USER" -p "${TERMINAL_PORT:-22}" -o HostKeyAlias=meadow-server -o StrictHostKeyChecking=yes -o GlobalKnownHostsFile=/dev/null -o UserKnownHostsFile="$known" \
  -o PreferredAuthentications=password,keyboard-interactive -o PubkeyAuthentication=no -o NumberOfPasswordPrompts=3 -o ServerAliveInterval=15 "${TERMINAL_HOST:-127.0.0.1}" ||
  { echo "The login was closed."; exit 1; }
