import test from 'node:test';
import assert from 'node:assert/strict';
import { addEffect, effectModifiers, effectText, effectTime, effectsOf, effectsSpentBy, LIGHTS, lightOf, removeEffect, spellDuration, tickEffects } from '../src/rules/effects.js';
import { drinkPotion, POTION_NAMES, potionOf, potionWaste } from '../src/rules/potions.js';
import { usableOf } from '../src/rules/usable.js';
import { applyGoodsEffect, goodsEffect } from '../src/goods/effects.js';
import { createPoisonInventoryItem, venomOf } from '../src/utils/poisons.js';
import { getTalentRank } from '../src/utils/talents.js';
import { always, catalog, gear, goods, makeChar } from './helpers.js';

const potion = (name) => potionOf({ name });

test('požičaná vlastnosť sa po čtvrtdne vráti a nikoho nevyradí', () => {
    let char = makeChar();
    char = drinkPotion(char, potion('Elixír síly')).char;
    assert.deepEqual(char.attributes.strength, { current: 5, max: 5 });
    char = { ...char, attributes: { ...char.attributes, strength: { current: 1, max: 5 } } };
    const { char: later, ended } = tickEffects(char, 'quarter');
    assert.deepEqual(later.attributes.strength, { current: 1, max: 4 });
    assert.deepEqual(ended.map(effect => effect.name), ['Elixír síly']);
    assert.deepEqual(effectsOf(later), []);
});

test('druhá dávka toho istého sa nesčíta, len obnoví trvanie', () => {
    const twice = drinkPotion(drinkPotion(makeChar(), potion('Elixír síly')).char, potion('Elixír síly')).char;
    assert.equal(twice.attributes.strength.max, 5);
    assert.equal(effectsOf(twice).length, 1);
    assert.equal(tickEffects(twice, 'quarter').char.attributes.strength.max, 4);
});

test('jed patrí svojej zbrani a bezmenné účinky sa líšia tým, čo robia', () => {
    const venom = (weapon, name) => ({ kind: 'venom', weapon, name, unit: 'quarter' });
    const two = [venom('dyka', 'Smrtelný jed'), venom('mec', 'Smrtelný jed')].reduce(addEffect, makeChar());
    assert.equal(effectsOf(two).length, 2);
    const swapped = addEffect(two, venom('dyka', 'Uspávací jed'));
    assert.deepEqual(effectsOf(swapped).map(({ name }) => name), ['Uspávací jed', 'Smrtelný jed']);
    const unnamed = (value) => ({ name: 'Účinek', unnamed: true, unit: 'turn', bonus: [{ target: 'all', value }] });
    const own = [unnamed(1), unnamed(-1), unnamed(1)].reduce(addEffect, makeChar());
    assert.equal(effectsOf(own).length, 2);
});

test('čas: dlhší úsek ukončí kratší, boj ukončí len kolá', () => {
    const units = ['round', 'turn', 'quarter', 'day', 'free'];
    const char = units.reduce((next, unit) => addEffect(next, { name: unit, unit, left: 2 }), makeChar());
    const after = (unit) => effectsOf(tickEffects(char, unit).char).map(effect => `${effect.name}${effect.left}`);
    assert.deepEqual(after('round'), ['round1', 'turn2', 'quarter2', 'day2', 'free2']);
    assert.deepEqual(after('fight'), ['turn2', 'quarter2', 'day2', 'free2']);
    assert.deepEqual(after('turn'), ['turn1', 'quarter2', 'day2', 'free2']);
    assert.deepEqual(after('quarter'), ['quarter1', 'day2', 'free2']);
    assert.deepEqual(after('day'), ['round2', 'turn2', 'quarter2', 'day1', 'free2']);
    assert.equal(tickEffects(makeChar(), 'round').ended.length, 0);
});

test('zostávajúci čas sa skloňuje', () => {
    assert.equal(effectTime({ unit: 'round', left: 1 }), 'do konce kola');
    assert.equal(effectTime({ unit: 'turn', left: 3 }), 'ještě 3 směny');
    assert.equal(effectTime({ unit: 'day', left: 7 }), 'ještě 7 dní');
    assert.equal(effectTime({ unit: 'free', left: 1 }), 'dokud to nezrušíš');
});

test('účinok pridá modifikátor len tam, kam patrí, a na jeden hod sa minie', () => {
    const char = addEffect(makeChar(), { name: 'Požehnání', unit: 'roll', bonus: [{ target: 'skill:move', value: 2 }, { target: 'attribute:wits', die: 8 }] });
    const [move] = effectModifiers(char, { kind: 'skill', skill: 'move', attribute: 'agility' });
    assert.deepEqual([move.value, move.die, move.on], [2, 0, true]);
    assert.equal(effectModifiers(char, { kind: 'skill', skill: 'lore', attribute: 'wits' })[0].die, 8);
    assert.deepEqual(effectModifiers(char, { kind: 'attack', skill: 'melee', attribute: 'strength' }), []);
    assert.equal(effectsSpentBy(char, [move]).length, 1);
    assert.equal(effectsSpentBy(char, [{ ...move, on: false }]).length, 0);
    assert.equal(effectText(effectsOf(char)[0]), 'Mrštnost +2. Bystrost +k8');
});

test('zrušenie účinku vráti požičanú Vůli', () => {
    const lit = drinkPotion(makeChar({ willpower: 2 }), potion('Dušežár'), always(0.99)).char;
    assert.equal(lit.willpower, 5);
    assert.equal(removeEffect(lit, effectsOf(lit)[0].id).willpower, 2);
    const spent = { ...lit, willpower: 1 };
    assert.equal(tickEffects(spent, 'turn').char.willpower, 1);
});

test('požičaný talent platí, kým lektvar pôsobí', () => {
    const char = drinkPotion(makeChar(), potion('Smrtiklam')).char;
    assert.equal(getTalentRank(char, 'berserker'), 2);
    assert.equal(getTalentRank(tickEffects(char, 'quarter').char, 'berserker'), 0);
});

test('každý lektvar aj svetlo sú v Zboží a každý lektvar zo Zboží sa dá použiť', () => {
    POTION_NAMES.forEach(name => assert.ok(goods(name), name));
    Object.keys(LIGHTS).filter(name => name !== 'torch').forEach(name => assert.ok(goods(name), name));
    catalog.itemsByCategory.Lektvary.forEach(item => assert.ok(usableOf(gear(item.Předmět)), item.Předmět));
});

test('liečivé lektvary hádžu k3 a povedia, keď by vyšli nazmar', () => {
    const hurt = makeChar({ attributes: { ...makeChar().attributes, strength: { current: 1, max: 4 } } });
    const healed = drinkPotion(hurt, potion('Lektvar léčení'), always(0.5));
    assert.deepEqual([healed.die, healed.char.attributes.strength.current], [2, 3]);
    assert.equal(drinkPotion(hurt, potion('Lektvar léčení'), always(0.99)).char.attributes.strength.current, 4);
    assert.equal(potionWaste(makeChar(), potion('Lektvar léčení')), 'Síla je plná.');
    assert.equal(potionWaste(hurt, potion('Lektvar léčení')), '');
    assert.match(potionWaste(makeChar(), potion('Železná šťáva')), /zbroj/);
});

test('Břichopln zasýti na celý deň, Kapky proroctví vyradia Bystrost', () => {
    const fed = drinkPotion(makeChar({ conditions: { hungry: true } }), potion('Břichopln')).char;
    assert.deepEqual([fed.conditions.hungry, fed.quarter.ateToday], [false, true]);
    const seer = drinkPotion(makeChar(), potion('Kapky proroctví'));
    assert.deepEqual([seer.char.attributes.wits.current, seer.broken], [0, 'wits']);
});

test('Léčivá voda skráti hojenie na polovicu, trvalé zranenia nechá', () => {
    const { char, lines } = drinkPotion(makeChar({ criticalInjuries: [
        { id: 'a', injury: 'Zlomená noha: bolí', remainingDays: 9 }, { id: 'b', injury: 'Useknuté ucho', remainingDays: 5, permanent: true }
    ] }), potion('Léčivá voda'));
    assert.deepEqual(char.criticalInjuries.map(injury => injury.remainingDays), [5, 5]);
    assert.match(lines[0], /^Zlomená noha: ještě 5 dn/);
});

test('jed: účinnosť, nanesenie bez akce a protijed sa čítajú z názvu', () => {
    const quick = venomOf(createPoisonInventoryItem({ type: 'paralyzing', potency: 5, quickApply: true }));
    assert.deepEqual([quick.type, quick.potency, quick.quick, quick.antidote], ['paralyzing', 5, true, false]);
    assert.equal(venomOf({ name: 'Meč' }), null);
    catalog.allItems.filter(item => /\bjed\b/i.test(item.Předmět)).forEach(item => assert.equal(venomOf({ name: item.Předmět })?.potency, 3, item.Předmět));
});

test('kúzlo trvá podľa svojho textu a sily', () => {
    assert.deepEqual(spellDuration('jeden čtvrtden za každý stupeň síly kouzla', 3), { unit: 'quarter', left: 3 });
    assert.deepEqual(spellDuration('jedno kolo', 2), { unit: 'round', left: 1 });
    assert.equal(spellDuration('okamžité', 2), null);
    // Magický maják svieti čtvrtden, až keď doň ide druhá Vůle.
    assert.deepEqual([1, 2].map(will => spellDuration('směna/čtvrtden', 4, '', will)), [{ unit: 'turn', left: 1 }, { unit: 'quarter', left: 1 }]);
    const known = Object.values(catalog.spells).flat().map(spell => spellDuration(spell.duration, 2, spell.description)).filter(Boolean);
    assert.ok(known.length > 50 && known.every(({ left }) => left >= 1), String(known.length));
});

test('čo svieti, jedia a pijú, je jasné hneď po ťuknutí', () => {
    assert.equal(usableOf({ name: 'Lucerna' }).kind, 'light');
    assert.equal(lightOf({ name: 'Provaz' }), null);
    assert.equal(usableOf(gear('Pochodně')).verb, 'Do zásob');
    assert.equal(usableOf(gear('Vydatné jídlo')).verb, 'Sníst');
    assert.equal(usableOf(gear('Krátký meč')), null);
});

test('hostina zasýti a Vůli pridá len raz za sedenie', () => {
    const char = makeChar({ willpower: 3, conditions: { hungry: true, thirsty: true } });
    const once = applyGoodsEffect(char, goodsEffect(goods('Hostina')));
    assert.deepEqual([once.willpower, once.conditions.hungry, once.conditions.thirsty], [4, false, false]);
    assert.equal(applyGoodsEffect(once, goodsEffect(goods('Hostina'))).willpower, 4);
    assert.equal(applyGoodsEffect(char, goodsEffect(goods('Pochodně')), 2).consumables.torches, 'K8');
});
