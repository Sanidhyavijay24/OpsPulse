# Engineering Decisions Log

This document records the key architectural, database, security, and performance decisions made while building **OpsPulse**.

---

## 1. Domain & Problem Choice: Incident & Runbook Tracker
- **Decision:** Build an Incident & Runbook Tracker (`OpsPulse`) rather than a generic to-do list.
- **Rationale:** Real incident management requires structured workflows (severity tiers, valid status transitions, timestamped audit timelines, and linked remediation runbooks), which demonstrates data modeling, state validation, and aggregation queries far better than flat CRUD.

## 2. Backend Architecture (Layered Express + Mongoose)
- **Decision:** Separate `routes/` (HTTP routing + validation), `services/` (business logic, state machine, caching), `models/` (Mongoose schemas + indexes), and `middleware/` (security, rate limiting, error handling).
- **Rationale:** Keeps Express route handlers thin, makes business logic (like status transitions and MTTR calculation) independently unit-testable, and prevents Mongoose logic from leaking into HTTP layers.

## 3. Strict Input Validation with Zod (`.strict()`)
- **Decision:** Validate all `req.body` and `req.query` payloads using Zod schemas with `.strict()` (rejecting unknown keys) and explicit string/array length limits.
- **Rationale:** Prevents mass-assignment/parameter-pollution bugs, enforces clean API contracts (`400 Bad Request` with structured field errors), and sanitizes inputs before they reach MongoDB.

## 4. Incident Status State Machine
- **Decision:** Enforce valid status transitions in the service layer:
  - `investigating` → `identified` | `monitoring` | `resolved`
  - `identified` → `monitoring` | `resolved` | `investigating`
  - `monitoring` → `resolved` | `investigating`
  - `resolved` → `investigating` (re-open only)
- **Rationale:** Prevents invalid state jumps (e.g., arbitrary strings) and ensures `resolvedAt` is automatically set on resolution and cleared if an incident is re-opened, keeping MTTR calculations accurate.

## 5. Scalability & Performance Optimizations
- **Compound Indexes:** Added `{ status: 1, severity: 1, createdAt: -1 }` and `{ service: 1, createdAt: -1 }` on `incidents` so filtered + sorted list queries avoid full collection scans (`COLLSCAN`).
- **`.lean()` on Read Queries:** List and stats queries use `.lean()` to return plain JS objects instead of heavy Mongoose Document instances, reducing memory and CPU overhead under load.
- **Pagination:** `GET /api/incidents` enforces `limit` (default `20`, max `100`) and `page` so response payloads stay bounded.
- **In-Memory TTL Cache for Stats:** `GET /api/incidents/stats` runs a MongoDB aggregation pipeline for status counts, severity counts, and average MTTR. Results are cached in memory for 15 seconds and explicitly invalidated on any incident create/update/delete.
  - *Trade-off:* In-memory caching works well for a single Node instance (including free-tier PaaS) with zero external Redis cost, though multi-replica deployments would replace the cache adapter with Redis.
- **HTTP Compression & Connection Pooling:** Enabled `compression` middleware for JSON responses and configured Mongoose `maxPoolSize` via environment config.

## 6. Security & OWASP Controls
- **Headers & CORS:** `helmet()` for security headers (`X-Content-Type-Options`, `X-Frame-Options`, etc.) and explicit origin-based CORS configuration (`CORS_ORIGIN`).
- **Rate Limiting:** `express-rate-limit` on `/api/*` returning standard `429 Too Many Requests` with `RateLimit-*` headers.
- **Secret Hygiene:** All configuration (`PORT`, `MONGODB_URI`, `CORS_ORIGIN`, `RATE_LIMIT_MAX`) lives in `.env` (gitignored), with `.env.example` committed.

## 7. Testing Strategy (`mongodb-memory-server` + Supertest)
- **Decision:** Use `mongodb-memory-server` with Supertest for integration tests alongside unit tests.
- **Rationale:** Allows full end-to-end API + Mongoose + index + validation testing in CI or any developer machine without requiring a local `mongod` installation or polluting a shared Atlas cluster.

## 8. Measured Load-Test Results (`autocannon`, 50 connections, 5s, 500 seeded incidents)
| Scenario | Avg Req/Sec | p50 (ms) | p95 (ms) | Errors |
| --- | ---: | ---: | ---: | ---: |
| List Incidents (Unoptimized: no index, full docs) | 932 | 52 | 73 | 0 |
| List Incidents (Optimized: compound index + `.lean()` + projection) | 1,308 | 38 | 50 | 0 |
| Stats Aggregation (Uncached MongoDB `$facet`) | 2,937 | 15 | 27 | 0 |
| Stats Aggregation (Optimized: 15s TTL Cache) | 8,348 | 5 | 10 | 0 |

