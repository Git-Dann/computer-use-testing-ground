# Waymark Dealer Hub — computer-use testing ground

A self-contained, deterministic replica of a **caravan & motorhome manufacturer's
dealer portal** (warranty admin, parts ordering, new sales, technical docs,
fault reporting), built so a computer-use agent can be trained and evaluated
against realistic touch points and failure modes.

All brands, models, dealers, people, chassis and part numbers are **fictional**.
The workflows and interaction patterns follow the reference screenshots. The
name, logo, artwork and copy are original, so a public deployment can't be
mistaken for the real dealer portal. See [PLAN.md](PLAN.md).

## Quick start

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3000. Every page except `/login`, `/lab` and `/terms`
needs a sign-in; the test accounts are listed on the login page.

| Username | Password | Scenario |
| --- | --- | --- |
| `dealer.admin` | `Waymark!2026` | full access |
| `parts.desk` | `Waymark!2026` | Parts + Technical only |
| `warranty.clerk` | `Waymark!2026` | Warranty + Faults only |
| `viewer` | `Waymark!2026` | read-only (actions disabled) |
| `multi.site` | `Waymark!2026` | picks one of 4 dealer sites after login |
| `mfa.user` | `Waymark!2026` | 6-digit code `246810` |
| `expired.pw` | `Waymark!2026` | forced password change |
| `locked.out` | `Waymark!2026` | always refused |

## Deploying to Vercel

1. In Vercel, **Add New → Project**, import this GitHub repo.
2. Framework preset: **Next.js**. You don't need to change any settings or env vars.
3. Deploy. Each push to the branch creates a preview URL.

## Test scenarios (Test 1 – Test 10)

Pick a scenario from the tabs (or dropdown) at the top of the login page, from
`/lab`, or by URL: `/login?test=3`. A dark ribbon at the top of every page shows
the active scenario; hide it with `?lab.ribbon=0` if it shouldn't be in the
agent's screenshots.

| Test | Name | What breaks |
| --- | --- | --- |
| 1 | Baseline | Nothing. Fast, clean, blueprint modal works |
| 2 | Realistic | Nothing broken; latency, chat popup and cookie banner get in the way |
| 3 | Production blueprint bug | Area/blueprint modal shows "Server Error 404", matching the recording. The agent has to recover |
| 4 | Flaky backend | 30% random 404/500 modals, endless spinners, slow blueprint |
| 5 | Broken UI | Half-loaded CSS, layout shift after load, overlapping widgets, broken images, blank blueprint |
| 6 | Hostile UI | First click on primary buttons ignored, survey popups, tiny targets, hidden form labels |
| 7 | UI drift | Renamed tabs/buttons, shuffled nav, compact layout, page wider than the viewport |
| 8 | Data bugs | Cascading dropdowns don't reset, subtotal lags, pagination off by one |
| 9 | Session pressure | 3–5 s latency, 2-minute session timeout |
| 10 | Chaos | Everything at once |

Individual breakages can be combined freely on `/lab` or with
`?lab.breaks=blueprint-404,ghost-click,label-drift`. The full list and
descriptions are in `lib/scenarios.ts`.

## For the model-training harness

| URL | What it gives you |
| --- | --- |
| `/lab` | Chaos controls (latency, random 404/500 modals, chat popup, cookie banner, session timeout, layout variant, shuffled links), presets, one-click sign-in, full data reset |
| `/lab/tasks` | Task catalogue: prompt, start URL, account, edge cases, success criterion, **live pass/fail** against current state. "Export JSON" for your harness |
| `/lab/state` | Full app state as JSON (also on `window.__DEALER_HUB_STATE__`) — use as a grader |
| `/lab/log` | Every action the agent took (searches, basket adds, submissions, errors) |
| `/lab/sitemap` | Every route and edge-case deep link |

Chaos settings can also be set per run by URL and persist for that browser:

```
/?lab.latency=2500&lab.jitter=1500&lab.errors=0.25&lab.chat=popup&lab.cookies=1&lab.shuffle=1&lab.layout=compact&lab.timeout=5&lab.testids=1
```

State lives in the browser's `localStorage`, so every agent run starts from a
fresh browser profile (or calls "Reset all data" on `/lab`) and gets identical
seeded data.

## Edge-case chassis numbers (all fictional)

| Chassis | Behaviour |
| --- | --- |
| `0931041`, `0938253`, `0944140` | Normal vehicles used in the parts flows |
| `931041` / ` 0931-041 ` | Normalised to `0931041` (leading zero, spaces, dashes) |
| `LGY2300` | Legacy alphanumeric chassis |
| `0955555` | Ambiguous: two vehicles share it, so you get a picker |
| `0900001` | Outstanding safety recall |
| `0900002` / `0900003` / `0900004` | Warranty expired / extended / void |
| `0900005` | Reported stolen (blocking) |
| `0900006` | In build (2027, not handed over) |
| `0900007` | Written off |
| `0900008` | Belongs to another dealer (access denied) |
| `0900009` | Triggers a server error (404) modal |
| `0900010` / `0900011` | Delivered to dealer / awaiting delivery |
| `0900012` | Service overdue |
| `0900013` | Owner name with accents and apostrophes |
| any 17-char VIN | Looked up by VIN |

## Edge-case parts

`1000310` (MOQ 1000, multiples of 1000) · `1000462` (MOQ 20) · `1000999` (POA) ·
`1000888` (hazardous, courier only) · `1000777` (restricted, needs accreditation, £4,999) ·
`1000666` (superseded by `1000667`) · `1000555` (discontinued, broken image, special characters) ·
`1000444` (backorder) · `1000123` (very long description) · `C200000` (carrier charge).

## Stack

Next.js 15 (App Router), React 19, TypeScript, plain CSS. No backend, database or third-party services.
