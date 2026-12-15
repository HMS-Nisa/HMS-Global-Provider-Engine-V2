// End-to-end dry runs of the daily sync and the Iris resolver against the
// real master, with fixture inputs. Dry runs write nothing to the master or
// the hold log; the test checks that by hashing them before and after.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('..', import.meta.url));
const at = (p) => join(repo, p);
const hash = (p) => (existsSync(p) ? createHash('sha256').update(readFileSync(p)).digest('hex') : 'absent');
const master = JSON.parse(readFileSync(at('src/data/providers.json'), 'utf8'));
const normKey = (p) => `${p.country}|${p.name}`.toUpperCase().replace(/[^A-Z0-9|]+/g, ' ').replace(/ ?\| ?/g, '|').replace(/\s+/g, ' ').trim();
const masterKeys = new Set(master.map(normKey));
const ignoreKey = JSON.parse(readFileSync(at('src/data/sheet-ignore.json'), 'utf8')).find((k) => k.startsWith('MALAYSIA|') && !masterKeys.has(k));
const inMaster = master.find((p) => p.country === 'MALAYSIA');
const q = (s) => `"${String(s).replace(/"/g, '""')}"`;

test('sync-new dry run: complete row added, incomplete rows held, totals reconcile, nothing written', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sync-gate-'));
  const rows = [
    ['Country', 'Province / State', 'City', 'Provider Name', 'Service Type', 'Address'],
    [inMaster.country, inMaster.province, inMaster.city, inMaster.name, inMaster.serviceType, inMaster.address],
    ['MALAYSIA', 'SELANGOR', 'SHAH ALAM', ignoreKey.split('|')[1], '', ''],
    ['MALAYSIA', 'SELANGOR', 'SHAH ALAM', 'Klinik Ujian Gate Satu', 'GP', 'NO 1, JALAN UJIAN, 40000 SHAH ALAM'],
    ['MALAYSIA', 'SELANGOR', 'SHAH ALAM', 'Klinik Ujian Gate Satu', 'GP', 'NO 1, JALAN UJIAN, 40000 SHAH ALAM'],
    ['MALAYSIA', 'JOHOR', 'KULAI', 'Klinik Ujian Gate Dua', '', ''],
    ['', '', 'IPOH', 'Klinik Ujian Gate Tiga', 'GP', 'NO 3, JALAN UJIAN, 30000 IPOH'],
    ['', '', '', '', '', ''],
  ];
  const csvPath = join(dir, 'sheet.csv');
  writeFileSync(csvPath, [rows[0].join(',')].concat(rows.slice(1).map((r) => r.map(q).join(','))).join('\n') + '\n');
  const before = [hash(at('src/data/providers.json')), hash(at('src/data/sync-holds.json'))];
  const out = execFileSync(process.execPath, [at('scripts/sync-new-from-sheet.mjs'), '--file', csvPath, '--dry-run', '--report-dir', join(dir, 'report')], { encoding: 'utf8', env: { ...process.env, GITHUB_OUTPUT: '' } });
  assert.match(out, /Would add 1 new provider/);
  assert.match(out, /Would hold 2 incomplete row/);
  assert.match(out, /Klinik Ujian Gate Dua \(MALAYSIA\): missing address; missing panel type/);
  assert.match(out, /Klinik Ujian Gate Tiga \(no country\): missing country; missing state/);
  assert.match(out, /totals reconcile/);
  const report = readFileSync(join(dir, 'report', 'latest.md'), 'utf8');
  for (const line of ['| Already in the directory | 1 |', '| Added (eligible, complete) | 1 |', '| Held (incomplete / needs check) | 2 |',
    '| Skipped: on the ignore list | 1 |', '| Skipped: repeated row in the sheet | 1 |', '| Skipped: no provider name | 1 |', '| **Total sheet rows** | **7** (reconciles) |'])
    assert.ok(report.includes(line), line);
  assert.ok(readFileSync(join(dir, 'report', 'cj-gaps-latest.csv'), 'utf8').includes('Klinik Ujian Gate Dua'));
  assert.deepEqual([hash(at('src/data/providers.json')), hash(at('src/data/sync-holds.json'))], before, 'dry run must not write');
});

test('resolve-holds dry run: publishes only the active single-branch match', () => {
  const dir = mkdtempSync(join(tmpdir(), 'resolve-'));
  const holdsPath = join(dir, 'holds.json');
  const mk = (name, city) => ({ key: `MALAYSIA|${name.toUpperCase()}`, status: 'held', reasons: ['missing address'], source: 'test',
    source_row: { Country: 'MALAYSIA', 'Province / State': 'SELANGOR', City: city, 'Provider Name': name, 'Service Type': '', Address: '' },
    iris: null, first_seen: 't', updated_at: 't' });
  writeFileSync(holdsPath, JSON.stringify([mk('KLINIK UJIAN AKTIF', 'SHAH ALAM'), mk('KLINIK UJIAN TUTUP', 'SHAH ALAM')]));
  const row = (id, name, active) => ({ PANEL_ID: `P${id}`, PANEL_NAME: name, PANEL_TYPE: 'GP', PANEL_COUNTRY: 'MY', PANEL_STATE: 'Selangor',
    PANEL_CITY: 'Shah Alam', PANEL_IS_ACTIVE: active, PANEL_LOCATION_COUNT: '1', PANEL_LOCATION_ID: id, PANEL_LOCATION_NAME: name,
    STREET: 'No 1, Jalan Ujian', CITY: 'Shah Alam', STATE: 'Selangor', POSTCODE: '40000', COUNTRY_CODE: 'MY', LOCATION_IS_ACTIVE: active });
  const extractPath = join(dir, 'iris.json');
  writeFileSync(extractPath, JSON.stringify({ query_id: 'q-fixture', data: [row(1, 'KLINIK UJIAN AKTIF', true), row(2, 'KLINIK UJIAN TUTUP', false)] }));
  const before = [hash(at('src/data/providers.json')), hash(holdsPath)];
  const out = execFileSync(process.execPath, [at('scripts/resolve-holds.mjs'), '--iris', extractPath, '--holds', holdsPath, '--dry-run'], { encoding: 'utf8' });
  assert.match(out, /\+ Klinik Ujian Aktif — GP, SHAH ALAM, SELANGOR \(branch 1\)/);
  assert.match(out, /held {2}KLINIK UJIAN TUTUP: inactive in Iris/);
  assert.match(out, /1 published, 1 still held/);
  assert.deepEqual([hash(at('src/data/providers.json')), hash(holdsPath)], before, 'dry run must not write');
});
