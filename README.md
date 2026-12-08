# swagatadesk

**MDN-DEMO-SW-31** · demo project by [MyDesignNexus](https://github.com/aiwithrakshi-dev)

| | |
|---|---|
| Demo number | MDN-DEMO-SW-31 |
| Live demo | https://swagatadesk-5jk9eghx.manus.space/ |
| Prompt | https://drive.google.com/file/d/1yJbWmZQdfppa-qBP2sDhRlBJC99J0KgY/view?usp=sharing |
| Source archive | https://drive.google.com/file/d/1cUXD3sLfGq_iqNKEisBZfpBMAaNY0hzW/view?usp=sharing |
| Platform | manus.im |
| Developer | Rakshith |
| Licence | [MIT](LICENSE) |

---

# Swagata Desk

**Swagata Desk** is a production-ready, multi-tenant AI front desk SaaS for **clinics, salons, and gyms** operating in **English, Kannada (ಕನ್ನಡ), and Hindi (हिन्दी)**.

It combines a unified messaging inbox, a real-time multi-staff appointment calendar with deterministic slot finding, a multilingual AI receptionist, missed-call follow-up recovery, automated reminders with quiet-hours protection, workspace analytics, and a platform admin console — all running out of the box with zero external API keys required.

## Demo Workspaces & Accounts

All seeded demo accounts use the password **`Demo@12345`** (and are available as one-click demo login chips on `/login`):

| Role | Email (Login ID) | Password | Workspace |
| --- | --- | --- | --- |
| **Platform Admin** | `admin@swagata.demo` | `Demo@12345` | Platform Admin (`/admin`) |
| **Clinic Owner (multi-org)** | `owner@kaveri.demo` | `Demo@12345` | Kaveri Dental Studio (`owner`), Mallige Hair and Skin Lounge (`manager`) |
| **Clinic Manager** | `manager@kaveri.demo` | `Demo@12345` | Kaveri Dental Studio (`manager`) |
| **Clinic Front Desk** | `desk@kaveri.demo` | `Demo@12345` | Kaveri Dental Studio (`front_desk`) |
| **Clinic Doctor** | `ananya@kaveri.demo` | `Demo@12345` | Kaveri Dental Studio (`practitioner`) |
| **Salon Owner** | `owner@mallige.demo` | `Demo@12345` | Mallige Hair and Skin Lounge (`owner`) |
| **Salon Front Desk** | `desk@mallige.demo` | `Demo@12345` | Mallige Hair and Skin Lounge (`front_desk`) |
| **Gym Owner** | `owner@ironline.demo` | `Demo@12345` | Ironline Fitness Hub (`owner`) |

Public booking chat URLs: `/chat/kaveri-dental`, `/chat/mallige-lounge`, and `/chat/ironline-fitness`.

## Architecture

The frontend is built with React 19, TypeScript, Vite 7, Tailwind CSS v4, shadcn/ui Radix primitives, React Router DOM v7 (lazy-loaded feature chunks), TanStack Query, Recharts, Lucide icons, and Sonner toasts. The backend runs Express + TypeScript REST routes under `/api/v1` backed by Drizzle ORM on Manus-provisioned managed MySQL (28 multi-tenant tables), `bcryptjs` password hashing, HttpOnly `sd_session` cookies, CSRF header guard (`X-Requested-With: SwagataDesk`), `helmet`, `compression`, `express-rate-limit`, and a `node-cron` 1-minute reminder dispatcher. Channel delivery (`SimulatedWhatsApp`, `SimulatedSms`, `SimulatedEmail`, `WebChat`) lives behind clean interfaces in `server/src/channels/adapter.ts`.

## Commands

```bash
pnpm dev        # Start Express API + Vite dev server on port 3000
pnpm check      # TypeScript type-check across client, server, and shared
pnpm build      # Build production Vite client + esbuild server bundle
pnpm test       # Run Vitest unit + live API integration test suite
```

## Documentation

- [Design System](DESIGN.md)
- [Architecture & Build Plan](docs/PLAN.md)
- [Engineering Decisions](docs/DECISIONS.md)
- [Test Report](docs/TEST_REPORT.md)
- [Audit Report](docs/AUDIT_REPORT.md)
- [Final Acceptance Checklist](docs/ACCEPTANCE.md)
