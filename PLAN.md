# Dealer Hub Testing Ground — Plan

A deployable web app that reproduces the **workflows** of a caravan/motorhome
manufacturer's dealer warranty & parts portal, so a computer-use model
(Claude computer use, OpenAI's browser agents, etc.) can be trained and evaluated
against every touch point: tabs, dropdowns, radios, search fields, cascading
selects, paginated grids, baskets, modals, spinners, error dialogs and
multi-step warranty forms.

## Branding decision

Everything here is **fictional**: the manufacturer is *Waymark Leisure Group*, the
portal is *Waymark Dealer Hub*, the brands (Waymark, Drift, Wren, Wren Specials,
Corvan), the models, dealers, people, chassis numbers and part numbers are all
generated. The **page structure, field types, interaction patterns and failure
modes** follow the reference screenshots; the name, logo, artwork, colours and
copy are original. That keeps a public Vercel URL from passing as the real
dealer login, while what the model learns (how this class of portal behaves)
still carries over.

## What the screenshots showed (workflow inventory)

| Area | Observed elements |
| --- | --- |
| Global header | logo, "New Notifications" tray with one icon per section (dimmed when none), dealer code + name, "Welcome Name (email)", Log Out |
| Main nav | Home · New Sales · Warranty Admin · Parts · Technical · Fault Reporting tabs |
| Home | 5 large section tiles; Chassis Status search; Alerts panel (or "No Alerts"); Quick Links (place product order, place/track parts order, report/track fault); Connect (contacts, financial documents, academy, dashboards, help centre); footer with T&C + production version |
| Warranty Admin | sub-nav with dropdowns: Delivery Acceptance ▾, Handover ▾, Pre Delivery Inspection ▾, Servicing; 4 illustrated tiles |
| Parts Ordering | breadcrumb; sub-tabs Parts Enquiries / Parts Ordering ▾ / Parts Order Tracking; price disclaimer; Checkout Subtotal; "Dealer Info" checkbox; radio Chassis/Model/Part No; chassis text + Submit; Year/Brand/Model cascading selects (disabled per mode, auto-filled from chassis); basket summary card; New Parts Enquiry; Free Text Search; Area/Function/Location filters; Submit/Reset; page links 1…16 …; rows with image (or none), part no, descriptions, area/function/location/UOM, min qty, price, qty box, add-to-basket icon with tooltip, row highlight on hover, In Stock: n / Out of Stock + Lead time; model card + "Area" blueprint thumbnail opening a vehicle modal with spinner |
| Failure modes | "Server Error — 404 File or directory not found" modal over the page; loading spinners; chat "Need any help?" bubble overlapping content; automated-browser banners |

## Build

* **Next.js 15 (App Router) + TypeScript**, plain CSS, no external services.
  Deploys to Vercel with zero config.
* **Deterministic seeded data** (`lib/data`): ~1,500 parts, ~400 chassis,
  14 model years × 5 brands, warranty claims, orders, faults, bulletins.
* **Client state in localStorage** (`lib/store.tsx`) so actions persist across
  pages: basket, orders, claims, forms. `/lab` can reset or reseed.
* **Lab / chaos layer** (`lib/lab.ts`): latency, random server errors, chat
  widget, cookie banner, session timeout, layout variant, maintenance banner —
  settable from `/lab` or by URL (`?lab.latency=1500&lab.errors=0.2`).
* **Event log**: every meaningful action is logged and viewable at `/lab/log`;
  full state JSON at `/lab/state` — useful as a grader.
* **Task catalog** at `/lab/tasks`: natural-language tasks with start URL and
  a machine-checkable success condition for training/eval.

## Sections & routes

* Auth: `/login`, `/login/mfa`, `/login/forgot`, `/login/select-dealer`, `/login/change-password`, `/logout`
* Home: `/`
* Chassis status: `/chassis/[id]`
* New Sales: `/new-sales`, `/new-sales/order`, `/new-sales/orders`, `/new-sales/orders/[id]`, `/new-sales/stock`
* Warranty Admin: `/warranty`, delivery acceptance, handover, PDI, servicing (list + new), claims (`/warranty/claims`, `/warranty/claims/new`, `/warranty/claims/[id]`)
* Parts: `/parts`, `/parts/enquiries`, `/parts/enquiries/new`, `/parts/ordering`, `/parts/basket`, `/parts/checkout`, `/parts/tracking`, `/parts/tracking/[id]`
* Technical: `/technical`, bulletins, documents, `/technical/blueprints` (interactive SVG caravan blueprints with clickable areas)
* Fault reporting: `/faults`, `/faults/report`, `/faults/[id]`
* Connect: contacts, financial documents, academy, dashboards, help centre, terms
* Lab: `/lab`, `/lab/tasks`, `/lab/state`, `/lab/log`, `/lab/sitemap`

## Edge cases built in (non-exhaustive)

* Login: wrong password, locked account, MFA, expired password, multi-dealer users, restricted roles (parts-only, warranty-only, read-only), session timeout.
* Chassis: leading-zero normalisation, VIN vs short chassis, lowercase/whitespace, legacy alphanumeric chassis, ambiguous chassis across brands, other dealer's chassis (access denied), stolen flag, outstanding recall, written-off, undelivered, expired/extended/void warranty, chassis that triggers a 404 server error.
* Parts: POA prices, MOQ enforcement, multiples-of packs, superseded and discontinued parts, restricted and hazardous parts, missing/broken images, long descriptions with special characters, zero/negative/decimal/huge quantities, empty search results, Year/Brand/Model combos with no models, pagination past 16 pages.
* Forms: required fields, date constraints, mileage/odometer rules, file upload type/size limits, autosave drafts, duplicate submission guard, confirm-before-leave.
* UI noise: chat bubble overlap, cookie banner, random spinners, modal stacking, tooltips, hover-only controls, disabled controls, dropdown menus.
