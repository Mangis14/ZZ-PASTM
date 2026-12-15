import json, sys, re, collections
sys.stdout.reconfigure(encoding='utf-8')
c = json.load(open(r'C:/Users/timko/Documents/Personal projects/ZZ Denník/zz-denik/backend/data/catalog.json', encoding='utf-8'))
items = c['items']
# price stats
cur = collections.Counter((i['price'] or {}).get('currency') for i in items)
print('currencies', cur)
print('no price:', [(i['name'], (i['price'] or {}).get('original')) for i in items if not i['price'] or i['price'].get('value') is None])
print('services prices:', [(i['name'], i['price']) for i in items if i['subtype']=='services'])
print('homebrew count', sum(1 for i in items if i.get('homebrew')))
# Talent vs Talent/nářadí consistency for materials_special
for i in items:
    if i['subtype']=='materials_special':
        t = i['craft'].get('talent') or i['raw'].get('Talent') or i['raw'].get('Talent/nářadí') or ''
        if t != (i['raw'].get('Talent/nářadí') or ''):
            print('talent mismatch', i['name'], repr(t), repr(i['raw'].get('Talent/nářadí')))
# weight labels
print('weight labels', collections.Counter((i['weight'] or {}).get('label') for i in items))
print('weight units by label', {k: v for k, v in collections.Counter(((i['weight'] or {}).get('label'), (i['weight'] or {}).get('units')) for i in items).items()})
print('avail', collections.Counter(i['availability'] for i in items))
print('basic notes merged:', [(i['name'], i['notes']) for i in items if i['subtype']=='materials_basic' and i['name'] in ('Železná ruda','Železo','Stříbro','Zlato')])
