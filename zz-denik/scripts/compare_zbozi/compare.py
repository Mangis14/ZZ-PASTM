"""Porovnanie dokumentu Zboží.docx (zdroj pravdy) s katalógom aplikácie (catalog.json).

Spustenie (z ľubovoľného adresára):
  python -I compare.py [cesta_k_Zboží.docx] [cesta_k_projektu_zz-denik]

Výstupy (do adresára skriptu): doc_tables.json, results.json, results.txt
Iba číta; nič v projekte nemení. goodsCorrections.js sa načíta cez `node`.
"""
import sys, os, json, re, zipfile, subprocess, collections
import xml.etree.ElementTree as ET

sys.stdout.reconfigure(encoding='utf-8')
HERE = os.path.dirname(os.path.abspath(__file__))
DOCX = sys.argv[1] if len(sys.argv) > 1 else r'C:/Users/timko/Documents/Personal projects/ZZ Denník/References/Zboží.docx'
PROJ = sys.argv[2] if len(sys.argv) > 2 else r'C:/Users/timko/Documents/Personal projects/ZZ Denník/zz-denik'
CATALOG = os.path.join(PROJ, 'backend', 'data', 'catalog.json')
CORR_JS = os.path.join(PROJ, 'backend', 'goodsCorrections.js')

W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'

# ---------------------------------------------------------------- dokument
def run_text(r):
    out = []
    for el in r:
        if el.tag == W + 't':
            out.append(el.text or '')
        elif el.tag in (W + 'tab', W + 'br', W + 'cr'):
            out.append(' ')
    return ''.join(out)

def para_text(p):
    return ''.join(run_text(r) for r in p.iter(W + 'r'))

def ws(s):
    return re.sub(r'\s+', ' ', str(s or '').replace('\u00a0', ' ')).strip()

def parse_docx(path):
    with zipfile.ZipFile(path) as z:
        root = ET.fromstring(z.read('word/document.xml'))
    tables = []
    for tbl in root.find(W + 'body').iter(W + 'tbl'):
        rows = []
        for tr in tbl.findall(W + 'tr'):
            cells = []
            for tc in tr.findall(W + 'tc'):
                paras = [ws(para_text(p)) for p in tc.findall('.//' + W + 'p')]
                paras = [p for p in paras if p]
                span = tc.find(W + 'tcPr/' + W + 'gridSpan')
                n = int(span.get(W + 'val')) if span is not None else 1
                cells.append({'text': ' '.join(paras), 'paras': paras, 'span': n})
            rows.append(cells)
        tables.append(rows)
    return tables

HEADER_ALIASES = {'Zbraň': 'Předmět', 'Surovina': 'Předmět', 'Oděv': 'Předmět', 'Služba': 'Předmět',
                  'Vlasnosti': 'Vlastnosti', 'Effekt': 'Efekt'}
def canon_header(h):
    h = ws(h)
    if h.startswith('Effekt'):
        return 'Efekt'
    return HEADER_ALIASES.get(h, h)

TABLES = [
    (0, 'Zboží', 'general'), (1, 'Zbraně nablízko', 'weapons_melee'), (2, 'Střelné zbraně', 'weapons_ranged'),
    (3, 'Zbroj', 'armor'), (4, 'Oblečení', 'clothing'), (5, 'Suroviny', 'materials_basic'),
    (6, 'Suroviny', 'materials_special'), (7, 'Lektvary', 'potions'), (8, 'Služby', 'services'),
]
TABLE_LABEL = {'general': 'Zboží', 'weapons_melee': 'Zbraně nablízko', 'weapons_ranged': 'Střelné zbraně',
               'armor': 'Zbroj', 'clothing': 'Oblečení', 'materials_basic': 'Suroviny (základní)',
               'materials_special': 'Suroviny (speciální)', 'potions': 'Lektvary', 'services': 'Služby'}

def expand(cells):
    out = []
    for c in cells:
        out.append(c['text'])
        out.extend([''] * (c['span'] - 1))
    return out

def doc_rows(tables):
    rows = []
    for ti, cat, sub in TABLES:
        t = tables[ti]
        headers = [canon_header(c) for c in expand(t[0])]
        for ri, r in enumerate(t[1:], start=1):
            vals = expand(r)
            if len(vals) != len(headers):
                print(f'!! table {ti} row {ri}: {len(vals)} cells vs {len(headers)} headers')
            d = {h: (vals[i] if i < len(vals) else '') for i, h in enumerate(headers) if h}
            # nepomenovaný stĺpec (tabuľka 5) musí byť prázdny
            for i, h in enumerate(headers):
                if not h and i < len(vals) and vals[i]:
                    print(f'!! table {ti} row {ri}: value in unnamed column: {vals[i]!r}')
            name = d.get('Předmět', '')
            if not name or name == 'Předmět':
                continue  # prázdny alebo zopakovaný riadok hlavičky
            rows.append({'table': ti, 'category': cat, 'subtype': sub, 'row': ri, 'cells': d})
    return rows

# ---------------------------------------------------------------- aplikácia (legacyItemFromApi)
def js_or(*vals):
    for v in vals:
        if v:
            return v
    return vals[-1]

def legacy(item):
    raw = item.get('raw') or {}
    craft = item.get('craft') or {}
    combat = item.get('combat') or {}
    price = item.get('price')
    if not price:
        lp = raw.get('price') or None
    elif price.get('value') is None or not price.get('currency'):
        lp = None
    else:
        lp = {'value': price['value'], 'currency': price['currency'], 'original': price.get('original')}
        if price.get('per'):
            lp['per'] = price['per']
    weight = item.get('weight') or {}
    effect = js_or(item.get('effect'), raw.get('Účinek'), raw.get('Efekt'), '')
    # Efekt len pri položkách so stĺpcom Efekt (resp. bez stĺpca Účinek) alebo keď sa texty líšia
    if raw.get('Účinek'):
        efekt = raw.get('Efekt') if raw.get('Efekt') and raw.get('Efekt') != effect else ''
    else:
        efekt = effect
    out = dict(raw)
    out.update({
        'Category': js_or(item.get('category'), raw.get('Category')),
        'homebrew': bool(item.get('homebrew')),
        'Předmět': js_or(item.get('name'), raw.get('Předmět')),
        'Cena': js_or((price or {}).get('original'), raw.get('Cena'), ''),
        'price': lp,
        'Dostupnost': js_or(item.get('availability'), raw.get('Dostupnost'), ''),
        'Váha': js_or(weight.get('label'), weight.get('original'), raw.get('Váha'), '–'),
        'Suroviny': js_or(craft.get('materials'), raw.get('Suroviny'), raw.get('Materiál'), ''),
        'Čas': js_or(craft.get('time'), raw.get('Čas'), ''),
        'Talent': js_or(craft.get('talent'), raw.get('Talent'), raw.get('Talent/nářadí'), ''),
        'Nářadí': js_or(craft.get('tools'), raw.get('Nářadí'), ''),
        'Účinek': effect,
        'Efekt': efekt,
        'Poznámky': js_or(item.get('notes'), raw.get('Poznámky'), ''),
        'Vlastnosti': js_or(combat.get('properties'), raw.get('Vlastnosti'), ''),
        'Ruce': js_or(combat.get('hands'), raw.get('Ruce'), ''),
        'Bonus': js_or(combat.get('bonus'), raw.get('Bonus'), ''),
        'Zranění': js_or(combat.get('damage'), raw.get('Zranění'), ''),
        'Zbroj': js_or(combat.get('armor'), raw.get('Zbroj'), ''),
    })
    return out

# Stĺpec dokumentu -> pole legacy tvaru, ktoré aplikácia zobrazí
FIELD_MAP = {'Materiál': 'Suroviny'}  # lektvary: Materiál sa zobrazuje ako Suroviny (a ostáva aj v raw)

# ---------------------------------------------------------------- ceny
CURRENCY_MULT = {'gold': 10.0, 'silver': 1.0, 'copper': 0.1}
def doc_price_silver(text):
    t = ws(text).lower()
    m = re.match(r'^(\d+(?:[.,]\d+)?)', t)
    if not m:
        return None
    v = float(m.group(1).replace(',', '.'))
    if re.search(r'měď|med[aá]k|copper', t):
        v /= 10
    elif re.search(r'zla[tť]|gold', t):   # „zlaťák“ má ť, nie t
        v *= 10
    return v

def app_price_silver(lp):
    if not lp:
        return None
    return lp['value'] * CURRENCY_MULT[lp['currency']]

CUR_LABEL = {'gold': 'zl.', 'silver': 'st.', 'copper': 'm.'}
def fmt_app_price(lp):
    if not lp:
        return '(bez ceny)'
    v = lp['value']
    vs = ('%g' % v).replace('.', ',')
    return f"{vs} {CUR_LABEL[lp['currency']]} (= {('%g' % app_price_silver(lp)).replace('.', ',')} st.)"

# ---------------------------------------------------------------- formátovanie
EMPTY = {'', '-', '–', '—'}
def lemma_avail(s):
    l = ws(s).lower()
    for k, v in (('běžn', 'běžná'), ('neobvykl', 'neobvyklá'), ('vzácn', 'vzácná'), ('epick', 'epická')):
        if l.startswith(k):
            return v
    return None
def lemma_weight(s):
    l = ws(s).lower()
    for k, v in (('drobn', 'drobná'), ('lehk', 'lehká'), ('normáln', 'normální'), ('těžk', 'těžká')):
        if l.startswith(k):
            return v
    return None

def format_kinds(field, doc, app):
    """Vráti zoznam druhov formátovacích rozdielov, ak sú doc a app rovnaké až na formát; inak None."""
    d, a = str(doc or ''), str(app or '')
    if d == a:
        return []
    kinds = []
    if ws(d) == ws(a):
        return ['medzery']
    d, a = ws(d), ws(a)
    if d in EMPTY and a in EMPTY:
        return ['prázdna bunka ↔ pomlčka']
    if field == 'Dostupnost' and lemma_avail(d) and lemma_avail(d) == lemma_avail(a):
        return ['dostupnosť: tvar/veľké písmeno']
    if field == 'Váha' and lemma_weight(d) and lemma_weight(d) == lemma_weight(a):
        return ['váha: slovný tvar (lehké → Lehká)']
    steps = [
        ('pomlčka – vs -', lambda s: s.replace('–', '-').replace('—', '-')),
        ('bodka na konci', lambda s: s.rstrip('.').rstrip()),
        ('desatinná čiarka', lambda s: re.sub(r'(\d),(\d)', r'\1.\2', s)),
        ('veľké/malé písmeno', lambda s: s.lower()),
    ]
    for name, f in steps:
        nd, na = f(d), f(a)
        if (nd, na) != (d, a) and nd != na or (nd == na and d != a):
            if (nd, na) != (d, a):
                kinds.append(name)
        d, a = nd, na
        if d == a:
            return kinds
    return None

# ---------------------------------------------------------------- hlavné porovnanie
def main():
    tables = parse_docx(DOCX)
    json.dump(tables, open(os.path.join(HERE, 'doc_tables.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    rows = doc_rows(tables)
    catalog = json.load(open(CATALOG, encoding='utf-8'))
    items = catalog['items']
    corr_json = subprocess.run(
        ['node', '-e', "import(process.argv[1]).then(m=>process.stdout.write(JSON.stringify({c:m.goodsCorrections,n:m.goodsReviewNotes})))",
         'file:///' + CORR_JS.replace('\\', '/')], capture_output=True, text=True, encoding='utf-8', check=True).stdout
    cj = json.loads(corr_json)
    corrections, review_notes = cj['c'], cj['n']

    by_sub_name = collections.defaultdict(list)
    for it in items:
        by_sub_name[(it['subtype'], it['name'])].append(it)
    by_cat_name = collections.defaultdict(list)
    for it in items:
        by_cat_name[(it['category'], it['name'].lower())].append(it)

    A, B, C, D, E = [], [], [], [], []
    matched_ids = collections.Counter()
    used_corrections = {}  # key -> {field: status}

    for r in rows:
        cells = r['cells']
        sub, tlabel = r['subtype'], TABLE_LABEL[r['subtype']]
        raw_name = cells['Předmět']
        star = raw_name.startswith('*')
        name = re.sub(r'^\*\s*', '', raw_name)
        key = f'{sub}|{name}'
        corr = corrections.get(key)
        target = corr.get('rename', name) if corr else name
        if corr:
            used_corrections.setdefault(key, {})
        cands = by_sub_name.get((sub, target), [])
        merged = False
        if not cands:
            cands = [i for i in by_cat_name.get((r['category'], target.lower()), [])]
            merged = bool(cands)
        if not cands:
            C.append({'kind': 'chýba v aplikácii', 'table': tlabel, 'item': name, 'detail': f'riadok {r["row"]} tabuľky {r["table"]}'})
            continue
        if len(cands) > 1:
            C.append({'kind': 'duplicita v aplikácii', 'table': tlabel, 'item': name, 'detail': ', '.join(c['id'] for c in cands)})
        it = cands[0]
        matched_ids[it['id']] += 1
        lg = legacy(it)
        if merged:
            lost = []
            for h, dv in cells.items():
                if h in ('Předmět',):
                    continue
                fld = FIELD_MAP.get(h, h)
                av = lg.get(fld, '')
                if h == 'Cena':
                    if doc_price_silver(dv) != app_price_silver(lg['price']):
                        lost.append(f'Cena: „{dv}“ vs app {fmt_app_price(lg["price"])}')
                    continue
                if h == 'Efekt':
                    if not ws(dv) or ws(dv) in EMPTY:
                        continue
                    if ws(dv) in (ws(lg.get('Efekt', '')), ws(lg.get('Účinek', ''))):
                        lost.append(f'Efekt: „{dv}“ → v poli Efekt základnej položky')
                    elif ws(dv) == ws(lg.get('Poznámky', '')):
                        lost.append(f'Efekt: „{dv}“ = Poznámky základnej položky')
                    elif ws(dv) in ws(lg.get('Poznámky', '')):
                        lost.append(f'Efekt: „{dv}“ → pripojený do Poznámek základnej položky')
                    else:
                        lost.append(f'Efekt: „{dv}“ (v app nie je)')
                    continue
                if h == 'Talent/nářadí' and lg.get('Talent') and lg.get('Nářadí'):
                    av = f"{lg['Talent']}/{lg['Nářadí']}"
                    if format_kinds(h, dv, av) is None and ws(dv) not in EMPTY:
                        lost.append(f'{h}: „{dv}“ (app ukazuje Talent „{lg["Talent"]}“, Nářadí „{lg["Nářadí"]}“)')
                    continue
                if format_kinds(h, dv, av) is None and ws(dv) not in EMPTY:
                    lost.append(f'{h}: „{dv}“ (app ukazuje „{av}“)')
            C.append({'kind': 'zlúčená duplicita', 'table': tlabel, 'item': name,
                      'detail': f'zlúčené so základnou položkou „{it["name"]}“ ({TABLE_LABEL[it["subtype"]]}); z riadku špeciálnej tabuľky: ' + ('; '.join(lost) if lost else 'nič sa nestratilo')})
            continue

        # kategória
        if it['category'] != r['category'] or it['subtype'] != sub:
            B.append({'table': tlabel, 'item': name, 'field': 'kategória', 'doc': f'{r["category"]}/{sub}', 'app': f'{it["category"]}/{it["subtype"]}'})
        # homebrew
        if star != bool(it.get('homebrew')):
            B.append({'table': tlabel, 'item': name, 'field': 'homebrew (*)', 'doc': raw_name, 'app': f'homebrew={bool(it.get("homebrew"))}'})
        elif star:
            D.append({'kind': '„*“ v názve → odznak homebrew', 'table': tlabel, 'item': name, 'field': 'Předmět', 'doc': raw_name, 'app': lg['Předmět'] + ' [homebrew]'})
        # názov
        if lg['Předmět'] != name:
            if corr and corr.get('rename') == lg['Předmět']:
                A.append({'table': tlabel, 'item': name, 'field': 'Předmět (názov)', 'doc': name, 'app': lg['Předmět'], 'reason': corr['reason']})
                used_corrections[key]['__rename__'] = 'applied'
            else:
                B.append({'table': tlabel, 'item': name, 'field': 'Předmět', 'doc': name, 'app': lg['Předmět']})
        elif corr and corr.get('rename'):
            used_corrections[key]['__rename__'] = 'not-applied'

        for h, dv in cells.items():
            if h == 'Předmět':
                continue
            cf = (corr or {}).get('fields', {}).get(h)
            if h == 'Cena':
                ds, as_ = doc_price_silver(dv), app_price_silver(lg['price'])
                ok = (ds is None and as_ is None) or (ds is not None and as_ is not None and abs(ds - as_) < 1e-9)
                if cf:
                    fs, ts = doc_price_silver(cf[0]), doc_price_silver(cf[1])
                    if ws(dv) == ws(cf[0]) and as_ is not None and abs(as_ - ts) < 1e-9:
                        A.append({'table': tlabel, 'item': name, 'field': 'Cena', 'doc': dv, 'app': fmt_app_price(lg['price']), 'reason': corr['reason']})
                        used_corrections[key]['Cena'] = 'applied'
                        continue
                    used_corrections[key]['Cena'] = 'doc-differs' if ws(dv) != ws(cf[0]) else 'not-applied'
                if not ok:
                    B.append({'table': tlabel, 'item': name, 'field': 'Cena', 'doc': dv, 'app': fmt_app_price(lg['price'])})
                else:
                    # Zobrazenie (ZboziSection PriceDisplay): ukazuje len price.value + mincu
                    lp = lg['price']
                    if lp:
                        rest = re.sub(r'^\d+(?:[.,]\d+)?\s*', '', ws(dv)).lower()
                        if rest and lp.get('per') and ws(lp['per']).lower() == rest:
                            D.append({'kind': 'jednotka ceny (per) zobrazená za mincou', 'table': tlabel, 'item': name, 'field': 'Cena',
                                      'doc': dv, 'app': f"{('%g' % lp['value'])} {CUR_LABEL[lp['currency']]} {lp['per']}"})
                        elif rest and not re.search(r'měď|zla[tť]', rest):
                            B.append({'table': tlabel, 'item': name, 'field': 'Cena (zobrazenie)', 'doc': dv,
                                      'app': f"{('%g' % lp['value'])} + minca {CUR_LABEL[lp['currency']]} (bez „{rest}“)"})
                        if lp['value'] != int(lp['value']):
                            D.append({'kind': 'desatinná bodka v zobrazenej cene', 'table': tlabel, 'item': name, 'field': 'Cena',
                                      'doc': dv, 'app': f"{'%g' % lp['value']} {CUR_LABEL[lp['currency']]}"})
                    k = format_kinds('Cena', dv, lg['Cena'])
                    D.append({'kind': 'cena: číslo v st. → mena v app', 'table': tlabel, 'item': name, 'field': 'Cena', 'doc': dv, 'app': fmt_app_price(lg['price'])}) if lg['price'] and lg['price']['currency'] != 'silver' else None
                    if k is None:
                        B.append({'table': tlabel, 'item': name, 'field': 'Cena (text)', 'doc': dv, 'app': lg['Cena']})
                continue
            fld = FIELD_MAP.get(h, h)
            av = lg.get(fld, '')
            if cf:
                frm, to = cf
                if ws(dv) == ws(frm):
                    if format_kinds(h, to, av) is not None:
                        if ws(dv) != ws(av) or True:
                            A.append({'table': tlabel, 'item': name, 'field': h, 'doc': dv if ws(dv) else '(prázdne)', 'app': av, 'reason': corr['reason']})
                        used_corrections[key][h] = 'applied'
                        continue
                    used_corrections[key][h] = 'not-applied'
                else:
                    used_corrections[key][h] = 'doc-differs'
            kinds = format_kinds(h, dv, av)
            if kinds is None:
                B.append({'table': tlabel, 'item': name, 'field': h if fld == h else f'{h} (→ {fld})', 'doc': dv, 'app': av})
            else:
                for k in kinds:
                    D.append({'kind': k, 'table': tlabel, 'item': name, 'field': h, 'doc': dv, 'app': av})
            # Materiál sa okrem Suroviny drží aj v raw.Materiál (kontrola konzistencie)
            if h == 'Materiál' and format_kinds(h, dv, lg.get('Materiál', '')) is None:
                B.append({'table': tlabel, 'item': name, 'field': 'Materiál (raw)', 'doc': dv, 'app': lg.get('Materiál', '')})

    # položky aplikácie bez riadku v dokumente
    for it in items:
        if matched_ids[it['id']] == 0:
            C.append({'kind': 'navyše v aplikácii', 'table': TABLE_LABEL.get(it['subtype'], it['subtype']), 'item': it['name'], 'detail': it['id']})
    ids = collections.Counter(i['id'] for i in items)
    for k, v in ids.items():
        if v > 1:
            C.append({'kind': 'duplicitné id', 'table': '', 'item': k, 'detail': f'{v}×'})

    # E: opravy, ktoré už neplatia
    doc_index = {f'{r["subtype"]}|{re.sub(r"^\*\s*", "", r["cells"]["Předmět"])}': r for r in rows}
    for key, corr in corrections.items():
        if key not in doc_index:
            E.append({'key': key, 'field': '—', 'detail': 'položka v dokumente nenájdená'})
            continue
        cells = doc_index[key]['cells']
        for f, (frm, to) in corr.get('fields', {}).items():
            dv = cells.get(f)
            if dv is None:
                E.append({'key': key, 'field': f, 'detail': 'stĺpec v tabuľke neexistuje'})
            elif ws(dv) != ws(frm):
                E.append({'key': key, 'field': f, 'detail': f'dokument má „{dv}“, oprava čaká „{frm}“ (→ „{to}“)'})

    # Zobrazenie karty v ZboziSection: Účinek (ak sa líši od Efektu), Vlastnosti, Poznámky, Efekt –
    # položky, kde by sa ten istý text vypísal dvakrát
    dup_display = []
    for it in items:
        lg = legacy(it)
        shown = []
        if lg['Účinek'] and lg['Účinek'] != lg['Efekt']:
            shown.append(('Účinek', lg['Účinek']))
        for fld in ('Vlastnosti', 'Poznámky', 'Efekt'):
            if lg[fld]:
                shown.append((fld, lg[fld]))
        texts = [ws(t) for _, t in shown]
        if len(texts) != len(set(texts)):
            dup_display.append({'table': TABLE_LABEL.get(it['subtype'], it['subtype']), 'item': it['name'],
                                'fields': [f for f, t in shown if texts.count(ws(t)) > 1]})

    # Kontrola: legacy pole vs. normalizované pole (Talent z Talent/nářadí, Suroviny z Materiál)
    res = {'doc_counts': collections.Counter(TABLE_LABEL[r['subtype']] for r in rows),
           'app_counts': collections.Counter(i['category'] for i in items),
           'app_counts_subtype': collections.Counter(TABLE_LABEL[i['subtype']] for i in items),
           'A': A, 'B': B, 'C': C, 'D': D, 'E': E, 'reviewNotes': review_notes,
           'corrections_status': used_corrections, 'dup_display': dup_display}
    json.dump(res, open(os.path.join(HERE, 'results.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    with open(os.path.join(HERE, 'results.txt'), 'w', encoding='utf-8') as f:
        f.write(f"doc rows: {dict(res['doc_counts'])} total {sum(res['doc_counts'].values())}\n")
        f.write(f"app items: {dict(res['app_counts'])} total {len(items)}\n")
        f.write(f"A={len(A)} B={len(B)} C={len(C)} D={len(D)} E={len(E)} dup_display={len(dup_display)}\n\n")
        for g in ('A', 'B', 'C', 'E'):
            f.write(f'==== {g}\n')
            for x in res[g]:
                f.write(json.dumps(x, ensure_ascii=False) + '\n')
        f.write('==== D counts\n')
        cnt = collections.Counter(x['kind'] for x in D)
        for k, v in cnt.most_common():
            ex = [x for x in D if x['kind'] == k][:3]
            f.write(f'{k}: {v}  e.g. ' + ' | '.join(f"{x['item']}/{x['field']}: „{x['doc']}“→„{x['app']}“" for x in ex) + '\n')
    print(open(os.path.join(HERE, 'results.txt'), encoding='utf-8').read())

if __name__ == '__main__':
    main()
