#!/usr/bin/env python3
"""Match dropped Malaysia Global Provider records against Iris panel data.

Inputs (read-only):
  research/pilot-50-results.csv          50 pilot records with web results
  research/full/all-records.json         1,813 records (1,805 Malaysia dropped)
  research/full/results/batch-*.json     wave-1 web results (ids 1-120)
  iris-extract.json                      Iris run_query output: Reference_Modules
                                         PANEL_INFO LEFT JOIN PANEL_LOCATIONS_INFO,
                                         Malaysia only (see queries.sql, query 1)
  iris-visibility.json                   Iris run_query output: branch clinic-locator
                                         visibility fields (queries.sql, query 2)

Usage: python3 -I match_iris_malaysia.py <research_dir> <iris_extract.json> <iris_visibility.json> <out_dir>

Rules (conservative; never guesses an address or panel type):
  Ready        one Iris branch identified by an exact normalised name match on the
               branch (location) name, or on the panel name when the panel has a
               single branch; city or state agrees; branch and panel active;
               street and postcode present; panel type is one the directory uses
               (GP, Dental, Specialist, Hospital); and the branch is not hidden from
               members by the portal's clinic-locator setting or a missing training
               date (a clinic HealthMetrics has hidden is never published unreviewed).
  Needs check  any candidate that fails one of those: several branches with the
               same name and no unique city, panel-name-only match on a
               multi-branch panel, name-variant-only match, inactive in Iris,
               type not used by the directory, missing address, location conflict,
               or the same Iris branch claimed by more than one record.
  Unmatched    no Iris panel or branch with the same or a close name.
For already-found pilot/wave records, an Iris Ready match must also agree with the
web result (postcode and panel type); otherwise the record is downgraded.
"""
import csv, difflib, glob, json, os, re, sys, collections

RESEARCH, IRIS_PATH, VIS_PATH, OUT = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
RETRIEVED = '2026-12-15'
DIRECTORY_TYPES = {'GP', 'Dental', 'Specialist', 'Hospital'}

def norm(s):
    return re.sub(r'\s+', ' ', re.sub(r'[^A-Z0-9]+', ' ', str(s or '').upper())).strip()

# Words dropped for the name-variant comparison only (never used for Ready).
NOISE = {'SDN', 'BHD', 'PLT', 'THE', 'DAN', 'AND', 'SURGERI', 'SURGERY', 'CAWANGAN', 'BRANCH',
         'JAM', '24', 'HQ'}
SYN = {'CLINIC': 'KLINIK', 'KELINIK': 'KLINIK', 'POLYCLINIC': 'POLIKLINIK',
       'DENTAL': 'PERGIGIAN', 'MEDICAL': 'PERUBATAN', 'HOSP': 'HOSPITAL'}
def loose(s):
    toks = [SYN.get(t, t) for t in norm(s).split()]
    return ' '.join(t for t in toks if t not in NOISE)

def place_tokens(*vals):
    return {norm(v) for v in vals if v and norm(v)}

def place_agrees(rec_city, rec_state, row):
    """'city' if the record's city matches the branch city (either field, as older
    sheet rows have city/state swapped); 'state' if only the state matches."""
    rc, rs = norm(rec_city), norm(rec_state)
    ic, ist = norm(row['CITY']), norm(row['STATE'])
    pc, pst = norm(row['PANEL_CITY']), norm(row['PANEL_STATE'])
    cities = {c for c in (ic, pc) if c}
    states = {s for s in (ist, pst) if s}
    def eq(a, b):
        return a and b and (a == b or (len(a) > 3 and len(b) > 3 and (a in b or b in a)))
    if any(eq(rc, c) or eq(rs, c) for c in cities):
        return 'city'
    if any(eq(rs, s) or eq(rc, s) for s in states):
        return 'state'
    return None

def postcode_of(text):
    m = re.findall(r'\b(\d{5})\b', str(text or ''))
    return m[-1] if m else ''

# ---------- load records ----------
records = []
with open(os.path.join(RESEARCH, 'pilot-50-results.csv'), encoding='utf-8-sig') as f:
    for row in csv.DictReader(f):
        records.append({'record_id': f"P-{row['#']}", 'group': 'pilot', 'name': row['Provider Name'],
                        'city': row['City'], 'state': row['State'], 'prior_status': row['Status'],
                        'prior_address': row['Address found'], 'prior_panel_type': row['Panel type'],
                        'prior_source': row['Source']})
web = {}
for fp in sorted(glob.glob(os.path.join(RESEARCH, 'full', 'results', 'batch-*.json'))):
    for x in json.load(open(fp, encoding='utf-8')):
        web[x['id']] = x
for r in json.load(open(os.path.join(RESEARCH, 'full', 'all-records.json'), encoding='utf-8')):
    if r['country'] != 'Malaysia':
        continue
    w = web.get(r['id'])
    records.append({'record_id': f"R-{r['id']}", 'group': 'wave1' if w else 'untouched',
                    'name': r['name'], 'city': r['city'], 'state': r['state'],
                    'prior_status': w['status'] if w else '', 'prior_address': w['address'] if w else '',
                    'prior_panel_type': w['panelType'] if w else '', 'prior_source': w['source'] if w else ''})

# ---------- load Iris ----------
iris = json.load(open(IRIS_PATH, encoding='utf-8'))
QUERY_ID = iris['query_id']
rows = iris['data']
vis_raw = json.load(open(VIS_PATH, encoding='utf-8'))
VIS_QUERY_ID = vis_raw['query_id']
VIS = {str(v['PANEL_LOCATION_ID']): v for v in vis_raw['data']}
def vis_of(x):
    return VIS.get(str(x.get('PANEL_LOCATION_ID')), {}) if x else {}
by_loc = collections.defaultdict(list)    # norm(location name) -> rows
by_panel = collections.defaultdict(list)  # norm(panel name) -> rows
by_loose = collections.defaultdict(list)
for x in rows:
    if x['PANEL_LOCATION_NAME']:
        by_loc[norm(x['PANEL_LOCATION_NAME'])].append(x)
        by_loose[loose(x['PANEL_LOCATION_NAME'])].append(x)
    by_panel[norm(x['PANEL_NAME'])].append(x)
    by_loose[loose(x['PANEL_NAME'])].append(x)
loose_keys = list(by_loose)

def dedupe(rs):
    seen, out = set(), []
    for x in rs:
        k = (x['PANEL_ID'], x['PANEL_LOCATION_ID'])
        if k not in seen:
            seen.add(k); out.append(x)
    return out

def ready_blockers(x):
    out = []
    if not (x['PANEL_IS_ACTIVE'] is True and x['LOCATION_IS_ACTIVE'] is True):
        out.append('INACTIVE')
    if not (str(x['STREET'] or '').strip() and str(x['POSTCODE'] or '').strip()):
        out.append('NO_ADDRESS')
    if x['PANEL_TYPE'] not in DIRECTORY_TYPES:
        out.append('TYPE_NOT_IN_DIRECTORY')
    hidden = vis_of(x).get('HIDDEN_REASON') or ''
    if 'Locator setting off' in hidden:
        out.append('LOCATOR_OFF')
    if 'Training date' in hidden:
        out.append('TRAINING_NOT_SET')
    return out

def match(rec):
    key = norm(rec['name'])
    loc_hits = dedupe(by_loc.get(key, []))
    pan_hits = dedupe(by_panel.get(key, []))
    if loc_hits:
        method, cands = 'exact_location_name', loc_hits
    elif pan_hits:
        method, cands = 'exact_panel_name', pan_hits
    else:
        lk = loose(rec['name'])
        cands = dedupe(by_loose.get(lk, []))
        method = 'name_variant'
        if not cands and lk:
            close = difflib.get_close_matches(lk, loose_keys, n=5, cutoff=0.9)
            cands = dedupe([y for k in close for y in by_loose[k]])
            method = 'name_fuzzy_0.9'
        if not cands:
            return {'bucket': 'Unmatched', 'reason_code': 'NO_IRIS_RECORD', 'method': '', 'chosen': None,
                    'cands': [], 'reason': 'No Iris Malaysia panel or branch with the same or a close name.'}
    placed = [(x, place_agrees(rec['city'], rec['state'], x)) for x in cands]
    if method in ('name_variant', 'name_fuzzy_0.9'):
        good = [x for x, p in placed if p]
        chosen = good[0] if len(good) == 1 else None
        return {'bucket': 'Needs check', 'reason_code': 'NAME_VARIANT_ONLY', 'method': method,
                'chosen': chosen, 'cands': cands,
                'reason': 'Only a name variant matches in Iris' + (
                    ' (one candidate in the same city/state).' if chosen else ' (confirm which, if any, is this record).')}
    if len(cands) == 1:
        chosen, p = placed[0]
        if method == 'exact_panel_name' and int(chosen['PANEL_LOCATION_COUNT'] or 0) > 1:
            return {'bucket': 'Needs check', 'reason_code': 'PANEL_NAME_ONLY_MULTI_BRANCH', 'method': method,
                    'chosen': chosen, 'cands': cands, 'reason': 'Matches the panel name; panel lists several branches.'}
    else:
        city = [x for x, p in placed if p == 'city']
        if len(city) == 1 and method == 'exact_location_name':
            chosen, p = city[0], 'city'
        else:
            active_city = [x for x, p in placed if p == 'city' and x['LOCATION_IS_ACTIVE'] is True]
            note = (' Only one of them is active in this city (likely a re-registered branch; confirm).'
                    if len(active_city) == 1 else '')
            return {'bucket': 'Needs check', 'reason_code': 'MULTI_BRANCH', 'method': method,
                    'chosen': city[0] if len(city) == 1 else (active_city[0] if len(active_city) == 1 else None),
                    'cands': cands,
                    'reason': f'{len(cands)} Iris branches share this name; branch not uniquely identified by city.' + note}
    if p is None:
        return {'bucket': 'Needs check', 'reason_code': 'LOCATION_CONFLICT', 'method': method, 'chosen': chosen,
                'cands': cands, 'reason': "Name matches but neither the record's city nor state matches the Iris branch."}
    blockers = ready_blockers(chosen)
    if blockers:
        msg = {'INACTIVE': 'inactive in Iris', 'NO_ADDRESS': 'Iris street/postcode missing',
               'TYPE_NOT_IN_DIRECTORY': f"Iris panel type {chosen['PANEL_TYPE']} is not a directory type",
               'LOCATOR_OFF': 'hidden from members: portal clinic-locator setting is off'
                              + (f" (last switched {str(vis_of(chosen).get('VISIBILITY_LAST_CHANGED_AT') or '')[:10]}"
                                 f" by {vis_of(chosen).get('VISIBILITY_LAST_CHANGED_BY_TYPE') or 'unknown'})"),
               'TRAINING_NOT_SET': 'hidden from members: training date not set or not reached'}
        return {'bucket': 'Needs check', 'reason_code': '+'.join(blockers), 'method': method, 'chosen': chosen,
                'cands': cands, 'reason': 'Exact match but ' + '; '.join(msg[b] for b in blockers) + '.',
                'place': p}
    return {'bucket': 'Ready', 'reason_code': '', 'method': method, 'chosen': chosen, 'cands': cands,
            'reason': '', 'place': p}

results = [dict(rec, **match(rec)) for rec in records]

# Same Iris branch claimed by more than one record -> Needs check for all of them.
claims = collections.Counter(r['chosen']['PANEL_LOCATION_ID'] for r in results
                             if r['bucket'] == 'Ready' and r['chosen'])
for r in results:
    if r['bucket'] == 'Ready' and claims[r['chosen']['PANEL_LOCATION_ID']] > 1:
        r.update(bucket='Needs check', reason_code='DUPLICATE_CLAIM',
                 reason='Another record matched the same Iris branch.')

# Validation of records already found by web research.
# 'web_vs_iris' says whether the Iris record agrees with the web address/type
# (identity check); the bucket says whether it can be published unreviewed.
for r in results:
    r['validation'], r['web_vs_iris'] = '', ''
    if r['prior_status'] != 'open':
        continue
    c = r['chosen']
    if c is None:
        r['web_vs_iris'] = 'no single Iris record to compare'
    else:
        web_pc, iris_pc = postcode_of(r['prior_address']), norm(c['POSTCODE'])
        issues = []
        if web_pc and iris_pc and web_pc != iris_pc:
            issues.append(f'postcode web {web_pc} vs Iris {iris_pc}')
        if r['prior_panel_type'] and r['prior_panel_type'] != c['PANEL_TYPE']:
            issues.append(f"panel type web {r['prior_panel_type']} vs Iris {c['PANEL_TYPE']}")
        r['web_vs_iris'] = ('conflict: ' + '; '.join(issues)) if issues else (
            'agrees' + ('' if web_pc else ' (web address had no postcode; type only)'))
        if issues and r['bucket'] == 'Ready':
            r.update(bucket='Needs check', reason_code='CONFLICTS_WEB_RESULT', reason='; '.join(issues) + '.')
        elif issues:
            r['reason_code'] += '+CONFLICTS_WEB_RESULT'
            r['reason'] += ' Also conflicts with the web result: ' + '; '.join(issues) + '.'
    r['validation'] = 'holds up (Ready)' if r['bucket'] == 'Ready' else (
        'downgraded: not in Iris' if r['bucket'] == 'Unmatched' else 'downgraded: ' + r['reason_code'])

def confidence(r):
    if r['bucket'] == 'Ready':
        return 'high' if r.get('place') == 'city' else 'medium'
    if r['bucket'] == 'Needs check' and r['chosen'] is not None:
        return 'medium' if r['method'].startswith('exact') else 'low'
    return ''

FIELDS = ['record_id', 'group', 'name', 'city', 'state', 'bucket', 'reason_code', 'reason', 'match_method',
          'confidence', 'place_agreement', 'iris_panel_id', 'iris_panel_location_id', 'iris_panel_code',
          'iris_panel_name', 'iris_location_name', 'iris_street', 'iris_city', 'iris_state', 'iris_postcode',
          'iris_panel_type', 'iris_panel_active', 'iris_location_active', 'iris_shown_to_members',
          'iris_hidden_reason', 'iris_visibility_changed_at', 'iris_visibility_changed_by_type',
          'iris_candidate_count', 'iris_candidates', 'prior_status', 'prior_address', 'prior_panel_type',
          'prior_source', 'validation', 'web_vs_iris', 'iris_source', 'iris_query_id', 'retrieved']

def flat(r):
    c = r['chosen'] or {}
    cands = '; '.join(f"{x['PANEL_LOCATION_ID']}|{x['PANEL_LOCATION_NAME']}|{x['CITY']}|{x['PANEL_TYPE']}|"
                      f"{'active' if x['LOCATION_IS_ACTIVE'] else 'inactive'}" for x in r['cands'][:8])
    if len(r['cands']) > 8:
        cands += f'; …(+{len(r["cands"]) - 8} more)'
    return {'record_id': r['record_id'], 'group': r['group'], 'name': r['name'], 'city': r['city'],
            'state': r['state'], 'bucket': r['bucket'], 'reason_code': r['reason_code'], 'reason': r['reason'],
            'match_method': r['method'], 'confidence': confidence(r), 'place_agreement': r.get('place') or '',
            'iris_panel_id': c.get('PANEL_ID', ''), 'iris_panel_location_id': c.get('PANEL_LOCATION_ID', ''),
            'iris_panel_code': c.get('PANEL_CODE', ''), 'iris_panel_name': c.get('PANEL_NAME', ''),
            'iris_location_name': c.get('PANEL_LOCATION_NAME', ''), 'iris_street': c.get('STREET', ''),
            'iris_city': c.get('CITY', ''), 'iris_state': c.get('STATE', ''), 'iris_postcode': c.get('POSTCODE', ''),
            'iris_panel_type': c.get('PANEL_TYPE', ''), 'iris_panel_active': c.get('PANEL_IS_ACTIVE', ''),
            'iris_location_active': c.get('LOCATION_IS_ACTIVE', ''),
            'iris_shown_to_members': vis_of(c).get('IS_SHOWN_TO_MEMBERS', ''),
            'iris_hidden_reason': vis_of(c).get('HIDDEN_REASON') or '',
            'iris_visibility_changed_at': str(vis_of(c).get('VISIBILITY_LAST_CHANGED_AT') or '')[:19],
            'iris_visibility_changed_by_type': vis_of(c).get('VISIBILITY_LAST_CHANGED_BY_TYPE') or '',
            'iris_candidate_count': len(r['cands']),
            'iris_candidates': cands, 'prior_status': r['prior_status'], 'prior_address': r['prior_address'],
            'prior_panel_type': r['prior_panel_type'], 'prior_source': r['prior_source'],
            'validation': r['validation'], 'web_vs_iris': r['web_vs_iris'],
            'iris_source': 'Iris Reference_Modules: GLEM_ENGINE.GLEM_MODULES.PANEL_INFO LEFT JOIN PANEL_LOCATIONS_INFO',
            'iris_query_id': f'{QUERY_ID}; visibility {VIS_QUERY_ID}', 'retrieved': RETRIEVED}

os.makedirs(OUT, exist_ok=True)
flats = [flat(r) for r in results]
def write(name, subset):
    with open(os.path.join(OUT, name), 'w', newline='', encoding='utf-8') as f:
        w = csv.DictWriter(f, fieldnames=FIELDS); w.writeheader(); w.writerows(subset)
write('all-records.csv', flats)
for b, fn in (('Ready', 'ready.csv'), ('Needs check', 'needs-check.csv'), ('Unmatched', 'unmatched.csv')):
    write(fn, [x for x in flats if x['bucket'] == b])

# ---------- summary ----------
validated = [r for r in results if r['prior_status'] == 'open']
unresolved = [r for r in results if r['prior_status'] != 'open']
summary = {
    'iris_query_id': QUERY_ID, 'iris_visibility_query_id': VIS_QUERY_ID, 'retrieved': RETRIEVED,
    'iris_rows': len(rows), 'iris_visibility_rows': len(VIS),
    'records_total': len(results),
    'by_group': dict(collections.Counter(r['group'] for r in results)),
    'unresolved': {'total': len(unresolved), **collections.Counter(r['bucket'] for r in unresolved)},
    'unresolved_by_prior': {k: dict(collections.Counter(r['bucket'] for r in unresolved if (r['prior_status'] or 'untouched') == k))
                            for k in ('untouched', 'not_found', 'ambiguous')},
    'validation': {'total': len(validated), **collections.Counter(r['bucket'] for r in validated)},
    'validation_web_vs_iris': dict(collections.Counter(r['web_vs_iris'].split(':')[0].split(' (')[0] for r in validated)),
    'validation_reasons': dict(collections.Counter(r['reason_code'] or 'Ready' for r in validated).most_common()),
    'needs_check_reasons': dict(collections.Counter(r['reason_code'] for r in results if r['bucket'] == 'Needs check').most_common()),
    'ready_methods': dict(collections.Counter(r['method'] for r in results if r['bucket'] == 'Ready')),
    'ready_confidence': dict(collections.Counter(confidence(r) for r in results if r['bucket'] == 'Ready')),
    'ready_panel_types': dict(collections.Counter(r['chosen']['PANEL_TYPE'] for r in results if r['bucket'] == 'Ready')),
    'needs_check_inactive_exact': sum(1 for r in results if r['bucket'] == 'Needs check' and 'INACTIVE' in r['reason_code']),
    'needs_check_locator_off': sum(1 for r in results if r['bucket'] == 'Needs check' and 'LOCATOR_OFF' in r['reason_code']),
    'needs_check_locator_off_only': sum(1 for r in results if r['bucket'] == 'Needs check' and r['reason_code'] == 'LOCATOR_OFF'),
    'locator_off_changed_by': dict(collections.Counter(vis_of(r['chosen']).get('VISIBILITY_LAST_CHANGED_BY_TYPE') or 'unknown'
                                   for r in results if r['bucket'] == 'Needs check' and r['reason_code'] == 'LOCATOR_OFF')),
}
json.dump(summary, open(os.path.join(OUT, 'summary.json'), 'w'), indent=2, default=str)
print(json.dumps(summary, indent=2, default=str))
