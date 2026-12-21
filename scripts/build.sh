#!/usr/bin/env bash
set -euo pipefail

project_root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
dist_root="$project_root/dist"

rm -rf "$dist_root"
mkdir -p "$dist_root/server" "$dist_root/.openai"
node "$project_root/scripts/embed-assets.mjs"
cp "$project_root/.openai/hosting.json" "$dist_root/.openai/hosting.json"

cp "$project_root/server/hostinger.mjs" "$project_root/server/mysql-store.mjs" "$dist_root/server/"
echo "Built $dist_root"
