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
During development, **Code0 VS Code Extension (`frigga.code0`)** is required by the assessment.

*(Open this project in VS Code with `frigga.code0` installed, run 3–5 real tasks—such as generating/reviewing a test, refactoring a component, or explaining the state machine—and fill in your verified outcomes below before submitting:)*
1. **Activity 1 — [Task Name]:** How Code0 helped → What you independently verified → Final outcome.
2. **Activity 2 — [Task Name]:** How Code0 helped → What you independently verified → Final outcome.
3. **Activity 3 — [Task Name]:** How Code0 helped → What you independently verified → Final outcome.

---

## Known Limitations
- **Single-Instance Stats Cache:** The in-memory TTL cache for `/api/incidents/stats` is scoped to a single Node.js process; horizontal scaling across multiple instances would require Redis.
- **No Authentication / RBAC:** Excluded from MVP scope to focus on core incident workflows, validation, and performance; timeline authors are supplied per entry.
