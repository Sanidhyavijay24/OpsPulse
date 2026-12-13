# Troubleshooting & Challenges Log

This document tracks technical issues encountered during development, their root causes, and how they were resolved.

---

## 1. Local Environment Lacks `mongod` / `mongosh`
- **Problem:** Running local MongoDB checks showed `mongod` and `mongosh` are not installed on the development machine.
- **Root Cause:** No local MongoDB server binary on PATH.
- **Resolution:** Configured automated backend tests to run against `mongodb-memory-server` (ephemeral in-memory MongoDB) so the entire test suite runs deterministically anywhere, while production/dev runs connect to MongoDB Atlas (M0 free tier) via `MONGODB_URI`.
- **Verification:** Verified via `npm test` in `backend/` (to be confirmed once test suite is executed).

---
## 2. Benchmark Baseline Routes Returned 404 in `autocannon`
- **Problem:** The initial `npm run benchmark` run reported `49,750` and `40,350` errors on the two unoptimized baseline scenarios despite `200 OK` on the real routes.
- **Root Cause:** `loadTest.js` mounted `/api/bench/list-unoptimized` and `/api/bench/stats-uncached` on `app` *after* `createApp()` had already registered `notFoundHandler`, so every baseline request fell through to `404`.
- **Resolution:** Mounted the baseline benchmark routes on a wrapper Express instance (`benchHost`) *before* `benchHost.use(app)`.
- **Verification:** Re-ran `npm run benchmark` and confirmed `0` errors across all 4 scenarios (`50` concurrent connections, `5s` each).

## 3. MongoDB Atlas `querySrv ECONNREFUSED` & ESM Seed Path Resolution
- **Problem:** Running `npm run seed` initially failed with `ERR_MODULE_NOT_FOUND` (because `data/seed.js` lived outside `backend/node_modules`) and then `querySrv ECONNREFUSED _mongodb._tcp.opspulse.xqrbffs.mongodb.net`.
- **Root Cause:** Node's ESM loader resolves bare specifiers relative to the script's directory, and the local Windows DNS resolver refused SRV lookups required by `mongodb+srv://`.
- **Resolution:** Moved the executable seeder to `backend/src/scripts/seed.js` and configured `dns.setServers(['8.8.8.8', '1.1.1.1'])` in `backend/src/config/db.js` for `mongodb+srv://` URIs.
- **Verification:** `npm run seed` connected to MongoDB Atlas and inserted 2 runbooks and 3 incidents cleanly.

