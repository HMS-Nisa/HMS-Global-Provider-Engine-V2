// Enrich held rows (src/data/sync-holds.json) from an Iris extract and add
// the ones that pass the gate to the master. See docs/sync-gate.md.
//
//   npm run resolve-holds -- --iris <iris-extract.json> [--dry-run]
//
// <iris-extract.json> is the saved result of the provider-level Iris query in
// docs/sync-gate.md (PANEL_INFO LEFT JOIN PANEL_LOCATIONS_INFO), run through
// the HealthMetrics Iris connector by someone holding the Reference_Modules
// grant. Provider-level data only; no member or patient table is used.
//
// A held row is published only when it resolves, by exact name, to exactly one
// ACTIVE Iris branch with name, street, city, state, postcode and a publishable
// panel type, and the source city/state agrees. Every other row stays held,
// with the Iris evidence (IDs or none) and the reasons recorded. Add-only:
// nothing in the master is removed or changed, and hold entries are never
// deleted. Afterwards: npm run build-directory, review the diff, commit.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { loadProviders, saveProviders, normaliseProvider, providerKey } from './provider-store.mjs';
import { buildIrisIndex, resolveWithIris, keyOf } from './sync-gate.mjs';

const argv = process.argv.slice(2);
const option = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined);
const IRIS = option('--iris');
const DRY_RUN = argv.includes('--dry-run');
const HOLDS_PATH = option('--holds') ?? fileURLToPath(new URL('../src/data/sync-holds.json', import.meta.url));
if (!IRIS) {
  console.error('Usage: npm run resolve-holds -- --iris <iris-extract.json> [--dry-run]');
  process.exit(1);
}

const now = new Date(Date.now() + 8 * 3600e3).toISOString().replace(/\.\d+Z$/, '+08:00');
const extract = JSON.parse(await readFile(IRIS, 'utf8'));
if (!Array.isArray(extract.data) || !extract.query_id) throw new Error('Not an Iris run_query result (needs query_id and data).');
const index = buildIrisIndex(extract.data);
const holds = JSON.parse(await readFile(HOLDS_PATH, 'utf8'));
const master = await loadProviders();
const nameCity = (p) => `${p.name.toUpperCase()}|${p.city.toUpperCase()}`;
const taken = { key: new Set(master.map(providerKey)), cn: new Set(master.map(keyOf)), nc: new Set(master.map(nameCity)) };

const fresh = [];
const tally = { published: 0, held: 0, superseded: 0 };
for (const h of holds) {
  if (h.status !== 'held') continue;
  const res = resolveWithIris(h, index, { now, queryId: extract.query_id });
  h.iris = res.evidence;
  h.updated_at = now;
  if (!res.eligible) {
    h.reasons = res.reasons;
    tally.held++;
    console.log(`  held  ${h.source_row['Provider Name']}: ${res.reasons.join('; ')}`);
    continue;
  }
  const p = normaliseProvider(res.provider);
  if (taken.key.has(providerKey(p)) || taken.cn.has(keyOf(p)) || taken.nc.has(nameCity(p))) {
    Object.assign(h, { status: 'superseded', reasons: ['already in the master'] });
    tally.superseded++;
    console.log(`  skip  ${p.name}: already in the master`);
    continue;
  }
  taken.key.add(providerKey(p)); taken.cn.add(keyOf(p)); taken.nc.add(nameCity(p));
  fresh.push(p);
  Object.assign(h, { status: 'published', resolved_by: 'iris', reasons: [], published: p });
  tally.published++;
  console.log(`  + ${p.name} — ${p.serviceType}, ${p.city}, ${p.province} (branch ${res.evidence.panel_location_id})`);
}

if (!DRY_RUN) {
  if (fresh.length) await saveProviders([...master, ...fresh]);
  await writeFile(HOLDS_PATH, JSON.stringify(holds, null, '\t') + '\n');
}
console.log(
  `${DRY_RUN ? '[dry run] ' : ''}Iris query ${extract.query_id}: ${tally.published} published, ` +
    `${tally.held} still held, ${tally.superseded} already in the master. Master ${master.length} -> ${master.length + fresh.length}.`,
);
if (fresh.length && !DRY_RUN) console.log('Next: npm run build-directory, review the diff, commit.');
