# Swagata Desk Implementation Plan (`docs/PLAN.md`)

## Phase 1: Skills & Plan
- [x] Clone `claude-design-skills` into `/home/ubuntu/skills/claude-design-skills` and review foundation skills
- [x] Write `DESIGN.md`, `docs/PLAN.md`, `docs/DECISIONS.md`, `docs/SKILLS_USED.md`
- [x] Install required packages (`bcryptjs`, `node-cron`, `helmet`, `compression`, `express-rate-limit`, `pino`, `react-router-dom`, `@faker-js/faker`, `supertest`)

## Phase 2: Foundations
- [ ] Configure Google Fonts (Manrope, Noto Sans Kannada, Noto Sans Devanagari) and metadata in `client/index.html`
- [ ] Implement light/dark CSS tokens and Tailwind v4 theme in `client/src/index.css`
- [ ] Build shared constants (`APP_NAME`, terminology map, Indian currency/date formatters, Zod schemas) in `shared/`
- [ ] Build core UI primitives (`StatusPill`, `ChannelBadge`, `PageHeader`, `EmptyState`, `ErrorState`, `KpiTile`, `FilterBar`, `CommandMenu`)
- [ ] Build responsive AppShell (collapsible desktop sidebar, mobile bottom nav + More sheet, top bar with org switcher, search, notifications bell, user menu, demo banner)
- [ ] Configure React Router with lazy-loaded routes and `public/manus-routes.json`

## Phase 3: Data Model, Migrations & Seed
- [ ] Define full multi-tenant Drizzle MySQL schema in `drizzle/schema.ts` (all 26 tables, indexes, foreign keys, soft deletes)
- [ ] Run clean Drizzle migration against Manus managed MySQL database
- [ ] Build deterministic, idempotent, relative-to-today seed script (`server/src/db/seed.ts`) for all 3 demo orgs (Kaveri Dental, Mallige Lounge, Ironline Fitness), 8 demo accounts, 160-220 customers/org, 90d+30d non-overlapping appointments, conversations, calls, reminders, FAQs, notifications, audit logs, job runs
- [ ] Expose per-org `resetOrgDemoData(orgId)` for Settings -> Data
- [ ] Run seed on startup automatically if database is empty

## Phase 4: Auth, Sessions, Roles & Tenancy
- [ ] Implement bcrypt password hashing, strength + common password validation, lockout (5 failed -> 15 min)
- [ ] Implement `sd_session` HttpOnly cookie with SHA-256 hash storage, 14-day sliding expiry, Preview-safe cookie attributes (`SameSite=None; Secure` on HTTPS)
- [ ] Implement `requireAuth`, `requireOrg`, `requireRole`, `requirePlatformAdmin`, CSRF `X-Requested-With` check, rate limiters, helmet CSP (iframe-safe for Preview)
- [ ] Implement `/api/v1/auth/*` (signup with type-specific defaults, login, logout, me, forgot-password, reset-password, switch-org, sessions list/revoke, accept invitation)
- [ ] Build Login, Sign-up, Forgot Password, Reset Password, and Accept Invite pages with demo chips

## Phase 5: Core Screens & APIs
- [ ] Onboarding 5-step wizard (`/app/onboarding`)
- [ ] Dashboard (`/app`) with KPIs, today's timeline with one-click status updates, Needs attention, 30-day AI vs staff chart, recent AI activity
- [ ] Appointments (`/app/appointments`) with Week view (15-min rows, drag-to-reschedule with conflict detection), Day view (column per staff), mobile List view, detail drawer with event timeline, and shared Booking Dialog
- [ ] Customers (`/app/customers`, `/app/customers/:id`) with search, sort, bulk tagging, masked phone for front desk, UTF-8 CSV export, and full timeline
- [ ] Services (`/app/services`) with drag/button reorder, online-booking toggle, edit sheet, guarded delete
- [ ] Team (`/app/team`) with members, role management, invitations (demo link display), staff CRUD, weekly hours, time off, service mapping
- [ ] Settings (`/app/settings/*`: business, hours & holidays, notifications, account & sessions, data & reset/export/delete)

## Phase 6: AI Receptionist, Public Chat, Inbox & Simulated Calls
- [ ] Implement pure unit-tested `SlotFinder` (15-min grid, business hours, breaks, holidays, staff hours, time off, buffers, overlaps, lead time, max days, timezone)
- [ ] Implement `RuleBrain` (en/kn/hi language detection, entity extraction for dates/times/services/staff/phone/name, 13 intents including clinic emergency & handoff, booking state machine, i18n templates) + optional `LlmBrain` wrapper with 4s timeout & Zod fallback
- [ ] Implement `ActionExecutor` (transactional customer upsert, appointment creation/reschedule/cancel, event/audit/notification/reminder creation)
- [ ] Implement `ChannelAdapter` (`SimulatedWhatsApp`, `SimulatedSms`, `SimulatedEmail`, `WebChat`) writing to `outbox_messages` + `server/src/channels/README.md`
- [ ] Implement Public Chat (`/chat/:orgSlug`) with visitor token, language switcher, simulated channel toggle, typing indicator, quick replies
- [ ] Implement Receptionist Console (`/app/receptionist`) with settings, FAQ manager, and live test console with debug panel
- [ ] Implement Unified Inbox (`/app/inbox`, `/app/inbox/:id`) 3-pane layout, filters, reply, suggest reply, internal notes, Take over from AI, 4s polling
- [ ] Implement Calls Log (`/app/calls`, `/app/calls/:id`) + `POST /api/v1/calls/simulate` for all 7 scenarios

## Phase 7: Reminders, Notifications, Analytics & Activity
- [ ] Implement reminder scheduling/recalculation helper and `node-cron` 1-minute scheduler with atomic claim, consent check, quiet hours (21:30-08:00), outbox delivery, `job_runs` logging
- [ ] Build Reminders page (`/app/reminders`) with rule toggles, 3-language live preview editor, delivery log, and Send now
- [ ] Build Analytics page (`/app/analytics`) with 7/30/90d + custom range, period comparison, KPIs, Recharts charts + accessible "Show as table" toggle, weekday-by-hour heatmap
- [ ] Build Activity Log (`/app/activity`) with filters and before/after diff viewer
- [ ] Build Notifications bell popover & read/read-all endpoints

## Phase 8: Platform Admin & Landing Page
- [ ] Build Platform Admin console (`/admin`, `/admin/organizations`, `/admin/organizations/:id`, `/admin/users` with unlock, `/admin/system` with health, job runs, outbox)
- [ ] Build Landing Page (`/`) following `ux-landing-page` and `product-proof-saas` (hero with real interactive chat + calendar preview, 3 steps, Clinic/Salon/Gym tabs, 3 languages, early-access plans, FAQ, footer, `/privacy`, `/terms`, `/404`, SEO tags, `robots.txt`, `sitemap.xml`)

## Phase 9: Tests & Hardening
- [ ] Unit tests (Vitest): SlotFinder, date/time parsing (en/kn/hi), intents, templates, RBAC helpers
- [ ] Integration tests (Supertest): auth, lockout, tenant isolation (cross-org 404), booking conflicts, public chat booking, reminders
- [ ] Write `docs/TEST_REPORT.md`

## Phase 10: Audit & Polish
- [ ] Run accessibility, responsiveness, microcopy, heuristics, and anti-slop review across all routes
- [ ] Fix any Critical, High, or Medium findings and document in `docs/AUDIT_REPORT.md`

## Phase 11: Final Acceptance & Deliverables
- [ ] Verify every item in Section 17 and write `docs/ACCEPTANCE.md`
- [ ] Write comprehensive `README.md`
- [ ] Push checkpoint to `origin/main` and deliver final summary
