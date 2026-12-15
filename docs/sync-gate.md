# Publication gate, Iris enrichment and the daily sync report

Agreed with Khairul on 2026-12-15. Applies to every new provider, whatever the
source (Google Sheet, SharePoint workbook, a manual request).

## The rule

1. **Complete rows only.** A new provider enters the directory master
   (`src/data/providers.json`, which the build embeds in the directory page)
   only if it has a name, country, city, state, an address with a postcode
   (5 digits in Malaysia and Indonesia, 6 in Singapore) and a panel type of
   GP, Hospital, Dental or Specialist.
2. **Incomplete rows are enriched from Iris first.** Provider-level tables
   only: `Reference_Modules` `PANEL_INFO` and `PANEL_LOCATIONS_INFO`. No
   member, patient, employee, ticket, claim, guarantee-letter or billing table.
3. **Held, never published,** when after enrichment the row is still missing a
   field, is inactive in Iris (branch or provider), matches several branches
   with no unique city, only matches by a name variant, is not in Iris, lacks a
   country, or has a non-publishable type (for example Optical, Pharmacy).
   Only an exact-name match to one active, complete branch whose city or state
   agrees with the source is published.
4. **Every hold is logged** in `src/data/sync-holds.json` with its reasons, the
   six source columns, the Iris evidence (query ID, method, panel and branch
   IDs, or none) and timestamps. Entries are never deleted; their status moves
   from `held` to `published` (or `superseded` if the provider was added some
   other way).
5. **Add-only.** Nothing in the master is removed or changed. `npm run
   sync-data` (the full merge) must not be run against the Sheet: the Sheet
   still has blank rows that would overwrite or remove curated data.

## How it runs

| Step | Who / where | What it does |
|---|---|---|
| `npm run sync-new` | GitHub Action "Sync new providers", daily 09:00 MYT | Reads the Sheet (public CSV export). Skips rows already in the master and rows on `sheet-ignore.json`. Adds complete rows; holds the rest. Writes the report. Deploys only when rows were added. |
| `npm run resolve-holds -- --iris <extract.json>` | A person or Claude session with the Iris connector and the Reference_Modules grant | Applies the Iris rules to every held row, adds the ones that pass, records evidence for the rest. Then `npm run build-directory`, review, commit, deploy. |
| `npm test` | Locally and at the start of the Action | Unit tests for the rules plus dry runs of both scripts against the real master (they assert nothing is written). |

The GitHub Action has no Iris access (Iris is reached through a signed-in
connector, not a service account), so it can only hold. Complete Sheet rows
are trusted as before; set `SYNC_REQUIRE_IRIS=1` in the workflow to hold
every new row for an Iris check instead.

Dry runs: `node scripts/sync-new-from-sheet.mjs --file sheet.csv --dry-run
--report-dir /tmp/report` and `npm run resolve-holds -- --iris x.json --dry-run`.

### Iris query for resolve-holds

Run with the HealthMetrics Iris connector (`run_query`) and save the whole
JSON result (it must keep `query_id` and `data`):

```sql
SELECT p.PANEL_ID, p.PANEL_NAME, p.PANEL_CODE, p.PANEL_TYPE, p.PANEL_COUNTRY, p.PANEL_STATE,
       p.PANEL_CITY, p.IS_ACTIVE AS PANEL_IS_ACTIVE, p.PANEL_LOCATION_COUNT,
       l.PANEL_LOCATION_ID, l.PANEL_LOCATION_NAME, l.STREET, l.CITY, l.STATE, l.POSTCODE,
       l.COUNTRY_CODE, l.IS_ACTIVE AS LOCATION_IS_ACTIVE, l.IS_SHOWN_TO_MEMBERS
FROM GLEM_ENGINE.GLEM_MODULES.PANEL_INFO p
LEFT JOIN GLEM_ENGINE.GLEM_MODULES.PANEL_LOCATIONS_INFO l ON l.PANEL_ID = p.PANEL_ID
WHERE p.PANEL_COUNTRY IN ('MY','ID','SG') OR l.COUNTRY_CODE IN ('MY','ID','SG')
ORDER BY p.PANEL_ID, l.PANEL_LOCATION_ID;
```

The extract holds the whole panel network, so keep it out of git (the
2026-12-15 extract is in `research/iris-malaysia/raw/`, untracked).

## The daily report

Written by every `sync-new` run to `docs/sync-reports/`:

- `latest.md` and `<YYYY-MM-DD>.md`: run time (MYT), source, totals that
  reconcile to the number of Sheet rows read, then
  1. **Eligible / live**: providers added this run (names, type, city, state)
     and the directory totals;
  2. **Iris-filled**: providers completed from Iris (the 2026-12-15 batch,
     listed in `research/iris-malaysia/published-2026-12-15.csv`, plus any
     added through `resolve-holds`, by name);
  3. **Held / needs check**: every held row with reasons, Iris evidence and
     first-seen date;
  4. **CJ gaps**: Sheet rows missing a required field, by status (Iris-filled
     in the directory, held, dropped via the ignore list with the Iris
     outcome from `research/iris-malaysia/all-records.csv`) and by missing
     field.
- `cj-gaps-latest.csv`: every CJ gap by name.

The Action also copies `latest.md` into the run summary on GitHub. The run
fails if the totals do not reconcile.

**Pending (2026-12-15):** the workflow that commits the hold log and report is
in `docs/sync-gate-workflow.yml`, because `.github/` could not be written from
Cowork. Until it is copied over `.github/workflows/sync-provider-data.yml`, the
daily job still applies the gate (incomplete rows are never added), but the
hold log and report it writes are not committed back.

Only provider-level data appears in the log and reports: clinic names, types,
cities, states and addresses. No member, patient or contact data.
