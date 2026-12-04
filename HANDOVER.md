# HANDOVER

_Updated: 2026-08-24_

## What this is
Public provider directory for HealthMetrics' global network of direct-contract facilities (hospitals, GPs, dental, specialists). Astro 5 + Tailwind static site, single page (`src/pages/index.astro`) with client-side JS filtering over ~8.8k rows in `src/data/providers.csv`. Deployed on Netlify at https://global.healthmetrics.com (SITE_URL pinned in `netlify.toml`).

## Current task
Fix stale filter dropdowns after browser back/forward navigation (pageshow re-sync in index.astro — coded, uncommitted).

## Done
- Full directory UI: search, country/province/city cascading dropdowns, Service Type filter (Hospital first, defaults to Hospital), badges, batched "load more" grid
- Provider data moved from build-time Google Sheet fetch into repo (`src/data/providers.csv`); `npm run sync-data` refreshes from the sheet with guards against HTML-error-page overwrites and zero-row parses (`scripts/sync-data.mjs`)
- SEO: canonical/OG tags, robots.txt, sitemap, JSON-LD (Organization + CollectionPage with 50-item ItemList sample) — all gated on SITE_URL
- Analytics: Microsoft Clarity live (`xtd9vn6v4x` in netlify.toml); GA4 custom events wired (`directory_search`, `directory_filter`, `directory_reset`, `directory_load_more`, `provider_map_click`, `outbound_click`) but no-op until PUBLIC_GA4_ID is set
- Uncommitted: `pageshow` listener in `src/pages/index.astro` (+12 lines at ~line 616) that re-runs `updateDropdownOptions('init')` + `applyFilters()` + `renderGrid()` because browsers restore JS-built `<select>` values on history navigation without firing change events, desyncing controls from the grid

## Next
Verify the pageshow fix (run `npm run dev` — dev server config uses port 4323 per `.claude/launch.json` — navigate away and back, confirm dropdowns match grid), then commit `src/pages/index.astro`.

## Blockers / decisions
- PUBLIC_GA4_ID not yet set (commented out in `netlify.toml`) — needs a dedicated GA4 property created (do NOT reuse the ocha.health property, per `.env.example`); until then GA4 events are no-ops
- Data updates are manual by design: edit/sync `src/data/providers.csv`, review diff, commit, push — the Google Sheet is upstream but no longer read at build time
- README says GA4 conversions should be marked in GA4 Admin and Google Search Console verification is a pending dashboard task (only source of search impressions/queries)
