# Reproducible browser integration suite

Status: **executed successfully in GitHub Actions** on 2026-12-12 (America/Sao_Paulo). [Verified workflow run](https://github.com/viniciuscribeiro/ai-safety-vision/actions/runs/49058070059): **2 Chromium E2E cases passed** (desktop and mobile, 3.6 seconds), **12 Python tests passed**, and the production build passed. These are real browser runs against the local backend on the CI runner, not evidence of a publicly hosted backend. Existing manual browser checks remain separate evidence.

The suite uses a real Chromium browser, compiled frontend and an actual Uvicorn backend. It does not mock backend responses or use paid services. Each repository has its own port and `data/e2e.sqlite3` database. The server is always started by Playwright (`reuseExistingServer: false`) so tests cannot silently reuse a user's running application. Stop another server on the repository's configured port before running.

```bash
python -m pip install -r requirements.lock.txt
cd frontend
npm ci
npm run build
npx playwright install --with-deps chromium
npm run test:e2e
```

For repositories using `requirements.lock.txt`, use that filename instead. Python must be available on PATH with backend dependencies; alternatively export `E2E_PYTHON` as the absolute path to the virtual environment's interpreter. Windows example: `$env:E2E_PYTHON = (Resolve-Path ..\.venv\Scripts\python.exe).Path` from frontend.

The config enables demonstration mode, clears optional external-model settings and uses loopback only. Data is synthetic. Tests use accessible button/field names and assertions over actual API-backed UI results. CI installs Chromium system dependencies and preserves full-page screenshots from every test (including successful runs), plus failure video/traces and HTML reports, for seven days. Desktop 1280×900 and mobile 390×844 run all scenarios serially; each also asserts no horizontal document overflow. Artifacts may contain the suite's synthetic data only. Reports and test databases are ignored by Git.

`npm run test:e2e -- --list` only discovers tests; it does not execute a browser and must not be described as a passing end-to-end run.


## Inspected browser artifacts

Downloaded the successful run's browser-evidence artifact and visually inspected both unmodified full-page screenshots: [desktop](screenshots/desktop.png) and [mobile](screenshots/mobile.png). Viewports were 1280x900 and 390x844; images extend vertically to capture the full page. No overlapping controls or horizontal document overflow was observed; tables retain their own horizontal scroll on narrow screens. Fixed sidebars appear at their capture-time scroll position in full-page desktop images, which is a screenshot characteristic, not hidden page content.

Verified scenario: executed the explicitly labeled synthetic scene, confirmed bounding boxes, submitted duplicate helmet predictions against one ground-truth box, and asserted TP=1, FP=1, FN=0, precision=0.5, recall=1. The screenshot shows these matching results and the unconfigured real-model warning. This validates annotation matching, not PPE model accuracy. API-key and theme controls remain visible on mobile.

