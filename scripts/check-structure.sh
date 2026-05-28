#!/usr/bin/env bash
set -euo pipefail

required=(
  "apps/web/src"
  "apps/mobile/src"
  "apps/api/src"
  "packages/contracts/src"
  "docs/setup.md"
  "docs/architecture.md"
)

for path in "${required[@]}"; do
  if [[ ! -e "$path" ]]; then
    echo "Missing: $path"
    exit 1
  fi
done

echo "Structure check passed"
