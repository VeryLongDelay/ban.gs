# Development

High-level notes for AI-assisted work live in [`AGENTS.md`](AGENTS.md).

## Prerequisites

- Node.js 24+
- [pnpm](https://pnpm.io/)

## Commands

```sh
pnpm install        # install dependencies
pnpm run check      # format + lint check (fails on issues)
pnpm run fix        # auto-fix format + lint issues
pnpm run codegen    # fetch DDG/Kagi sources, merge, and generate bang maps
pnpm run build      # full pipeline: JS bundles + Astro pages + CSS inline + Brotli (auto-runs codegen --from-merged if generated files are missing)
pnpm run dev        # same artifacts as build, served with file watching & live reload
pnpm run start      # serve pre-built dist/ (run `pnpm run build` first)
pnpm run typecheck  # type-check with tsc (no emit)
pnpm run profile    # run performance profile benchmarks (auto-runs codegen --from-merged if generated files are missing)
pnpm test           # run tests
pnpm run test:e2e   # run Playwright end-to-end tests (build + browser run)
pnpm run clean      # remove dist/

# Cloudflare Pages (requires Wrangler login / project config)
pnpm run deploy     # build (refreshes stale bang artifacts) + wrangler pages deploy dist
pnpm run preview    # build without Brotli precompression + wrangler pages dev

# Astro only (writes `.astro-build/`; production HTML still goes through `build` / `dev`)
pnpm run build:astro

# Lower-level bundling (normally invoked via `build`, not needed day-to-day)
pnpm run build:sw
pnpm run build:ui
pnpm run build:css
```

## Project structure

```
ban.gs/
├── functions/
│   ├── suggest.ts            # Cloudflare Pages Function for /suggest
│   └── opensearch.xml.ts     # Cloudflare Pages Function for /opensearch.xml
├── scripts/
│   ├── codegen.ts            # Fetch sources, parse, merge, generate bang maps
│   ├── build.ts              # Bundle + minify pipeline
│   ├── dev.ts                # Dev server with file watching, rebuild & live reload
│   ├── profile.ts            # Profiling script
│   └── start.ts              # Production server (serves pre-built dist/)
├── data/
│   ├── bangs.json            # Merged bang data (committed, updated by CI daily)
│   ├── custom-bangs.json     # Custom bang definitions
│   ├── ddg.json              # DuckDuckGo source (gitignored, fetched by codegen)
│   └── kagi.json             # Kagi source (gitignored, fetched by codegen)
├── src/
│   ├── config/
│   │   └── site.ts            # Centralized site title/tagline (current brand: ban.gs)
│   ├── pages/                 # Astro routes → static HTML (index, home, bangs, stats, contact, faq, instructions)
│   ├── components/            # Astro components (layout chrome, try-search, settings modal, etc.)
│   ├── layouts/               # Astro layouts (e.g. SiteLayout)
│   ├── env.d.ts               # Astro / ambient typings
│   ├── suggest.ts             # Bang suggestions, search suggest proxy & cookie parsing
│   ├── suggest-bang.ts        # Bang suggestion matching and scoring
│   ├── opensearch.ts          # OpenSearch XML generation
│   ├── server/
│   │   ├── handlers.ts        # Production server request handlers
│   │   └── headers.ts         # CSP and security headers (shared across all targets)
│   ├── shared/
│   │   ├── chars.ts           # Character classification helpers
│   │   ├── constants.ts       # Shared constants
│   │   ├── idb.ts             # Shared IndexedDB open helper
│   │   ├── raw-query.ts       # Raw query string parsing
│   │   ├── raw-url.ts         # Raw URL pathname and origin parsing
│   │   ├── suggest-cookie.ts  # Shared suggest cookie helpers
│   │   ├── template.ts        # Bang URL template expansion
│   │   └── trie.ts            # Radix trie lookup
│   ├── generated/             # Output of codegen (gitignored, generated from data/bangs.json)
│   │   ├── bangs-min.js       # trigger→URL map for Service Worker
│   │   ├── bangs-meta.js      # trigger→{name, domain} for UI
│   │   ├── bangs-trie.js      # radix trie for prefix-matched bang suggestions
│   │   └── *.d.ts             # TypeScript declarations for each generated .js file
│   ├── sw/
│   │   ├── sw.ts              # Service Worker lifecycle & fetch handler
│   │   ├── redirect.ts        # Bang parsing & redirect logic (zero-copy raw + decoded paths)
│   │   ├── idb.ts             # IndexedDB access, settings cache & in-memory frecency
│   │   └── frecency.ts        # Top-K frecency helpers used by SW
│   └── ui/                    # Client JS entrypoints + static assets
│       ├── app.ts             # Main app initialization & orchestration
│       ├── bangs.ts           # Bang browser page script
│       ├── theme.ts           # Theme toggle script
│       ├── stats.ts           # Local stats dashboard
│       ├── settings.ts        # Settings event wiring, shared bang search, import/export
│       ├── modal.ts           # Shared settings modal behavior + #settings route handling
│       ├── custom-bangs.ts    # Custom bang list & add form
│       ├── bang-browser.ts    # Bang listing UI helpers
│       ├── cookie.ts          # Suggest cookie management (provider, custom bangs)
│       ├── db.ts              # IndexedDB wrapper
│       ├── dom.ts             # $() selector & el() factory
│       ├── sw-bridge.ts       # notifySW() — postMessage to Service Worker
│       ├── animations.ts      # Flash & shake CSS animations
│       ├── liquid-metal.ts    # WebGL2 shader effect
│       ├── icon.svg           # App icon
│       ├── manifest.json      # PWA manifest
│       ├── opensearch.xml     # OpenSearch descriptor (copied/served per target)
│       └── _headers           # Dev/static host header hints (opensearch content-type)
├── astro.config.mjs           # Astro static site config
├── .prettierrc                # Prettier format config
├── .dockerignore              # Files excluded from Docker build context
├── Dockerfile                 # Multi-stage Docker build
├── package.json
├── uno.config.ts              # UnoCSS theme
└── LICENSE
```

## Tests

```sh
pnpm test           # run all tests
pnpm run test:e2e   # run end-to-end tests (build + Playwright)
```

Unit tests:

- `tests/redirect.test.ts` — Bang parsing, routing logic, and URL encoding
- `tests/suggest.test.ts` — Cookie parsing, bang suggestions, and provider proxying
- `tests/raw-url.test.ts` — Raw URL pathname and origin parsing
- `tests/frecency.test.ts` — Top-K frecency ordering and serialization helpers
- `tests/handlers.test.ts` — Server-side suggest handler behavior and cookie cleanup

End-to-end tests:

- `tests/e2e/site.e2e.ts` — Suggest endpoint behavior, warm/cold redirect flows, lucky redirects, and custom bang redirect scenarios

If this is your first Playwright run on a machine, install browsers once:

```sh
pnpm exec playwright install
```

## Bang codegen

`pnpm run codegen` fetches bang sources and generates the JavaScript bang maps that `build` and `dev` depend on:

1. **Fetch sources** — Downloads bang definitions from DuckDuckGo (`bang.js`) and Kagi (`bangs.json`) into `data/`
2. **Merge + validate** — Parses DDG, Kagi, and custom sources. Merges by trigger (deduplicates), validates URLs, and saves the merged result to `data/bangs.json`
3. **Generate** — Produces three JS files in `src/generated/` from the merged data:
   - `bangs-min.js` — trigger→URL map for the Service Worker
   - `bangs-meta.js` — trigger→{name, domain} for the UI
   - `bangs-trie.js` — radix trie for prefix-matched bang suggestions
   - plus matching `*.d.ts` declaration files for all generated modules

The `--from-merged` flag skips steps 1–2 and generates directly from the committed `data/bangs.json`. This is what CI builds use — no network fetch needed.

The bang data is split into two tiers so the Service Worker loads only what it needs for fast redirects, while the UI gets the full metadata for searching and display.

## Content Security Policy

CSP headers are defined in `src/server/headers.ts` — the single source of truth for all deployment targets. The page CSP and SW CSP differ:

- **Page CSP** — No `unsafe-eval`. The `script-src` value varies by target: `build.ts` uses inline script hashes, while `dev.ts`/`start.ts` use `'unsafe-inline'`
- **SW CSP** — Strict: `default-src 'self'; script-src 'self'; connect-src 'self'`. No `unsafe-eval`; SW runtime avoids eval.

On **Cloudflare Pages**, CSP is set per-path in `_headers` (not `/*`) to avoid CF Pages' additive header merging — `/*` would combine with `/sw.js`, and the browser enforces the intersection. Instead, CSP is set individually on `/`, `/index.html`, `/home.html`, `/bangs`, `/bangs.html`, `/stats`, `/stats.html`, `/contact`, `/contact.html`, `/faq`, `/faq.html`, `/instructions`, `/instructions.html`, and `/sw.js`. Base security headers (without page CSP) still apply under `/*`.

On **self-hosted** (Docker/Railway via `start.ts`), the Node server sets headers per-request, serving `SW_HEADERS` for `/sw.js` and page headers for everything else.

## Build pipeline

`pnpm run build` produces `dist/`:

1. **Bundle client scripts** — `esbuild` bundles `src/ui/app.ts`, `src/ui/bangs.ts`, `src/ui/stats.ts`, and `src/ui/theme.ts` into `dist/` (`app.js`, `bangs.js`, `stats.js`, `theme.js`). Entry bundles may split into additional small chunks; chunk fingerprints feed a **`__CACHE_VERSION__`** hash used by the Service Worker precache list.
2. **Bundle Service Worker** — `esbuild` bundles `src/sw/sw.ts` (including `bangs-min.js`) into `dist/sw.js`, with `__CACHE_VERSION__`, `__EXTRA_ASSETS__` (small hashed chunks), and `__IS_DEV__: false` injected at build time.
3. **Generate CSS** — UnoCSS scans `src/**/*.astro` and `src/ui/**/*.ts`, emitting `dist/styles.css`.
4. **Build Astro pages** — `astro build --outDir .astro-build` compiles `src/pages/` and friends into static HTML (e.g. `index.html`, `home.html`, `bangs.html`, `stats.html`, `faq.html`, `instructions.html`).
5. **Inline & minify HTML** — The Astro HTML files are run through a replace that inlines `dist/styles.css` into `<style>` (matching `<link rel="stylesheet" href="/styles.css">` from `SiteLayout`), then minified with `@minify-html/node` and written to `dist/`. The `.astro-build/` directory is removed afterward; `dist/styles.css` is deleted after inlining.
6. **Static copies** — `site.webmanifest`, `icon.svg`, and a minimal `robots.txt` are written to `dist/`.
7. **`dist/_headers`** — Regenerated with per-route CSP (script hashes from inline `<script>` blocks in the built HTML) plus `Content-Type` for `/opensearch.xml`.
8. **Pre-compress** — Qualifying static assets get Brotli-compressed `.br` siblings. The production server serves `.br` when the client supports it, falling back to uncompressed.

Build and profile regenerate bang artifacts when missing or when the merged data or generator changes. Preview and deploy use the build freshness check. Preview skips Brotli precompression for faster startup. Deploy retains the full production build.

## Frecency

The Service Worker tracks bang usage to personalize suggestion ordering. The flow:

1. **On bang redirect** — `sw.ts` calls `trackBangUsage(trigger)` in `idb.ts`, which increments an in-memory count map and regenerates a compact cookie value (top 8 bangs, format: `g:50.yt:30.w:12`). A fire-and-forget IDB write persists the counts across SW restarts
2. **Cookie sync** — `sw.ts` calls `cookieStore.set()` to write the `sf` cookie with the current frecency value. This happens on every bang redirect
3. **Suggest reads frecency** — `suggest.ts` parses the `sf` cookie (the sole source of frecency) via `parseCookie()` and passes it to `bangSuggestions()`, which boosts candidates by usage count via `effectiveScore()`

The in-memory cache (`frecencyCounts` + preformatted `frecencyCookie` string in `idb.ts`) follows the same pattern as `cachedRedirect` — loaded from IDB once on SW activate, kept in memory for the lifetime of the SW, and reset on `invalidateCache()`.

**Browser cookie behavior**: Chromium-based browsers (Chrome, Edge, Arc) send cookies with suggest requests when the site is the default search engine. Firefox-based browsers (Firefox, Zen, LibreWolf) intentionally withhold cookies from OpenSearch suggest requests as a privacy decision ([bug 1624457](https://bugzilla.mozilla.org/show_bug.cgi?id=1624457)). In those browsers, suggestions fall back to default popularity ranking. Frecency only affects suggestion ordering — it has no effect on redirects.

## Dev server

`pnpm run dev` runs the dev server with file watching and SSE-triggered live reload:

- **Codegen guard** — If `src/generated/bangs-min.js` is missing, automatically runs `pnpm run codegen --from-merged` before the first build
- **Inline builds** — Uses the same `esbuild` + UnoCSS + Astro pipeline as production, but with `__IS_DEV__: true` for the Service Worker
- **File watching** — Watches `src/` recursively via `fs.watch` with 200ms debounce. Any source change triggers a full rebuild
- **Live reload** — SSE endpoint at `/__dev/events` pushes reload events to the browser. A small script is injected into HTML responses that unregisters the Service Worker, clears all caches, and reloads the page on each rebuild

## Production server

`pnpm run start` serves the pre-built `dist/` directory with no build step, file watching, or live reload injection. Useful for testing the production build locally. Requires `pnpm run build` to have been run first.

## Site shell and settings routing

The visible site shell is Astro-first now:

- `SiteLayout.astro` owns the shared top bar, footer, settings modal, and common scripts
- `TopBar.astro` and `TrySearch.astro` receive a page-specific `settingsHref`
- settings are addressable from every page using `#settings`, for example `/#settings`, `/faq#settings`, and `/bangs#settings`
- `src/ui/modal.ts` opens/closes the modal from the hash route and removes the hash on close

The old `/settings` path is still normalized by the runtime for backward compatibility, but new links should target `#settings` on the current page.

## Branding

The current site title is configured in [`src/config/site.ts`](src/config/site.ts):

- `SITE_TITLE` — currently `ban.gs`
- `SITE_TAGLINE` — shared top-bar copy

When changing the public brand/title, update `src/config/site.ts` first, then confirm browser-facing metadata:

- `src/ui/manifest.json`
- `src/ui/opensearch.xml`
- `src/opensearch.ts`

Some content pages may still intentionally mention the live domain directly and should be reviewed separately during rebrands.

## Docker

The Dockerfile uses a multi-stage build to produce a minimal runtime image:

1. **Build stage** — Installs dependencies, runs `codegen --from-merged` to generate bang maps from `data/bangs.json`, then runs `build` to bundle and pre-compress all assets
2. **Runtime stage** — Copies `dist/`, `scripts/start.ts`, and only the source modules needed at runtime for dynamic `/suggest` and `/opensearch.xml` handling (plus generated trie data). Dev dependencies are not installed in the final image

The production server exposes `GET /health`, and the runtime image defines a Docker `HEALTHCHECK` against that endpoint.

```sh
docker build -t ban-gs .
docker run -p 3000:3000 ban-gs
```

The port is configurable via the `PORT` environment variable:

```sh
docker run -p 8080:8080 -e PORT=8080 ban-gs
```

Static assets are served with Brotli pre-compression when the client supports it, falling back to uncompressed. No runtime compression overhead.

## CI

A CI workflow (`.github/workflows/ci.yaml`) runs on every push and pull request to `master`. It runs codegen (`--from-merged`), typecheck, lint/format checks, tests, and a full build to catch issues before merge — no external fetching during CI builds.

A daily cron workflow (`.github/workflows/update-bangs.yaml`) fetches fresh bang sources from DDG and Kagi, merges them, and commits the updated `data/bangs.json` when there are changes.

## Releasing

1. Update `version` in `package.json`
2. Commit: `chore: release vX.Y.Z`
3. Tag: `git tag -a vX.Y.Z -m "vX.Y.Z"`
4. Push: `git push && git push --tags`

The release workflow (`.github/workflows/release.yaml`) handles the rest:
runs codegen (`--from-merged`), typecheck, lint/format checks, tests, build,
then creates or updates the GitHub Release.

Before pushing the multi-arch image to GHCR, the release workflow builds a local image, runs it, and requires Docker's built-in container health status to become `healthy`.
