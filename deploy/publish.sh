#!/usr/bin/env bash
# Run on the CI runner after npm run build.
set -euo pipefail
remote="holu@${VPS_HOST:?}"
base=/opt/sectional-mcp
release="release-${GITHUB_SHA:?}-${GITHUB_RUN_ID:?}-${GITHUB_RUN_ATTEMPT:?}"
[[ $release =~ ^release-[0-9a-f]{40}-[0-9]+-[0-9]+$ ]]
ssh -p 2222 "$remote" "mkdir -m 755 '$base/$release'"
reuse=()
if ssh -p 2222 "$remote" "test -d '$base/current'"; then
  reuse=(--link-dest="$base/current")
fi
# Hard-link unchanged crops against the active release to limit transfers and disk usage.
rsync -azRc --chmod=D755,F644 "${reuse[@]}" -e 'ssh -p 2222' \
  package.json package-lock.json src/ mcp/ tmp/mcp-pages/ public/pages-manifest*.json public/search-index*.json \
  "$remote:$base/$release/"
ssh -p 2222 "$remote" "cd '$base' && bash -s -- '$release'" < deploy/activate.sh
