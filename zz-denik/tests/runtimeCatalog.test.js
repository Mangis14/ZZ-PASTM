import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CATALOG_PATH, packCatalog, packItem } from '../scripts/runtimeCatalog.js';
import { createCatalogFromApi, createEmptyCatalog, legacyItemFromApi, unpackCatalog } from '../src/context/catalogModel.js';
import { polishCatalog } from '../src/context/polishCatalog.js';
import { parseMaterialEffect } from '../src/utils/crafting.js';

const fullCatalog = JSON.parse(readFileSync(CATALOG_PATH, 'utf8'));
const overJson = (value) => JSON.parse(JSON.stringify(value));
const packed = overJson(packCatalog(fullCatalog));
const fromApi = createCatalogFromApi(fullCatalog);

test('zabalený katalóg dá po rozbalení rovnaký stav ako úplný', () => {
    const direct = overJson(polishCatalog(createCatalogFromApi(fullCatalog)));
    const unpacked = unpackCatalog(packed);
    for (const key of ['allItems', 'itemsByCategory', 'talents', 'spells', 'professions', 'generatedAt']) {
        assert.deepEqual(unpacked[key], direct[key], key);
    }
    assert.deepEqual(unpacked.report.warnings, fullCatalog.report.warnings);
    assert.deepEqual(unpacked.report.sourceInfo, fullCatalog.report.sourceInfo);
    assert.equal(unpacked.isReady, true);
});

test('úprava textov nemení ceny, čísla ani názvy vecí', () => {
    const unpacked = unpackCatalog(packed);
    const texts = ['Účinek', 'Efekt', 'Poznámky'];
    const digits = (value) => String(value || '').replace(/\D+/g, ' ').trim();
    const plain = (time) => String(time || '').replace('denně', 'den').replace(/^(?:jeden|1) /, '').replace(/[\s–-]/g, '');
    assert.equal(unpacked.allItems.length, fullCatalog.items.length);
    unpacked.allItems.forEach((item, index) => {
        const source = fromApi.allItems[index];
        Object.keys(source).filter(key => key !== 'Čas' && !texts.includes(key)).forEach(key => assert.deepEqual(item[key], source[key], `${source.Předmět}: ${key}`));
        // Čas má jedno znenie („čtvrtden“ → „jeden čtvrtden“), dĺžka je tá istá.
        assert.equal(plain(item.Čas), plain(source.Čas), source.Předmět);
        texts.forEach(key => assert.equal(digits(item[key]), digits(source[key]), `${source.Předmět}: ${key}`));
        assert.deepEqual(parseMaterialEffect(item.Efekt || item.Účinek), parseMaterialEffect(source.Efekt || source.Účinek), source.Předmět);
    });
});

test('zabalený katalóg je výrazne menší a úplný súbor zostáva nezmenený', () => {
    const fullSize = JSON.stringify(fullCatalog).length;
    const packedSize = JSON.stringify(packed).length;
    assert.ok(packedSize < fullSize * 0.75, `${packedSize} vs ${fullSize}`);
    assert.ok(fullCatalog.items.every(item => item.raw && item.id), 'catalog.json má stále raw a id');
});

test('packItem vynechá len prázdne stĺpce', () => {
    const item = legacyItemFromApi({
        category: 'Suroviny', name: 'Ocel', price: { original: '5', value: 5, currency: 'silver', copper: 50 },
        weight: { original: '1', label: 'Normální', units: 1 }, craft: {}, combat: {}, effect: 'A', notes: null,
        raw: { Předmět: 'Ocel', Účinek: 'A', Efekt: 'B', Trvanlivost: '3' }
    });
    const small = packItem(item);
    assert.equal(small.Trvanlivost, '3');
    assert.equal(small.Efekt, 'B');
    assert.ok(!('Zbroj' in small) && !('homebrew' in small));
    assert.deepEqual(unpackCatalog({ ...packed, items: [small] }).allItems, [item]);
});

test('prázdny katalóg pred načítaním má talenty, ale nie je pripravený', () => {
    const empty = createEmptyCatalog();
    assert.equal(empty.isReady, false);
    assert.deepEqual(empty.allItems, []);
    assert.ok(empty.talents.general.length > 0);
});
