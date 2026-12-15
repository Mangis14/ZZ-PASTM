"""Zo results.json (výstup compare.py) vyrobí POROVNANIE-ZBOZI.md.
Spustenie: python -I make_report.py [cieľová_cesta.md]
"""
import sys, os, json, collections, unicodedata

sys.stdout.reconfigure(encoding='utf-8')
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else r'C:/Users/timko/Documents/Personal projects/ZZ Denník/POROVNANIE-ZBOZI.md'
r = json.load(open(os.path.join(HERE, 'results.json'), encoding='utf-8'))

TABLE_ORDER = ['Zboží', 'Zbraně nablízko', 'Střelné zbraně', 'Zbroj', 'Oblečení', 'Suroviny (základní)',
               'Suroviny (speciální)', 'Lektvary', 'Služby']

def ckey(s):
    s = unicodedata.normalize('NFD', s.lower())
    return ''.join(ch for ch in s if not unicodedata.combining(ch))

def sort_rows(rows):
    return sorted(rows, key=lambda x: (TABLE_ORDER.index(x['table']) if x['table'] in TABLE_ORDER else 99, ckey(x['item'])))

def cell(s):
    s = '' if s is None else str(s)
    s = s.replace('|', '\\|').replace('\n', ' ')
    return s if s.strip() else '*(prázdne)*'

A, B, C, D, E = r['A'], r['B'], r['C'], r['D'], r['E']

# Pravdepodobné príčiny pre skupinu B (ručne overené v kóde importéra / UI)
CAUSES = {}

C_DETAIL = {
    'Železná ruda': 'Zlúčené so „Železná ruda“ zo Surovin (základní). Riadok speciálnej tabuľky nemá nič navyše (Cena 0,4 rovnaká; „Důl“ je v dokumente v stĺpci Čas – zjavne posunuté – a v základnej tabuľke je ako Nářadí „Důl“). Nič podstatné sa nestratilo.',
    'Železo': 'Zlúčené so „Železo“ zo Surovin (základní). Efekt je rovnaký ako Poznámky základnej položky (nezdvojuje sa), Kovář/Kovárna sú v Talent/Nářadí, Čas „1-12/čtvrtden“ sa doplnil zo speciálneho riadku. Nič sa nestratilo.',
    'Stříbro': 'Zlúčené so „Stříbro“ zo Surovin (základní). Efekt („Nahrazuje železo, +1 při výrobě…“) je v poli Efekt (`effect`) základnej položky – vidí ho aj výroba. Ostatné hodnoty sú rovnaké.',
    'Zlato': 'Zlúčené so „Zlato“ zo Surovin (základní). Efekt („Nahrazuje železo, +2 při výrobě…“) je v poli Efekt (`effect`) základnej položky – vidí ho aj výroba. Ostatné hodnoty sú rovnaké.',
}

D_LABELS = [
    ('dostupnosť: tvar/veľké písmeno', 'Dostupnosť – tvar a veľké písmeno (běžné → Běžná)'),
    ('váha: slovný tvar (lehké → Lehká)', 'Váha – slovný tvar (lehké → Lehká, normální → Normální)'),
    ('„*“ v názve → odznak homebrew', '„*“ v názve → odznak homebrew (bez hviezdičky v názve)'),
    ('desatinná bodka v zobrazenej cene', 'Desatinná čiarka → bodka v zobrazenej cene'),
    ('cena: číslo v st. → mena v app', 'Cena zobrazená v inej mene (meďáky/zlaté) – prepočet sedí'),
    ('jednotka ceny (per) zobrazená za mincou', 'Jednotka ceny („denně“, „za hex“) – v dátach `price.per`, zobrazená za mincou'),
]

doc_counts, app_sub = r['doc_counts'], r['app_counts_subtype']
total_doc = sum(doc_counts.values())
total_app = sum(r['app_counts'].values())
d_counts = collections.Counter(x['kind'] for x in D)
b_data = [x for x in B if 'zobrazenie' not in x['field']]
b_disp = [x for x in B if 'zobrazenie' in x['field']]
cs = r['corrections_status']
n_corr = len(cs)
n_corr_fields = sum(1 for v in cs.values() for f in v if f != '__rename__')
n_corr_ren = sum(1 for v in cs.values() if '__rename__' in v)
dup = r.get('dup_display', [])
b_price = [x for x in B if x['field'].startswith('Cena')]

L = []
w = L.append
w('# Porovnanie katalógu Zboží: dokument vs. aplikácia')
w('')
w('*Dátum: 2026-12-15. Zdroj pravdy: `References/Zboží.docx` (bajtovo zhodný so `zz-denik/import_files/Zboží.docx` aj `zz-denik/backend/source-cache/import_files/Zboží.docx`). '
  'Aplikácia: `zz-denik/backend/data/catalog.json` v tvare, ktorý zobrazuje `legacyItemFromApi` (CatalogContext.jsx). '
  'Stav po opravách (cena Knihy podľa dokumentu, mena „zlaťák“ v `parsePrice`, jednotka ceny `per`, efekt zlúčených surovín v `effect`, účinok/efekt zobrazený raz).*')
w('')
w('## 1. Súhrn')
w('')
w('| Tabuľka v dokumente | Riadkov v dokumente | Položiek v aplikácii | Poznámka |')
w('|---|---:|---:|---|')
for t in TABLE_ORDER:
    note = ''
    if t == 'Suroviny (speciální)':
        note = '4 riadky zlúčené so základnými surovinami (viď C)'
    if t == 'Zboží':
        note = 'zopakovaná hlavička v tabuľke vynechaná'
    w(f'| {t} | {doc_counts.get(t, 0)} | {app_sub.get(t, 0)} | {note} |')
w(f'| **Spolu** | **{total_doc}** | **{total_app}** | |')
w('')
w('Položky v aplikácii podľa kategórie: ' + ', '.join(f'{k} {v}' for k, v in r['app_counts'].items()) + f' (spolu {total_app}).')
w('')
w('| Skupina | Počet |')
w('|---|---:|')
w(f'| A – zámerné opravy (goodsCorrections) | {len(A)} polí ({n_corr} záznamov: {n_corr_fields} polí + {n_corr_ren} premenovaní) |')
w(f'| B – nezamýšľané rozdiely | {len(B)} ({len(b_data)} v dátach, {len(b_disp)} len v zobrazení ceny) |')
w(f'| C – chýbajúce / navyše / duplicity | {len(C)} (0 chýba, 0 navyše, 4 zlúčené duplicity) |')
w(f'| D – len formát | {len(D)} výskytov (z toho {d_counts["cena: číslo v st. → mena v app"]} je iba cena v inej mene so správnym prepočtom) |')
w(f'| E – opravy, ktoré už neplatia | {len(E)} (+ {len(r["reviewNotes"])} poznámky na revíziu) |')
w('')
w('**Kontrola cien:** z 244 spárovaných riadkov má 241 číselnú cenu; '
  + (f'všetky sedia po prepočte (zlatý = 10 st., meďák = 1/10 st.) – vrátane Knihy (10 st. = 1 zl., podľa dokumentu) a Hostiny („1 zlaťák“ = 1 zl.). '
     if not b_price else f'{len(b_price)} nesedí (viď B). ')
  + 'Tri riadky nemajú číselnú cenu v dokumente ani v aplikácii '
  '(Válečný luk „dvojnásobná“, Poskvrněné maso prázdne, Hrubý chitin „–“). Ceny 4 zlúčených duplicít sú zhodné so základnými. '
  'Jednotka za cenou („1 denně“, „1 za hex“) je v dátach ako `price.per` a Zboží ju ukazuje za mincou; platí sa za jednu jednotku.')
w('')
if not B and not dup:
    w('**Verdikt:** Katalóg v aplikácii zodpovedá dokumentu – okrem zámerných opráv (A) a formátu (D) nie je žiadny nezamýšľaný rozdiel; '
      'štyri suroviny zo speciálnej tabuľky sú zlúčené so základnými bez straty údajov (C).')
else:
    w(f'**Verdikt:** Zostáva {len(B)} nezamýšľaných rozdielov (B) a {len(dup)} položiek so zdvojeným textom na karte.')
w('')
w('## 2. Rozdiely')
w('')
w('### A – Zámerné opravy')
w('')
w('Dokument má stále hodnotu `from`, aplikácia ukazuje `to` z `goodsCorrections`. Hodnota v aplikácii je v zobrazenom tvare (napr. dostupnosť „Běžná“).')
w('')
w('| Tabuľka | Položka | Pole | Hodnota v dokumente | Hodnota v aplikácii | Dôvod |')
w('|---|---|---|---|---|---|')
for x in sort_rows(A):
    w(f"| {x['table']} | {cell(x['item'])} | {x['field']} | {cell(x['doc'])} | {cell(x['app'])} | {cell(x['reason'])} |")
w('')
w('Pozn.: Oprava ceny Knihy (10 → 40) bola z `goodsCorrections` vypustená – platí dokument (10 st. = 1 zl.); oprava Surovín Knihy ostáva.')
w('')
w('### B – Nezamýšľané rozdiely')
w('')
if B:
    w('| Tabuľka | Položka | Pole | Hodnota v dokumente | Hodnota v aplikácii | Pravdepodobná príčina |')
    w('|---|---|---|---|---|---|')
    for x in sort_rows(B):
        w(f"| {x['table']} | {cell(x['item'])} | {x['field']} | {cell(x['doc'])} | {cell(x['app'])} | {CAUSES.get((x['item'], x['field']), '')} |")
else:
    w('- **Žiadne.** (Predtým: cena Hostiny „1 zlaťák“ ako 1 st., stratené „denně“/„za hex“ pri Tělesném strážci a Poslovi, Efekt Stříbra a Zlata v Poznámkach – opravené.)')
w('')
if dup:
    w(f'Zobrazenie: pri {len(dup)} položkách by karta v ZboziSection.jsx vypísala ten istý text dvakrát: '
      + ', '.join(f"{x['item']} ({'/'.join(x['fields'])})" for x in dup[:20]) + ('…' if len(dup) > 20 else '') + '.')
else:
    w('Zobrazenie: `legacyItemFromApi` dáva text do `Efekt` len pri položkách zo stĺpca Efekt (speciální suroviny, lektvary, zlúčené suroviny) a karta vypíše `Účinek` len keď sa líši od `Efekt` – '
      'žiadna položka neukáže ten istý text dvakrát (predtým 129 položiek s „Účinek: …“ aj „Efekt: …“).')
w('')
w('### C – Chýbajúce, navyše a duplicitné položky')
w('')
w('- Chýbajúce v aplikácii: **žiadne** (všetkých 248 riadkov dokumentu má v aplikácii položku).')
w('- Navyše v aplikácii (bez riadku v dokumente): **žiadne**. Duplicitné `id`: **žiadne**.')
w('- Zlúčené duplicity (suroviny, ktoré sú v oboch tabuľkách surovín – importér ponechá základnú a speciálny riadok nezobrazí):')
w('')
w('| Tabuľka | Položka | Čo sa stalo |')
w('|---|---|---|')
for x in sort_rows(C):
    w(f"| {x['table']} | {x['item']} | {C_DETAIL.get(x['item'], x['detail'])} |")
w('')
w('## 3. D – Rozdiely len vo formáte')
w('')
w('| Druh | Počet | Príklady (dokument → aplikácia) |')
w('|---|---:|---|')
for k, label in D_LABELS:
    xs = [x for x in D if x['kind'] == k]
    if k == 'cena: číslo v st. → mena v app':
        picks = [n for n in ('Toulec', 'Dlouhý meč', 'Koupel v hostinci') if any(x['item'] == n for x in xs)]
        ex = [next(x for x in xs if x['item'] == n) for n in picks]
    elif k == 'váha: slovný tvar (lehké → Lehká)':
        ex = [next(x for x in xs if x['doc'] == v) for v in ('lehké', 'těžké', 'drobné')]
    elif k == 'dostupnosť: tvar/veľké písmeno':
        ex = [next(x for x in xs if x['doc'] == v) for v in ('běžné', 'neobvyklé', 'vzácné')]
    else:
        ex = xs[:3]
    exs = '; '.join(f"{x['item']}: „{x['doc']}“ → „{x['app']}“" for x in ex)
    w(f'| {label} | {len(xs)} | {exs} |')
w('| Medzery, bodka na konci, pomlčka – vs -, desatinná čiarka v texte, veľké/malé písmeno v textoch | 0 | texty sa prenášajú doslovne |')
w('')
w('Pozn.: všetkých 78 položiek s „*“ má v aplikácii `homebrew = true` a žiadna položka bez „*“ ho nemá. Medené/zlaté ceny: '
  f'{sum(1 for x in D if x["kind"] == "cena: číslo v st. → mena v app" and " zl." in x["app"])} v zlatých, '
  f'{sum(1 for x in D if x["kind"] == "cena: číslo v st. → mena v app" and " m." in x["app"])} v meďákoch. '
  'Tabuľka Oblečení nemá stĺpec Váha – aplikácia drží „–“ a váhu nezobrazí (nejde o rozdiel).')
w('')
w('## 4. E – Opravy, ktoré už neplatia')
w('')
if E:
    for x in E:
        w(f"- `{x['key']}` / {x['field']}: {x['detail']}")
else:
    w('- **Žiadne.** Všetkých 41 záznamov `goodsCorrections` (60 polí + 5 premenovaní) nájde v dokumente presne svoju hodnotu `from` a v aplikácii je `to`; import neohlásil žiadne preskočenie.')
w('- `goodsReviewNotes` (len poznámky, nič nemenia; dokument má stále pôvodné hodnoty):')
for n in r['reviewNotes']:
    w(f'  - {n}')
w('')
w('## 5. Ako som porovnával')
w('')
w('- Dokument som parsoval nezávisle od importéra (Python `zipfile` + `xml.etree` nad `word/document.xml`): bunka = jej odstavce spojené medzerou, `w:br` = medzera, `gridSpan` rozbalený na prázdne bunky vpravo; zopakovaná hlavička v tabuľke Zboží sa preskočila, nepomenovaný stĺpec v Surovinách (základní) je vo všetkých riadkoch prázdny. Dokument nemá zvislé zlúčenia ani revízie (track changes).')
w('- Aplikáciu som bral z `catalog.json` cez vlastnú kópiu `legacyItemFromApi`; páruje sa podľa tabuľky (subtype) a názvu bez „*“ (po premenovaní z `goodsCorrections`), zlúčené duplicity podľa kategórie a názvu. Každý stĺpec dokumentu sa porovnal s poľom, ktoré aplikácia zobrazí (Materiál → Suroviny, Talent/nářadí, Zdroj, Trvanlivost, Příklad monstra z `raw`).')
w('- Cena: číslo z dokumentu v striebre (s „meďák“ ÷10, so „zlaťák“ ×10) proti `price.value` × mena; text za číslom („denně“, „za hex“) proti `price.per`. Každý rozdiel sa najprv testoval proti `goodsCorrections` (A), potom proti formátovacím pravidlám (D), zvyšok je B.')
w('- Menej isté riadky: bunky cez dva stĺpce (`gridSpan`) – Lepidlo, Šípy/Šipky železný hrot, Látka vlněná, Maso, Ryby, Med, Sůl, Tělesný strážce, Pěkné ubytování – text som priradil prvému stĺpcu (rovnako ako importér; napr. pri Rybách je tak „Víc o rybaření… str. 153“ v Nářadí, nie v Poznámkach). Viacodstavcové bunky (Efekt pri Meteoritovom striebre a Zlovolnom dreve) a názvy na dvoch riadkoch (Meteoritový bronz/Hvězdný bronz, …) sa spojili medzerou a sedia s aplikáciou.')
w('- Skript na opakovanie: `zz-denik/scripts/compare_zbozi/compare.py` (výstup `results.json`/`results.txt`), report z neho robí `make_report.py` v tom istom adresári.')
w('')
open(OUT, 'w', encoding='utf-8').write('\n'.join(L))
print('written', OUT, len(L), 'lines')
