import test from 'node:test';
import assert from 'node:assert/strict';
import { activeFilterCount, browseGoods, canCraftNow, EMPTY_FILTERS, goodsCategories, goodsFilterGroups, knownFilters } from '../src/goods/browse.js';
import { ALL_CATEGORY, normalizeBrowseState } from '../src/goods/goodsFormat.js';
import { priceToCopper } from '../src/utils/money.js';
import { catalog, gear, goods, makeChar, talent } from './helpers.js';

const state = (patch = {}) => ({ ...normalizeBrowseState(null), selectedCategories: [ALL_CATEGORY], ...patch });
const names = ({ list }) => list.map(item => item.Předmět);

test('bez filtrov je v zozname celé zboží a kategórie sedia', () => {
    const all = browseGoods(state(), catalog);
    assert.equal(all.list.length, catalog.allItems.filter(item => item.Předmět && item.Předmět !== 'Předmět').length);
    const categories = goodsCategories(catalog.itemsByCategory, catalog.allItems);
    assert.equal(categories[0].count, categories.slice(1).reduce((sum, category) => sum + category.count, 0));
});

test('hľadanie znesie chýbajúcu diakritiku aj preklep a dá najlepšiu zhodu hore', () => {
    assert.equal(names(browseGoods(state({ search: 'kratky mec' }), catalog))[0], 'Krátký meč');
    assert.match(names(browseGoods(state({ search: 'pltova' }), catalog))[0], /^Plátová/);
    assert.deepEqual(names(browseGoods(state({ search: 'qqqqqq' }), catalog)), []);
});

test('„na co mám“, „v batohu“ a filtre sa dajú kombinovať', () => {
    const purse = 50;
    const cheap = browseGoods(state({ affordableOnly: true }), catalog, { purse });
    assert.ok(cheap.list.length > 5 && cheap.list.every(item => priceToCopper(item.price) <= purse));
    const char = makeChar({ inventory: [gear('Brousek')] });
    assert.deepEqual(names(browseGoods(state({ ownedOnly: true }), catalog, { char })), ['Brousek']);
    const heavy = goodsFilterGroups(state(), catalog, char).find(group => group.key === 'weight').options.at(-1);
    const filtered = browseGoods(state({ weightFilter: [heavy], selectedCategories: ['Zbroj'] }), catalog);
    assert.ok(filtered.list.length > 0 && filtered.list.every(item => item.Váha === heavy && item.Category === 'Zbroj'));
    assert.equal(activeFilterCount(state({ weightFilter: [heavy] })), 1);
    assert.equal(activeFilterCount(state(EMPTY_FILTERS)), 0);
});

test('výroba: bez talentu alebo suroviny sa vec neponúkne', () => {
    const recipe = catalog.allItems.find(item => canCraftNow(makeChar({
        talents: ['kovar', 'kozeluh', 'lukar', 'tesar', 'krejci', 'kuchar', 'bylinkar'].map(id => talent(id, 5)),
        inventory: catalog.itemsByCategory.Suroviny.map(entry => ({ ...gear(entry.Předmět), quantity: 20 }))
    }), item, catalog.allItems));
    assert.ok(recipe, 'aspoň jeden recept');
    assert.equal(canCraftNow(makeChar(), recipe, catalog.allItems), false);
    assert.equal(browseGoods(state({ craftableOnly: true }), catalog, { char: makeChar() }).list.length, 0);
});

test('výroba: oceľ sa bez kovárny neponúkne, železo a useň áno', () => {
    const smith = makeChar({ talents: [talent('kovar', 5), talent('kozeluh', 5)], inventory: ['Železná ruda', 'Kované železo', 'Černé uhlí', 'Kožešina'].map(name => ({ ...gear(name), qty: 9 })) });
    assert.deepEqual(['Železo', 'Useň', 'Ocel'].map(name => canCraftNow(smith, goods(name), catalog.allItems)), [true, true, false]);
});

test('uložené filtre, ktoré katalóg už nepozná, sa zahodia', () => {
    assert.deepEqual(knownFilters(state({ talentFilter: ['Neexistuje'], toolFilter: ['Nic'] }), catalog.allItems).talentFilter, []);
    assert.equal(goods('Neexistuje'), undefined);
});
