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
// Guards:
//   - the sheet must still be publicly readable with the expected header
//   - more than SYNC_MAX_NEW new rows (default 50) aborts without writing,
//     because a sudden flood is more likely a paste mistake than real panel
//     growth; re-run with SYNC_MAX_NEW=<n> once checked
//
// --seed-ignore  rewrite sheet-ignore.json from every sheet row currently
//                missing from the master (one-off setup; review the diff)
//
// Prints a summary, and when run inside GitHub Actions writes `added=<n>`
// to $GITHUB_OUTPUT so the workflow only builds and deploys on a change.
import { readFile, writeFile, appendFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { parse } from 'csv-parse/sync';
import { loadProviders, saveProviders, normaliseProvider } from './provider-store.mjs';

const SHEET_ID = '1KgN-6huSau90xLvkQ-7e2oQwhdexdqGD5n0vz3SYfFM';
const SHEET_GID = '1218302279';
const CSV_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${SHEET_GID}`;
const EXPECTED_HEADER = 'Country,Province / State,City,Provider Name,Service Type,Address';
const IGNORE_PATH = fileURLToPath(new URL('../src/data/sheet-ignore.json', import.meta.url));
const MAX_NEW = Number(process.env.SYNC_MAX_NEW ?? 50);
const SEED = process.argv.includes('--seed-ignore');

// Identity for this check: country + name. City/province are left out on
// purpose: older sheet rows have Malaysian city and state swapped, which
// would otherwise make hundreds of existing providers look new.
const norm = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
const keyOf = (p) => `${norm(p.country)}|${norm(p.name)}`;

const response = await fetch(CSV_URL, { redirect: 'follow' });
if (!response.ok) throw new Error(`Sheet request failed: ${response.status} ${response.statusText}`);
const csv = await response.text();
const header = csv.split('\n', 1)[0].trim();
if (header !== EXPECTED_HEADER) {
  throw new Error(
    `Unexpected response - the sheet may no longer be publicly readable.\n` +
      `Expected header: ${EXPECTED_HEADER}\nReceived:        ${header.slice(0, 200)}`,
  );
}

const sheet = parse(csv, { columns: true, skip_empty_lines: true, trim: true })
  .map((r) =>
    normaliseProvider({
      name: r['Provider Name'],
      serviceType: r['Service Type'],
      address: r['Address'],
      city: r['City'],
      province: r['Province / State'],
      country: r['Country'],
    }),
  )
  .filter((p) => p.name && p.country);

const master = await loadProviders();
const masterKeys = new Set(master.map(keyOf));

// Sheet rows missing from the master, first occurrence of each key only.
const seen = new Set();
const missing = sheet.filter((p) => {
  const k = keyOf(p);
  if (masterKeys.has(k) || seen.has(k)) return false;
  seen.add(k);
  return true;
});

if (SEED) {
  const keys = missing.map(keyOf).sort();
  await writeFile(IGNORE_PATH, JSON.stringify(keys, null, '\t') + '\n');
  console.log(`Seeded ${keys.length} ignored sheet rows into src/data/sheet-ignore.json`);
  process.exit(0);
}

const ignore = new Set(JSON.parse(await readFile(IGNORE_PATH, 'utf8')));
const fresh = missing.filter((p) => !ignore.has(keyOf(p)));

if (fresh.length > MAX_NEW) {
  console.error(`Refusing to add ${fresh.length} providers at once (limit ${MAX_NEW}). First few:`);
  for (const p of fresh.slice(0, 10)) console.error(`  ${p.name} — ${p.serviceType}, ${p.city}, ${p.country}`);
  console.error('Check the sheet, then re-run with SYNC_MAX_NEW set higher.');
  process.exit(1);
}

if (fresh.length) {
  await saveProviders([...master, ...fresh]);
  console.log(`Added ${fresh.length} new provider(s) from the sheet (${master.length + fresh.length} total):`);
  for (const p of fresh) console.log(`  + ${p.name} — ${p.serviceType}, ${p.city}, ${p.country}`);
} else {
  console.log(`No new providers in the sheet (${sheet.length} rows checked, ${ignore.size} ignored).`);
}

if (process.env.GITHUB_OUTPUT) {
  await appendFile(process.env.GITHUB_OUTPUT, `added=${fresh.length}\n`);
}
