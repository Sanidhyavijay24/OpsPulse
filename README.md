# OpsPulse // Incident & Runbook Console

**OpsPulse** is a lightweight MERN-stack incident response and runbook workbench built for small engineering and DevOps teams. Instead of juggling Slack threads and scattered wiki pages during an outage, teams get a single console to declare incidents, enforce structured resolution states, maintain an audit timeline, and follow linked remediation runbooks.

![OpsPulse Demo Walkthrough](docs/screenshots/opspulse-demo.gif)

---

## 1. Features & Functionality

- **Incident Triage & Filtering:** Create, search, filter (by status, severity `P1`-`P4`, and service), paginate, and delete incidents.
- **Enforced Status State Machine:** Validates lifecycle transitions (`investigating` -> `identified` -> `monitoring` -> `resolved`, with `resolved` -> `investigating` for reopens) and automatically manages `resolvedAt` timestamps for MTTR tracking.
- **Timestamped Audit Timeline:** Every incident creation, status change, and investigation note appends an immutable snapshot to the incident's timeline.
- **Remediation Runbook Library:** Author reusable runbooks with ordered steps and service tags, then link them directly to active incidents.
- **Vertical Telemetry Rail:** Live summary of open incidents, `P1` count, resolved count, average MTTR (minutes), and per-severity distribution bars.
- **Built-In Reliability & Performance Controls:** Compound MongoDB indexes, `.lean()` read queries, field projection on list views, 15s TTL-cached stats aggregation with write invalidation, gzip compression, `helmet` headers, `express-rate-limit`, and strict `zod` (`.strict()`) validation.

---

## 2. Technologies Used

| Layer | Stack |
| --- | --- |
| **Frontend** | React 19, Vite 6, custom CSS (editorial / neo-brutalist lab UI) |
| **Backend** | Node.js `v24.15.0`, Express 4, Mongoose 8, Zod 3 |
| **Database** | MongoDB Atlas (M0), `mongodb-memory-server` (isolated tests & benchmarks) |
| **Security & Perf** | `helmet`, `cors`, `express-rate-limit`, `compression` |
| **QA & Tooling** | Vitest, Supertest, ESLint 9 (`eslint-plugin-n`), `autocannon`, CodeZero (`frigga.code0`) |

---

## 3. Application Architecture

```text
React SPA (frontend/)
   |  fetch() JSON
   v
Express API (backend/src/app.js)
   |-- helmet + cors + compression + rate limiter
   |-- Zod .strict() request validation (validators/)
   v
Service Layer (services/)
   |-- Incident state machine & MTTR calculation
   |-- 15s TTL stats cache (invalidated on writes)
   v
Mongoose Models + Compound Indexes (models/)
   v
MongoDB Atlas
```

### Repository Layout
```text
frigga_cloud_project/
├── backend/
│   ├── src/
│   │   ├── config/          # Env parsing & Mongoose connection pool (+ SRV DNS fallback)
│   │   ├── middleware/      # Rate limiter, Zod validator, error handler
│   │   ├── models/          # Incident & Runbook schemas + compound indexes
│   │   ├── routes/          # /api/health, /api/incidents, /api/runbooks
│   │   ├── services/        # State machine, TTL cache, business logic
│   │   ├── validators/      # Strict Zod schemas
│   │   ├── scripts/         # Safe Atlas seeder (supports --reset)
│   │   └── benchmarks/      # autocannon Before/After load test
│   ├── tests/               # Vitest unit & Supertest integration tests
│   └── eslint.config.js     # ESLint flat config
├── frontend/
│   └── src/
│       ├── api/             # Fetch wrapper with structured error parsing
│       ├── components/      # StatsBar, IncidentDetail, IncidentFormModal, RunbookLibrary
│       └── styles/          # Responsive layout & Bayer-dithered styling
└── docs/                    # Engineering decisions, troubleshooting log & screenshots
```

### API Endpoints
| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | API & MongoDB connection health |
| `GET` | `/api/incidents` | Paginated, filtered incident list (`status`, `severity`, `service`, `q`, `page`, `limit`) |
| `GET` | `/api/incidents/stats` | TTL-cached counts by status/severity + average MTTR |
| `POST` | `/api/incidents` | Declare incident (auto-logs initial timeline entry) |
| `GET` | `/api/incidents/:id` | Fetch single incident with populated runbook & full timeline |
| `PATCH` | `/api/incidents/:id` | Update incident or transition status |
| `POST` | `/api/incidents/:id/timeline` | Append timeline note (optionally transitions status) |
| `DELETE` | `/api/incidents/:id` | Delete incident |
| `GET` | `/api/runbooks` | List/filter runbooks |
| `POST` | `/api/runbooks` | Create runbook |
| `PATCH` | `/api/runbooks/:id` | Update runbook |
| `DELETE` | `/api/runbooks/:id` | Delete runbook |

---

## 4. Setup & Installation

### Prerequisites
- Node.js `v20+` (built and tested on `v24.15.0`)
- A MongoDB connection string (for example, a free MongoDB Atlas M0 cluster)

### Configure Environment
```bash
cp backend/.env.example backend/.env
# Open backend/.env and set MONGODB_URI to your MongoDB connection string
```

### Install Dependencies
```bash
cd backend && npm install
cd ../frontend && npm install
```

### Seed Sample Data (Optional)
```bash
cd backend
npm run seed
# Note: npm run seed skips if incidents already exist; pass --reset to wipe and re-seed:
# node src/scripts/seed.js --reset
```

---

## 5. Running the Application, Tests & Benchmarks

### Start Development Servers
```bash
# Terminal 1: Backend API (http://localhost:5000)
cd backend
npm run dev

# Terminal 2: Frontend UI (http://localhost:5173)
cd frontend
npm run dev
```

### Run Automated Tests & Linter
```bash
cd backend
npm run lint   # ESLint static analysis on backend/src/
npm test       # 15 Vitest unit + Supertest integration tests (uses mongodb-memory-server)
```

### Run Load-Test Benchmark
```bash
cd backend
npm run benchmark
```

Measured locally with `autocannon` (`50` concurrent connections, `5s` per scenario, `500` seeded incidents, `0` errors):

| Scenario | Avg Req/Sec | p50 (ms) | p95 (ms) | Errors |
| --- | ---: | ---: | ---: | ---: |
| List Incidents (Unoptimized: no index, full Mongoose docs) | 932 | 52 | 73 | 0 |
| List Incidents (Optimized: compound index + `.lean()` + `-timeline` projection) | **1,308** (+40.3%) | **38** | **50** (-31.5%) | 0 |
| Stats Aggregation (Uncached MongoDB `$facet`) | 2,937 | 15 | 27 | 0 |
| Stats Aggregation (Optimized: 15s TTL Cache + write invalidation) | **8,348** (+184%) | **5** | **10** (-63%) | 0 |

---

## 6. Screenshots

### Dashboard & Incident Receipt Inspector
![OpsPulse Dashboard and Incident Inspector](docs/screenshots/ui-dashboard-inspector.png)

### Runbook Library
![OpsPulse Runbook Library](docs/screenshots/ui-runbook-library.png)

---

## 7. AI Development Experience (`Code0` / CodeZero)

I used the **CodeZero (`frigga.code0`)** VS Code extension (`OpenRouter` provider over the indexed local repository) during development for codebase exploration, test expansion, static analysis setup, and Git history verification.

### Specific Tasks Completed with Code0

1. **Architecture & State-Machine Tracing**
   - *How Code0 helped:* Explored `backend/` and `frontend/` to map the `Incident` and `Runbook` Mongoose schemas, compound indexes, `ALLOWED_STATUS_TRANSITIONS` (`incident.service.js:20-25`), `resolvedAt` MTTR behavior, and all 4 write-path `statsCache` invalidations.
   - *What I independently verified:* Cross-checked every referenced file, index definition, and cache key against `incident.model.js`, `runbook.model.js`, and `incident.service.js`.
   - *Outcome:* Confirmed the architecture and state transitions were consistent before adding more tests.

2. **Integration Tests for Cache Invalidation & Reopening Incidents**
   - *How Code0 helped:* Added two Supertest integration tests in `backend/tests/api.integration.test.js`: verifying `DELETE /api/incidents/:id` invalidates `statsCache` (`cacheHit: false` on the next read) and reopening a `resolved` incident clears `resolvedAt` back to `null`.
   - *What I independently verified:* Caught an initial test mistake where the incident wasn't resolved before asserting `resolved: 0`, patched the test, and ran `cd backend && npm test` to confirm all integration tests passed.
   - *Outcome:* End-to-end regression coverage for cache invalidation and reopen-state MTTR cleanup.

3. **Unit Tests for `TtlCache` & Zod `.strict()` Boundaries**
   - *How Code0 helped:* Added unit tests in `backend/tests/incident.state.test.js` covering `TtlCache.clear()` and `createIncidentSchema` rejections (short title, invalid severity, unknown extra field).
   - *What I independently verified:* The initial `.strict()` assertion failed because Zod emits `code: 'unrecognized_keys'` with an empty `path` (`[]`). Verified Zod's actual issue shape and updated the assertion, then re-ran `npm test` (15/15 passing).
   - *Outcome:* Tighter unit coverage on input validation boundaries and cache clearing.

4. **ESLint Flat Config & Static Analysis (`backend/`)**
   - *How Code0 helped:* Created `backend/eslint.config.js` using `@eslint/js` and `eslint-plugin-n`, and wired `"lint": "eslint src"` in `backend/package.json`.
   - *What I independently verified:* Ran `npm run lint`. The initial pass flagged `n/no-unpublished-import` on `loadTest.js` (`devDependencies`) and `n/no-process-exit` on CLI scripts. Reviewed both, disabled those two rules with inline justification comments, and re-ran `npm run lint` (exit 0) and `npm test` (15/15 passing).
   - *Outcome:* Clean automated lint gate across `backend/src/` with zero warnings.

5. **Visual Git Tree & Repo Hygiene**
   - *How Code0 helped:* Used CodeZero's **Git Tree** tab to inspect commit history and verify `.gitignore` exclusions (`backend/.env`, `context.md`, `node_modules/`).
   - *What I independently verified:* Confirmed via `git status` that no secrets or environment files were tracked.
   - *Outcome:* Clean commit history ready for public GitHub submission.

---

## 8. Known Limitations & Engineering Docs

- **Single-Instance Stats Cache:** The in-memory TTL cache for `/api/incidents/stats` is scoped to one Node.js process; horizontal scaling across multiple replicas would require swapping the cache adapter to Redis.
- **No Authentication / RBAC:** Excluded from MVP scope to focus on core incident workflows, validation, and performance; timeline authors are supplied per entry.
- **Additional Docs:** See [docs/engineering-decisions.md](docs/engineering-decisions.md), [docs/troubleshooting-and-challenges.md](docs/troubleshooting-and-challenges.md), and [docs/code0-and-ui-log.md](docs/code0-and-ui-log.md).
