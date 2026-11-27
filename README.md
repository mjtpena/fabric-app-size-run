# Size Run

Collect group sweater sizes, compute the live per-head price across supplier price breaks, flag unusual size mixes before you over-order, allocate spare buffer units, and count backwards from your event to the last safe order date.

![Screenshot](apps/size-run/docs/screenshot.png)


## This repository

```text
apps/size-run/   the app: React + Vite frontend, Rayfin data model (rayfin/), tests, demo walkthrough
shared/         shared package (@x10/shared): data store, sign-in runtime, UI kit, charts
tools/          deploy, seed, SQL and secrets-check scripts
```

Quick start (no Fabric tenant needed, runs in demo mode with sample data):

```bash
npm install
npm run dev
```

## The problem & standard

Group merch orders fail in four predictable ways: forgetting the supplier's minimum order quantity (MOQ), miscalculating amortised set-up fees across price breaks, guessing spare sizes, and closing sign-ups too late for production plus shipping. Size Run encodes Pearson's chi-square goodness-of-fit test (`df = 6`, `χ² ≥ 12.59`, `p < 0.05` at `n ≥ 20`), largest-remainder spare apportionment, and business-day backward scheduling.

## What it looks like

The home centrepiece is a **tailor's grading nest** (SVG): seven concentric sweater outlines from XS (92 cm) to XXXL (136 cm) filled from the hem with one stitch mark per sign-up against a dashed reference curve, flanked by a **Price Break Ladder** and a **Backward Order Clock**. Switch between five lenses (`Head-count`, `vs Reference`, `Cost/head`, `Paid`, `Late joiners`), toggle **View As** (Organiser / Participant), or switch to the accessible **List** view. Tools: **Tape** (size guide & sign-up), **Cutting table** (totals, spares, CSV), **Price ladder**, **Calendar**, and **Cash tin**.

## Prerequisites

- Microsoft Fabric Apps workload in a workspace on a capacity
- Edit permission on the workspace
- Node.js 20+

## Run locally

```bash
npm install # at repo root
cd apps/size-run
npm run dev        # demo mode with deterministic seed & persona switcher (port 5247)
npm run dev:fabric # connected to Microsoft Fabric
```

## Deploy

```bash
npx rayfin up --workspace-id <your-workspace-id>
```

## Seed & admin setup

```bash
npm run seed:fabric -- --admin-email you@org.com
```

The first persona (`Alex Rivera`) is the organiser/admin in demo mode. In Fabric mode, pass `--admin-email` to assign the organiser role.

## How it works

| Entity | Purpose | Row security |
| --- | --- | --- |
| `GroupOrder` | Order metadata, MOQ, setup fee, lead times, buffer % | Read: authenticated; Write: `claims.sub.eq(item.organiserSub)` |
| `PriceBreak` | Tiered `minQty` / `unitPrice` rungs | Read: authenticated; Write: `claims.sub.eq(item.organiserSub)` |
| `OrderLine` | Participant size, qty, paid flag | Read: authenticated; Write: `claims.sub.eq(item.personSub).or(claims.sub.eq(item.organiserSub))` |

Domain rules (`src/domain/rules.ts`) enforce MOQ gating, line locking at `closesAt`, `MAX_QTY_PER_PERSON = 3`, organiser-only payment marking, chi-square mix detection, largest-remainder spares, and business-day backward scheduling.

## Known limits

- Line-lock at `closesAt`, `MAX_QTY_PER_PERSON`, and organiser-only payment toggling are enforced in domain functions (`src/domain/store.ts`) because Rayfin's row-policy DSL does not express cross-entity date comparisons.
- Business-day math excludes Saturdays and Sundays; regional public holidays are not modelled.

## Later

- Multi-garment runs (e.g. hoodie + beanie in one supplier PO)
- Automatic payment reminder export

## Gallery

**Title:** 12 Days of Fabric Apps: Day 2.5 – Size Run

**Blurb:** Stop running group sweater orders in a chat thread. Size Run turns sign-ups into a live tailor's grading nest: concentric sweater outlines show your size mix against a reference curve, flag unusual spikes with Pearson's chi-square test, climb the supplier price-break ladder in real time, apportion spare buffer units, and count backwards from your event to the last safe order date. Built with Microsoft Fabric Apps by Datachain Consulting for AI at Work.

**Tags:** `Partner | 12 Days of Fabric Apps`

## License

MIT. See [LICENSE](LICENSE).
