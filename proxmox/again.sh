#!/usr/bin/env bash
# Starts a regular job of this host again. It takes a name, and only one that root wrote into /etc/meadow/again.
set -euo pipefail
IFS= read -r -t 5 -n 100 name
[[ $name =~ ^[A-Za-z0-9][A-Za-z0-9_.@-]*$ ]]
grep -Fxq -- "$name" /etc/meadow/again
systemctl start --no-block -- "$name.service"
echo ok
