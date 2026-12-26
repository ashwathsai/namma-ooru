"""Builds public/places/ from the Local Government Directory and the Census 2011 table.

    python3 -I scripts/places.py <folder with x/<name>/<name>.<date>.csv> <pca.csv> public/places <date of files, as 08Dec2026>

What is written: names, official codes, how many wards, and which Assembly and Lok Sabha seat a place lies in.
What is left out on purpose: ward names (some are people's names) and every boundary (none is drawn or guessed).
Sources and licence are written into index.json, and shown in the game."""
import csv, json, re, sys, collections
from pathlib import Path
R, PCA, OUT, DAY = Path(sys.argv[1]) / 'x', Path(sys.argv[2]), Path(sys.argv[3]), sys.argv[4]
C = collections.Counter
IDS = {'Andaman And Nicobar Islands': 'AN', 'Andhra Pradesh': 'AP', 'Arunachal Pradesh': 'AR', 'Assam': 'AS', 'Bihar': 'BR', 'Chandigarh': 'CH', 'Chhattisgarh': 'CG', 'Delhi': 'DL', 'Goa': 'GA', 'Gujarat': 'GJ', 'Haryana': 'HR', 'Himachal Pradesh': 'HP', 'Jammu And Kashmir': 'JK', 'Jharkhand': 'JH', 'Karnataka': 'KA', 'Kerala': 'KL', 'Ladakh': 'LA', 'Lakshadweep': 'LD', 'Madhya Pradesh': 'MP', 'Maharashtra': 'MH', 'Manipur': 'MN', 'Meghalaya': 'ML', 'Mizoram': 'MZ', 'Nagaland': 'NL', 'Odisha': 'OD', 'Puducherry': 'PY', 'Punjab': 'PB', 'Rajasthan': 'RJ', 'Sikkim': 'SK', 'Tamil Nadu': 'TN', 'Telangana': 'TG', 'The Dadra And Nagar Haveli And Daman And Diu': 'DN', 'Tripura': 'TR', 'Uttar Pradesh': 'UP', 'Uttarakhand': 'UK', 'West Bengal': 'WB'}
def rows(n):
    with open(R / n / f'{n}.{DAY}.csv', encoding='utf-8-sig', newline='') as f: yield from csv.DictReader(f)
SMALL = {'And', 'Of', 'The'}
def nice(n):
    n = re.sub(r'\s+', ' ', re.sub(r'[<>"\\]', '', n)).strip(' .,-')
    if n.isupper() or n.islower(): n = re.sub(r"[^\W\d_]+", lambda m: m.group().capitalize(), n)
    n = re.sub(r'\b(Sc|St)\b(?=\))', lambda m: m.group().upper(), n)
    n = re.sub(r"(?<=['’])S\b", 's', n); out = []
    for i, w in enumerate(n.split(' ')):
        if re.fullmatch(r'[ivx]{1,4}', w, re.I) and i: w = w.upper()
        elif re.fullmatch(r'\(?([a-z]\.)+\)?', w): w = w.upper()
        elif re.match(r'\(?[a-z]', w) and w not in ('and', 'of', 'the', 'or', 'alias', 'urf'): w = re.sub('[a-z]', lambda m: m.group().upper(), w, count=1)
        out.append(w.lower() if i and w in SMALL else w)
    return ' '.join(out)[:48]
def num(x):
    try: return int(float(x))
    except (TypeError, ValueError): return 0
# --- seats
acs, pcs, seats = {}, {}, collections.defaultdict(list)
for r in rows('parliament_constituencies'): pcs[num(r['Parliament Constituency Code'])] = (nice(r['Parliament Constituency Name']), IDS[r['State Name']])
for r in rows('assembly_constituencies'):
    p, a = num(r['Parliament Constituency Code']), num(r['Assembly Constituency Code']); pcs.setdefault(p, (nice(r['Parliament Constituency Name']), IDS[r['State Name']]))
    if a and a not in acs: acs[a] = (nice(r['Assembly Constituency Name']), p, IDS[r['State Name']])
# --- which seat a place lies in
gpOf, gpVotes, townVotes, distSeats, distOfGp, gpSub = {}, collections.defaultdict(C), collections.defaultdict(C), collections.defaultdict(C), {}, {}
sub2gp = collections.defaultdict(set)
for r in rows('gp_mapping'):
    b = num(r['Local Body Code'])
    if not b: continue
    gpOf[num(r['Village Code'])] = b; distOfGp.setdefault(b, C())[num(r['District Code'])] += 1; sub2gp[num(r['Subdistrict Code'])].add(b)
wardOf = {num(r['Ward Code']): num(r['Local Body Code']) for r in rows('urban_local_body_wards')}
towns = {num(r['Local Body Code']) for r in rows('urban_local_bodies')}
townDist = collections.defaultdict(C)
for r in rows('constituency_coverage'):
    a, p, e, k = num(r['Assembly Constituency Code']), num(r['Parliament Constituency Code']), num(r['Entity Code']), r['Entity Type']; full = r['Coverage Type'] == 'Fully Covered'; key = (a, p)
    if k == 'Village' and e in gpOf: gpVotes[gpOf[e]][key] += 1
    elif k == 'Ward' and e in wardOf: townVotes[wardOf[e]][key] += 1
    elif k == 'Localbody': (townVotes if e in towns else gpVotes)[e][key] += 3 if full else 1
    elif k == 'SubDistrict' and full:
        for b in sub2gp[e]: gpVotes[b][key] += 1
    elif k == 'District': distSeats[e][key] += 1
# --- wards: how many, never their names
gw = C(num(r['Localbody Code']) for r in rows('pri_local_body_wards')); tw = C(wardOf.values())
# --- census
people, place, parts = {}, {}, {}
with open(PCA, encoding='utf-8', newline='') as f:
    for r in csv.DictReader(f):
        if r['TRU'] != 'Total' and r['Level'] == 'DISTRICT': continue
        t = num(r['TOT_P'])
        if t <= 0: continue
        v = [t, round(100 * num(r['P_LIT']) / max(1, t - num(r['P_06']))), round(100 * num(r['TOT_WORK_P']) / t)]
        if r['Level'] == 'DISTRICT': people[num(r['District'])] = v
        elif r['Level'] == 'TOWN':  # one town can be listed under several sub-districts, and again with its outgrowths (OG): count the town itself, once
            k = num(r['Town/Village']); parts.setdefault(k, {}).setdefault('OG' in r['Name'], C())[num(r['District'])] += t
for k, v in parts.items(): place[k] = [sum(v.get(False, v.get(True)).values())]
c11 = {k: v.get(False, v.get(True)).most_common(1)[0][0] for k, v in parts.items()}
# --- districts
D, byState = {}, collections.defaultdict(list)
for r in rows('districts'):
    c, s = num(r['District Code']), IDS[r['State Name (In English)']]; D[c] = {'n': nice(r['District Name(In English)']), 's': s, 'c': c, 'b': [], 'g': [], 't': [], 'a': [], 'p': []}
    if num(r['Census 2011 Code']) in people: D[c]['f'] = people[num(r['Census 2011 Code'])]
    byState[s].append(c)
par, typ, nm, stt = {}, {}, {}, {}
for r in rows('pri_local_bodies'): c = num(r['Localbody Code']); par[c] = num(r['Parent Localbody Code']); typ[c] = num(r['Localbody Type Code']); nm[c] = nice(r['Localbody Name (In English)']); stt[c] = IDS[r['State Name']]
wardDist = {}
dname = {(d['s'], re.sub(r'\W', '', d['n'].lower())): c for c, d in D.items()}
for r in rows('pri_local_body_wards'):
    c = num(r['Localbody Code'])
    if c not in wardDist: wardDist[c] = dname.get((IDS[r['State Name']], re.sub(r'\W', '', nice(r['District Level Parent Name']).lower())))
def seat(d, votes):
    best = votes.most_common(1)
    if not best: return -1
    (a, p) = best[0][0]
    if a in acs: row = [acs[a][0], a, pcs.get(acs[a][1], ('', ''))[0]]
    elif p in pcs: row = ['', 0, pcs[p][0]]
    else: return -1
    if row not in d['a']: d['a'].append(row)
    return d['a'].index(row)
lost = C(); n = 0
for c, t in sorted(typ.items(), key=lambda x: nm[x[0]]):
    if t != 3 or not nm[c]: continue
    where = distOfGp.get(c); d = where.most_common(1)[0][0] if where else wardDist.get(c)
    if d not in D or D[d]['s'] != stt[c]: lost[stt[c]] += 1; continue
    x = D[d]; b = nm.get(par[c], '')
    if b and b not in x['b']: x['b'].append(b)
    x['g'].append([nm[c], c, x['b'].index(b) if b else -1, gw[c], seat(x, gpVotes[c])]); n += 1
# --- towns. The directory gives no district for a town, so the Census 2011 town code and the seats decide.
KIND = {4: 'Municipal Corporation', 5: 'Municipality', 6: 'Town Council', 7: 'Town Panchayat', 21: 'Municipal Council', 24: 'City Municipal Council', 25: 'Town Municipal Council'}
NAGAR = {'AP', 'AS', 'BR', 'CG', 'HP', 'JH', 'MP', 'MH', 'PB', 'RJ', 'SK', 'TR', 'UK', 'UP'}
townRow, seatDist = {}, collections.defaultdict(C)
# townVotes adds the seats inside cities, which have no villages
cen2lgd = {}
for r in rows('districts'):
    k = num(r['Census 2011 Code'])
    if k: cen2lgd.setdefault(k, num(r['District Code']))
for c, x in D.items():
    for g in x['g']:
        for k, v in gpVotes[g[1]].items(): seatDist[k][c] += v
for c, v in distSeats.items():
    for k, m in v.items(): seatDist[k][c] += .1
tl = C(); tn = 0; citySeats = collections.defaultdict(C)
UNELECTED = re.compile(r'(Industr|Works|Gnida|Factory|Notified|Mines|Saputara|Bhimarayanagudi|Kudremukh|Obra|Nida\b)', re.I)
for r in rows('urban_local_bodies'):
    c, s, t = num(r['Local Body Code']), IDS[r['State Name']], num(r['Localbody Type Code']); name = nice(r['Local Body Name (In English)'])
    if s == 'DL' and t == 4: continue  # the three corporations of the file were joined into one in 2022
    if t == 6 and (UNELECTED.search(name) or s in ('GJ', 'UP', 'KA', 'MZ')): tl['not elected'] += 1; continue
    cc = num(r['Census 2011 Code']); own = C()
    for k, v in townVotes[c].items():
        for d, m in seatDist[k].items():
            if D[d]['s'] == s: own[d] += v * m
    d11 = cen2lgd.get(c11.get(cc)); same = dname.get((s, re.sub(r'\W', '', name.lower()))); top = own.most_common(1)[0] if own else None
    d = same or (d11 if top and d11 in own and own[d11] >= .25 * top[1] else top[0] if top else d11 if d11 in D and D[d11]['s'] == s else byState[s][0] if len(byState[s]) == 1 else None)
    if d is None: tl[s] += 1; continue
    for k in townVotes[c]: citySeats[k][d] += 1
    name = re.sub(r'^(Municipal (Committee|Council|Corporation)|City Corporation)\s+', '', name); name = re.sub(r'\s*(\(?M\.? ?Corp\.?\)?|\(M\)|Municipal (Council|Corporation|Co-Operation|Committee)|Town Council|Nagar Panchayat|Town Panchayat|City Corporation\(Gba\))\s*$', '', name) or name
    kind = 'Nagar Panchayat' if t == 7 and s in NAGAR else 'Town Council' if t == 7 and s in ('NL', 'ML', 'AR') else 'Municipal Council' if t == 6 and s in ('JK', 'HR') else 'Notified Area Council' if t == 6 and s == 'OD' else 'Municipal Committee' if t == 5 and s in ('JK', 'LA') else 'Municipal Council' if t == 5 and s in ('MH', 'NL', 'SK', 'TR', 'DN', 'GA', 'MN') else KIND[t]
    row = [name, c, kind, tw[c], seat(D[d], townVotes[c])] + ([place[cc][0]] if cc in place else []); D[d]['t'].append(row); tn += 1
for c in byState['DL']: D[c]['t'].append(['Delhi', 0, 'Municipal Corporation', 250, -1])
for x in D.values(): x['t'].sort(key=lambda t: (-t[3], t[0]))
# --- write
OUT.mkdir(parents=True, exist_ok=True); (OUT / 'd').mkdir(exist_ok=True); (OUT / 's').mkdir(exist_ok=True)
dump = lambda p, v: p.write_text(json.dumps(v, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
for c, x in D.items(): dump(OUT / 'd' / f'{c}.json', {k: v for k, v in x.items() if v not in ([], '')})
seatDists = collections.defaultdict(set)
for (a, p), v in [*seatDist.items(), *citySeats.items()]:
    k = (acs[a][2], acs[a][0], pcs.get(acs[a][1], ('', ''))[0]) if a in acs else (pcs[p][1], '', pcs[p][0]) if p in pcs else None
    if k: seatDists[k] |= {c for c, m in v.most_common(4) if D[c]['s'] == k[0]}
for c, x in D.items():
    for a in x['a']: seatDists[(x['s'], a[0], a[2])].add(c)
S = {}
for s, ds in byState.items():
    plist = sorted({p for p, z in pcs.values() if z == s}); alist = sorted((a, pcs.get(p, ('', ''))[0], c) for c, (a, p, z) in acs.items() if z == s)
    dump(OUT / 's' / f'{s}.json', {'p': plist, 'a': [[a, plist.index(p) if p in plist else -1, sorted(seatDists.get((s, a, p), []))[:4]] for a, p, c in alist], 'q': [sorted({c for (z, _, q), v in seatDists.items() if z == s and q == p for c in v})[:8] for p in plist]})
    S[s] = {'g': sum(len(D[c]['g']) for c in ds), 't': len({t[1] for c in ds for t in D[c].get('t', [])}), 'a': len(alist), 'p': len(plist), 'd': sorted([[D[c]['n'], c] for c in ds])}
dump(OUT / 'index.json', {'date': '8 December 2026', 'made': 'scripts/places.py', 'source': 'Local Government Directory, Ministry of Panchayati Raj, Government of India', 'copy': 'Daily copy kept by the DataMeet community (ramSeraph/opendata)', 'census': 'Census of India 2011, Primary Census Abstract', 'licence': 'Government Open Data License - India', 's': S})
print('panchayats', n, 'left out', sum(lost.values()), dict(lost)); print('towns', tn, 'left out', dict(tl)); print('seats', len(acs), len(pcs)); size = [p.stat().st_size for p in (OUT / 'd').iterdir()]; print('files', len(size), 'total', sum(size) // 1000, 'kB, largest', max(size) // 1000, 'kB'); g = [r for x in D.values() for r in x['g']]; print('panchayat with seat', sum(r[4] >= 0 for r in g), 'with wards', sum(r[3] > 0 for r in g)); t = [r for x in D.values() for r in x['t']]; print('town with seat', sum(r[4] >= 0 for r in t), 'with wards', sum(r[3] > 0 for r in t), 'with people', sum(len(r) > 5 for r in t))
