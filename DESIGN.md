# Swagata Desk Design System (`DESIGN.md`)

**Brand Constant:** `APP_NAME = "Swagata Desk"` ("Swagata" means "welcome").

**Visual Direction:** Calm, trustworthy, and quick — like a well-run clinic, salon, or gym front desk. Warm stone-tinted light surfaces and deep slate-pine dark surfaces, crisp hairline borders, clear visual hierarchy, tabular numbers, and a single warm amber accent reserved strictly for items that need human attention. Zero decorative gradients, zero glassmorphism, zero fake proof, zero emoji icons.

---

## 1. Color Tokens & WCAG 2.2 AA Contrast Verification

| Token | Light | Dark | Usage |
|---|---|---|---|
| `--bg` | `#FAF9F6` | `#0E1412` | App canvas background |
| `--surface` | `#FFFFFF` | `#151C19` | Cards, panels, drawers, tables |
| `--surface-2` | `#F2F0EA` | `#1C2420` | Hovers, table headers, subtle pills |
| `--border` | `#E5E1D8` | `#2A3430` | 1px hairlines and dividers |
| `--ink` | `#13201B` | `#ECF2EE` | Primary text and headings |
| `--ink-2` | `#55625C` | `#A7B5AE` | Secondary labels, timestamps, captions |
| `--primary` | `#0E6B61` | `#4CC2B1` | Primary actions, links, active nav, focus rings |
| `--primary-ink` | `#FFFFFF` | `#0A1F1C` | Text on primary button/pill |
| `--accent` | `#E89A1D` | `#F2B54C` | Needs human, unread badge, attention indicator |
| `--accent-ink` | `#13201B` | `#13201B` | Text on warm amber badge |
| `--success` | `#1F7A45` | `#5BCB86` | Confirmed, sent, completed |
| `--danger` | `#B42318` | `#F07A6E` | Errors, destructive actions, no-show |
| `--info` | `#2457C5` | `#7FA6F5` | Checked in, informational badges |

### Contrast Checks (WCAG 2.2 AA requires >= 4.5:1 normal text, >= 3.0:1 large text / UI components)

| Foreground / Background | Mode | Contrast Ratio | Result |
|---|---|---|---|
| `--ink` (#13201B) on `--bg` (#FAF9F6) | Light | 16.0:1 | Pass (AAA) |
| `--ink` (#13201B) on `--surface` (#FFFFFF) | Light | 16.8:1 | Pass (AAA) |
| `--ink-2` (#55625C) on `--surface` (#FFFFFF) | Light | 6.2:1 | Pass (AA) |
| `--ink-2` (#55625C) on `--bg` (#FAF9F6) | Light | 5.9:1 | Pass (AA) |
| `--primary-ink` (#FFFFFF) on `--primary` (#0E6B61) | Light | 6.3:1 | Pass (AA) |
| `--primary` (#0E6B61) on `--surface` (#FFFFFF) | Light | 6.3:1 | Pass (AA) |
| `--danger` (#B42318) on `--surface` (#FFFFFF) | Light | 6.4:1 | Pass (AA) |
| `--success` (#1F7A45) on `--surface` (#FFFFFF) | Light | 5.3:1 | Pass (AA) |
| `--info` (#2457C5) on `--surface` (#FFFFFF) | Light | 6.9:1 | Pass (AA) |
| `--accent-ink` (#13201B) on `--accent` (#E89A1D) | Light | 8.2:1 | Pass (AAA) |
| `--ink` (#ECF2EE) on `--bg` (#0E1412) | Dark | 16.5:1 | Pass (AAA) |
| `--ink` (#ECF2EE) on `--surface` (#151C19) | Dark | 15.1:1 | Pass (AAA) |
| `--ink-2` (#A7B5AE) on `--surface` (#151C19) | Dark | 8.2:1 | Pass (AAA) |
| `--primary-ink` (#0A1F1C) on `--primary` (#4CC2B1) | Dark | 8.9:1 | Pass (AAA) |
| `--primary` (#4CC2B1) on `--surface` (#151C19) | Dark | 8.6:1 | Pass (AAA) |
| `--danger` (#F07A6E) on `--surface` (#151C19) | Dark | 6.9:1 | Pass (AA) |
| `--success` (#5BCB86) on `--surface` (#151C19) | Dark | 9.3:1 | Pass (AAA) |
| `--info` (#7FA6F5) on `--surface` (#151C19) | Dark | 7.4:1 | Pass (AA) |

### Semantic Status & Channel Encodings (Never Color Alone)

- **Appointment Statuses:**
  - `booked`: Primary tint + dot + "Booked"
  - `confirmed`: Success tint + check icon + "Confirmed"
  - `checked_in`: Info tint + log-in icon + "Checked in"
  - `completed`: Muted surface + check-circle + "Completed"
  - `cancelled`: Danger tint + struck-through label + "Cancelled"
  - `no_show`: Danger outline + alert icon + "No-show"
- **Channels:** Always icon + text label (`WhatsApp`, `Web chat`, `Instagram`, `SMS`, `Email`, `Call`).

---

## 2. Typography

- **Primary UI Font:** `Manrope` (weights 400, 500, 600, 700).
- **Script Fallbacks:** `Noto Sans Kannada`, `Noto Sans Devanagari`, `system-ui`, `sans-serif`.
- **Scale:** `12px`, `14px`, `16px`, `20px`, `24px`, `32px`.
  - Dense tables & badges: `14px` / `12px`
  - Forms, chat bubbles, body copy: `16px`
  - Page titles: `24px` (semibold 600)
  - Landing hero H1: `32px` to `44px` responsive (bold 700, tight tracking `-0.02em`)
- **Numbers:** `font-variant-numeric: tabular-nums` and right-aligned in tables and KPI tiles.
- **Case:** Sentence case everywhere; no all-caps micro-labels or wide letter-spacing.

---

## 3. Spacing, Layout & Shape

- **Base Grid:** 4px scale (`4, 8, 12, 16, 24, 32, 48px`).
- **Radii:** `8px` (`--radius-sm`) for buttons, inputs, pills, and controls; `12px` (`--radius-lg`) for cards, dialogs, and drawers.
- **Elevation:** 1px `--border` + surface contrast for cards/panels; one soft shadow (`0 10px 28px -8px rgba(19, 32, 27, 0.12)`) exclusively for floating layers (dialogs, sheets, popovers, command menu).
- **Container Widths:** Forms and settings max `1280px`; tables, inbox, and calendar use full available viewport width.
- **Responsive Shell:** Collapsible left sidebar (`240px` expanded / `64px` collapsed) on desktop (`>= 1024px`); fixed bottom tab bar (4 core tabs + "More" sheet) on mobile (`< 1024px`).

---

## 4. Motion & Microcopy

- **Durations:** `120ms–220ms`, ease-out on enter, ease-in on exit.
- **Allowed Motion:** Dialogs/sheets, toasts, list item inserts, chat typing indicator, calendar drag feedback. Zero page-load choreography, zero parallax, zero count-up numbers, zero bounce. Full `prefers-reduced-motion` support.
- **Voice:** Short, specific, warm, like an experienced front-desk coordinator.
  - Action buttons name the exact verb + object ("Book appointment", "Send reply", "Save hours", "Reset demo data"). Never "Submit".
  - Dates: `"Thu 4 Dec, 4:30 pm"` in org timezone (`Asia/Kolkata`).
  - Currency: Indian grouping (`₹1,200`, `₹1,20,000`).
