# Swagata Desk — Test Report

**Test Runner**: Vitest 2.1.9 (`pnpm test`)  
**Type Check**: `npx tsc --noEmit` — **0 errors**  
**Production Build**: `pnpm build` — **Succeeded** (Vite client + `dist/index.js` server bundle)  
**Test Suite**: `server/src/tests/swagata.test.ts` — **10 passed, 0 failed**

## Summary by Suite

### 1. Unit Tests (6/6 passed)
- **SlotFinder availability engine**
  - `generates 15-minute slots within open hours and avoids overlapping bookings` — PASS
  - `returns empty slots on configured org holidays` — PASS
- **Multilingual AI Receptionist Brain**
  - `detects English, Kannada, and Hindi accurately` — PASS
  - `handles urgent handoff, hours, and multilingual booking intents` — PASS
- **RBAC & Formatters**
  - `enforces owner, manager, front_desk, practitioner, and platform admin permissions` — PASS
  - `formats INR and normalizes Indian phone numbers cleanly` — PASS

### 2. Live API Integration Tests (4/4 passed)
- `GET /api/health/ready reports database connectivity ok` — PASS (`200`, `{ status: "ready", database: "ok" }`)
- `enforces authentication, CSRF header, and platform admin guard` — PASS (`401` unauthenticated, `403` missing CSRF header, `403` non-admin on `/api/v1/admin/overview`)
- `prevents double-booking the same staff slot (409 Conflict)` — PASS (`201` on first booking, `409 SLOT_TAKEN` on conflicting second booking)
- `handles public multilingual booking chat and platform admin endpoints` — PASS (`201` Kannada booking chat response with visitor token, `200` platform admin overview returning >= 3 orgs)
