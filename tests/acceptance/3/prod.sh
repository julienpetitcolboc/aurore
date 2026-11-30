#!/usr/bin/env bash
# Production acceptance checks for issue #3, run by the smoke workflow after a merge on main.
# The token comes from AURORE_AUTH_TOKEN (the vault); it is never printed.
set -euo pipefail

base="${AURORE_PROD_URL:-https://aurore.sliiz.com}"
base="${base%/}"
case "$base" in
  https://*) ;;
  *)
    echo "the production URL must use HTTPS: $base" >&2
    exit 1
    ;;
esac

body="$(mktemp)"
trap 'rm -f "$body"' EXIT
status() {
  curl -sS --max-time 20 -o "$body" -w '%{http_code}' "$@"
}

code="$(status "$base/health")"
if [[ "$code" != "200" ]]; then
  echo "GET /health returned $code" >&2
  exit 1
fi
if ! grep -q '"status":"ok"' "$body"; then
  echo "GET /health returned an unexpected body" >&2
  exit 1
fi

code="$(status "$base/api/me")"
if [[ "$code" != "401" ]]; then
  echo "GET /api/me without a token returned $code" >&2
  exit 1
fi

code="$(status -H 'Authorization: Bearer wrong-token' "$base/api/me")"
if [[ "$code" != "401" ]]; then
  echo "GET /api/me with a wrong token returned $code" >&2
  exit 1
fi

if [[ -n "${AURORE_AUTH_TOKEN:-}" ]]; then
  code="$(status -H "Authorization: Bearer ${AURORE_AUTH_TOKEN}" "$base/api/me")"
  if [[ "$code" != "200" ]]; then
    echo "GET /api/me with the token returned $code" >&2
    exit 1
  fi
else
  echo "AURORE_AUTH_TOKEN is not set: the authenticated check is skipped" >&2
fi

echo "production checks passed"
