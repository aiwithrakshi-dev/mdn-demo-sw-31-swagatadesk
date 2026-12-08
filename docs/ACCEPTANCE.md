# Swagata Desk — Final Acceptance Checklist

- [x] **Multi-tenant managed MySQL database**: All 28 tables migrated via Drizzle ORM on Manus-provisioned managed MySQL; zero external DB services or manual credential prompts.
- [x] **Deterministic, relative-to-today seed**: 3 demo organisations (Kaveri Dental Studio, Mallige Hair and Skin Lounge, Ironline Fitness Hub), 8 demo accounts (`Demo@12345`), 510 customers, 1,926 non-overlapping appointments, 750 conversations, 930 calls, FAQs, reminder rules, notifications, audit logs, and job runs.
- [x] **Authentication & RBAC**: Email + password (`bcryptjs`), HttpOnly `sd_session` cookie, CSRF header check, workspace switcher, Owner / Manager / Front desk / Practitioner / Platform Admin permissions, forgot/reset password, and team invitations.
- [x] **Multilingual AI Receptionist**: Automatic detection and response in English, Kannada (`ಕನ್ನಡ`), and Hindi (`हिन्दी`), 13 intents, urgent human handoff, transactional booking/reschedule/cancel, and live Test Console with Brain Inspector.
- [x] **Real Calendar & Double-Booking Prevention**: Pure 15-minute `SlotFinder` respecting org hours, holidays, staff hours, durations, and buffers; Week view (with drag-to-reschedule), Day view, List view, Event Drawer, and `409 Conflict` overlap guard.
- [x] **Unified 3-Pane Inbox**: Filter by status (`Needs human`, `Open`, `Resolved`) and channel, Take over / Hand back to AI, Draft with AI, private internal notes, and live customer context pane.
- [x] **Calls & Missed-Call Recovery**: Call logs, transcripts, outcomes, and Simulate Incoming Call workflow with automated missed-call follow-up.
- [x] **Reminders & Quiet Hours**: Configurable rules, 1-minute `node-cron` dispatcher, quiet-hours protection (21:30–08:00), opt-in consent enforcement, and manual Run Check Now trigger.
- [x] **Analytics & Activity**: Recharts visualizations with accessible "Show as table" toggle, KPI tiles, busiest hours chart, top services, and exportable audit log.
- [x] **No Payments / No API Keys Required**: Plans on landing page are "Free during early access" linking to `/signup`; WhatsApp, SMS, email, and calls run cleanly via simulated channel adapters.
- [x] **Design & Craft**: Warm ivory/forest light & dark themes, Manrope + Noto Sans Kannada + Noto Sans Devanagari fonts, sentence case, tabular numbers, zero emoji icons, zero fake testimonials/logos.
- [x] **Quality Gates**: `npx tsc --noEmit` (0 errors), `pnpm build` (clean), `pnpm test` (10/10 passing).
