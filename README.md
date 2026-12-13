# OpsPulse — Incident & Runbook Tracker

A full-stack **MERN** (MongoDB, Express.js, React.js, Node.js) application for engineering and DevOps teams to track production incidents, enforce resolution workflows, maintain timestamped incident timelines, link remediation runbooks, and monitor reliability metrics (open incidents, severity breakdown, MTTR).

---

## Features & Functionality
- **Incident Lifecycle Management:** Create, filter, search, paginate, and delete incidents across `P1`–`P4` severities.
- **Enforced Status State Machine:** Validated transitions (`investigating` → `identified` → `monitoring` → `resolved`, with `resolved` → `investigating` reopen-only) and automatic `resolvedAt` tracking for MTTR.
- **Timestamped Audit Timeline:** Append investigation notes and status changes to each incident's timeline.
- **Runbook Library:** Create reusable remediation runbooks with ordered steps and tags, and link them directly to incidents.
- **Reliability Metrics Dashboard:** Real-time summary of open incidents, `P1`/`P2` counts, resolved count, and average MTTR (minutes).
- **Performance & Security:** Compound MongoDB indexes, `.lean()` read queries, field projection (`-timeline` on list views), 15s TTL-cached stats aggregation with write invalidation, gzip compression, `helmet` security headers, `express-rate-limit`, and strict `zod` (`.strict()`) validation.

---

## Technologies Used
- **Frontend:** React 19, Vite 6
- **Backend:** Node.js (`v24.15.0`), Express 4, Mongoose 8, Zod 3
- **Database:** MongoDB (MongoDB Atlas M0 for cloud deployment; `mongodb-memory-server` for isolated tests & benchmarks)
- **Security & Performance:** `helmet`, `cors`, `express-rate-limit`, `compression`
- **Testing & Benchmarking:** Vitest, Supertest, `autocannon`

---

## Application Architecture
```text
frigga_cloud_project/
├── backend/
│   ├── src/
│   │   ├── config/          # Env validation & Mongoose connection pool
│   │   ├── middleware/      # Rate limiter, Zod validator, error handler
│   │   ├── models/          # Incident & Runbook schemas + compound indexes
│   │   ├── routes/          # /api/health, /api/incidents, /api/runbooks
│   │   ├── services/        # State machine, TTL cache, business logic
│   │   ├── utils/           # Structured redacted logger, AppError, asyncHandler
│   │   ├── validators/      # Strict Zod schemas
│   │   └── benchmarks/      # autocannon Before/After load test
│   └── tests/               # Unit & Supertest integration tests
├── frontend/
│   └── src/
│       ├── api/             # Fetch client with structured error handling
│       ├── components/      # StatsBar, IncidentFormModal, IncidentDetail, RunbookLibrary
│       └── styles/          # Dark-mode DevOps dashboard CSS
├── data/
│   └── seed.js              # Sample runbooks & incidents seeder
├── docs/
│   ├── engineering-decisions.md
│   └── troubleshooting-and-challenges.md
├── context.md               # Single Source of Truth
└── README.md
```

### API Endpoints
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | API & MongoDB health check |
| `GET` | `/api/incidents` | Paginated, filtered incident list (`status`, `severity`, `service`, `q`, `page`, `limit`) |
| `GET` | `/api/incidents/stats` | Cached incident counts & average MTTR |
| `POST` | `/api/incidents` | Create incident (auto-creates initial timeline entry) |
| `GET` | `/api/incidents/:id` | Get incident with populated runbook & full timeline |
| `PATCH` | `/api/incidents/:id` | Update incident fields / transition status |
| `POST` | `/api/incidents/:id/timeline` | Append timeline entry (optionally transition status) |
| `DELETE` | `/api/incidents/:id` | Delete incident |
| `GET` | `/api/runbooks` | List/filter runbooks |
| `POST` | `/api/runbooks` | Create runbook |
| `PATCH` | `/api/runbooks/:id` | Update runbook |
| `DELETE` | `/api/runbooks/:id` | Delete runbook |

---

## Setup & Installation

### Prerequisites
- Node.js `v20+` (developed on `v24.15.0`)
- A MongoDB connection string (e.g., MongoDB Atlas M0 free tier)

### 1. Configure Environment
```bash
cp backend/.env.example backend/.env
# Edit backend/.env and set MONGODB_URI
```

### 2. Install Dependencies
```bash
cd backend && npm install
cd ../frontend && npm install
```

### 3. Seed Sample Data (Optional)
```bash
cd backend
npm run seed
```

### 4. Run the Application
```bash
# Terminal 1 — Backend API (http://localhost:5000)
cd backend
npm run dev

# Terminal 2 — Frontend UI (http://localhost:5173)
cd frontend
npm run dev
```

### 5. Run Tests & Load Benchmarks
```bash
# Unit & Integration Tests (runs against mongodb-memory-server, no external DB needed)
cd backend
npm test

# Reproducible Before/After Load Benchmark
cd backend
npm run benchmark
```

---

## Scalability & Load-Test Benchmarks
Measured locally using `autocannon` (`50` concurrent connections, `5s` per scenario, `500` seeded incidents):

| Scenario | Avg Req/Sec | p50 (ms) | p95 (ms) | Errors |
| --- | ---: | ---: | ---: | ---: |
| List Incidents (Unoptimized: no index, full Mongoose docs) | 932 | 52 | 73 | 0 |
| List Incidents (Optimized: compound index + `.lean()` + `-timeline` projection) | **1,308** (+40.3%) | **38** | **50** (-31.5%) | 0 |
| Stats Aggregation (Uncached MongoDB `$facet`) | 2,937 | 15 | 27 | 0 |
| Stats Aggregation (Optimized: 15s TTL Cache + write invalidation) | **8,348** (+184%) | **5** | **10** (-63%) | 0 |

See [docs/engineering-decisions.md](docs/engineering-decisions.md) for trade-offs and [docs/troubleshooting-and-challenges.md](docs/troubleshooting-and-challenges.md) for issues resolved during development.

---

## Screenshots / Demo
*(Add screenshots or a short GIF/video demo of the Dashboard, Incident Detail + Timeline, and Runbook Library after starting the app with your MongoDB Atlas URI.)*

---

## AI Development Experience (`Code0`)
During development, the **Code0 (CodeZero) VS Code Extension (`frigga.code0`)** was used across 5 concrete engineering activities (with `CodeZero` driving `OpenRouter` over the indexed local repository):

1. **Application Understanding & State-Machine Tracing:**
   - *How Code0 helped:* Traced the full MERN request flow, Mongoose schemas/indexes (`Incident`, `Runbook`), `ALLOWED_STATUS_TRANSITIONS` (`incident.service.js:20-25`), `resolvedAt` MTTR logic, and all 4 write-path `statsCache` invalidations.
   - *Independent verification:* Cross-checked every referenced line, index definition, and cache key against `incident.model.js`, `runbook.model.js`, and `incident.service.js`.
   - *Outcome:* Confirmed accurate architectural understanding before adding tests and linting.

2. **Integration Test Expansion (`DELETE` Cache Invalidation & Reopen `resolvedAt`):**
   - *How Code0 helped:* Generated integration tests in `backend/tests/api.integration.test.js` verifying that `DELETE /api/incidents/:id` invalidates `statsCache` (`cacheHit: false` on next read) and reopening a `resolved` incident clears `resolvedAt` to `null`.
   - *Independent verification:* Caught an initial test mistake where the incident wasn't resolved before asserting `resolved: 0`, patched the test, and ran `cd backend && npm test` to verify all integration tests passed.
   - *Outcome:* Full end-to-end coverage of cache invalidation and reopen-state MTTR cleanup.

3. **Unit Test Boundary Cases (`TtlCache` & Zod `.strict()`):**
   - *How Code0 helped:* Added unit tests in `backend/tests/incident.state.test.js` for `TtlCache.clear()` and `createIncidentSchema` boundary rejections (short title, invalid severity, extra unknown key).
   - *Independent verification:* The initial `.strict()` assertion failed because Zod emits `code: 'unrecognized_keys'` with an empty `path` (`[]`); verified Zod's error shape and updated the assertion, then re-ran `npm test` (15/15 passing).
   - *Outcome:* Stricter unit test coverage on input validation and cache lifecycle.

4. **ESLint Flat Config & Static Analysis (`backend/`):**
   - *How Code0 helped:* Created `backend/eslint.config.js` using `@eslint/js` and `eslint-plugin-n`, and added `"lint": "eslint src"` to `backend/package.json`.
   - *Independent verification:* Ran `npm run lint`; initial run flagged `n/no-unpublished-import` on `loadTest.js` (`devDependencies`) and `n/no-process-exit` on CLI entrypoints. Reviewed both rules, disabled them with inline justification comments, and re-ran `npm run lint` (exit 0) + `npm test` (15/15 passing).
   - *Outcome:* Clean automated lint gate across `backend/src/` with zero warnings or runtime regressions.

5. **Visual Git Tree & Diff Verification:**
   - *How Code0 helped:* Used CodeZero's built-in **Git Tree** tab to inspect commit history across the 6 structured commits and verify ignored files (`backend/.env`, `context.md`).
   - *Independent verification:* Confirmed via `git status` and `.gitignore` that no secrets or environment files were staged.
   - *Outcome:* Clean repository history ready for public GitHub submission.

See [docs/code0-and-ui-log.md](docs/code0-and-ui-log.md) for archived screenshots and detailed session notes.

---

## Known Limitations
- **Single-Instance Stats Cache:** The in-memory TTL cache for `/api/incidents/stats` is scoped to a single Node.js process; horizontal scaling across multiple instances would require Redis.
- **No Authentication / RBAC:** Excluded from MVP scope to focus on core incident workflows, validation, and performance; timeline authors are supplied per entry.
