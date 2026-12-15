import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeDuplicateGoods, parsePrice } from '../backend/importCatalog.js';

/* --- Ceny z tabulky Zboží --- */

test('parsePrice: měna podle slova bez ohledu na diakritiku', () => {
    assert.deepEqual(parsePrice('1 zlaťák'), { original: '1 zlaťák', value: 1, currency: 'gold', copper: 100 });
    assert.equal(parsePrice('2 zlaťáky').currency, 'gold');
    assert.equal(parsePrice('3 zlaté').currency, 'gold');
    assert.equal(parsePrice('1 zlatý').copper, 100);
    assert.equal(parsePrice('2 zl.').copper, 200);
    assert.deepEqual(parsePrice('3 měďáky'), { original: '3 měďáky', value: 3, currency: 'copper', copper: 3 });
    assert.equal(parsePrice('5 měďáků').copper, 5);
    assert.equal(parsePrice('4 m.').copper, 4);
    assert.equal(parsePrice('2 stříbrňáky').copper, 20);
    assert.equal(parsePrice('3 st.').copper, 30);
    assert.equal(parsePrice('12 stříbrných').copper, 120);
});

test('parsePrice: holé číslo je ve stříbře a převádí se na vhodnou minci', () => {
    assert.deepEqual(parsePrice('12'), { original: '12', value: 1.2, currency: 'gold', copper: 120 });
    assert.deepEqual(parsePrice('10'), { original: '10', value: 1, currency: 'gold', copper: 100 });
    assert.deepEqual(parsePrice('1'), { original: '1', value: 1, currency: 'silver', copper: 10 });
    assert.deepEqual(parsePrice('0,5'), { original: '0,5', value: 5, currency: 'copper', copper: 5 });
    assert.deepEqual(parsePrice('1,8'), { original: '1,8', value: 1.8, currency: 'silver', copper: 18 });
});

test('parsePrice: jednotka za cenou se zachová jako per', () => {
    assert.deepEqual(parsePrice('1 denně'), { original: '1 denně', value: 1, currency: 'silver', copper: 10, per: 'denně' });
    assert.deepEqual(parsePrice('1 za hex'), { original: '1 za hex', value: 1, currency: 'silver', copper: 10, per: 'za hex' });
    assert.deepEqual(parsePrice('2 měďáky za noc'), { original: '2 měďáky za noc', value: 2, currency: 'copper', copper: 2, per: 'za noc' });
});

test('parsePrice: „m“ nebo „st“ uvnitř jiného slova není měna', () => {
    const price = parsePrice('1 měsíčně');
    assert.equal(price.currency, 'silver');
    assert.equal(price.per, 'měsíčně');
    assert.equal(parsePrice('1 stovka').currency, 'silver');
});

test('parsePrice: nečíselná a prázdná cena', () => {
    assert.equal(parsePrice(''), null);
    assert.deepEqual(parsePrice('–'), { original: '–', value: null, currency: null, copper: null });
    assert.deepEqual(parsePrice('dvojnásobná'), { original: 'dvojnásobná', value: null, currency: null, copper: null });
});

/* --- Surovina ve dvou tabulkách --- */

test('mergeDuplicateGoods: efekt jde do effect, chybějící údaje se doplní, základní řádek vyhrává', () => {
    const basic = {
        name: 'Železo',
        price: parsePrice('1'),
        availability: null,
        weight: { original: '', label: null, units: 0 },
        craft: { talent: 'Kovář', tools: 'Kovárna' },
        combat: {},
        effect: null,
        notes: null,
        source: { source: 'železná ruda' },
    };
    const special = {
        name: 'Železo',
        price: parsePrice('2'),
        availability: 'Běžná',
        weight: { original: 'normální', label: 'Normální', units: 1 },
        craft: { time: '1-12/čtvrtden', talent: 'Kovář/Kovárna' },
        combat: {},
        effect: 'Nahrazuje železo, +1 při výrobě.',
        notes: null,
        source: { source: 'jiný zdroj' },
    };
    mergeDuplicateGoods(basic, special);
    assert.equal(basic.effect, 'Nahrazuje železo, +1 při výrobě.');
    assert.equal(basic.notes, null);
    assert.equal(basic.craft.time, '1-12/čtvrtden');
    assert.equal(basic.craft.talent, 'Kovář');
    assert.equal(basic.price.copper, 10);
    assert.equal(basic.availability, 'Běžná');
    assert.equal(basic.weight.label, 'Normální');
    assert.equal(basic.source.source, 'železná ruda');
});

test('mergeDuplicateGoods: stejný text ani posunutou hodnotu nezdvojí', () => {
    const basic = { craft: { tools: 'Důl' }, combat: {}, source: {}, effect: null, notes: 'Text.' };
    mergeDuplicateGoods(basic, { craft: { time: 'Důl' }, combat: {}, source: {}, effect: 'Text.' });
    assert.equal(basic.effect, null);
    assert.equal(basic.notes, 'Text.');
    assert.equal(basic.craft.time, undefined);
});
