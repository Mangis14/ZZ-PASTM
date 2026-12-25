/* Dielňa a kuchyňa cez akcie: čo sa spotrebuje, čo pribudne a čo sa hádže. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { char, layers, message, play, roll } from './play.js';
import { catalog, gear, goods, makeChar, talent } from './helpers.js';
import { cookwareOf, potText } from '../src/rules/cooking.js';
import { repairInfo } from '../src/rules/repair.js';
import { createDraft, resolveDraft } from '../src/rules/draft.js';
import { learnEffects } from '../src/rules/tools.js';
import { craftItem, repairGear } from '../src/state/actions/gear.js';
import { cookRaw } from '../src/state/actions/vitals.js';
import { createItem } from '../src/utils/gear.js';

learnEffects(catalog.allItems);
const stuff = (name, qty = 1) => createItem({ name, qty, weight: 1 });
const qtyOf = (name) => char().inventory.filter(item => item.name === name).reduce((sum, item) => sum + item.qty, 0);

test('riad: kotlík uvarí k6+2, poľná kuchyňa 2k6, aj keď ju nesie somár', () => {
    assert.deepEqual(cookwareOf(makeChar()), { name: null, dice: 1, plus: 0 });
    assert.equal(potText(cookwareOf(makeChar())), 'k6');
    const kettle = makeChar({ inventory: [gear('Kotlík')] });
    assert.deepEqual(cookwareOf(kettle), { name: 'Kotlík', dice: 1, plus: 2 });
    assert.equal(potText(cookwareOf(kettle)), 'k6+2');
    const both = { ...kettle, mounts: [{ inventory: [gear('Polní kuchyně')] }] };
    assert.deepEqual([cookwareOf(both).name, potText(cookwareOf(both))], ['Polní kuchyně', '2k6']);
});

test('Kuchař II dostane jedlo navyše a surovín ubudne len toľko, koľko uvaril', () => {
    play({ consumables: { ...makeChar().consumables, rawFood: 5, food: null } });
    assert.deepEqual(cookRaw(3, { extra: 1 }), { used: 3, gained: 4 });
    assert.equal(char().consumables.rawFood, 2);
});

test('oprava lepšieho kusu: surovina zruší prirážku a spotrebuje sa', async () => {
    const steel = { ...gear('Krátký meč'), bonus: '+1', bonusMax: '+4', notes: 'Vyrobeno: ocel' };
    const source = goods('Krátký meč');
    const target = { slot: 'weapons', index: 0 };
    const smith = { talents: [talent('kovar', 2)], weapons: [steel] };
    assert.deepEqual([repairInfo(makeChar(smith), steel, source).better, repairInfo(makeChar(smith), steel, source).material], [2, 'Ocel']);

    play({ ...smith, inventory: [stuff('Ocel', 2)] });
    repairGear(target, { withMaterial: true, source });
    let request = await roll(2);
    assert.deepEqual(request.modifiers.map(({ id }) => id), ['craft-talent']);
    assert.deepEqual([char().weapons[0].bonus, qtyOf('Ocel')], ['+3', 1]);
    assert.match(message().message, /opraveno, \+2\. Spotřebováno: 1× ocel/);

    // Bez suroviny je hod o rozdiel ťažší a nič neubudne, ani keď ju má.
    repairGear(target, { withMaterial: false, source });
    request = await roll(0);
    assert.equal(request.modifiers.find(({ id }) => id === 'better-item').value, -2);
    assert.deepEqual([char().weapons[0].bonusMax, qtyOf('Ocel')], ['+3', 1]);
});

test('oprava: prirážka nemá strop a obyčajný kus surovinu nechce', async () => {
    const source = goods('Krátký meč');
    play({ talents: [talent('kovar', 1)], weapons: [{ ...gear('Krátký meč'), bonus: '+1', bonusMax: '+8' }] });
    repairGear({ slot: 'weapons', index: 0 }, { source });
    assert.equal(resolveDraft(createDraft(char(), await roll(1))).modifierSum, -6);
    assert.equal(repairInfo(char(), { ...gear('Krátký meč'), bonus: '+1' }, source).better, 0);
    // Kvalita z obyčajného železa: opravuje sa železom.
    assert.equal(repairInfo(makeChar({ inventory: [stuff('Železo')] }), { ...gear('Krátký meč'), bonus: '+1', bonusMax: '+3', notes: 'Vyrobeno: kvalita +1' }, source).material, 'Železo');
    // Lepší nástroj sa meria proti tomu, čo hovorí jeho účinok.
    assert.equal(repairInfo(makeChar(), { ...gear('Páčidlo'), bonus: '1', bonusMax: '4' }, goods('Páčidlo')).better, 2);
});

test('brousek opraví každú kovovú zbraň, palcát áno, kyj nie', () => {
    const owner = makeChar({ inventory: [gear('Brousek')] });
    const dull = (name) => { const item = gear(name); const max = parseInt(item.bonus, 10); return { ...item, bonus: `+${max - 1}`, bonusMax: `+${max}` }; };
    const metal = catalog.allItems.filter(item => item.Category === 'Zbraně nablízko' && /želez/.test(item.Suroviny || ''));
    assert.ok(metal.length > 10);
    metal.filter(item => /^\+?\d+$/.test(item.Bonus)).forEach(item => assert.equal(repairInfo(owner, dull(item.Předmět), item).whetstone, true, item.Předmět));
    assert.equal(repairInfo(owner, dull('Hůl'), goods('Hůl')).whetstone, false);
    // Vlastná zbraň sa posúdi podľa mena.
    assert.equal(repairInfo(owner, { name: 'Dědův palcát', kind: 'weapon', bonus: '1', bonusMax: '2' }).whetstone, true);
});

test('výroba z hodvábu vezme hodváb, nie vlnenú látku', async () => {
    play({ talents: [talent('krejci', 1)], inventory: [stuff('Látka, hedvábná', 2), stuff('Látka, vlněná', 2)] });
    const recipe = goods('Balvát (prošívaná čapka)');
    craftItem(recipe, { catalog: catalog.allItems, substitutes: { 0: 'Látka, hedvábná' } });
    assert.deepEqual(layers(), ['roll']);
    await roll(1);
    assert.deepEqual([qtyOf('Látka, hedvábná'), qtyOf('Látka, vlněná'), qtyOf('Balvát (prošívaná čapka)')], [1, 2, 1]);
    assert.match(char().inventory.at(-1).notes, /^Vyrobeno: hedvábná látka/);
    assert.match(message().message, /Spotřebováno: 1× hedvábná látka/);
});
