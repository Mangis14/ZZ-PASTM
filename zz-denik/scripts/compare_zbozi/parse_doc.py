"""Independent parser of Zbozi.docx -> doc_tables.json (list of tables, each list of rows, each list of cells).
Each cell = its paragraphs joined by a single space; also keeps paragraph list."""
import sys, json, zipfile, re
import xml.etree.ElementTree as ET
W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'

def ptext(p):
    out = []
    for el in p.iter():
        if el.tag == W + 't':
            out.append(el.text or '')
        elif el.tag == W + 'tab':
            out.append(' ')
        elif el.tag in (W + 'br', W + 'cr'):
            out.append(' ')
    return ''.join(out)

def norm(s):
    s = s.replace(' ', ' ')
    return re.sub(r'\s+', ' ', s).strip()

def main(path, out):
    with zipfile.ZipFile(path) as z:
        root = ET.fromstring(z.read('word/document.xml'))
    body = root.find(W + 'body')
    tables = []
    for tbl in body.iter(W + 'tbl'):
        rows = []
        for tr in tbl.findall(W + 'tr'):
            cells = []
            for tc in tr.findall(W + 'tc'):
                paras = [norm(ptext(p)) for p in tc.findall('.//' + W + 'p')]
                paras = [p for p in paras if p]
                span = tc.find(W + 'tcPr/' + W + 'gridSpan')
                n = int(span.get(W + 'val')) if span is not None else 1
                cells.append({'text': ' '.join(paras), 'paras': paras, 'span': n})
            rows.append(cells)
        tables.append(rows)
    json.dump(tables, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    for i, t in enumerate(tables):
        print(i, len(t), 'rows; header:', [c['text'] for c in t[0]])

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
