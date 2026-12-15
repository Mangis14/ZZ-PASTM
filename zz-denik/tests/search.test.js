import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSearchText, scoreFields, searchItems } from '../src/utils/search.js';

const items = [
    { name: 'Široký meč', effect: '' },
    { name: 'Dlouhý meč', effect: '' },
    { name: 'Kožená zbroj', effect: '' },
    { name: 'Plátová zbroj', effect: '' },
    { name: 'Uzavřená přilbice', effect: '' },
    { name: 'Lano, 10 metrů', effect: 'Bonus vybavení +1 při lezení.' },
    { name: 'Malý štít', effect: '' }
];
const fields = (item) => [{ text: item.name, weight: 1 }, { text: item.effect, weight: 0.5 }];
const names = (query) => searchItems(items, query, fields).map(item => item.name);

test('normalizácia odstráni diakritiku a interpunkciu', () => {
    assert.equal(normalizeSearchText('  Uzavřená PŘILBICE, 10 m '), 'uzavrena prilbice 10 m');
});

test('bez diakritiky aj s inou diakritikou', () => {
    assert.deepEqual(names('mec'), ['Široký meč', 'Dlouhý meč']);
    assert.deepEqual(names('kozena'), ['Kožená zbroj']);
    assert.deepEqual(names('štit'), ['Malý štít']);
    assert.deepEqual(names('prilbica').slice(0, 1), ['Uzavřená přilbice']);
});

test('jedno písmeno hľadá začiatky slov', () => {
    assert.deepEqual(names('l'), ['Lano, 10 metrů']);
    assert.ok(names('z').includes('Kožená zbroj'));
});

test('preklepy a prehodené písmená', () => {
    assert.deepEqual(names('pltova'), ['Plátová zbroj']);
    assert.deepEqual(names('zborj').sort(), ['Kožená zbroj', 'Plátová zbroj']);
});

test('viac slov musí sedieť všetky, názov má prednosť', () => {
    assert.deepEqual(names('kozena zbroj'), ['Kožená zbroj']);
    assert.deepEqual(names('lezeni'), ['Lano, 10 metrů']);
    assert.equal(scoreFields('xyz', fields(items[0])), 0);
});

test('slovenské výrazy cez slovník', async () => {
    const { searchItems: search } = await import('../src/utils/search.js');
    const list = [{ name: 'Otevřená přilbice' }, { name: 'Pochodně' }, { name: 'Kůň' }, { name: 'Lehká kuše' }];
    const find = (query) => search(list, query, item => [{ text: item.name, weight: 1 }]).map(item => item.name);
    assert.deepEqual(find('prilba'), ['Otevřená přilbice']);
    assert.deepEqual(find('fakla'), ['Pochodně']);
    assert.deepEqual(find('kon'), ['Kůň']);
    assert.deepEqual(find('kusa'), ['Lehká kuše']);
});

test('zvýraznenie zhody v pôvodnom texte', async () => {
    const { highlightRanges } = await import('../src/utils/search.js');
    const text = 'Uzavřená přilbice';
    const slice = (ranges) => ranges.map(([start, end]) => text.slice(start, end));
    assert.deepEqual(slice(highlightRanges(text, 'prilb')), ['přilb']);
    assert.deepEqual(slice(highlightRanges(text, 'uzavrna')), ['Uzavřená']);
    assert.deepEqual(slice(highlightRanges(text, 'u')), ['U']);
    assert.deepEqual(highlightRanges(text, ''), []);
});

test('Myslel si…?', async () => {
    const { suggestClosest } = await import('../src/utils/search.js');
    const names = ['Plátová zbroj', 'Kroužková košile', 'Pochodně'];
    assert.equal(suggestClosest(names, 'platvoa zbrj'), 'Plátová zbroj');
    assert.equal(suggestClosest(names, 'krouzkva'), 'Kroužková košile');
    assert.equal(suggestClosest(names, 'xyzxyzxyz'), null);
});
