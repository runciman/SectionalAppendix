#!/usr/bin/env bash
# Runs as holu inside /opt/sectional-mcp. Only the restart uses sudo.
set -euo pipefail
release=$1
[[ $release =~ ^release-[0-9a-f]{40}-[0-9]+-[0-9]+$ && -d $release ]]
previous=$(readlink current || true)
[[ -z $previous || $previous =~ ^release-[0-9a-f]{40}-[0-9]+-[0-9]+$ ]]
[[ $release != "$previous" ]]
umask 022
(
  cd "$release"
  npm ci --no-audit --no-fund
  node --check mcp/server.mjs
)
activate() {
  ln -s "$1" "next-$$"
  node -e 'require("node:fs").renameSync(process.argv[1], "current")' "next-$$"
}
restart() {
  sudo -n /usr/bin/systemctl restart sectional-mcp.service
}
activate "$release"
# systemctl waits for the anonymous ExecStartPost smoke test.
if ! restart || [[ $(curl --max-time 15 -sS -o /dev/null -w '%{http_code}' \
  -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
  --data '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' https://mcp.sectionalappendix.com/mcp) != 200 ]]; then
  echo 'MCP verification failed' >&2
  if [[ -n $previous ]]; then
    activate "$previous"
    restart
    echo "Restored $previous" >&2
  fi
  exit 1
fi
# Keep only this release and the previous working one.
for dir in release-*; do
  [[ $dir =~ ^release-[0-9a-f]{40}-[0-9]+-[0-9]+$ ]] || continue
  if [[ $dir != "$release" && $dir != "$previous" ]]; then
    rm -rf -- "$dir"
  fi
done
