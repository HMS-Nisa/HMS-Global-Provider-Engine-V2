// Publication gate for new providers (see docs/sync-gate.md).
//
// A new provider may enter the master (src/data/providers.json) only when it
// is complete: name, country, city, state, address with a postcode, and a
// publishable panel type. Anything else is HELD in src/data/sync-holds.json
// with its reasons, the source row and a timestamp, and must be enriched from
// Iris first (scripts/resolve-holds.mjs). Iris enrichment publishes a held
// row only when it resolves to exactly one ACTIVE branch with complete fields;
// inactive, multi-branch, unmatched and name-variant cases stay held.
//
// Pure functions only (no I/O), so the rules can be unit-tested.

export const PUBLISHABLE_TYPES = ['GP', 'Hospital', 'Dental', 'Specialist'];

// Countries Iris covers (country name in the master -> Iris COUNTRY_CODE).
export const IRIS_COUNTRY_CODES = { MALAYSIA: 'MY', INDONESIA: 'ID', SINGAPORE: 'SG' };

const POSTCODE_PATTERNS = { MALAYSIA: /\b\d{5}\b/, INDONESIA: /\b\d{5}\b/, SINGAPORE: /\b\d{6}\b/ };

export const norm = (s) =>
  String(s ?? '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');

// Identity used by the daily sync: country + name (see sync-new-from-sheet.mjs).
export const keyOf = (p) => `${norm(p.country)}|${norm(p.name)}`;

// Same key for a raw source row, after the name clean-up normaliseProvider does.
export const rawKeyOf = (raw) =>
  keyOf({ country: raw.country, name: String(raw.name ?? '').replace(/^["'!]+|["'!]+$/g, '') });

const blank = (v) => !String(v ?? '').trim();

export function hasPostcode(country, address) {
  const re = POSTCODE_PATTERNS[norm(country)] ?? /\b\d{4,6}\b/;
  return re.test(String(address ?? ''));
}

// `raw` is a source row BEFORE normalisation (normaliseProvider turns a blank
// or unknown type into "Other", which would hide a missing type).
// Returns the list of reasons the row cannot be published; [] means complete.
export function missingFields(raw) {
  const reasons = [];
  if (blank(raw.name)) reasons.push('missing name');
  if (blank(raw.country)) reasons.push('missing country');
  if (blank(raw.city)) reasons.push('missing city');
  if (blank(raw.province)) reasons.push('missing state');
  if (blank(raw.address)) reasons.push('missing address');
  else if (!hasPostcode(raw.country, raw.address)) reasons.push('missing postcode');
  const type = String(raw.serviceType ?? '').trim();
  if (!type) reasons.push('missing panel type');
  else if (!PUBLISHABLE_TYPES.some((t) => t.toUpperCase() === type.toUpperCase()))
    reasons.push(`panel type not publishable (${type})`);
  return reasons;
}

// The source row exactly as the sheet has it (six columns, provider-level only).
export function sheetRow(raw) {
  return {
    Country: String(raw.country ?? ''),
    'Province / State': String(raw.province ?? ''),
    City: String(raw.city ?? ''),
    'Provider Name': String(raw.name ?? ''),
    'Service Type': String(raw.serviceType ?? ''),
    Address: String(raw.address ?? ''),
  };
}

// Merge today's held rows into the hold log. Add-only: entries are never
// removed. An entry is only rewritten when its source row or reasons change,
// so an unchanged sheet produces no diff (and no daily commit).
// Returns { holds, added, changed }.
export function recordHolds(existing, incoming, { now, source }) {
  const holds = existing.map((h) => ({ ...h }));
  const byKey = new Map(holds.map((h) => [h.key, h]));
  let added = 0;
  let changed = 0;
  for (const { raw, reasons, key: givenKey } of incoming) {
    const key = givenKey ?? keyOf(raw);
    const row = sheetRow(raw);
    const prev = byKey.get(key);
    if (!prev) {
      const entry = {
        key,
        status: 'held',
        reasons,
        source,
        source_row: row,
        iris: null,
        first_seen: now,
        updated_at: now,
      };
      holds.push(entry);
      byKey.set(key, entry);
      added++;
    } else if (
      prev.status === 'held' &&
      (JSON.stringify(prev.source_row) !== JSON.stringify(row) ||
        JSON.stringify(prev.reasons) !== JSON.stringify(reasons))
    ) {
      Object.assign(prev, { source_row: row, reasons, updated_at: now });
      changed++;
    }
  }
  return { holds, added, changed };
}

// Mark held entries as published when their row was added to the master
// (e.g. the sheet row was completed). Returns the number marked.
export function markPublished(holds, keys, { now, by }) {
  let n = 0;
  for (const h of holds) {
    if (h.status === 'held' && keys.has(h.key)) {
      Object.assign(h, { status: 'published', resolved_by: by, updated_at: now });
      n++;
    }
  }
  return n;
}

// ---------- Iris enrichment ----------

const clean = (s) =>
  String(s ?? '')
    .replace(/\s*[\r\n]+\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,]+|[\s,]+$/g, '');

// rows: the `data` array of an Iris run_query result for the provider-level
// query in docs/sync-gate.md (PANEL_INFO LEFT JOIN PANEL_LOCATIONS_INFO).
export function buildIrisIndex(rows) {
  const byLocation = new Map();
  const byPanel = new Map();
  const push = (map, k, row) => {
    if (!k) return;
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(row);
  };
  for (const row of rows) {
    if (row.PANEL_LOCATION_ID != null) push(byLocation, norm(row.PANEL_LOCATION_NAME), row);
    push(byPanel, norm(row.PANEL_NAME), row);
  }
  return { byLocation, byPanel };
}

function placeAgreement(src, row) {
  const rc = norm(src['City']);
  const rs = norm(src['Province / State']);
  const eq = (a, b) => a && b && (a === b || (a.length > 3 && b.length > 3 && (a.includes(b) || b.includes(a))));
  const cities = [norm(row.CITY), norm(row.PANEL_CITY)].filter(Boolean);
  const states = [norm(row.STATE), norm(row.PANEL_STATE)].filter(Boolean);
  // Older sheet rows have city and state swapped, so compare both ways.
  if (cities.some((c) => eq(rc, c) || eq(rs, c))) return 'city';
  if (states.some((s) => eq(rs, s) || eq(rc, s))) return 'state';
  return null;
}

const uniqueByLocation = (rows) => {
  const seen = new Set();
  return rows.filter((r) => {
    const k = `${r.PANEL_ID}|${r.PANEL_LOCATION_ID}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
};

// Decide whether a held entry can be published from Iris. Exact (normalised)
// name matches only: a name variant is never published.
// Returns { eligible, reasons, evidence, provider? }.
export function resolveWithIris(hold, index, { now, queryId }) {
  const src = hold.source_row;
  const country = norm(src.Country);
  const evidence = { checked_at: now, query_id: queryId, method: null, panel_id: null, panel_location_id: null, candidates: [] };
  const done = (reasons) => ({ eligible: false, reasons, evidence });

  const cc = IRIS_COUNTRY_CODES[country];
  if (!cc) return done([country ? `country not covered by Iris (${src.Country})` : 'missing country']);
  if (blank(src['Provider Name'])) return done(['missing name']);

  const inCountry = (r) => r.COUNTRY_CODE === cc || (r.COUNTRY_CODE == null && r.PANEL_COUNTRY === cc);
  const key = norm(src['Provider Name']);
  let cands = uniqueByLocation((index.byLocation.get(key) ?? []).filter(inCountry));
  evidence.method = 'exact_location_name';
  if (!cands.length) {
    cands = uniqueByLocation((index.byPanel.get(key) ?? []).filter(inCountry));
    evidence.method = 'exact_panel_name';
  }
  evidence.candidates = cands.slice(0, 10).map((r) => String(r.PANEL_LOCATION_ID ?? r.PANEL_ID));
  if (!cands.length) {
    evidence.method = null;
    return done(['unmatched in Iris (no exact name match)']);
  }

  let chosen;
  if (cands.length === 1) {
    chosen = cands[0];
    if (evidence.method === 'exact_panel_name' && Number(chosen.PANEL_LOCATION_COUNT ?? 0) > 1)
      return done(['multi-branch: matches a panel name with several branches']);
  } else {
    const sameCity = cands.filter((r) => placeAgreement(src, r) === 'city');
    if (evidence.method !== 'exact_location_name' || sameCity.length !== 1)
      return done([`multi-branch/ambiguous: ${cands.length} Iris branches share this name`]);
    chosen = sameCity[0];
  }
  evidence.panel_id = chosen.PANEL_ID ?? null;
  evidence.panel_location_id = chosen.PANEL_LOCATION_ID != null ? String(chosen.PANEL_LOCATION_ID) : null;

  const reasons = [];
  if (blank(src.City) && blank(src['Province / State'])) reasons.push('no city/state in source to corroborate the branch');
  else if (!placeAgreement(src, chosen)) reasons.push('location conflict: source city/state does not match the Iris branch');
  if (!(chosen.PANEL_IS_ACTIVE === true && chosen.LOCATION_IS_ACTIVE === true)) reasons.push('inactive in Iris (branch or provider)');
  for (const [f, label] of [
    ['PANEL_LOCATION_NAME', 'branch name'],
    ['STREET', 'street'],
    ['CITY', 'city'],
    ['STATE', 'state'],
    ['POSTCODE', 'postcode'],
  ])
    if (blank(chosen[f])) reasons.push(`Iris ${label} missing`);
  if (!PUBLISHABLE_TYPES.includes(chosen.PANEL_TYPE))
    reasons.push(`Iris panel type not publishable (${chosen.PANEL_TYPE ?? 'none'})`);
  if (reasons.length) return done(reasons);

  const street = clean(chosen.STREET).toUpperCase();
  const city = clean(chosen.CITY).toUpperCase();
  const state = clean(chosen.STATE).toUpperCase();
  const postcode = String(chosen.POSTCODE).trim();
  let address = street;
  if (!address.includes(postcode)) address += `, ${postcode} ${city}`;
  if (!address.includes(state)) address += `, ${state}`;

  return {
    eligible: true,
    reasons: [],
    evidence,
    provider: {
      name: clean(chosen.PANEL_LOCATION_NAME),
      serviceType: chosen.PANEL_TYPE,
      address,
      city,
      province: state,
      country,
    },
  };
}
