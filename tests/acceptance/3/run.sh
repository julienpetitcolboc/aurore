#!/usr/bin/env bash
# Acceptance checks for issue #3. The offline tests need no secret; the production checks run when
# AURORE_PROD_URL is set (the smoke workflow sets it).
set -euo pipefail

root="$(cd "$(dirname "$0")/../../.." && pwd)"
cd "$root"

pnpm exec vitest run tests/acceptance/3/deploy.test.ts

if [[ -n "${AURORE_PROD_URL:-}" ]]; then
  bash tests/acceptance/3/prod.sh
else
  echo "AURORE_PROD_URL is not set: production checks skipped"
fi
