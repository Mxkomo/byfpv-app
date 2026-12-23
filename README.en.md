# ByFPV

[![CI](https://github.com/Mxkomo/byfpv-app/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Mxkomo/byfpv-app/actions/workflows/ci.yml)

*[Version française](README.md)*

ByFPV helps you build an FPV drone part by part. The site checks that the
parts you pick work together, then compares merchant offers at the exact
price of each part.

**Site: [byfpv.app](https://www.byfpv.app)** (beta, in French and English)

## The problem

A self-built FPV drone combines about ten parts from different brands:

- frame, motors, propellers and battery;
- flight controller and ESC (or a stack that combines the two);
- radio receiver, VTX, camera and antenna;
- sometimes a GPS and a buzzer.

Every pair has its own constraints: mounting patterns, voltage range,
propeller shaft, number of serial ports, antenna connector, video system…
Product pages are often incomplete or wrong. And on marketplaces, one
listing often sells several variants at very different prices, so the price
shown can be an accessory's.

ByFPV takes both problems seriously. It only states that parts are
compatible when the data comes from a source. It only presents a price as
exact when it is the price of the part itself.

## Preview

<p align="center">
  <img src="docs/design/build-reference-b-2026-12-23-desktop.png" alt="Intermediate reference build page on desktop (in French): indicative total of €490.07, 15 of 15 compatibility checks expanded under « Voir les contrôles », then the parts with the price of their best offer" width="680">
  <img src="docs/design/build-reference-b-2026-12-23-mobile.png" alt="The same page on mobile (in French): indicative total and the expanded list of the 15 compatibility checks" width="190">
</p>

Reference build B (intermediate), with the compatibility checks expanded.
Prices read live from the cloud, screenshot from 2026-12-23 (French
interface).

| Builder: choosing an antenna that fits your VTX | Filters redesign (mock-up) |
|---|---|
| ![Video antenna step of the Builder](docs/design/filters-2026-11-02/captures/existant-antenna-desktop.png) | ![Mock-up of the antenna step: products grouped by family, verdicts and best offer](docs/design/filters-2026-11-02/captures/maquette-builder-antenne-desktop.png) |

<p align="center"><img src="docs/design/filters-2026-11-02/captures/maquette-catalogue-mobile.png" alt="Mobile catalog mock-up" width="320"></p>

Screenshots from 2026-11-02. The mock-ups come from
[`docs/filters-redesign-2026-11-02.md`](docs/filters-redesign-2026-11-02.md)
(in French).

## Features

- **Step-by-step Builder.** At each step, options are ranked by how well
  they fit the parts already chosen. Every check shows its verdict and
  explains it.
- **Catalog** of 159 parts in 13 categories, plus 10 FC + ESC stacks.
  Variants of one product (connector, KV, polarization) are grouped into
  families.
- **Merchant offers** (AliExpress), re-read every day. The most reliable
  offer comes first, then the cheapest.
- **Reference builds** with a price ceiling. Run
  `npm run reference-builds:check` to verify that every part is compatible
  and at the stated price.
- **Accounts and community**: saved and shared builds, posts, photos,
  comments.

## Architecture

```mermaid
flowchart LR
  Site["Next.js 16 site<br/>(Vercel, FR/EN)"] -- "public key, RLS" --> DB[("Supabase<br/>Postgres, Auth, Storage")]
  Jobs["GitHub Actions<br/>daily prices,<br/>weekly proposals"] --> DB
  Jobs --> Ali["AliExpress<br/>Affiliate API"]
  Local["Local machine:<br/>import, extraction,<br/>human review"] --> Ali
  Local -- "reviewed SQL export" --> DB
```

The site only reads the catalog. All catalog data is prepared and reviewed
locally, then applied to the cloud with a reviewed SQL script. Details are
in [`ARCHITECTURE.md`](ARCHITECTURE.md) (in French).

**Stack**: TypeScript, Next.js 16 (App Router, Server Components and Server
Actions), React 19, next-intl, Tailwind CSS 4, Zod 4, Supabase (PostgreSQL,
RLS, Auth, Storage), Vitest, GitHub Actions, Vercel.

## The compatibility engine

Twenty rule modules in `src/features/compatibility/` cover the pairs that
matter. For example:

- motor mount ↔ frame;
- propeller size ↔ frame and motor shaft;
- battery cells ↔ motors, ESC and VTX;
- battery connector;
- board mount ↔ frame;
- flight-controller serial ports ↔ receiver, VTX and GPS;
- VTX band and connector ↔ antenna;
- video system and ecosystem, camera ↔ VTX.

Each rule returns one of these verdicts:

- `compatible`;
- `warning` (works with a caveat, such as an adapter);
- `incompatible`;
- `missing-data`, with the list of missing fields.

A gap in the data never becomes a verdict: the rule says what is missing.
The reasoning is in
[decision 0001](docs/decisions/0001-verdicts-du-moteur-de-compatibilite.md),
and video ecosystems (analog, DJI, Walksnail, HDZero) are covered in
[decision 0004](docs/decisions/0004-ecosystemes-video.md).

## The data pipeline

1. **Import.** AliExpress listings are read through the Affiliate API,
   sorted by category, and their specifications are extracted into a private
   staging area.
2. **Provenance.** A language model may propose a value, but always with a
   quote from the source. A deterministic verifier finds the quote in the
   page and recomputes the value from the quote alone. Without proof, the
   value stays empty. Every published value keeps its provenance (`proved`,
   `confirmed`, `erratum`, `unsourced`), and the engine treats an unsourced
   value as missing. Measured on 100 components: 99% precision. See
   [decision 0002](docs/decisions/0002-provenance-obligatoire-des-valeurs.md).
3. **Review.** Nothing is published without a human review in `/review`, an
   internal tool that only runs against a local database.
4. **Per-variant offers.** An offer's price is the price of **the** variant
   that matches the catalog part, read through the SKU API. It is not the
   listing's lowest price: an audit had found 40 offers showing the price of
   an accessory or another part. See
   [decision 0003](docs/decisions/0003-offres-par-variante.md).
5. **Refresh.** A daily GitHub Action re-reads prices within a call budget
   and a deadline, oldest observations first. Three "product not found"
   answers in a row withdraw an offer. An offer not read for 7 days is no
   longer shown.
6. **Drift check.** `npm run offers:cloud-drift` reports any offer accepted
   locally but missing from the cloud. It is part of every deploy checklist.

## By the numbers

Measured on 2026-12-21.

| | |
|---|---|
| Published parts | 159 in 13 categories, plus 10 FC + ESC stacks and 17 families |
| Offers shown | 275 |
| Application code (`src/`, excluding tests) | ~130,000 lines of TypeScript |
| Tests | 5,951 Vitest tests in 364 files (~113,000 lines), 12 s locally |
| Database | 70 SQL migrations |

## Running locally

Requirements: Node.js 24 (20.9 at least), npm, and a running Docker (for
local Supabase). Ports 54321 to 54324 and 3000 must be free.

```bash
git clone <repository-url> byfpv && cd byfpv
npm ci

# Local Supabase: Postgres, Auth, Storage. On first start, this applies the
# 70 migrations and supabase/seed.sql (a catalog snapshot). Allow 2 to 3
# minutes, plus the Docker image download if it never happened.
npx supabase start

# .env.local with the local stack's URL and publishable key
npx supabase status -o env | sed -n 's/^API_URL=/NEXT_PUBLIC_SUPABASE_URL=/p; s/^PUBLISHABLE_KEY=/NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=/p' > .env.local

npm run dev   # http://localhost:3000
```

The other variables in `.env.example` (AliExpress keys, `DATABASE_URL`, the
`/review` tool) are only needed for imports and price refreshes. The site
runs without them. To stop the database: `npx supabase stop`.

With npm 12, `npm ci` reports four blocked install scripts (`esbuild`,
`@swc/core`, `unrs-resolver`, `@parcel/watcher`). This is harmless: the
site, type checking, lint and tests all work without them.

Checks:

```bash
npm run typecheck
npm run lint
npm test
```

## Limitations

- **One merchant.** Offers come from AliExpress, for the French market.
  Stock is not read, only whether the listing is still there.
- **A small catalog** (159 parts). Publishing is still manual, because
  automatic extraction still accepts 1 or 2 wrong values out of 208 on a
  held-out set.
- **Missing data.** Some parts lack specifications because no reliable
  source gives them. The Builder flags this (`missing-data`) instead of
  guessing.
- **API quota.** When AliExpress throttles calls, some offers are read the
  next day. An offer not read for 7 days is no longer shown.
- **Tests.** Coverage is not measured. PostgreSQL concurrency tests need a
  local database and do not run in CI.
- **Compatibility rules.** They cover the electrical, mechanical and video
  constraints listed above. The Builder adds up the weight, but does not
  judge the thrust-to-weight ratio or the flight time.

## How I worked with AI

I used coding agents throughout the project, and the way I worked with them changed over time.

In the first phase, in July 2026, I set up the first layers of the compatibility engine between parts and a large share of the AliExpress API requests, with help from Codex. This base set a stable framework for what followed.

From August on, I handed a larger share of the development to Claude Code, in particular the user-account database and the fixes for the errors of the first phase. Some of the commits carry its co-signature, but not all of them: the October and November commits were also made with it.

This change let me move much faster and focus on the project's decisions: the compatibility rules, the priorities and what goes to production.

To stay in control, I set rules: no published specification without a source, and no catalog entry, migration or site release put into production without my approval. Only the daily offer refresh is automatic. Regular audits complement my review. They caught errors, including in offers I had approved myself: an SMA antenna on an MMCX catalog entry, or a flight controller sold alone instead of the full stack.

## License

The code is released under the [MIT license](LICENSE). **The ByFPV name,
the logo and the catalog data** (parts, reviewed specifications, offers) are
not covered by this license.
