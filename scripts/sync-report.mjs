// Daily sync report (see docs/sync-gate.md). Pure functions: the caller
// (sync-new-from-sheet.mjs) gathers the data and writes the files.
// Provider-level data only: names, types and addresses of clinics. No member,
// patient or contact data is read or written.
import { rawKeyOf, missingFields } from './sync-gate.mjs';

// Classify every sheet row that is incomplete in the source ("CJ gaps").
// lookups: { masterKeys, irisFilledKeys, ignoreKeys, holdsByKey, research }
//   research: Map key -> { bucket, reason_code, iris_panel_location_id } from
//   research/iris-malaysia/all-records.csv (optional).
export function classifyCjGaps(rawRows, lookups) {
  const seen = new Set();
  const gaps = [];
  for (const raw of rawRows) {
    const missing = missingFields(raw);
    if (!missing.length) continue;
    const key = rawKeyOf(raw);
    if (seen.has(key)) continue;
    seen.add(key);
    const hold = lookups.holdsByKey.get(key);
    const res = lookups.research?.get(key);
    let status;
    let iris = '';
    if (lookups.irisFilledKeys.has(key)) {
      status = 'Iris-filled in directory';
      iris = res?.iris_panel_location_id ? `branch ${res.iris_panel_location_id}` : 'filled from Iris';
    } else if (lookups.masterKeys.has(key)) {
      status = 'in directory (sheet row incomplete)';
    } else if (hold?.status === 'held') {
      status = 'held (needs Iris / check)';
      iris = hold.iris ? (hold.reasons ?? []).join('; ') : 'not yet checked';
    } else if (lookups.ignoreKeys.has(key)) {
      status = 'dropped (ignore list)';
      iris = res ? `${res.bucket}: ${res.reason_code || 'ready'}` : 'not checked';
    } else {
      status = 'not in directory';
    }
    gaps.push({
      country: raw.country ?? '',
      state: raw.province ?? '',
      city: raw.city ?? '',
      name: raw.name ?? '',
      missing: missing.join('; '),
      status,
      iris,
    });
  }
  return gaps;
}

const esc = (s) => String(s ?? '').replace(/\|/g, '/').replace(/\s*\n\s*/g, ' ');
const csvCell = (s) => {
  const v = String(s ?? '');
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
};
const countBy = (items, f) => {
  const m = new Map();
  for (const it of items) for (const k of [].concat(f(it))) m.set(k, (m.get(k) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
};

// s: {
//   runAt, dryRun, source,
//   counts: { sheetRows, noName, repeated, inMaster, ignored, added, held },
//   added: [provider], master: { total, malaysia },
//   holds: [hold entries], heldToday: [{ key, reasons }],
//   irisFilled: { baseline: number, baselineFile, viaGate: [hold entries] },
//   gaps: [from classifyCjGaps],
// }
export function buildReport(s) {
  const c = s.counts;
  const accounted = c.noName + c.repeated + c.inMaster + c.ignored + c.added + c.held;
  const held = s.holds.filter((h) => h.status === 'held');
  const heldTodayKeys = new Set(s.heldToday.map((h) => h.key));
  const L = [];
  L.push(`# Daily sync report: ${s.runAt.slice(0, 10)}`);
  L.push('');
  L.push(`- Run: ${s.runAt}${s.dryRun ? ' (DRY RUN: nothing written to the directory)' : ''}`);
  L.push(`- Source: ${s.source}`);
  L.push('- Provider-level data only (clinic names, types, addresses). No member or patient data.');
  L.push('');
  L.push('## Totals (reconciled)');
  L.push('');
  L.push('| Sheet rows this run | Count |');
  L.push('|---|---|');
  L.push(`| Already in the directory | ${c.inMaster} |`);
  L.push(`| Added (eligible, complete) | ${c.added} |`);
  L.push(`| Held (incomplete / needs check) | ${c.held} |`);
  L.push(`| Skipped: on the ignore list | ${c.ignored} |`);
  L.push(`| Skipped: repeated row in the sheet | ${c.repeated} |`);
  L.push(`| Skipped: no provider name | ${c.noName} |`);
  L.push(`| **Total sheet rows** | **${c.sheetRows}** ${accounted === c.sheetRows ? '(reconciles)' : `(MISMATCH: categories sum to ${accounted})`} |`);
  L.push('');
  L.push(`Directory after this run: ${s.master.total} providers, ${s.master.malaysia} in Malaysia.`);
  L.push('');
  L.push('## 1. Eligible / live');
  L.push('');
  L.push(`${c.added} added this run${c.added ? ' (deployed by the workflow after this commit)' : ''}.`);
  if (s.added.length) {
    L.push('');
    L.push('| Name | Type | City | State | Country |');
    L.push('|---|---|---|---|---|');
    for (const p of s.added) L.push(`| ${esc(p.name)} | ${p.serviceType} | ${esc(p.city)} | ${esc(p.province)} | ${esc(p.country)} |`);
  }
  L.push('');
  L.push('## 2. Iris-filled');
  L.push('');
  const viaGate = s.irisFilled.viaGate;
  L.push(`${s.irisFilled.baseline + viaGate.length} providers in the directory were completed from Iris: ` +
    `${s.irisFilled.baseline} in the 2026-12-15 batch (names in \`${s.irisFilled.baselineFile}\`) and ${viaGate.length} through the gate.`);
  if (viaGate.length) {
    L.push('');
    L.push('| Source name | Published as | Iris branch | Published |');
    L.push('|---|---|---|---|');
    for (const h of viaGate)
      L.push(`| ${esc(h.source_row['Provider Name'])} | ${esc(h.published?.name ?? '')} | ${h.iris?.panel_location_id ?? ''} | ${(h.updated_at ?? '').slice(0, 10)} |`);
  }
  L.push('');
  L.push('## 3. Held / needs check');
  L.push('');
  L.push(`${held.length} held in \`src/data/sync-holds.json\` (${heldTodayKeys.size} seen in today's sheet). Held rows are never published until Iris resolves them to one active, complete branch.`);
  if (held.length) {
    L.push('');
    for (const [reason, n] of countBy(held, (h) => h.reasons)) L.push(`- ${reason}: ${n}`);
    L.push('');
    L.push('| Name | Country | City | Reasons | Iris evidence | First seen |');
    L.push('|---|---|---|---|---|---|');
    const shown = held.slice(0, 300);
    for (const h of shown) {
      const r = h.source_row;
      const ev = h.iris
        ? `${h.iris.method ?? 'no match'}${h.iris.panel_location_id ? ` / branch ${h.iris.panel_location_id}` : ''} (query ${h.iris.query_id}, ${String(h.iris.checked_at).slice(0, 10)})`
        : 'not yet checked';
      L.push(`| ${esc(r['Provider Name'])} | ${esc(r.Country)} | ${esc(r.City)} | ${esc(h.reasons.join('; '))} | ${esc(ev)} | ${String(h.first_seen).slice(0, 10)} |`);
    }
    if (held.length > shown.length) L.push(`\n…and ${held.length - shown.length} more in \`src/data/sync-holds.json\`.`);
  }
  L.push('');
  L.push("## 4. CJ gaps (incomplete in the source sheet)");
  L.push('');
  L.push(`${s.gaps.length} sheet rows are missing at least one required field. Full list: \`docs/sync-reports/cj-gaps-latest.csv\`.`);
  L.push('');
  L.push('| Where the row stands | Rows |');
  L.push('|---|---|');
  for (const [k, n] of countBy(s.gaps, (g) => g.status)) L.push(`| ${k} | ${n} |`);
  L.push('');
  L.push('| Missing in the sheet | Rows |');
  L.push('|---|---|');
  for (const [k, n] of countBy(s.gaps, (g) => g.missing.split('; '))) L.push(`| ${k} | ${n} |`);
  L.push('');

  const header = ['Country', 'Province / State', 'City', 'Provider Name', 'Missing in sheet', 'Status', 'Iris'];
  const csv = [header.join(',')]
    .concat(s.gaps.map((g) => [g.country, g.state, g.city, g.name, g.missing, g.status, g.iris].map(csvCell).join(',')))
    .join('\n') + '\n';
  return { markdown: L.join('\n'), gapsCsv: csv, reconciles: accounted === c.sheetRows };
}

