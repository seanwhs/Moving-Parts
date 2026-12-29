# Deploying Moving Parts

## GitHub Pages (recommended path)

1. **Push the repo to GitHub.**

   ```bash
   git init && git add -A && git commit -m "Moving Parts"
   git remote add origin https://github.com/<user>/<repo>.git
   git push -u origin main
   ```

2. **Enable Pages:** repo → *Settings → Pages → Build and deployment → Source:
   **GitHub Actions***. That's it — the included workflow
   (`.github/workflows/deploy.yml`) runs on every push to `main`:

   - `npm ci`
   - `npm run typecheck` and `npm run lint` (fail the deploy on errors)
   - `actions/configure-pages` resolves the site base path automatically:
     `/<repo>` for project pages, `/` for `<user>.github.io` repos and custom
     domains
   - `npm run build` with `VITE_BASE_PATH` set from that base path (and
     `VITE_CLERK_PUBLISHABLE_KEY` from repo Variables, if you use the optional
     auth)
   - `actions/upload-pages-artifact` + `actions/deploy-pages`

3. **First deploy:** run once via *Actions → Deploy to GitHub Pages → Run
   workflow* if you don't want to push again.

## Local verification of a Pages-like build

```bash
VITE_BASE_PATH=/moving-parts npm run build
npx vite preview --port 4173
# then visit http://localhost:4173/moving-parts/course/agent-loop — deep links
# and hard refreshes must work (404.html fallback + basename routing)
```

## Custom domain

1. Add `public/CNAME` containing your domain (e.g. `learn.example.com`).
2. Point DNS at GitHub Pages (`A`/`CNAME` records or the managed verification).
3. Set no `VITE_BASE_PATH` (build defaults to `/`). The deploy workflow needs no
   changes.

## Environment variables

| Variable | Where | Purpose |
| --- | --- | --- |
| `VITE_BASE_PATH` | build env / `.env.local` | `/moving-parts` style base for project pages; unset or `/` for domain/user pages. Consumed by `vite.config.ts` and baked into `dist/404.html`. |
| `VITE_CLERK_PUBLISHABLE_KEY` | repo **Variable** (public by design) or `.env.local` | Optional. Enables the Clerk account area. Must be a publishable key (`pk_…`). Without it the site ships with zero Clerk code and is fully public. |

There are **no server secrets** in this project by policy: no database, no
`/api/*`, no `CLERK_SECRET_KEY`. Client state lives in React state, URL
search params (shareable `?step=`), and `localStorage` (progress).

## Clerk setup (optional)

1. [dashboard.clerk.com](https://dashboard.clerk.com) → create application →
   copy a publishable key.
2. Local: `cp .env.example .env.local` and fill the key.
3. CI: repo → *Settings → Secrets and variables → Actions → **Variables** tab →
   New repository variable*: name `VITE_CLERK_PUBLISHABLE_KEY`, value the key.
   (A *Variable*, not a *Secret* — the workflow reads it from `vars.*`, and
   publishable keys are safe to expose in client bundles.)
4. Push/redeploy. Sign-in becomes available via the header button (modal) and
   `/sign-in`; `/account` becomes route-guarded. Sign-out returns to the site
   root (`afterSignOutUrl` follows the configured base path).

Clerk's sign-in uses `routing="hash"`, so its sub-routes work on any host and
base path without extra rewrites.

## Troubleshooting

- **404 on deep links after refresh** → ensure the deploy used the workflow (it
  bakes the base into `dist/404.html` via `scripts/write-404.mjs`); for manual
  `gh-pages` builds set `VITE_BASE_PATH` before `npm run build`.
- **Assets 404 on project pages** → base path mismatch; check
  `VITE_BASE_PATH` matches the repo name exactly (`/<repo>`).
- **Blank page after deploy** → open the browser console; a wrong
  `basename`/asset path usually shows as failing asset URLs.
- **Clerk “publishable key” error in dev** → the key must start with `pk_`;
  secret keys (`sk_`) are rejected by `src/lib/env.ts` validation on purpose.
