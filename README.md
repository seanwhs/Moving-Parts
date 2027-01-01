# Moving Parts

**Understand it by watching it run.** A fully static learning site where every
concept is taught through step-through animated diagrams — an agent calling its
tools, a database finding one row — paired with the code that makes it happen.

- **Zero backend.** React 19 + TypeScript + Vite, deployed to GitHub Pages.
- **No account required.** Progress (step position, lesson completion) lives in
  `localStorage`; any diagram moment is shareable via a `?step=` URL param.
- **14 courses · 134 lessons · 1,393 diagram steps · ~13 hours.** Every course ships animated
  lessons plus a practice studio (labs, exercises, quizzes, flashcards,
  challenges, projects, cheat-sheet PDF) and per-course use cases.
- **Learning paths & glossary.** Role-shaped journeys across courses and a
  site-wide searchable glossary come built in.
- **Optional Clerk auth.** The site builds and runs 100% public by default; add
  a publishable key and a scoped `/account` area unlocks (see *Authentication*).

---

## Quick start

```bash
npm install
npm run dev        # local dev server
npm run typecheck  # tsc --noEmit (strict)
npm run lint       # eslint (flat config)
npm run validate   # content QA across every course (scenes, refs, beats, sources)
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
animate movement and `prefers-reduced-motion` turns them off.

Every authored lesson passes `npm run validate` — a mechanical QA gate
(`scripts/validate-content.mjs`) that checks catalog drift, unique element
ids, edge/token references, canvas geometry, `codeRef` line ranges, five-beat
coverage, telemetry and source links across all courses. It runs in CI before
every deploy. The diagram is
fully keyboard-operable (←/→ step, Space play/pause, R reset, Home/End jump),
and each step is announced through an `aria-live` region.

**Content model** (`src/data/types.ts`): `Track → Course → Chapter → Lesson →
DiagramStep[]` with `SceneSpec`, `CodeSample` (highlight-synced to steps via
`codeRef`), `metrics` (Turn / Tool calls / Context / Cost telemetry), and
`SourceLink[]` per lesson. Built courses are lazy-loaded per course id
(`src/data/load.ts`); catalog metadata ships in the initial bundle.

## Courses

**14 fully built courses — every lesson animated:** every course ships bespoke
step-through diagrams, code samples, telemetry, labs, exercises, quizzes and
projects. Nothing on the site is a stub.

**AI & Agents track**

- **How Agents Call Their Tools** — the agent loop end to end: tokens, the
  while-loop, tool schemas, stop_reason, compaction, parallel calls, handoffs,
  doom loops, cost.
- **Inside the Model: Tokens & Attention** — BPE tokenization, embeddings and
  cosine similarity, attention as weighted mixing, temperature/top-p sampling.
- **RAG: Grounding Models in Your Data** — chunking, embedding, filtered
  retrieval, reranking, verifiable citations, hit-rate evaluation, drift.
- **Structured Output: Models That Return Data** — schemas as contracts,
  parse-validate-repair, streaming partial JSON, retries, tool calls vs
  structured output, typed pipelines.
- **Evals & Guardrails: Ship Model Features with Confidence** — eval sets,
  honest assertions, LLM-as-judge, regression testing, prompt injection,
  output guardrails, budgets and circuit breakers, monitoring.

**Software & Systems track**

- **How a Database Finds One Row** — SQL to plan, sequential scans, the
  B-tree descent, composite & covering indexes.
- **Transactions & Isolation** — ACID, locks and deadlocks, the isolation
  ladder, reproducible anomalies, MVCC snapshots, version chains, write skew.
- **Click to Pixel: One HTTP Request** — URL anatomy, browser caches, the TCP
  and TLS handshakes, HTTP/2 streams, reverse proxies, the rendering path.
- **DNS: The Internet's Directory** — the resolver chain, root/TLD/authoritative
  delegation, TTL trade-offs, negative caching, DNSSEC and hijacking.
- **Load Balancing a Million Users** — the traffic cliff, round robin,
  least-connections, IP hash, health checks, failover, sticky sessions.
- **Rate Limiting & Fair Sharing** — token buckets, sliding windows, per-key
  fairness, distributed limiters, retry storms, circuit breakers, honest 429s.
- **Caching: From CPU to CDN** — the cache axiom, hit rates, layer cake from
  L1 to edge, invalidation, TTLs vs events.
- **Queues & Backpressure** — buffers vs overload, bounded queues, delivery
  guarantees, idempotency, dead-letter queues.
- **Replication & Consistency** — sync vs async, read-your-writes, lag
  monitoring, quorums, leader election and fencing.
- **Git Under the Hood** — blobs, trees, commits, the DAG, branches as
  pointers, merge vs rebase, push/fetch, the reflog.
- **From Code to Container** — namespaces, cgroups, image layers, build
  caching, schedulers, the pod lifecycle.

To add a course: author lesson data in `src/data/courses/<id>/` (see any built
course for the pattern), register it in the `registry` in `src/data/load.ts`,
and add its catalog entry in `src/data/catalog.ts`. Then run
`npm run validate` — it checks catalog drift, scene references, geometry,
codeRefs, beats and sources across every lesson.

## Learning paths

`/paths` chains lessons across courses into role-shaped journeys — *New on the
backend team*, *Ship an AI feature*, *On-call survival kit*, *Systems
fundamentals, interview-ready*, *Make it faster*, *Build your first agent* —
each step annotated with why it earns its place. Path progress reads the same
localStorage store as lessons. The data lives in `src/data/paths.ts`.

## The practice studio

Each course page carries a tabbed **Practice studio**: interactive slider
labs with missions, in-browser coding exercises with real test runners,
an 8+ question assessment, lesson flashcards, incident-style challenges,
three project tiers (starter/builder/stretch), a searchable course glossary,
a takeaway-matching game, and a downloadable PDF cheat sheet. Data lives in
per-course `extras.ts` modules merged into the shared registries
(`extras.ts`, `practice.ts`, `labs.ts`, `exercises.ts`, `more.ts`,
`current.ts`).

## Glossary

`/glossary` aggregates every course's glossary into one searchable index
(230+ terms) with links back to the course that teaches each term.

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

- **Expansion history:** the site launched with 2 built courses; every other
  course was later authored to the same bar. The catalog is now 14 courses,
  all fully animated — no stubs, no scaffold outlines.
- **Attached content:** none was provided — the curriculum, lesson narratives,
  diagrams, code samples and practice data are authored for this project and
  researched against the primary documentation in `src/data/sources.ts`
  (arXiv papers, PostgreSQL docs, NGINX, MDN, RFCs, Pro Git, OWASP, Docker,
  Kubernetes, vendor LLM docs; access dates recorded per entry).
- **Mechanical QA:** every lesson passes `npm run validate`
  (catalog drift, scene reference integrity, geometry, codeRef ranges,
  five-beat coverage, telemetry, sources). Several latent bugs this validator
  caught in the earlier courses (dangling edge refs, out-of-range codeRef
  lines, duplicate element ids, out-of-canvas nodes) were fixed in the same
  pass.
- **AI-authored:** lesson text, diagrams and code are AI-authored; code
  samples were executed (or hand-traced where they are illustrative) during
  authoring. Vendor-neutral LLM API references live in `public/docs/`.
- **New in this expansion:** 4 new courses (Structured Output, Evals &
  Guardrails, Transactions & Isolation, Rate Limiting & Fair Sharing), 12
  courses rewritten from outline-stubs into bespoke animated lessons, learning
  paths, a site-wide glossary, and a much larger practice studio (more use
  cases, quiz questions, incident challenges, labs with missions, exercises,
  and researched "What's current" notes for every course).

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
│   ├── data/                 # types, scene-kit, catalog, sources, load (lazy registry), paths, teaser
│   │   └── courses/          # one folder per course (chapters + index + extras), flagship files
│   ├── hooks/                # useStepPlayer, useProgress (localStorage store), useTheme, useMediaQuery
│   ├── lib/                  # site.ts (rename here), utils, env (zod)
│   ├── pages/                # Home, Courses, Course, Lesson, Paths, Glossary, Search, Sources, Account, SignIn, NotFound
│   ├── App.tsx               # routes (route-level code splitting)
│   └── main.tsx
├── .github/workflows/deploy.yml
├── .env.example              # VITE_BASE_PATH, VITE_CLERK_PUBLISHABLE_KEY (public by design)
├── DEPLOY.md
└── vite.config.ts            # base via VITE_BASE_PATH
```

## Bundle discipline

Production build (verified): the **initial payload is ~145 KB gzipped**.
Everything else loads on demand: each course's lesson data is its own lazy
chunk (the two flagship courses alone are ~90 KB of lesson data gzipped),
syntax highlighting is a lazy chunk, and all auth chunks never load unless a
Clerk key exists at build time. The catalog (14 courses, 134 lessons of
metadata) ships in the initial bundle; lesson data loads per course.

## License

MIT — see [LICENSE](./LICENSE).
