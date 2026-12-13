# UI Iteration & CodeZero (`frigga.code0`) Development Log

This document archives screenshots and analysis from UI iterations, bug fixes, Git setup, and **CodeZero (`frigga.code0`)** sessions for future reference and `README.md` reporting.

> **Security Note:** MongoDB Atlas setup screenshots containing plaintext database credentials were intentionally excluded from `docs/screenshots/` so they are never committed to a public repository.

---

## 1. Frontend Design Direction & Bug Fixes

### Design Reference (`SQL Doctor // Lab` Aesthetic)
- **Direction:** Warm paper canvas (`#f3f1eb`), `1.5px` ink borders, hard offset shadows, Bayer dithered section headers, monospace telemetry labels, and pixel-art branding.
- **Reference Captures:**
  - ![Reference UI 1](./screenshots/ref-ui-1.jpg)
  - ![Reference UI 2](./screenshots/ref-ui-2.jpg)

### UI Bugs Caught & Resolved
1. **Modal `<select>` Grid Overflow (`Declare New Incident`):**
   - Long runbook option titles expanded the right `1fr` column past `.modal-card` bounds.
   - **Fix:** Switched `.form-row` to `minmax(0, 1fr) minmax(0, 1fr)` and added `width: 100%; min-width: 0; text-overflow: ellipsis;` on form controls.
   - ![Modal Overflow Bug](./screenshots/bug-modal-overflow.png)
2. **Telemetry Bar Legend & Severity Contrast:**
   - `P1` legend text inherited dark ink instead of crimson, and `P1`/`P2` hues were too close.
   - **Fix:** Differentiated `P1` (Crimson `#dc2626`), `P2` (Amber `#f59e0b`), `P3` (Teal `#0d9488`), and `P4` (Cobalt `#2563eb`), and refactored Telemetry into a responsive vertical sidebar rail.
   - ![Telemetry Bar Bug](./screenshots/bug-telemetry-bar.png)

---

## 2. CodeZero (`frigga.code0`) Setup & Git Tree

1. **Initial State (No Git Repository):**
   - CodeZero requires an initialized Git repository with commit history to index and display the Git Tree.
   - ![CodeZero No Git](./screenshots/code0-no-git.png)
2. **Git Initialized & Pushed (`6` commits on `main`):**
   - After `git init` and pushing 6 structured commits (`context.md` and `backend/.env` excluded via `.gitignore`), CodeZero's **Git Tree** displayed the full commit graph cleanly.
   - ![CodeZero Git Tree](./screenshots/code0-git-tree.png)
3. **Graph Tab Observation:**
   - The `Modules` view in `Graph` looks for cross-repo/service-to-service edges; intra-repo code exploration is available via `Files` or `Chat`.
   - ![CodeZero Graph Empty](./screenshots/code0-graph-empty.png)

---

## 3. CodeZero (`frigga.code0`) Chat Activities

### Activity 1 — Repository Architecture & State Machine Analysis
- **Prompt:** Analyzed `backend/` and `frontend/` architecture, `Incident` & `Runbook` schemas, `ALLOWED_STATUS_TRANSITIONS`, and `statsCache` invalidation.
- **Outcome:** CodeZero (`OpenRouter - free`, `34` tool calls, `1m 5s`) accurately mapped all Mongoose indexes, state transition rules (`incident.service.js:20-25`), `resolvedAt` MTTR behavior, and all 4 write-path cache invalidations.
- **Verification:** Cross-checked line references and schema constraints directly against `incident.model.js`, `runbook.model.js`, and `incident.service.js`.
  - ![Prompt 1 - Trace](./screenshots/code0-prompt1-1.png)
  - ![Prompt 1 - Architecture](./screenshots/code0-prompt1-2.png)
  - ![Prompt 1 - Models](./screenshots/code0-prompt1-3.png)
  - ![Prompt 1 - State Machine](./screenshots/code0-prompt1-4.png)
  - ![Prompt 1 - Summary](./screenshots/code0-prompt1-5.png)

### Activity 2 — Integration Tests (`DELETE` Cache Invalidation & Reopen `resolvedAt`)
- **Prompt:** Added integration tests in `backend/tests/api.integration.test.js` for (1) `DELETE /api/incidents/:id` invalidating `statsCache` and (2) reopening a `resolved` incident back to `investigating` clearing `resolvedAt` to `null`.
- **What Needed Verification / Fix:** CodeZero initially wrote the `DELETE` test without resolving the incident first before asserting `resolved: 0`; it caught the mismatch, patched the test to resolve the incident first, and re-ran `cd backend && npm test` with all tests passing.
  - ![Prompt 2 - Edit & Fix](./screenshots/code0-prompt2-1.jpg)
  - ![Prompt 2 - Summary](./screenshots/code0-prompt2-2.jpg)

### Activity 3 — Unit Tests (`TtlCache.clear()` & Zod `.strict()` Boundaries)
- **Prompt:** Added unit tests in `backend/tests/incident.state.test.js` for `TtlCache.clear()` and boundary cases on `createIncidentSchema` (short title, invalid severity, unknown extra key rejected by `.strict()`).
- **What Needed Verification / Fix:** CodeZero initially asserted `issues[0].path` contained `'unexpectedField'`, which failed because Zod `.strict()` emits `code: 'unrecognized_keys'` with an empty `path`. It adjusted the assertion to check `unrecognized_keys` and re-ran `npm test` with all 15 tests passing.
  - ![Prompt 3 - Zod Fix](./screenshots/code0-prompt3-1.jpg)
  - ![Prompt 3 - Summary](./screenshots/code0-prompt3-2.jpg)

### Activity 4 — ESLint Flat Config & Lint Verification
- **Prompt:** Created `backend/eslint.config.js` (`@eslint/js`, `eslint-plugin-n`, Node/ES2021 globals) and added `"lint": "eslint src"` to `backend/package.json`.
- **What Needed Verification / Fix:** Initial `npm run lint` failed on `n/no-unpublished-import` (devDependencies used in `src/benchmarks/loadTest.js`) and `n/no-process-exit` (CLI entrypoints). Turned off those two rules with justification comments; `npm run lint` exited 0 and all 15 tests continued passing.
  - ![Prompt 4 - ESLint](./screenshots/code0-prompt4-1.jpg)
