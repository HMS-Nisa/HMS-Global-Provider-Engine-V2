# Daily sync report: 2026-12-25

- Run: 2026-12-25T15:12:22+08:00
- Source: Google Sheet 1KgN-6huSau90xLvkQ-7e2oQwhdexdqGD5n0vz3SYfFM (gid 1218302279)
- Provider-level data only (clinic names, types, addresses). No member or patient data.

## Totals (reconciled)

| Sheet rows this run | Count |
|---|---|
| Already in the directory | 9286 |
| Added (eligible, complete) | 0 |
| Held (incomplete / needs check) | 0 |
| Skipped: on the ignore list | 641 |
| Skipped: repeated row in the sheet | 4 |
| Skipped: no provider name | 0 |
| **Total sheet rows** | **9931** (reconciles) |

Directory after this run: 9410 providers, 6365 in Malaysia.

## 1. Eligible / live

0 added this run.

## 2. Iris-filled

1274 providers in the directory were completed from Iris: 1274 in the 2026-12-15 batch (names in `research/iris-malaysia/published-multi-branch-2026-12-16.csv`) and 0 through the gate.

## 3. Held / needs check

0 held in `src/data/sync-holds.json` (0 seen in today's sheet). Held rows are never published until Iris resolves them to one active, complete branch.

## 4. CJ gaps (incomplete in the source sheet)

8352 sheet rows are missing at least one required field. Full list: `docs/sync-reports/cj-gaps-latest.csv`.

| Where the row stands | Rows |
|---|---|
| in directory (sheet row incomplete) | 6451 |
| Iris-filled in directory | 1270 |
| dropped (ignore list) | 631 |

| Missing in the sheet | Rows |
|---|---|
| missing postcode | 6401 |
| missing address | 1951 |
| missing panel type | 1951 |

