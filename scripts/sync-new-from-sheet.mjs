// Daily, add-only check of the Google Sheet for providers that are not yet
// in the master (src/data/providers.json). Run by the "Sync new providers"
// GitHub Action every morning; safe to run by hand: npm run sync-new
//
// Unlike sync-data.mjs (a full merge), this script never removes or edits a
// provider. It only ADDS sheet rows whose country + name are not already in
// the master, so CJ's curated list and its corrections are never touched.
//
// src/data/sheet-ignore.json lists sheet rows that are deliberately NOT in
// the master (the rows dropped when CJ's list was adopted on 2026-09-10).
// They are skipped, so they do not come back on their own. To restore one,
// remove its key from that file (or add it with `npm run provider -- add`).
//
// Publication gate (docs/sync-gate.md): a new row is added only when it is
// complete (name, country, city, state, address with postcode, and a type of
// GP / Hospital / Dental / Specialist). Incomplete rows are HELD in
// src/data/sync-holds.json with reasons and a timestamp, and must be enriched
// from Iris (npm run resolve-holds) before they can be published. This job
// has no Iris access, so it never publishes an incomplete row.
// SYNC_REQUIRE_IRIS=1 holds every new row, complete or not, for an Iris check.
//
// Every run writes a report to docs/sync-reports/ (latest.md, <date>.md and
// cj-gaps-latest.csv).
//
// Guards:
//   - the sheet must still be publicly readable with the expected header
//   - more than SYNC_MAX_NEW new rows (default 50) aborts without writing,
//     because a sudden flood is more likely a paste mistake than real panel
//     growth; re-run with SYNC_MAX_NEW=<n> once checked
//
// Flags:
//   --file <csv>   read a local CSV export instead of the live sheet
//   --dry-run      write nothing to the master or hold log; with
//                  --report-dir <dir>, write the report there instead
//   --seed-ignore  rewrite sheet-ignore.json from every sheet row currently
//                  missing from the master (one-off setup; review the diff)
//
// When run inside GitHub Actions writes `added=<n>` and `held=<n>` (new or
// changed hold entries) to $GITHUB_OUTPUT: the workflow builds and deploys
// only when added > 0, and commits the hold log and report on every run.
import { readFile, writeFile, appendFile, mkdir, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { parse } from 'csv-parse/sync';
import { loadProviders, saveProviders, normaliseProvider } from './provider-store.mjs';
import { keyOf, norm, missingFields, recordHolds, markPublished } from './sync-gate.mjs';
import { classifyCjGaps, buildReport } from './sync-report.mjs';

const SHEET_ID = '1KgN-6huSau90xLvkQ-7e2oQwhdexdqGD5n0vz3SYfFM';
const SHEET_GID = '1218302279';
const CSV_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${SHEET_GID}`;
const EXPECTED_HEADER = 'Country,Province / State,City,Provider Name,Service Type,Address';
const repoPath = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const IGNORE_PATH = repoPath('src/data/sheet-ignore.json');
const HOLDS_PATH = repoPath('src/data/sync-holds.json');
const MAX_NEW = Number(process.env.SYNC_MAX_NEW ?? 50);
const REQUIRE_IRIS = process.env.SYNC_REQUIRE_IRIS === '1';
const argv = process.argv.slice(2);
const flag = (name) => argv.includes(name);
const option = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined);
const SEED = flag('--seed-ignore');
const DRY_RUN = flag('--dry-run');
const FILE = option('--file');
const REPORT_DIR = option('--report-dir') ?? (DRY_RUN ? null : repoPath('docs/sync-reports'));
const SOURCE = FILE ? `local file ${FILE}` : `Google Sheet ${SHEET_ID} (gid ${SHEET_GID})`;

// Malaysia time, ISO 8601 with offset.
const nowMyt = () => new Date(Date.now() + 8 * 3600e3).toISOString().replace(/\.\d+Z$/, '+08:00');
const RUN_AT = nowMyt();

let csv;
if (FILE) {
  csv = await readFile(FILE, 'utf8');
} else {
  const response = await fetch(CSV_URL, { redirect: 'follow' });
  if (!response.ok) throw new Error(`Sheet request failed: ${response.status} ${response.statusText}`);
  csv = await response.text();
}
const header = csv.replace(/^﻿/, '').split('\n', 1)[0].trim();
if (header !== EXPECTED_HEADER) {
  throw new Error(
    `Unexpected response - the sheet may no longer be publicly readable.\n` +
      `Expected header: ${EXPECTED_HEADER}\nReceived:        ${header.slice(0, 200)}`,
  );
}

// Keep the raw row next to its normalised form: normaliseProvider turns a
// blank type into "Other", and the gate must see what the sheet really says.
const rows = parse(csv.replace(/^﻿/, ''), { columns: true, skip_empty_lines: true, trim: true }).map((r) => {
  const raw = {
    name: r['Provider Name'],
    serviceType: r['Service Type'],
    address: r['Address'],
    city: r['City'],
    province: r['Province / State'],
    country: r['Country'],
  };
  return { raw, p: normaliseProvider(raw) };
});

const master = await loadProviders();
const masterKeys = new Set(master.map(keyOf));

// Sheet rows missing from the master, first occurrence of each key only.
const counts = { sheetRows: rows.length, noName: 0, repeated: 0, inMaster: 0, ignored: 0, added: 0, held: 0 };
const seen = new Set();
const missing = [];
for (const row of rows) {
  if (!row.p.name) { counts.noName++; continue; }
  const k = keyOf(row.p);
  if (masterKeys.has(k)) { counts.inMaster++; continue; }
  if (seen.has(k)) { counts.repeated++; continue; }
  seen.add(k);
  missing.push(row);
}

if (SEED) {
  const keys = missing.map((r) => keyOf(r.p)).sort();
  await writeFile(IGNORE_PATH, JSON.stringify(keys, null, '\t') + '\n');
  console.log(`Seeded ${keys.length} ignored sheet rows into src/data/sheet-ignore.json`);
  process.exit(0);
}

const ignoreKeys = new Set(JSON.parse(await readFile(IGNORE_PATH, 'utf8')));
const fresh = missing.filter((r) => !ignoreKeys.has(keyOf(r.p)));
counts.ignored = missing.length - fresh.length;

if (fresh.length > MAX_NEW) {
  console.error(`Refusing to add ${fresh.length} providers at once (limit ${MAX_NEW}). First few:`);
  for (const { p } of fresh.slice(0, 10)) console.error(`  ${p.name} — ${p.serviceType}, ${p.city}, ${p.country}`);
  console.error('Check the sheet, then re-run with SYNC_MAX_NEW set higher.');
  process.exit(1);
}

// The gate: complete rows go in, everything else is held.
const toAdd = [];
const toHold = [];
for (const { raw, p } of fresh) {
  const reasons = missingFields(raw);
  if (REQUIRE_IRIS && !reasons.length) reasons.push('awaiting Iris check (SYNC_REQUIRE_IRIS=1)');
  if (reasons.length) toHold.push({ raw, reasons, key: keyOf(p) });
  else toAdd.push(p);
}
counts.added = toAdd.length;
counts.held = toHold.length;

let holds = [];
try {
  holds = JSON.parse(await readFile(HOLDS_PATH, 'utf8'));
} catch (err) {
  if (err.code !== 'ENOENT') throw err;
}
const rec = recordHolds(holds, toHold, { now: RUN_AT, source: SOURCE });
holds = rec.holds;
const completed = markPublished(holds, new Set(toAdd.map(keyOf)), { now: RUN_AT, by: 'source row completed' });
const holdChanges = rec.added + rec.changed + completed;

if (!DRY_RUN) {
  if (toAdd.length) await saveProviders([...master, ...toAdd]);
  if (holdChanges) await writeFile(HOLDS_PATH, JSON.stringify(holds, null, '\t') + '\n');
}

const verb = DRY_RUN ? 'Would add' : 'Added';
if (toAdd.length) {
  console.log(`${verb} ${toAdd.length} new provider(s) from the sheet (${master.length + toAdd.length} total):`);
  for (const p of toAdd) console.log(`  + ${p.name} — ${p.serviceType}, ${p.city}, ${p.country}`);
} else {
  console.log(`No complete new providers in the sheet (${rows.length} rows checked, ${ignoreKeys.size} ignored).`);
}
if (toHold.length) {
  console.log(`${DRY_RUN ? 'Would hold' : 'Held'} ${toHold.length} incomplete row(s) for Iris enrichment (${rec.added} new, ${rec.changed} changed):`);
  for (const { raw, reasons } of toHold) console.log(`  ! ${raw.name} (${raw.country || 'no country'}): ${reasons.join('; ')}`);
}

// ---------- report ----------
async function irisFilledSets() {
  const keys = new Set();
  let baseline = 0;
  let baselineFile = 'research/iris-malaysia/published-*.csv';
  const dir = repoPath('research/iris-malaysia');
  let files = [];
  try {
    files = (await readdir(dir)).filter((f) => /^published-.*\.csv$/.test(f)).sort();
  } catch {}
  for (const f of files) {
    const recs = parse(await readFile(join(dir, f), 'utf8'), { columns: true, skip_empty_lines: true });
    baseline += recs.length;
    baselineFile = `research/iris-malaysia/${f}`;
    for (const r of recs) {
      keys.add(`${norm(r.country)}|${norm(r.source_name)}`);
      keys.add(`${norm(r.country)}|${norm(r.published_name)}`);
    }
  }
  const viaGate = holds.filter((h) => h.status === 'published' && h.resolved_by === 'iris');
  for (const h of viaGate) keys.add(h.key);
  return { keys, baseline, baselineFile, viaGate };
}

async function researchBuckets() {
  const map = new Map();
  try {
    const recs = parse(await readFile(repoPath('research/iris-malaysia/all-records.csv'), 'utf8'), { columns: true });
    for (const r of recs)
      map.set(`MALAYSIA|${norm(r.name)}`, { bucket: r.bucket, reason_code: r.reason_code, iris_panel_location_id: r.iris_panel_location_id });
  } catch {}
  return map;
}

if (REPORT_DIR) {
  const iris = await irisFilledSets();
  const finalMaster = DRY_RUN ? [...master, ...toAdd] : await loadProviders();
  const gaps = classifyCjGaps(rows.map((r) => r.raw), {
    masterKeys: new Set(finalMaster.map(keyOf)),
    irisFilledKeys: iris.keys,
    ignoreKeys,
    holdsByKey: new Map(holds.map((h) => [h.key, h])),
    research: await researchBuckets(),
  });
  const report = buildReport({
    runAt: RUN_AT,
    dryRun: DRY_RUN,
    source: SOURCE,
    counts,
    added: toAdd,
    master: { total: finalMaster.length, malaysia: finalMaster.filter((p) => norm(p.country) === 'MALAYSIA').length },
    holds,
    heldToday: toHold.map(({ key }) => ({ key })),
    irisFilled: { baseline: iris.baseline, baselineFile: iris.baselineFile, viaGate: iris.viaGate },
    gaps,
  });
  await mkdir(REPORT_DIR, { recursive: true });
  await writeFile(join(REPORT_DIR, 'latest.md'), report.markdown + '\n');
  await writeFile(join(REPORT_DIR, `${RUN_AT.slice(0, 10)}.md`), report.markdown + '\n');
  await writeFile(join(REPORT_DIR, 'cj-gaps-latest.csv'), report.gapsCsv);
  console.log(`Report written to ${REPORT_DIR}/latest.md (totals ${report.reconciles ? 'reconcile' : 'DO NOT reconcile'})`);
  if (!report.reconciles) process.exitCode = 1;
}

if (process.env.GITHUB_OUTPUT && !DRY_RUN) {
  await appendFile(process.env.GITHUB_OUTPUT, `added=${toAdd.length}\nheld=${holdChanges}\n`);
}
