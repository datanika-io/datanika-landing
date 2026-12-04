# Datanika Landing

Marketing and content site for [Datanika](https://datanika.io) — an open-source data pipeline platform (dlt + dbt-core + Reflex) living at [datanika-io/datanika-core](https://github.com/datanika-io/datanika-core).

This is a multi-section Astro site: homepage, blog, docs, comparisons, connector pages, use-cases, templates, AI-agent landing, an API reference, contact, and legal pages. `npm run build` on this tree reports **205 pages**. That figure is Astro's page count from the 2026-12-04 build of this tree. It includes `/test-fixtures/layout-fixture`. The three redirect stubs at `/docs/api`, `/docs/api-keys`, and `/docs/api-versioning` are extra HTML files beside that count. Generated `/og/*` images and `/rss.xml` are separate build outputs.

## Tech stack

- **Astro 5** — static site generator, content collections, sitemap integration
- **Tailwind CSS 4** — utility-first styling via `@tailwindcss/vite`
- **Inter** — self-hosted via `public/fonts/inter/` (switched off Google Fonts CDN in PR #77 for better LCP)
- **Vitest** — 2955 tests across 99 test files, all running in CI on PRs to `dev` and `main`
- **Plausible** — privacy-friendly analytics in `PlausibleScript.astro`, included from `Layout.astro`, `DocsLayout.astro`, and `ApiLayout.astro`, with pricing-page conversion goals

## Site sections

| Section | Route | Pages | Notes |
|---|---|---|---|
| Homepage | `/` | 1 | Hero + Features + Templates + HowItWorks + Integrations + Pricing |
| Blog | `/blog/*` | 68 posts + index | 68 markdown files in `src/content/blog/`. None set `draft: true`. |
| Docs | `/docs/*` | 21 static routes + 39 guides | Static routes are the `.astro` files under `src/pages/docs/` except `connectors/[slug].astro`. Guides are the non-draft files in `src/content/connectors/`. |
| Connectors | `/connectors/[slug]` | 37 + index | Driven by `src/data/connectors.ts`. ServiceNow and SharePoint have setup guides and are not rows in that file. |
| Use cases | `/use-cases/[slug]` | 12 + index | Source → destination pages in `src/data/use-cases.ts` |
| Comparisons | `/compare/{airbyte,fivetran,hevo,stitch}` | 4 | Feature matrix vs each competitor |
| Templates | `/templates/[slug]` | 3 + index | Pre-configured pipeline templates with HowTo JSON-LD |
| AI agents | `/ai-agents`, `/docs/ai-agents` | 2 | Positions the 5-tier agent API — see PRs #97, #121 |
| API reference | `/api/{index,keys,reference,versioning}` | 4 | REST API v1 docs with scopes and rate limits |
| Pricing | `/pricing` | 1 | 3-tier table + annual toggle + FAQ with `FAQPage` JSON-LD |
| Contact | `/contact` | 1 | Public contact page |
| Other product pages | `/why-cheaper`, `/features/volume-pricing` | 2 | |
| Legal | `/{terms,privacy,refund,trust,dpa}` | 5 | |
| OG images | `/og/*` | generated | Build-time OG image generation for every SEO leaf page |
| Misc | `/404`, `/rss.xml` | — | Branded 404, blog RSS feed |

## Project structure

```
datanika-landing/
├── src/
│   ├── components/             # Reusable Astro components
│   │   ├── Navbar.astro            # Fixed nav with logo, links, mobile menu
│   │   ├── Hero.astro              # Homepage hero with CTAs
│   │   ├── Features.astro          # 8-card feature grid (inc. AI-Agent Ready)
│   │   ├── Templates.astro         # Homepage "Start from a template" section
│   │   ├── HowItWorks.astro        # Connect → Build → Run → Monitor
│   │   ├── Integrations.astro     # Integration logo grid
│   │   ├── Pricing.astro           # 3-tier pricing table with annual toggle
│   │   ├── FAQ.astro               # Accordion fed from `src/data/pricing-faq.ts`
│   │   ├── CtaBanner.astro         # Final call-to-action section
│   │   ├── ConversionCTA.astro     # CTA wrapper that fires a Plausible custom event
│   │   ├── RelatedConnectors.astro # Cross-link block used on connector/docs pages
│   │   └── Footer.astro
│   ├── content/                # Astro content collections
│   │   ├── blog/                   # 68 markdown blog posts, none draft
│   │   └── connectors/             # 39 setup guides; 37 of those slugs are in connectors.ts
│   ├── data/                   # Typed data modules + build-time SoT fetches
│   │   ├── agent-tiers.ts          # Fetches /api/v1/meta/agent-tiers at build with fallback snapshot
│   │   ├── agent-tiers.fallback.json
│   │   ├── connectors.ts           # 37 connectors (categories, logos, primary keywords)
│   │   ├── use-cases.ts            # 12 source→destination migration pages
│   │   ├── templates.ts            # 3 pipeline templates — slugs mirror core `PipelineTemplate`
│   │   ├── pricing-faq.ts          # Q&A for /pricing, also rendered as FAQPage JSON-LD
│   │   └── software-application.ts # Homepage SoftwareApplication JSON-LD
│   ├── layouts/
│   │   ├── Layout.astro            # Base layout with meta, OG, breadcrumbs, JSON-LD
│   │   ├── DocsLayout.astro        # Docs layout with sidebar, TOC, BreadcrumbList JSON-LD
│   │   └── ApiLayout.astro         # API reference layout
│   ├── pages/                  # File-based routes
│   │   ├── index.astro
│   │   ├── ai-agents.astro
│   │   ├── contact.astro
│   │   ├── pricing.astro
│   │   ├── why-cheaper.astro
│   │   ├── 404.astro
│   │   ├── rss.xml.ts
│   │   ├── api/{index,keys,reference,versioning}.astro
│   │   ├── blog/               # Content collection route
│   │   ├── compare/{airbyte,fivetran,hevo,stitch}.astro
│   │   ├── connectors/{[slug],index}.astro
│   │   ├── docs/*              # 21 static routes plus connector guides
│   │   ├── features/volume-pricing.astro
│   │   ├── og/                 # Build-time OG image generation
│   │   ├── templates/{[slug],index}.astro
│   │   ├── use-cases/{[slug],index}.astro
│   │   └── {terms,privacy,refund,trust,dpa}.astro
│   └── styles/
│       └── global.css              # Tailwind import + custom theme + self-hosted Inter
├── public/
│   ├── fonts/inter/                # Self-hosted Inter (PR #77)
│   ├── llms.txt                    # Agent discovery doc
│   └── logo.png
├── tests/                      # vitest guardrails — see "Testing guardrails" below
├── docs/                        # not built, not served — contracts and rules, versioned here
│   ├── GROWTH_RULES.md          # rules earned from incidents; read before writing a guard or a claim
│   └── specs/                   # SPEC_PRICING_V2.md — tier structure, banned-phrase list, open decisions
├── astro.config.mjs
├── package.json
└── tsconfig.json
```

## Commands

```bash
npm install           # install dependencies
npm run dev           # dev server on localhost:4321
npm run build         # production build to dist/ — Astro reports 205 pages
npm run preview       # preview production build
npm run test          # vitest run — 2955 tests in 99 files
```

For pre-push safety, also run the repo precheck from the monorepo root:

```bash
bash plans/precheck.sh worktrees/datanika-landing-growth    # or your worktree path
```

## Source-of-truth fetches at build time

Two modules pull canonical data from the core app at build time, with checked-in fallback snapshots for offline builds:

- **`src/data/agent-tiers.ts`** fetches `https://app.datanika.io/api/v1/meta/agent-tiers` (5s timeout), runs a strict depth-1 validator on the payload, and falls back to `agent-tiers.fallback.json` on any failure. See PR #121 for the consumer and PR #130 (issue #123) for the strict validator.
- **`src/data/templates.ts`** enforces slug parity with the in-app Python registry at `datanika/data/pipeline_templates.py` via `tests/templates-consistency.test.ts`. Slugs must match core `AuthState._post_auth_redirect_target` regex `^[a-z0-9][a-z0-9-]{0,63}$`.

The pattern is deliberate: hardcoded content drifted out of sync with the app before (PR #97's 5-vs-6 tier contradiction), so the landing site now reads authoritative data from core and trips the build on shape violations instead of silently rendering stale content.

## Testing guardrails

The 2955-test suite isn't just unit coverage — it's a layer of drift guardrails that enforce what the marketing site is allowed to claim:

- **Internal links**: every `/connectors/<slug>`, `/use-cases/<slug>`, `/templates/<slug>` referenced in prose must resolve to a generated page
- **SEO consistency**: title/meta/H1 pass for all SEO leaf pages against the format rules in `plans/growth/SEO_KEYWORDS.md`
- **OG image fallback**: every SEO leaf page must declare an `ogImage` or resolve one via the `ogCollection`/`ogSlug` → `/logo.png` chain
- **Agent-tier drift**: any `N-tier` phrase in `ai-agent-native.md` must match the SoT `tier_count`
- **Template consistency**: TS slugs ↔ Python dataclass slugs ↔ `connectors.ts` cross-references
- **Sidebar + breadcrumb parity**: every doc page gets the same sidebar + breadcrumb structure

If one of these fails locally or in CI, treat it as a factual error on the site, not a flaky test.

## Deployment

`main` is the production branch. Pushes to `main` trigger `.github/workflows/deploy.yml`, which SSHes into the Aweb VPS at `185.226.65.96`, pulls, builds, and rsyncs to `/var/www/datanika.io/`. The IndexNow submission step in the same workflow pings Bing on publish.

Feature PRs target `dev`; Infra promotes `dev` → `main` via a merge-commit PR when the queue is ready. Never push directly to `main`, and never merge a feature PR into `main` — see `plans/WORKFLOW_RULES.md`.

## Design notes

- **Dark theme** — near-black background (`#0a0a0f`) with slate text
- **Gradient accents** — violet (`#8b5cf6`) to cyan (`#06b6d4`) on text, buttons, and borders
- **Glassmorphism** — navbar uses `backdrop-blur-lg` with semi-transparent background
- **Responsive** — mobile-first with `sm`/`md`/`lg` breakpoints
- **Glow effects** — blurred circular gradients for depth behind hero and section dividers
- **Card borders** — all sections use bordered cards with subtle backgrounds for visual rhythm
