# HMS Global Provider — STATE

**Last updated:** 2026-10-08 (MYT) — created. `HANDOVER.md` (untracked, updated 2026-08-24) remains the narrative handover and is accurate except where noted below.

## What it is

Public provider directory for HealthMetrics' global network of direct-contract facilities (hospitals, GPs, dental, specialists). Astro 5 + Tailwind static site, single page (`src/pages/index.astro`) with client-side JS filtering over the committed CSV `src/data/providers.csv`.

- **Live:** https://global.healthmetrics.com (HTTP 200) — **Netlify** (confirmed via `server: Netlify` + `x-nf-request-id` response headers; the Netlify *project name* is not recorded in `netlify.toml` and there is no `.netlify/state.json`, so it is unverified here)
- **Repo:** `origin` = `HMS-Nisa/HMS-Global-Provider-Engine-V2`

## What's built / current state (verified 2026-10-08 ~11:55 MYT)

- **The live site matches `origin/main`, not the local clone.** `origin/main` HEAD is `88e8003` (2026-09-10 "Replace provider directory with CJ's completed master list") with **8,127** provider rows and 8,126 non-empty addresses.
  Verified by extracting the deployed page's inlined `window.SERVER_DATA` blob: **8,127 entries**, 8,126 with an address, and the **name set matches `origin/main`'s CSV exactly** (case-normalised: 0 only-live, 0 only-main; `live[0].address === main[0].Address`).
- **Local clone is 11 commits behind `origin/main`** and its working-tree CSV holds only **7,918** rows (the pre-CJ list). That is the local clone being stale, **not** the live site being stale.
- **Correcting an earlier misread:** the live HTML shows no address text and no `displayAddress` string because facility cards are **rendered client-side** by `renderGrid()` from that data blob. Address rendering *is* live. Do not conclude the live site is behind from a raw HTML grep.
- **Full feature set is live:** search, country/province/city cascading dropdowns, Service Type filter (Hospital first, defaults to Hospital), badges, batched "load more" grid, blank-address cards falling back to a Map link.
- **SEO:** canonical + OG tags, `robots.txt`, sitemap, JSON-LD (Organization + CollectionPage with a 50-item ItemList sample) — `numberOfItems: 8127` confirmed in the live page. All gated on `SITE_URL`.
- **Analytics:** Microsoft Clarity live (`xtd9vn6v4x`, pinned in `netlify.toml`). GA4 custom events wired (`directory_search`, `directory_filter`, `directory_reset`, `directory_load_more`, `provider_map_click`, `outbound_click`) but **no-op until `PUBLIC_GA4_ID` is set**.
- **Uncommitted local change:** `src/pages/index.astro` +12 lines — a `pageshow` listener that re-runs `updateDropdownOptions('init')` + `applyFilters()` + `renderGrid()` + resets `visibleLimit`. Fixes desynced filter dropdowns after browser back/forward. **This fix is not on `origin/main` and not deployed.**
- `HANDOVER.md` is untracked.
- `npm run build` succeeds (a sitemap warning appears locally where `SITE_URL` is unset; it is pinned in `netlify.toml`).
- A **second, older clone** exists at `~/Documents/Projects/HMS/HMS Global Provider Network/HMS-Global-Provider-Engine-V2` (HEAD `098dda0`). Use this one.

## In progress

- Verifying the uncommitted `pageshow` filter-desync fix on 2026-08-24's task list, then committing it.
- Deciding how the local `main` catches up to `origin/main` (11 behind) — the local CSV is 209 rows short of what is live.

## Next up

1. Verify the `pageshow` fix (`npm run dev`, navigate away and back, confirm dropdowns match the grid), then commit `src/pages/index.astro`.
2. `git pull` / fast-forward local `main` to `origin/main` (`88e8003`) so the local clone stops disagreeing with production.
3. Create a dedicated GA4 property and set `PUBLIC_GA4_ID` (currently commented out in `netlify.toml`); until then GA4 events are no-ops. **Do not reuse the ocha.health property** (per `.env.example`).
4. Commit `HANDOVER.md` (currently untracked).
5. Google Search Console verification — the only source of search impressions/queries; noted as a pending dashboard task in `README.md`.

## How to run / test / deploy

```bash
npm install
npm run dev          # astro dev — dev server runs on port 4323 per .claude/launch.json
npm run build        # astro build
npm run preview
npm run sync-data    # refresh src/data/providers.csv from the source Google Sheet
```

**Deploy:** Netlify, `npm run build` → publish `dist`. `SITE_URL`, `PUBLIC_CLARITY_ID` (and optionally `PUBLIC_GA4_ID`) are pinned in `[build.environment]` in `netlify.toml`. These are public client-side IDs that ship in the served HTML — **never put secrets there**.

**Data flow is manual by design.** The directory CSV is committed to the repo, not fetched at build time. `sync-data` (`scripts/sync-data.mjs`) pulls from Google Sheet `1KgN-6huSau90xLvkQ-7e2oQwhdexdqGD5n0vz3SYfFM` (gid `1218302279`), with guards against HTML-error-page overwrites and zero-row parses, and asserts the header `Country,Province / State,City,Provider Name,Service Type,Address`. Edit or sync → review the diff → commit → push. The Google Sheet is upstream but is no longer read at build time.

## Open questions

1. **`origin/main` is a completed-looking data replacement, but the local clone never caught up and carries the only copies of a real bug fix.** Which is authoritative going forward, and does the `pageshow` fix need rebasing onto `88e8003`?
2. `HANDOVER.md` says the CSV holds "~8.8k rows"; the real figures are 7,918 (local) / 8,127 (origin/main / live). Its "Deployed on Netlify at global.healthmetrics.com" claim is correct.
3. The second stale clone (`~/Documents/Projects/...`) — delete it?
4. Is `netlify.toml`-pinned config the only deploy config, or does the Netlify UI hold a second `PUBLIC_GA4_ID`?
