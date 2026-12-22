#!/usr/bin/env bash
# Exercise the release switch with stand-ins for the network and systemd.
set -euo pipefail
script="$PWD/deploy/activate.sh"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cd "$work"
prefix=release-0123456789abcdef0123456789abcdef01234567-10
npm() { return 0; }
sudo() { echo "$(readlink current)" >> restarts; [[ $(readlink current) != "$prefix-3" ]]; }
curl() { echo "${STATUS:-200}"; }
export -f npm sudo curl
export prefix
prepare() {
  mkdir -p "$prefix-$1/mcp"
  touch "$prefix-$1/mcp/server.mjs"
}
prepare 1
bash "$script" "$prefix-1"
[[ $(readlink current) == "$prefix-1" ]]
prepare 2
bash "$script" "$prefix-2"
[[ $(readlink current) == "$prefix-2" && -d $prefix-1 ]]
prepare 3
if bash "$script" "$prefix-3"; then exit 1; fi
[[ $(readlink current) == "$prefix-2" && $(tail -1 restarts) == "$prefix-2" ]]
prepare 4
if STATUS=401 bash "$script" "$prefix-4"; then exit 1; fi
[[ $(readlink current) == "$prefix-2" && $(tail -1 restarts) == "$prefix-2" ]]
prepare 5
bash "$script" "$prefix-5"
[[ $(readlink current) == "$prefix-5" && -d $prefix-2 && ! -d $prefix-1 ]]
echo "MCP activation and rollback checks passed"
