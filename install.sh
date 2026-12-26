#!/usr/bin/env bash
# Installs the hub on this machine, or updates the one that is here. Run it as root from the unpacked folder:
#   ./install.sh [--docker | --proxmox] [--port 8090]
# It asks for a password the first time. Without a keyboard, set MEADOW_PASSWORD. Settings and password stay on an update.
# The first time it also does what is in settings.conf, when you made one from settings.example.conf.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd -P) # not a link to it, or the clean up below would reach the folder itself
home=/opt/meadow conf=/etc/meadow/meadow.env
say() { printf '%s\n' "$@"; }
stop() { printf '%s\n' "$*" >&2; exit 1; }

kind='' port=''
while (( $# )); do
  case $1 in
    --docker) kind=docker ;;
    --proxmox) kind=proxmox ;;
    --port) port=${2:-}; shift ;;
    *) sed -n '2,4s/^# *//p' "$0"; exit 2 ;;
  esac
  shift
done
[[ $EUID -eq 0 ]] || stop "Please run this as root: ./install.sh"
[[ -f $here/VERSION && -f $here/page/app.html ]] || stop "This folder is not complete. Unpack it again."
[[ -z $port || ( $port =~ ^[0-9]{2,5}$ && $port -le 65535 ) ]] || stop "That is not a port: $port"

# ── What is here? ──
first=yes
if [[ -f $conf ]]; then
  first=no
  # shellcheck source=/dev/null
  . "$conf"
  [[ -z $kind || $kind == "$MEADOW_KIND" ]] || stop "The hub is here already, for $MEADOW_KIND. Remove it first: meadow remove"
  kind=$MEADOW_KIND port=${port:-$MEADOW_PORT}
fi
if [[ -z $kind ]]; then
  if command -v pveversion >/dev/null; then kind=proxmox
  elif command -v docker >/dev/null; then kind=docker
  else stop "This needs Proxmox or Docker, and neither is here."; fi
fi
# The port is needed before anything runs. The rest of settings.conf comes at the end
if [[ $first == yes && -z $port && -f $here/settings.conf ]]; then
  port=$(sed -n 's/^[[:space:]]*port[[:space:]]*=[[:space:]]*\([0-9]\{2,5\}\)\([[:space:]].*\)\{0,1\}$/\1/p' "$here/settings.conf" | head -n1)
fi
port=${port:-8090}
if [[ $kind == docker ]]; then
  docker info >/dev/null 2>&1 || stop "Docker is not running."
  docker compose version >/dev/null 2>&1 || stop "Docker is here, but not its Compose plugin (docker compose)."
else
  command -v pveum >/dev/null || stop "This is not a Proxmox server."
  python3 -I -c 'import sys; sys.exit(sys.version_info < (3, 9))' 2>/dev/null || stop "This needs Python 3.9 or newer: apt install python3"
fi
if [[ $first == yes ]] && (exec 3<>"/dev/tcp/127.0.0.1/$port") 2>/dev/null; then stop "Port $port is in use. Take another one: ./install.sh --port 8091"; fi

# ── The password, before anything runs ──
password=${MEADOW_PASSWORD:-}
if [[ $first == yes && -z $password && -t 0 ]]; then
  say "Choose a password for the hub, 10 characters or more. Leave it empty to get one."
  while :; do
    read -rsp "Password: " password; echo
    [[ -n $password ]] || break
    (( ${#password} >= 10 )) || { say "That is too short."; continue; }
    read -rsp "Once more: " again; echo
    [[ $password == "$again" ]] && break
    say "The two are not the same."
  done
fi
[[ -z $password || ${#password} -ge 10 ]] || stop "The password needs at least 10 characters."
unset MEADOW_PASSWORD

# ── The files. The version before stays, so there is a way back ──
version=$(<"$here/VERSION")
target=$home/versions/$version
[[ ! -e $target ]] || target=$target-$(date +%Y%m%d%H%M%S)
install -d -m 755 "$home/versions" /etc/meadow
cp -R "$here" "$target"
rm -rf "$target/.git" "$target/settings.conf"
chmod -R u=rwX,go=rX "$target"
chmod 755 "$target/meadow" "$target/install.sh" "$target"/terminal/*.sh "$target"/proxmox/*.sh
chown -R 0:0 "$target"
before=$(readlink "$home/current" 2>/dev/null || true)
old_conf=$(cat "$conf" 2>/dev/null || true)
{ printf 'MEADOW_KIND=%s\nMEADOW_PORT=%s\n' "$kind" "$port"; grep -E '^(TERMINAL_|MEADOW_ALERTS=)' <<<"$old_conf" || true; } > "$conf"
ln -sfn "$target" "$home/current"
ln -sfn "$home/current/meadow" /usr/local/bin/meadow

undo_all() {
  trap - ERR INT TERM
  say "It did not work." >&2
  if [[ -n $before ]]; then
    ln -sfn "$before" "$home/current"
    printf '%s\n' "$old_conf" > "$conf"
    if meadow setup >/dev/null 2>&1 && meadow start >/dev/null 2>&1 && meadow healthy; then say "The version from before is back." >&2; else say "The version from before does not start either. Look at: meadow status" >&2; fi
  else
    say "Taking away what was made." >&2
    meadow remove --yes >/dev/null 2>&1 || true
  fi
  [[ $kind != docker ]] || docker image rm "meadow:$(basename "$target")" >/dev/null 2>&1 || true
  [[ ! -d $target ]] || rm -r -- "${target:?}"
  exit 1
}
trap undo_all ERR INT TERM

say "Starting the hub ($kind, version $version)"
meadow setup
[[ -z $password || $first == no ]] || printf '%s\n' "$password" | meadow password >/dev/null
[[ -n $password || $first == no ]] || made_up=$(meadow new-password)
meadow start
meadow healthy
trap - ERR INT TERM
if [[ -n $before && $before != "$target" ]]; then ln -sfn "$before" "$home/previous"; fi
meadow tidy
if [[ $first == yes && -f $here/settings.conf ]]; then
  say "Reading settings.conf"
  meadow apply "$here/settings.conf" || say "The hub runs, but not all of settings.conf is done. Change it and run: meadow apply settings.conf"
fi

address=$( (ip -4 route get 1.1.1.1 | sed -n 's/.* src \([0-9.]*\).*/\1/p' || hostname -I | cut -d' ' -f1) 2>/dev/null | head -n1 || true)
say "" "The hub is running: http://${address:-<this server>}:$port/"
if [[ $first == yes ]]; then
  [[ -z ${made_up:-} ]] || say "Your password: $made_up" "It is shown only this once. Set your own with: meadow password"
  [[ -f $here/settings.conf ]] || say "" "Buttons and the terminal are off. Turn on what you want: meadow help"
  say "At home only: never open this port on your router. For https, see the readme: https://github.com/Yoocon/Meadow-Public-Release#safety"
fi
