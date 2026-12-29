# Moving Parts

**Understand it by watching it run.** A fully static learning site where every
concept is taught through step-through animated diagrams — an agent calling its
tools, a database finding one row — paired with the code that makes it happen.

- **Zero backend.** React 19 + TypeScript + Vite, deployed to GitHub Pages.
- **No account required.** Progress (step position, lesson completion) lives in
  `localStorage`; any diagram moment is shareable via a `?step=` URL param.
- **Optional Clerk auth.** The site builds and runs 100% public by default; add
  a publishable key and a scoped `/account` area unlocks (see *Authentication*).

---

## Quick start

```bash
npm install
npm run dev        # local dev server
npm run typecheck  # tsc --noEmit (strict)
npm run lint       # eslint (flat config)
npm run build      # production build → dist/ (+ baked 404.html SPA fallback)
npm run preview    # serve dist/ locally
```

## Deploying to GitHub Pages

See [DEPLOY.md](./DEPLOY.md) for the two-minute version: push to `main`, enable
Pages → “GitHub Actions”. The included workflow (`.github/workflows/deploy.yml`)
runs typecheck + lint + build and deploys. For project pages the base path is
derived automatically; set `VITE_BASE_PATH` locally to simulate it.

---

## The lesson format

Every lesson follows the same **five-beat arc**, rendered as a tag on each step:

| Beat | What it does |
| --- | --- |
| **Problem** | A concrete situation the obvious approach cannot handle |
| **Technique** | Each part appears at the moment it is needed |
| **Insight** | Why the mechanism works, apart from the details |
| **Case** | Push the system until it breaks to see its limits |
| **Recap** | A few points to take back to your own project |

Lessons are data, not code: a typed `DiagramStep[]` where each step declares a
`SceneSpec` (nodes, edges, tokens, notes with per-step states/positions). One
renderer (`SceneRenderer`) draws every diagram on the site; CSS transitions
animate movement and `prefers-reduced-motion` turns them off. The diagram is
fully keyboard-operable (←/→ step, Space play/pause, R reset, Home/End jump),
and each step is announced through an `aria-live` region.

**Content model** (`src/data/types.ts`): `Track → Course → Chapter → Lesson →
DiagramStep[]` with `SceneSpec`, `CodeSample` (highlight-synced to steps via
`codeRef`), `metrics` (Turn / Tool calls / Context / Cost telemetry), and
`SourceLink[]` per lesson. Built courses are lazy-loaded per course id
(`src/data/load.ts`); catalog metadata ships in the initial bundle.

## Courses

**Fully built (animated):**

- **How Agents Call Their Tools** — 5 chapters, 17 lessons (~1.8 h). The agent
  loop from the first token to multi-agent handoffs, doom loops, and prompt
  caching.
- **How a Database Finds One Row** — 4 chapters, 6 lessons (~40 min). Query →
  plan → sequential scan → B-tree descent → composite/covering indexes.

**Scaffolded outlines (stubs, UI shows “under construction”):** Inside the
Model: Tokens & Attention · RAG: Grounding Models in Your Data · Load Balancing
a Million Users · Click to Pixel: One HTTP Request · DNS: The Internet's
Directory · Git Under the Hood · Caching: From CPU to CDN · Queues &
Backpressure · Replication & Consistency · From Code to Container.

To finish a stub: author lesson data in `src/data/courses/<id>/` (see
`agent-loop/` for the pattern), register it in the `registry` in
`src/data/load.ts`, and flip `built: true` in `src/data/catalog.ts`.

## “Checked against the sources”

`src/data/sources.ts` is the registry: every primary documentation source
consulted, with approximate page counts, access date (2026-12-29), and the
courses that use it. Each lesson also links the exact doc pages it is based on.
Diagrams and prose are original; no documentation text is reproduced.

---

## Authentication (optional, Clerk)

The site is public by default. To enable the optional account area:

1. Create keys at [dashboard.clerk.com](https://dashboard.clerk.com).
2. Set `VITE_CLERK_PUBLISHABLE_KEY` (a `pk_…` **publishable** key — never a
   secret key) in `.env.local` for local dev, or as a **repository Variable**
   (not a Secret — publishable keys are public by design) named
   `VITE_CLERK_PUBLISHABLE_KEY` for the Pages workflow. `.env.example` documents
   this.
3. Redeploy. When a valid key is absent at build time, no Clerk code is ever
   downloaded by visitors (the SDK lives in its own lazily-loaded chunk).

What gets wired when enabled: `<ClerkProvider>` (in a lazy shell),
`<ProtectedRoute>` guarding `/account` via `useAuth()`, modal
`<SignInButton>`/`<UserButton>` in the header, `/sign-in` route with
`routing="hash"` (survives any base path), `afterSignOutUrl` aligned to the
base path, and `authedFetch()` which attaches `Authorization: Bearer <token>`
via `getToken()` for calling an external API. There is **no** `CLERK_SECRET_KEY`
anywhere, and all learning content stays public either way.

Deep links survive hard refreshes on GitHub Pages via the classic `404.html`
SPA fallback: the 404 page stashes the real URL in `sessionStorage`, bounces to
the app root, and `index.html` restores it with `history.replaceState` before
the router boots. The base path is baked into `dist/404.html` at build time by
`scripts/write-404.mjs` (run automatically by `npm run build`).

## Rename the site

Everything (name, tagline, description, storage keys, source-check date) is
centralized in `src/lib/site.ts`, with the favicon in `public/favicon.svg`.

---

## Dependency & License Table

All packages are FOSS. Clerk is the sole exception: its SDK is MIT, but the
hosted service is a commercial offering — flagged here as the single non-FOSS
exception, and only used when a publishable key is configured.

| Package | Version | License | Role |
| --- | --- | --- | --- |
| react / react-dom | 19.3.1 | MIT | UI runtime |
| react-router | 8.5.5 | MIT | Client routing |
| tailwindcss + @tailwindcss/vite | 4.3.5 | MIT | Styling (CSS-first v4) |
| lucide-react | 1.96.0 | ISC | Icons |
| prism-react-renderer | 2.4.1 | MIT | Syntax highlighting (lazy chunk) |
| zod | 4.6.7 | MIT | Env / input validation |
| sonner | 2.0.8 | MIT | Toasts |
| clsx | 2.1.1 | MIT | Class merging |
| @clerk/react | 6.22.4 | MIT (SDK) — ⚠️ hosted service is the non-FOSS exception | Optional auth |
| vite + @vitejs/plugin-react | 8.4.6 / 6.4.0 | MIT | Build tooling |
| typescript | 6.0.3 | Apache-2.0 | Type safety (strict) |
| eslint + @eslint/js + typescript-eslint + eslint-plugin-react-hooks + globals | 10.17.0 / 10.0.1 / 8.79.0 / 7.1.1 / 17.15.1 | MIT | Lint |
| @types/react / @types/react-dom / @types/node | 19.3.4 / 19.3.0 / 26.6.12 | MIT | Types |

Starter: this project was bootstrapped from the **official Vite `react-ts`
template** (MIT, actively maintained, the canonical React 19 + Vite starter),
then customized: Tailwind v4 added via the official `@tailwindcss/vite` plugin,
the demo boilerplate stripped, ESLint flattened to a minimal strict config, and
the design system (tokens in `src/index.css`) written from scratch to match the
reference site's mood — calm paper palette, indigo accent, monospace telemetry.

**UI primitives note:** instead of pulling a full kit, the site hand-rolls a
tiny accessible primitive set (`Button`, `IconButton`, `ProgressBar`, `Chip`,
`Skeleton`) — leaner than shadcn/ui while following the same conventions.

## Content Enrichment Summary

- **Attached content:** none was provided with the request — the curriculum,
  lesson narratives, diagrams, and code samples are all authored for this
  project, researched against the primary documentation in
  `src/data/sources.ts` (Claude Platform Docs — tool use, context windows,
  prompt caching; Anthropic's *Building effective agents*; PostgreSQL docs —
  B-trees, planner, indexes; NGINX; MDN; Pro Git; MCP; OpenAI docs).
- **Researched/expanded:** all technical claims (stop_reason semantics,
  tool_use/tool_result flow, 200k-context behavior, cache_control mechanics,
  B-tree page structure and descent cost) trace to those sources with access
  dates. Everything else — beat arcs, step scenes, telemetry values, the
  Moving Parts identity — is original and deliberately not copied from the
  reference site (layout mood and interaction patterns only).
- **AI-authored:** the lesson text, diagrams, and code are AI-authored; the
  canonical `agent.ts` sample mirrors the documented agentic-loop pattern
  without reproducing documentation prose.

## Project structure

```
├── public/
│   ├── 404.html              # SPA fallback template (base baked at build)
│   └── favicon.svg
├── scripts/write-404.mjs     # bakes VITE_BASE_PATH into dist/404.html
├── src/
│   ├── auth/                 # optional Clerk: AuthProvider, ClerkShell (lazy),
│   │                         # ProtectedRoute/ClerkGate, AuthNav, context, useAuthApi helper
│   ├── components/
│   │   ├── ui/primitives.tsx # Button, IconButton, ProgressBar, Chip, Skeleton
│   │   ├── layout/           # Header, Footer, Brand, ThemeToggle, ErrorBoundary, ScrollToTop
│   │   ├── diagram/          # SceneRenderer, DiagramPlayer, StepList, TelemetryStrip,
│   │   │                     # BeatBadge, CodePanel, PrismBlock (lazy), beatMeta
│   │   └── feature/          # CourseCatalog/TrackSection, MiniMotif, BeatsExplainer, EmptyState
│   ├── data/                 # types, scene-kit, catalog, sources, load (lazy registry), teaser
│   │   └── courses/          # agent-loop/ (5 chapters), db-row.ts
│   ├── hooks/                # useStepPlayer, useProgress (localStorage store), useTheme, useMediaQuery
│   ├── lib/                  # site.ts (rename here), utils, env (zod)
│   ├── pages/                # Home, Courses, Course, Lesson, Search, Sources, Account, SignIn, NotFound
│   ├── App.tsx               # routes (route-level code splitting)
│   └── main.tsx
├── .github/workflows/deploy.yml
├── .env.example              # VITE_BASE_PATH, VITE_CLERK_PUBLISHABLE_KEY (public by design)
├── DEPLOY.md
└── vite.config.ts            # base via VITE_BASE_PATH
```

## Bundle discipline

Production build (verified): the **initial payload is ~147 KB gzipped**
(138 KB JS + 8 KB CSS). Everything else loads on demand: each course's lesson
data is its own chunk (agent-loop 22.6 KB, db-row 8.8 KB gzipped), syntax
highlighting is a lazy 26.7 KB chunk, and all auth chunks (~0.3–35 KB) never
load unless a Clerk key exists at build time.

## License

MIT — see [LICENSE](./LICENSE).
