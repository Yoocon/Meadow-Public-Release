#!/usr/bin/env bash
# Installs Meadow with one line, and updates it with the same line:
#   bash -c "$(curl -fsSL https://raw.githubusercontent.com/Yoocon/Meadow-Public-Release/main/get.sh)"
# It downloads the newest release from GitHub, checks that it came whole, and runs its install.sh. That asks for a password the
# first time. When there is a settings.conf in the folder you are in, the first install does what stands in it.
# Another port: write  meadow --port 8091  behind the line.
set -euo pipefail
repo=Yoocon/Meadow-Public-Release
stop() { printf '%s\n' "$*" >&2; exit 1; }

main() {
  [[ $EUID -eq 0 ]] || stop "Please run this as root. With sudo, the line starts with: sudo bash -c"
  local tool folder version now
  for tool in curl tar gzip; do command -v "$tool" >/dev/null || stop "This needs $tool: apt install $tool"; done
  folder=$(mktemp -d)
  # shellcheck disable=SC2064
  trap "rm -rf '$folder'" EXIT

  # MEADOW_PACKAGE is for trying a package that is not a release: its path on this machine
  if [[ -n ${MEADOW_PACKAGE:-} ]]; then
    cp "$MEADOW_PACKAGE" "$folder/meadow.tar.gz"
  else
    curl -fsSL --retry 3 --max-time 30 "https://api.github.com/repos/$repo/releases?per_page=1" -o "$folder/releases" ||
      stop "GitHub does not say which release is the newest. Try again in a while."
    version=$(sed -n 's/^.*"tag_name": *"\([A-Za-z0-9._-]*\)".*$/\1/p' "$folder/releases" | head -n1)
    [[ -n $version ]] || stop "There is no release of Meadow yet."
    now=$(cat /opt/meadow/current/VERSION 2>/dev/null || true)
    if [[ -n $now && $now == "${version#v}" ]]; then echo "Meadow $now is the newest version, and you have it already."; return; fi
    echo "Downloading Meadow ${version#v}"
    curl -fsSL --retry 3 --max-time 300 "https://github.com/$repo/archive/refs/tags/$version.tar.gz" -o "$folder/meadow.tar.gz" ||
      stop "The download did not work. Nothing was changed."
  fi

  mkdir "$folder/meadow"
  tar -xzf "$folder/meadow.tar.gz" -C "$folder/meadow" --strip-components=1 --no-same-owner 2>/dev/null && [[ -f $folder/meadow/install.sh ]] ||
    stop "The download is not whole. Nothing was changed."
  [[ -z ${version:-} || $(<"$folder/meadow/VERSION") == "${version#v}" ]] || stop "The download is not version $version. Nothing was changed."
  [[ ! -f settings.conf || -e /etc/meadow/meadow.env ]] || cp settings.conf "$folder/meadow/settings.conf"
  bash "$folder/meadow/install.sh" "$@"
}
main "$@" # at the very end, so that half a download does nothing
