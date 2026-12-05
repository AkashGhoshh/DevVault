# End-to-end tests

Playwright (Chromium) + HTTP checks against a real running DevVault.

| Suite | What it covers |
|---|---|
| `render-export.mjs` | Heavy note (3 Mermaid diagrams, 40-row table, code, math, raw HTML, XSS payload) in every colour grade × light/dark: contrast of key elements, rendering, then PDF / Word / PNG / Markdown / ZIP export for a heavy, small and empty note |
| `ui-fixes.mjs` | Pinned CDN URLs, CodeMirror editor, status-colour contrast, find bar width, mobile drawer, export spinner, PNG on light paper |
| `api-security.mjs` | Optimistic locking (409), UTC timestamps, 413 limit, parallel writes, two-tab conflict copy; with `TOK=...` also bearer-token auth |

## Run

```bash
e2e/run.sh                       # builds if needed, starts the app on :18090 (in-memory DB), runs all suites
CHROMIUM_PATH=/usr/bin/chromium-browser e2e/run.sh   # use system Chromium
BASE_URL=http://localhost:8080 npm --prefix e2e test # against an instance you started yourself
```

First run installs dependencies; install the browser once with `npx --prefix e2e playwright install chromium`
(or set `CHROMIUM_PATH`). The suites load libraries from public CDNs, so they need internet access.
