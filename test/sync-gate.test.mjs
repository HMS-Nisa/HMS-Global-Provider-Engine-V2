// Run with: npm test   (node's built-in test runner, no extra dependencies)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { missingFields, recordHolds, markPublished, buildIrisIndex, resolveWithIris, keyOf } from '../scripts/sync-gate.mjs';
import { classifyCjGaps, buildReport } from '../scripts/sync-report.mjs';

const complete = {
  name: 'Klinik Contoh', country: 'MALAYSIA', province: 'SELANGOR', city: 'SHAH ALAM',
  serviceType: 'GP', address: 'NO 1, JALAN CONTOH, 40000 SHAH ALAM',
};

test('complete row passes the gate', () => {
  assert.deepEqual(missingFields(complete), []);
});

test('each missing field is reported', () => {
  assert.deepEqual(missingFields({ ...complete, address: '', serviceType: '' }), ['missing address', 'missing panel type']);
  assert.deepEqual(missingFields({ ...complete, country: '' }), ['missing country']);
  assert.deepEqual(missingFields({ ...complete, city: ' ', province: '' }), ['missing city', 'missing state']);
  assert.deepEqual(missingFields({ ...complete, address: 'NO 1, JALAN CONTOH' }), ['missing postcode']);
  assert.deepEqual(missingFields({ ...complete, serviceType: 'Optical' }), ['panel type not publishable (Optical)']);
  assert.deepEqual(missingFields({ ...complete, serviceType: 'Other' }), ['panel type not publishable (Other)']);
});

test('postcode rule follows the country', () => {
  assert.deepEqual(missingFields({ ...complete, country: 'SINGAPORE', address: '10 SINARAN DRIVE, 307506' }), []);
  assert.deepEqual(missingFields({ ...complete, country: 'SINGAPORE', address: '10 SINARAN DRIVE, 30750' }), ['missing postcode']);
});

test('hold log is add-only and does not churn', () => {
  const t1 = '2026-12-16T09:00:00+08:00';
  const t2 = '2026-12-17T09:00:00+08:00';
  const raw = { ...complete, address: '' };
  const a = recordHolds([], [{ raw, reasons: ['missing address'] }], { now: t1, source: 's' });
  assert.equal(a.added, 1);
  assert.equal(a.holds[0].status, 'held');
  assert.equal(a.holds[0].source_row['Provider Name'], 'Klinik Contoh');
  const b = recordHolds(a.holds, [{ raw, reasons: ['missing address'] }], { now: t2, source: 's' });
  assert.equal(b.added + b.changed, 0, 'unchanged row: no update');
  assert.equal(b.holds[0].updated_at, t1);
  const c = recordHolds(b.holds, [{ raw: { ...raw, city: 'KLANG' }, reasons: ['missing address'] }], { now: t2, source: 's' });
  assert.equal(c.changed, 1);
  assert.equal(c.holds[0].first_seen, t1);
  assert.equal(c.holds.length, 1);
  assert.equal(markPublished(c.holds, new Set([keyOf(raw)]), { now: t2, by: 'source row completed' }), 1);
  assert.equal(c.holds[0].status, 'published');
});

const iris = (over) => ({
  PANEL_ID: 'P1', PANEL_NAME: 'KLINIK CONTOH', PANEL_TYPE: 'GP', PANEL_COUNTRY: 'MY', PANEL_STATE: 'Selangor',
  PANEL_CITY: 'Shah Alam', PANEL_IS_ACTIVE: true, PANEL_LOCATION_COUNT: '1', PANEL_LOCATION_ID: 101,
  PANEL_LOCATION_NAME: 'KLINIK CONTOH', STREET: 'No 1, Jalan Contoh', CITY: 'Shah Alam', STATE: 'Selangor',
  POSTCODE: '40000', COUNTRY_CODE: 'MY', LOCATION_IS_ACTIVE: true, ...over,
});
const hold = (over = {}) =>
  recordHolds([], [{ raw: { ...complete, address: '', serviceType: '', ...over }, reasons: ['missing address'] }], { now: 't', source: 's' }).holds[0];
const ctx = { now: '2026-12-16T09:00:00+08:00', queryId: 'q-test' };

test('Iris: one active complete branch is published with Iris fields', () => {
  const r = resolveWithIris(hold(), buildIrisIndex([iris()]), ctx);
  assert.equal(r.eligible, true);
  assert.deepEqual(r.provider, {
    name: 'KLINIK CONTOH', serviceType: 'GP', address: 'NO 1, JALAN CONTOH, 40000 SHAH ALAM, SELANGOR',
    city: 'SHAH ALAM', province: 'SELANGOR', country: 'MALAYSIA',
  });
  assert.equal(r.evidence.panel_location_id, '101');
  assert.equal(r.evidence.query_id, 'q-test');
});

test('Iris: inactive branch or provider stays held', () => {
  assert.match(resolveWithIris(hold(), buildIrisIndex([iris({ LOCATION_IS_ACTIVE: false })]), ctx).reasons.join(), /inactive/);
  assert.match(resolveWithIris(hold(), buildIrisIndex([iris({ PANEL_IS_ACTIVE: false })]), ctx).reasons.join(), /inactive/);
});

test('Iris: several branches with the same name and no unique city stay held', () => {
  const idx = buildIrisIndex([iris({ PANEL_LOCATION_ID: 1, CITY: 'Klang' }), iris({ PANEL_LOCATION_ID: 2, CITY: 'Kajang' })]);
  assert.match(resolveWithIris(hold(), idx, ctx).reasons.join(), /multi-branch/);
});

test('Iris: same-name branches resolved by a unique city match', () => {
  const idx = buildIrisIndex([iris({ PANEL_LOCATION_ID: 1, CITY: 'Klang', PANEL_CITY: 'Klang' }), iris({ PANEL_LOCATION_ID: 2 })]);
  const r = resolveWithIris(hold(), idx, ctx);
  assert.equal(r.eligible, true);
  assert.equal(r.evidence.panel_location_id, '2');
});

test('Iris: panel-name match on a multi-branch panel stays held', () => {
  const idx = buildIrisIndex([iris({ PANEL_LOCATION_NAME: 'KLINIK CONTOH (SEKSYEN 7)', PANEL_LOCATION_COUNT: '3' })]);
  assert.match(resolveWithIris(hold(), idx, ctx).reasons.join(), /multi-branch/);
});

test('Iris: name variants are never matched', () => {
  const r = resolveWithIris(hold({ name: 'Klinik Contoh 24 Jam' }), buildIrisIndex([iris()]), ctx);
  assert.equal(r.eligible, false);
  assert.match(r.reasons.join(), /unmatched/);
  assert.equal(r.evidence.panel_location_id, null);
});

test('Iris: incomplete Iris fields, non-publishable type, wrong place, uncovered country stay held', () => {
  assert.match(resolveWithIris(hold(), buildIrisIndex([iris({ POSTCODE: '' })]), ctx).reasons.join(), /postcode missing/);
  assert.match(resolveWithIris(hold(), buildIrisIndex([iris({ PANEL_TYPE: 'Optical' })]), ctx).reasons.join(), /not publishable/);
  assert.match(resolveWithIris(hold({ city: 'IPOH', province: 'PERAK' }), buildIrisIndex([iris()]), ctx).reasons.join(), /location conflict/);
  assert.match(resolveWithIris(hold({ country: 'VIETNAM' }), buildIrisIndex([iris()]), ctx).reasons.join(), /not covered/);
  assert.match(resolveWithIris(hold(), buildIrisIndex([iris({ COUNTRY_CODE: 'SG', PANEL_COUNTRY: 'SG' })]), ctx).reasons.join(), /unmatched/);
});

test('report totals reconcile and list every section', () => {
  const holds = recordHolds([], [{ raw: { ...complete, name: 'Klinik Tahan', address: '' }, reasons: ['missing address'] }], { now: 't', source: 's' }).holds;
  const gaps = classifyCjGaps([{ ...complete, name: 'Klinik Tahan', address: '' }, complete], {
    masterKeys: new Set(), irisFilledKeys: new Set(), ignoreKeys: new Set(), holdsByKey: new Map(holds.map((h) => [h.key, h])),
  });
  assert.equal(gaps.length, 1);
  assert.equal(gaps[0].status, 'held (needs Iris / check)');
  const r = buildReport({
    runAt: '2026-12-16T09:00:00+08:00', dryRun: true, source: 'test',
    counts: { sheetRows: 4, noName: 1, repeated: 0, inMaster: 1, ignored: 0, added: 1, held: 1 },
    added: [{ name: 'Klinik Contoh', serviceType: 'GP', city: 'SHAH ALAM', province: 'SELANGOR', country: 'MALAYSIA' }],
    master: { total: 2, malaysia: 2 }, holds, heldToday: [{ key: holds[0].key }],
    irisFilled: { baseline: 0, baselineFile: 'x.csv', viaGate: [] }, gaps,
  });
  assert.equal(r.reconciles, true);
  for (const h of ['## 1. Eligible / live', '## 2. Iris-filled', '## 3. Held / needs check', '## 4. CJ gaps', 'Klinik Tahan', 'Klinik Contoh'])
    assert.ok(r.markdown.includes(h), h);
  assert.ok(r.gapsCsv.startsWith('Country,Province / State,City,Provider Name,Missing in sheet,Status,Iris\n'));
});
