#!/usr/bin/env bash
# Runs the browser + API end-to-end suites against a throw-away in-memory instance of the app.
# Usage: e2e/run.sh            (builds classes, starts the app on :18090, runs everything, stops it)
# Env:   CHROMIUM_PATH=/usr/bin/chromium-browser   use a system Chromium instead of Playwright's
#        BASE_URL=http://host:port                 test an already-running instance (skips start/stop)
set -euo pipefail
cd "$(dirname "$0")/.."
PORT=18090
JAR=$(ls target/*.jar 2>/dev/null | grep -v original | head -1 || true)
PIDS=()
cleanup() { for p in "${PIDS[@]:-}"; do kill "$p" 2>/dev/null || true; done; }
trap cleanup EXIT

start() { # $1 = db name, $2 = token (may be empty)
  if [ -z "$JAR" ]; then ./mvnw -q -DskipTests package; JAR=$(ls target/*.jar | grep -v original | head -1); fi
  DEVVAULT_AUTH_TOKEN="${2:-}" java -jar "$JAR" --server.port=$PORT \
    --spring.datasource.url="jdbc:h2:mem:$1;DB_CLOSE_DELAY=-1" >"target/e2e-$1.log" 2>&1 &
  PIDS+=("$!")
  for _ in $(seq 1 60); do curl -fs "http://localhost:$PORT/api/health" >/dev/null && return 0; sleep 1; done
  echo "app did not start; see target/e2e-$1.log" >&2; exit 1
}
stop_last() { kill "${PIDS[-1]}" 2>/dev/null || true; wait "${PIDS[-1]}" 2>/dev/null || true; unset 'PIDS[-1]'; }

cd e2e
[ -d node_modules ] || npm ci --no-audit --no-fund 2>/dev/null || npm install --no-audit --no-fund

if [ -n "${BASE_URL:-}" ]; then npm test; exit $?; fi

cd ..; start open ""; cd e2e
npm test
cd ..; stop_last

start secured "e2e-token"; cd e2e
TOK="e2e-token" node api-security.mjs
