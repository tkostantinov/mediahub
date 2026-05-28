#!/usr/bin/env bash
set -euo pipefail

for f in docs/setup.md docs/architecture.md docs/api.md docs/submission-checklist.md; do
  if [[ -f "$f" ]]; then
    echo "===== $f ====="
    sed -n '1,120p' "$f"
  fi
done
