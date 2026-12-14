# Iris route (Malaysia): access check and scope reconciliation

_Date: 2026-12-14 (MYT). Research note only: nothing was added to the
directory, no directory data or site files were changed, nothing was
deployed._

## 1. Iris access

- The HealthMetrics Iris connector (iris.healthmetrics.com/mcp) is connected
  and responds (`describe_data`, `saved_queries`, `run_query` available).
- `describe_data` (with and without a topic filter) returned no domains:
  "You have no data modules granted in Iris." `saved_queries` (QUERY)
  returned 0 queries.
- Iris states that organisation addresses (panel/provider STREET, CITY,
  STATE, POSTCODE) are queryable in principle, so the gap is the grant, not
  the data. No table names, fields or coverage could be confirmed.
- No matching was done. No web search or PDF route was used as a fallback.

## 2. Access request DPO-303

- Tool: Iris `request_module`. Result: `status: submitted`, Jira
  **DPO-303**, Snowflake log ok. Confirmation message: "Module request
  logged to Jira DPO-303."
- No approver, owning team or ETA was shown. The form has only module name
  and description, so CJ is named in the description.
- Module name submitted: `Malaysia panel/provider directory (provider-level, read-only)`
- Description submitted (verbatim):

> Requesting read-only access to provider-level Malaysia panel/provider data only. No member- or patient-level data is needed or requested.
>
> Fields needed: provider/clinic name; address (street, city, state, postcode); panel type; branch identifiers (e.g. provider ID, branch/outlet code, parent/group ID); and active/status flag if available.
>
> Justification: CJ suggested (and is the suggester/approver for) using Iris to fill the missing address and panel type for the Malaysia Global Provider directory records that were dropped for missing address and/or panel type, so that complete panels can appear on the Global Provider platform (global.healthmetrics.com). About 1,855 Malaysia records are in scope (1,805 in the research all-records.json plus a 50-record pilot). Iris data would be used for provider-level matching only (name, address, panel type, branch), with results reviewed and approved by Khairul (VP of Revenue) before anything is added to the directory.
>
> Requested by: Khairul (khairul@healthmetrics.com). Suggested/approved by: CJ.

## 3. Reconciled Malaysia scope

Sources: `src/data/sheet-ignore.json`, `research/full/all-records.json`,
`research/full/batches/`, `research/full/results/`,
`research/pilot-50-results.json`. Names compared with the same
normalisation as `scripts/sync-new-from-sheet.mjs` (upper case,
non-alphanumerics to spaces).

| Set | Count |
|---|---|
| `sheet-ignore.json` | 1,910 = 1,909 Malaysia + 1 China |
| `all-records.json` | 1,813 = 1,805 Malaysia (`source: dropped`) + 8 Indonesia/Singapore (`source: live`, ids 1–8) |
| Pilot | 50 Malaysia (not in `all-records.json`; all 50 in the ignore list) |
| **Malaysia in scope** | **1,855 = 50 pilot + 112 wave 1 + 1,693 untouched** |

- Wave 1 is ids 1–120 (`results/batch-001` to `batch-012`), so it includes
  the 8 Indonesia/Singapore records. Malaysia in wave 1 = 112, and
  Malaysia untouched = 1,805 − 112 = **1,693** (the earlier 1,693 figure is
  correct; an interim 1,685 figure was wrong).
- All 1,805 dropped records and all 50 pilot records are in the ignore list.

| Malaysia only | Found (`open`) | Not found | Multi-branch (`ambiguous`) |
|---|---|---|---|
| Pilot (50) | 44 | 3 | 3 |
| Wave 1 (112) | 51 | 57 | 4 |

Wave 1 including Indonesia/Singapore is 53 / 59 / 8 (the figure quoted
before). The wave-1 not-found results remain unreliable (web search limit
hit mid-wave).

## 4. The 47-row gap and 54 unexplained Malaysia rows

1,910 (ignore list) − 1,855 (Malaysia in research) − 1 (China) − 8
(Indonesia/Singapore, not from the ignore list) = 47 vs 1,863.

54 Malaysia ignore-list rows are not in the research files. **Reason
unverified**: the source Google Sheet could not be read (docs.google.com is
blocked by the network allowlist in both shells). Working hypothesis only:
they already had an address and panel type, so they did not meet the
"missing" filter. **Decision pending (Khairul): include in scope or not.**

<details><summary>The 54 rows (ignore-list keys, MALAYSIA|…)</summary>

- HOSPITAL AR RIDZUAN
- HOSPITAL BERSALIN RAZIF SDN BHD
- HOSPITAL LAM WAH EE
- HOSPITAL SERI BOTANI
- HOSPITAL UMRA
- HOSPITAL WANITA KANAK KANAK NALURI
- HS MEDICLINIC SURGERY SHAH ALAM
- JOY PHYSIOTHERAPY AND WELLNESS CENTRE
- KELINIK NG
- KLINIK AL FATEH AYER HITAM
- KLINIK ANSSHI DAN SURGERI
- KLINIK ARIVA HEALTHCARE
- KLINIK DAN SUREGRI SURIA
- KLINIK DR AMAN RESIDENSI UTMKL
- KLINIK DR NAJWA TAMAN AWANI
- KLINIK FAMILY E MEDIC
- KLINIK GIYAD
- KLINIK HAIFA MUAR
- KLINIK HARMONI BERTAM
- KLINIK KLEBANG
- KLINIK MAKMUR BT
- KLINIK MEDIXEL
- KLINIK MUSLIMAH
- KLINIK MUTIARA SENAWANG
- KLINIK NOOR HAJAR JALAN PINANG
- KLINIK PERGIGIAN ALPHA DENTAL
- KLINIK PERGIGIAN DR EMMA SAZ WAKAF CHE YEH
- KLINIK PERGIGIAN DR LEEN
- KLINIK PERGIGIAN NUR AIN MELAKA RAYA
- KLINIK PERGIGIAN Q M DENTAL KAJANG
- KLINIK PERGIGIAN SURIANI SERI KEMBANGAN
- KLINIK PERUBATAN TANAH MELAYU CAWANGAN GEORGETOWN
- KLINIK SAFWA TUMPAT
- KLINIK SATOK
- KLINIK SELVAM
- KLINIK SRI KRISHNA
- KLINIK SYED BADARUDDIN CHUKAI
- KLINIK UNIQ
- KLINIK VIJAY BAGAN SERAI
- KLINIK WARISAN KITA 24 JAM
- KLINIK WIRA MEDIK SDN BHD
- MEDIKLINIK NUSA TOK BALI
- MENARA MEDICAL CLINIC KLIA2
- O2 KLINIK BATU KAWAN
- POLIKLINIK AMALMEDIK CHERAS
- POLIKLINIK AMAYA
- POLIKLINIK AZZAHRA
- POLIKLINIK CGI TRADERS SQUARE
- POLIKLINIK HIGHLAND BUKIT BERUNTUNG
- POLIKLINIK PERMAI ALOR SETAR 24 JAM
- PRIMER CHERANG CLINIC TAIPING
- QUALITAS HEALTH KLINIK ISHA
- SMILE HAVEN DENTAL CLINIC
- TGGD MEDICAL CLINIC SDN BHD

</details>

## 5. PDF hybrid route: preparation only

- Status: not started. No PDFs downloaded, no web searches run. Iris remains
  the primary route once DPO-303 is granted; the PDF route is a fallback for
  records Iris leaves unmatched.
- Claude in Chrome extension: connected again (Browser 1, macOS, v1.0.110,
  checked 2026-12-14). No pages were opened, so the earlier block is not
  re-tested. Shell downloads are blocked by the allowlist, so downloads
  would go through Chrome, with approval per download.
- Inputs identified (PDF sources already used in pilot + wave 1, records
  citing each):
  - 9: MiCare Panel GP List, Aug 2023 (visa.educationmalaysia.gov.my)
  - 6: HLMT MediExpress panel clinic listing, 3 Sep 2025 (hlmtakaful.com.my)
  - 6 + 1 + 1: Great Eastern clinic listings 24 Oct 2026, 23 Sep 2026 and 24-hour list (greateasternlife.com)
  - 2: MOH PMC Selangor list, Dec 2020 (hq.moh.gov.my)
  - 2: Liberty IHP Malaysia panel (libertyinsurance.com.sg)
  - 1 each: PruBSN agency panel Aug 2026, MOH private hospitals 2022, UMS panel 2019, JKN Kedah 2025, Selangor vaccination centres 2021
- Proposed run (needs approval): download the ~6 current insurer/TPA lists,
  extract tables locally, match only Iris-unmatched records with the same
  Ready / Needs check / Unmatched rules; treat pre-2023 lists as
  corroboration only.

## Next steps

1. Data team grants the DPO-303 module; re-run the Iris feasibility gate
   (Step 0) and continue to validation and matching.
2. Khairul decides on the 54 rows.
3. PDF route stays parked until Iris results are in.
