import test from 'node:test';
import assert from 'node:assert/strict';
import {
    backpackCounts, canAfford, canSortByValue, countInBackpack, detailTexts, firstSentence, goodsSummary,
    handsLabel, normalizeBrowseState, priceInfo, priceText, purseAfter, sortGoods, valueTiles, weaponProperties
} from '../src/components/zbozi/goodsFormat.js';

const sword = {
    Category: 'Zbraně nablízko', Předmět: 'Široký meč', Váha: 'normální', Dostupnost: 'běžné',
    Bonus: '+2', Zranění: '2', Ruce: '1', Vlastnosti: 'sečná, bodná, odrážecí',
    price: { value: 1, currency: 'gold' }
};
const halberd = {
    Category: 'Zbraně nablízko', Předmět: 'Halapartna', Bonus: '+2', Zranění: '2', Ruce: '2 (krátká)',
    Vlastnosti: 'bodná, sečná, zahnutá', price: { value: 1.5, currency: 'gold' }
};
const bow = {
    Category: 'Střelné zbraně', Předmět: 'Dlouhý luk', Bonus: '+2', Zranění: '1', Ruce: '2',
    Vlastnosti: 'max dlouhá vzdálenost', price: { value: 1.2, currency: 'gold' }
};
const warBow = {
    Category: 'Střelné zbraně', Předmět: 'Válečný luk', Bonus: '+X', Zranění: 'X+1', Ruce: '2',
    Vlastnosti: 'Házíš maximálně tolika OBRATNOSTI kolik máš SÍLU', price: null, Cena: 'dvojnásobná'
};
const armor = {
    Category: 'Zbroj', Předmět: 'Plátová zbroj', Zbroj: '8', Vlastnosti: 'MRŠTNOST -2',
    Váha: 'těžké', Dostupnost: 'vzácné', price: { value: 8, currency: 'gold' }
};
const shield = { Category: 'Zbroj', Předmět: 'Malý štít', Zbroj: '1', price: { value: 6, currency: 'silver' } };
const rope = {
    Category: 'Zboží', Předmět: 'Lano, 10 metrů', Účinek: 'Bonus vybavení +1 při lezení. Vydrží dlouho.',
    price: { value: 2, currency: 'silver' }
};
const silver = {
    Category: 'Suroviny', Předmět: 'Stříbro',
    Efekt: 'Nahrazuje železo, +1 při výrobě. Lze použít pro pokování.', price: { value: 1, currency: 'gold' }
};
const guard = {
    Category: 'Služby', Předmět: 'Tělesný strážce', price: { value: 1, currency: 'silver', per: 'denně' }
};
const messenger = {
    Category: 'Služby', Předmět: 'Posel', price: { value: 1, currency: 'silver', per: 'za hex' }
};

test('súhrnný riadok zbrane: bonus, zranenie, dosah, ruky a vlastnosti', () => {
    assert.equal(goodsSummary(sword), '+2 · zran. 2 · Paže · 1 ruka · sečná, bodná, odrážecí');
    assert.equal(goodsSummary(halberd), '+2 · zran. 2 · Krátká · 2 ruce · bodná, sečná, zahnutá');
    // dosah strelnej zbrane sa neopakuje vo vlastnostiach
    assert.equal(goodsSummary(bow), '+2 · zran. 1 · Dlouhá · 2 ruce');
    assert.equal(weaponProperties(bow), '');
});

test('súhrnný riadok zbroje používa modifikátory z vlastností', () => {
    assert.equal(goodsSummary(armor), 'zbroj 8 · MRŠTNOST −2');
    assert.equal(goodsSummary(shield), 'bonus 1');
});

test('súhrnný riadok výbavy, suroviny a služby', () => {
    assert.equal(goodsSummary(rope), 'Bonus vybavení +1 při lezení');
    assert.equal(goodsSummary(silver), 'nahrazuje železo · +1 k hodu');
    assert.equal(goodsSummary(guard), '1 st / denně');
    assert.equal(goodsSummary(messenger), '1 st / hex');
});

test('prvá veta a ruky', () => {
    assert.equal(firstSentence('Jedna jednotka jídla. Zvyšuje kostku.'), 'Jedna jednotka jídla');
    assert.equal(firstSentence('–'), '');
    assert.equal(handsLabel('1'), '1 ruka');
    assert.equal(handsLabel('2 (krátká)'), '2 ruce');
    assert.equal(handsLabel(''), '');
});

test('cena: štítok, text a položka bez číselnej ceny', () => {
    assert.deepEqual(priceInfo(bow), { value: '1,2', currency: 'gold', per: '', copper: 120 });
    assert.equal(priceInfo(warBow), null);
    assert.equal(priceText(sword), '1 zl');
    assert.equal(priceText(guard), '1 st / denně');
});

test('dostupnosť z mešca', () => {
    assert.equal(canAfford(sword, 100), true);
    assert.equal(canAfford(sword, 99), false);
    assert.equal(canAfford(warBow, 10000), null);
    assert.deepEqual(purseAfter(110, 100), { remaining: 10, missing: 0, enough: true });
    assert.deepEqual(purseAfter(50, 120), { remaining: 0, missing: 70, enough: false });
});

test('dlaždice hodnôt podľa kategórie', () => {
    assert.deepEqual(valueTiles(sword).map(tile => tile.label), ['Bonus', 'Zranění', 'Dosah', 'Ruce', 'Váha', 'Dostupnost']);
    assert.deepEqual(valueTiles(armor), [
        { label: 'Zbroj', value: '8' },
        { label: 'Váha', value: 'těžké' },
        { label: 'Dostupnost', value: 'vzácné' },
        { label: 'Postih', value: 'MRŠTNOST −2' }
    ]);
});

test('texty detailu sa neopakujú', () => {
    const potion = { Účinek: 'SÍLA +1 na jeden čtvrtden', Efekt: 'SÍLA +1 na jeden čtvrtden', Poznámky: 'Poznámka' };
    assert.deepEqual(detailTexts(potion).map(entry => entry.label), ['Účinek', 'Poznámky']);
});

test('radenie podľa ceny dá položky bez ceny vždy na koniec', () => {
    const list = [warBow, sword, bow, halberd];
    assert.deepEqual(sortGoods(list, 'priceAsc').map(item => item.Předmět), ['Široký meč', 'Dlouhý luk', 'Halapartna', 'Válečný luk']);
    assert.deepEqual(sortGoods(list, 'priceDesc').map(item => item.Předmět), ['Halapartna', 'Dlouhý luk', 'Široký meč', 'Válečný luk']);
    assert.deepEqual(sortGoods(list, 'name').map(item => item.Předmět), ['Dlouhý luk', 'Halapartna', 'Široký meč', 'Válečný luk']);
});

test('radenie podľa hodnoty: zranenie, potom bonus; zbroj podľa triedy', () => {
    const heavy = { ...sword, Předmět: 'Těžké kladivo', Zranění: '3', Bonus: '+3' };
    assert.deepEqual(sortGoods([bow, sword, heavy, warBow], 'value').map(item => item.Předmět), ['Těžké kladivo', 'Široký meč', 'Dlouhý luk', 'Válečný luk']);
    assert.deepEqual(sortGoods([shield, armor], 'value').map(item => item.Předmět), ['Plátová zbroj', 'Malý štít']);
    assert.equal(canSortByValue(['Zbraně nablízko', 'Zbroj']), true);
    assert.equal(canSortByValue(['Vše']), false);
    assert.equal(canSortByValue(['Zboží', 'Zbroj']), false);
});

test('radenie podľa zhody pri hľadaní', () => {
    const scores = new Map([[sword, 0.4], [bow, 0.9], [halberd, 0.4]]);
    assert.deepEqual(sortGoods([sword, bow, halberd], 'relevance', { scores, searching: true }).map(item => item.Předmět), ['Dlouhý luk', 'Široký meč', 'Halapartna']);
    assert.deepEqual(sortGoods([sword, bow], 'relevance').map(item => item.Předmět), ['Široký meč', 'Dlouhý luk']);
});

test('počet kusov v batohu bez ohľadu na diakritiku', () => {
    const counts = backpackCounts([{ name: 'Siroky mec', qty: 2 }, { name: 'Široký meč' }, { name: '' }]);
    assert.equal(countInBackpack(counts, sword), 3);
    assert.equal(countInBackpack(counts, bow), 0);
});

test('starší uložený stav prehliadania sa načíta', () => {
    const state = normalizeBrowseState({ sortOrder: 'desc', showFilters: true, selectedCategories: ['Zbroj'], manyThingsRank: 2, weightFilter: ['lehké'] });
    assert.equal(state.sort, 'relevance');
    assert.deepEqual(state.selectedCategories, ['Zbroj']);
    assert.equal(state.manyThingsRank, 2);
    assert.equal(state.affordableOnly, false);
    assert.deepEqual(state.weightFilter, ['lehké']);
    assert.equal('showFilters' in state, false);
    assert.deepEqual(normalizeBrowseState(null).selectedCategories, ['Vše']);
});
