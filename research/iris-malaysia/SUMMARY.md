# Iris matching: dropped Malaysia records (2026-12-15)

_Research output only. Nothing was added to the directory, no directory data or
site files were changed, nothing was deployed._

## Source

- Iris (HealthMetrics connector), domain Reference_Modules, tables
  `GLEM_ENGINE.GLEM_MODULES.PANEL_INFO` and `PANEL_LOCATIONS_INFO`, Malaysia only.
  Provider/branch tables only; no member, patient, employee, ticket, claim,
  guarantee-letter or billing table was queried.
- Queries and query IDs: `queries.sql`. Matching: `match_iris_malaysia.py`.
  Data retrieved 2026-12-15 (Iris syncs daily to the end of the previous day).
- Iris extract: 9,312 rows = 7,682 Malaysia panels, 9,299 branches.
  The raw extracts are kept outside git (see "Files").

## Scope (1,855 Malaysia records)

| Set | Records |
|---|---|
| Unresolved: 1,693 untouched + 57 wave-1 not found + 4 wave-1 multi-branch + 3 pilot not found + 3 pilot multi-branch | 1,760 |
| Already found (validation): 44 pilot + 51 wave-1 | 95 |

## Results

| | Ready | Needs check | Unmatched | Total |
|---|---|---|---|---|
| Unresolved | 12 | 1,745 | 3 | 1,760 |
| Validation (already found) | 1 | 94 | 0 | 95 |
| **All** | **13** | **1,839** | **3** | **1,855** |

### Why so few are Ready

Iris identifies almost every record: 1,811 resolve to one specific Iris branch
by exact name (city agrees for 1,810, state only for 1). They are held back because Iris says the
portal itself is not showing them:

| Needs check reason (all 1,839) | Records |
|---|---|
| `LOCATOR_OFF`: active, exact branch, full address, but the portal's "show on clinic locator" setting is off | 1,231 |
| `INACTIVE+LOCATOR_OFF`: panel or branch inactive and hidden | 373 |
| `INACTIVE`: panel or branch inactive | 194 |
| `MULTI_BRANCH`: several Iris branches share the name; 21 of them have only one active branch in the city | 39 |
| `NAME_VARIANT_ONLY` | 2 |

(Codes can carry `+CONFLICTS_WEB_RESULT` or `+TRAINING_NOT_SET`; counts above
group them.) Of the 1,231 hidden-but-active branches, 1,183 were last switched by
"HealthMetrics staff", 38 by "System" and 10 have no recorded change. This looks
like the reason these rows were dropped from CJ's list: the live directory follows
what the clinic locator shows. **Publishing them is a business decision, not a
data gap.**

### Validation of the 95 already-found records

- Identity: Iris agrees with the web address/type for 78; 16 conflict (7 on
  postcode, 9 on panel type: Iris lists several A&E/hospital-named providers as
  GP); 1 has no single Iris branch.
- Publishable: only 1 stays Ready (Hospital Yan). The other 94 are downgraded to
  Needs check, almost all because Iris shows them hidden or inactive.

### Unresolved: the 59 wave/pilot not found and 7 multi-branch

- Not found (60 incl. 3 pilot): Iris finds all of them; 1 Ready, 59 Needs check
  (43 locator off, 10 inactive and hidden, 4 inactive, 2 multi-branch).
- Multi-branch (7): Iris pins a single branch for all 7, but all are hidden
  (5) or inactive and hidden (2), so all are Needs check.

### Unmatched (3)

R-319 Klinik Damai 14 Jam (Muar), R-400 Klinik Dr Najwa (Bandar Seri Putra,
Kajang), R-1692 Pusat Perubatan Ar-Ridzuan (Ipoh): no Iris panel or branch with
the same or a close name.

## Rules

See the header of `match_iris_malaysia.py`. Ready requires: one Iris branch
identified by exact normalised name (branch name, or panel name with a single
branch); city or state agrees; panel and branch active; street and postcode
present; Iris type GP/Dental/Specialist/Hospital; not hidden by the locator
setting or a missing training date; no other record claims the same branch; and,
for already-found records, the web postcode and type agree. The 13 Ready records
were also checked against `src/data/providers.json`: none is already in the
directory.

## Decisions needed (Khairul)

1. The 1,231 active-but-hidden branches: keep them off the public directory
   (follow the clinic locator) or ask Provider Network (CJ) whether some should
   be shown.
2. The 567 inactive matches: exclude from the directory unless Provider Network
   says otherwise.
3. Whether to add the 13 Ready records.

## Files

- `ready.csv`, `needs-check.csv`, `unmatched.csv`, `all-records.csv` (1,855 rows,
  one bucket each), `summary.json`, `queries.sql`, `match_iris_malaysia.py`.
- Per-record evidence: Iris PANEL_ID, PANEL_LOCATION_ID, panel code, names,
  street, city, state, postcode, panel type, active flags, visibility reason and
  last change, candidate list, match method, confidence, reason, prior web
  result, query IDs, retrieval date.
- Raw Iris extracts (`iris-extract.json`, `iris-visibility.json`) are saved next
  to this folder in `raw/` on Khairul's Mac but deliberately **not committed**:
  they hold the whole Malaysia panel network, not just these records.
