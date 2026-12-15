import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
    MATERIAL_ALIASES, applyCraftResult, canonicalMaterial, countMaterial, findFuels, findSubstitutes,
    parseMaterialEffect, parseMaterials, parseTalentRequirement, planCraft, talentDie, talentRankFor, unitsFor
} from '../src/utils/crafting.js';
import { createItem, emptyItem, isEmptyItem } from '../src/utils/gear.js';

/* Katalóg v „legacy“ tvare – rovnaké mapovanie ako legacyItemFromApi v CatalogContext.jsx. */
const legacyPrice = (price, rawPrice) => {
    if (!price) return rawPrice || null;
    if (price.value === null || !price.currency) return null;
    return { value: price.value, currency: price.currency, original: price.original, ...(price.per ? { per: price.per } : {}) };
};
const legacyItemFromApi = (item) => {
    const raw = item.raw || {};
    const effect = item.effect || raw.Účinek || raw.Efekt || '';
    const efekt = raw.Účinek ? (raw.Efekt && raw.Efekt !== effect ? raw.Efekt : '') : effect;
    return {
        ...raw,
        Category: item.category || raw.Category,
        homebrew: Boolean(item.homebrew),
        Předmět: item.name || raw.Předmět,
        Cena: item.price?.original || raw.Cena || '',
        price: legacyPrice(item.price, raw.price),
        Dostupnost: item.availability || raw.Dostupnost || '',
        Váha: item.weight?.label || item.weight?.original || raw.Váha || '–',
        Suroviny: item.craft?.materials || raw.Suroviny || raw.Materiál || '',
        Čas: item.craft?.time || raw.Čas || '',
        Talent: item.craft?.talent || raw.Talent || raw['Talent/nářadí'] || '',
        Nářadí: item.craft?.tools || raw.Nářadí || '',
        Účinek: effect,
        Efekt: efekt,
        Poznámky: item.notes || raw.Poznámky || '',
        Vlastnosti: item.combat?.properties || raw.Vlastnosti || '',
        Ruce: item.combat?.hands || raw.Ruce || '',
        Bonus: item.combat?.bonus || raw.Bonus || '',
        Zranění: item.combat?.damage || raw.Zranění || '',
        Zbroj: item.combat?.armor || raw.Zbroj || ''
    };
};

const apiCatalog = JSON.parse(readFileSync(new URL('../backend/data/catalog.json', import.meta.url), 'utf8'));
const CATALOG = apiCatalog.items.map(legacyItemFromApi);
const byName = (name) => {
    const item = CATALOG.find(entry => entry.Předmět === name);
    assert.ok(item, `v katalógu chýba ${name}`);
    return item;
};

const makeChar = ({ strength = 4, crafting = 2, talents = {}, items = [] } = {}) => ({
    attributes: { strength: { current: strength, max: 5 } },
    skills: { crafting },
    talents: Object.entries(talents).map(([name, rank]) => ({ id: name, name, rank })),
    inventory: [
        ...items.map(([name, qty, weight = 1]) => createItem({ name, qty, weight })),
        emptyItem(), emptyItem(), emptyItem()
    ]
});
const named = (char, name) => char.inventory.filter(item => item.name === name);
const qtyOf = (char, name) => named(char, name).reduce((sum, item) => sum + item.qty, 0);

/* --- Suroviny --- */

test('kanonické názvy surovín so skloňovaním a bez diakritiky', () => {
    const cases = {
        železa: 'Železo', zelezo: 'Železo', dřeva: 'Dřevo', usně: 'Useň', useň: 'Useň', látky: 'Látka', látek: 'Látka',
        kožešiny: 'Kožešina', kamene: 'Kámen', skla: 'Sklo', loje: 'Lůj', lůj: 'Lůj', bylinky: 'Bylinky', masa: 'Maso',
        ryba: 'Ryby', plodiny: 'Plodiny', vlny: 'Vlna', lnu: 'Len', kosti: 'Kost', roh: 'Roh', pergamenů: 'Pergamen',
        lepidla: 'Lepidlo', sůl: 'Sůl', mouka: 'Mouka', 'dřevěné uhlí': 'Dřevěné uhlí', 'černé uhlí': 'Černé uhlí', koks: 'Koks',
        'Látka, vlněná': 'Látka', 'látka (vlněná)': 'Látka', 'Kované železo': 'Kované železo', '3/4 kované železo': 'Kované železo',
        'meteorit. železo': 'Meteoritové železo', 'Měď': 'Měď', med: 'Med', '3× vzácné minerály': 'Vzácné minerály'
    };
    Object.entries(cases).forEach(([text, expected]) => assert.equal(canonicalMaterial(text), expected, text));
    assert.equal(canonicalMaterial('Hudební roh'), null);
    assert.equal(canonicalMaterial('Zvětšovací sklo'), null);
    assert.equal(canonicalMaterial('pero'), null);
    assert.equal(canonicalMaterial(''), null);
    assert.ok(Object.keys(MATERIAL_ALIASES).includes('Železo'));
});

test('každá surovina z katalógu sa rozpozná pod vlastným menom', () => {
    CATALOG.filter(item => item.Category === 'Suroviny').forEach(item => {
        const expected = item.Předmět.startsWith('Látka') ? 'Látka' : item.Předmět;
        assert.equal(canonicalMaterial(item.Předmět), expected, item.Předmět);
    });
});

test('parseMaterials na reálnych reťazcoch', () => {
    assert.deepEqual(parseMaterials('1/2 železa, 1/2 dřeva, 1 useň'), [
        { raw: '1/2 železa', options: [{ material: 'Železo', label: 'železa', qty: 0.5 }] },
        { raw: '1/2 dřeva', options: [{ material: 'Dřevo', label: 'dřeva', qty: 0.5 }] },
        { raw: '1 useň', options: [{ material: 'Useň', label: 'useň', qty: 1 }] }
    ]);
    assert.deepEqual(parseMaterials('1/4 loje nebo 2 Lnu')[0].options, [
        { material: 'Lůj', label: 'loje', qty: 0.25 },
        { material: 'Len', label: 'Lnu', qty: 2 }
    ]);
    assert.deepEqual(parseMaterials('1 látka nebo useň')[0].options.map(o => [o.material, o.qty]), [['Látka', 1], ['Useň', 1]]);
    assert.deepEqual(parseMaterials('2 látky nebo usně')[0].options.map(o => o.qty), [2, 2]);

    const ink = parseMaterials('pero, 1/10 železa');
    assert.equal(ink.length, 2);
    assert.deepEqual(ink[0].options, [{ material: null, label: 'pero', qty: 1 }]);
    assert.deepEqual(ink[1].options, [{ material: 'Železo', label: 'železa', qty: 0.1 }]);

    const book = parseMaterials('50 pergamenů, 1/2 kůže|dřeva');
    assert.deepEqual(book[0].options, [{ material: 'Pergamen', label: 'pergamenů', qty: 50 }]);
    assert.equal(book[1].options.length, 2);
    assert.equal(book[1].options[1].material, 'Dřevo');
    assert.equal(book[1].options[1].qty, 0.5);

    assert.deepEqual(parseMaterials('–'), []);
    assert.deepEqual(parseMaterials('-'), []);
    assert.deepEqual(parseMaterials(''), []);
    assert.deepEqual(parseMaterials(undefined), []);
});

test('parseMaterials: množstvá, ½, ×, desatinná čiarka, vymenovanie', () => {
    assert.equal(parseMaterials('½ sklo')[0].options[0].qty, 0.5);
    assert.equal(parseMaterials('2× dřevo nebo 4× palivové dřevo')[0].options[1].material, 'Palivové dřevo');
    assert.equal(parseMaterials('4x Železo')[0].options[0].qty, 4);
    const crossbow = parseMaterials('1/2 Rohu, 1/2 lepidla, 1,5 dřeva, 1 useň');
    assert.equal(crossbow.length, 4);
    assert.equal(crossbow[2].options[0].qty, 1.5);
    const rations = parseMaterials('1 maso, ryba nebo plodiny');
    assert.equal(rations.length, 1);
    assert.deepEqual(rations[0].options.map(o => o.material), ['Maso', 'Ryby', 'Plodiny']);
    assert.deepEqual(parseMaterials('1 Pazourek/sklo/obsidian, 1 dřevo')[0].options.map(o => o.material), ['Pazourek', 'Sklo', 'Obsidián']);
    assert.deepEqual(parseMaterials('1/4 meteorit. železo + 3/4 ocel').map(c => c.options[0].material), ['Meteoritové železo', 'Ocel']);
    assert.equal(parseMaterials('Krev monstra, které umí regenerovat').length, 1);
});

test('všetky suroviny z katalógu sa dajú spracovať', () => {
    const unknown = new Set();
    let components = 0;
    CATALOG.forEach(item => {
        const parsed = parseMaterials(item.Suroviny || item.Zdroj);
        components += parsed.length;
        parsed.forEach(component => {
            assert.ok(component.options.length > 0);
            component.options.forEach(option => {
                assert.ok(option.qty > 0, `${item.Předmět}: ${component.raw}`);
                if (!option.material) unknown.add(option.label);
            });
        });
    });
    assert.ok(components > 100);
    console.log(`Nerozpoznané suroviny (${unknown.size}):\n - ${[...unknown].join('\n - ')}`);
});

/* --- Talenty --- */

test('parseTalentRequirement', () => {
    assert.deepEqual(parseTalentRequirement('Kovář'), { talents: [{ name: 'Kovář', minRank: 1 }], tools: [] });
    assert.deepEqual(parseTalentRequirement('Kovář, Koželuh').talents.map(t => t.name), ['Kovář', 'Koželuh']);
    assert.deepEqual(parseTalentRequirement('Krejčí nebo Koželuh').talents.map(t => t.name), ['Krejčí', 'Koželuh']);
    assert.deepEqual(parseTalentRequirement('Koželuh (úroveň 2), Koželužna'), {
        talents: [{ name: 'Koželuh', minRank: 2 }], tools: ['Koželužna']
    });
    assert.deepEqual(parseTalentRequirement('Kovář/ Kovárna'), { talents: [{ name: 'Kovář', minRank: 1 }], tools: ['Kovárna'] });
    assert.deepEqual(parseTalentRequirement('Krejčí II.').talents, [{ name: 'Krejčí', minRank: 2 }]);
    assert.deepEqual(parseTalentRequirement('kovar').talents, [{ name: 'Kovář', minRank: 1 }]);
    assert.deepEqual(parseTalentRequirement('Cesta písně').talents, [{ name: 'Cesta písně', minRank: 1 }]);
    assert.deepEqual(parseTalentRequirement('–'), { talents: [], tools: [] });
    assert.deepEqual(parseTalentRequirement('Oheň / Pec'), { talents: [], tools: ['Oheň', 'Pec'] });
});

test('talentRankFor a talentDie', () => {
    const char = makeChar({ talents: { Kovar: 2, 'Koželuh': 3 } });
    assert.deepEqual(talentRankFor(char, 'Kovář'), { name: 'Kovář', rank: 2 });
    assert.deepEqual(talentRankFor(char, 'Kovář, Koželuh'), { name: 'Koželuh', rank: 3 });
    assert.deepEqual(talentRankFor(char, 'Lukař'), { name: null, rank: 0 });
    assert.deepEqual(talentRankFor(char, parseTalentRequirement('–')), { name: null, rank: 0 });
    assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(talentDie), [0, 0, 6, 8, 10, 12, 12]);
});

/* --- Efekty špeciálnych surovín --- */

test('parseMaterialEffect na špeciálnych surovinách', () => {
    const wrought = parseMaterialEffect(byName('Kované železo'));
    assert.equal(wrought.replaces, 'Železo');
    assert.equal(wrought.penalty, 2);
    assert.equal(wrought.itemBonus, 1);
    assert.equal(wrought.rollBonus, 0);
    assert.deepEqual(wrought.requiredTalent, { name: 'Kovář', minRank: 2 });
    assert.equal(wrought.notes, '');

    const steel = parseMaterialEffect(byName('Ocel'));
    assert.equal(steel.replaces, 'Železo');
    assert.equal(steel.penalty, 4);
    assert.equal(steel.itemBonus, 2);
    assert.deepEqual(steel.requiredTalent, { name: 'Kovář', minRank: 3 });

    const glued = parseMaterialEffect(byName('Lepená tvrzená useň'));
    assert.equal(glued.replaces, 'Useň');
    assert.equal(glued.penalty, 2);
    assert.equal(glued.itemBonus, 1);
    assert.deepEqual(glued.requiredTalent, { name: 'Koželuh', minRank: 2 });

    // Stříbro a Zlato sú v oboch tabuľkách surovín; efekt zo špeciálnej tabuľky importér dáva do `effect`.
    const silver = parseMaterialEffect(byName('Stříbro'));
    assert.deepEqual([silver.replaces, silver.penalty, silver.itemBonus, silver.rollBonus], ['Železo', 0, 0, 1]);
    assert.equal(parseMaterialEffect(byName('Zlato')).rollBonus, 2);
    const copper = parseMaterialEffect(byName('Měď'));
    assert.equal(copper.replaces, 'Železo');
    assert.equal(copper.rollBonus, 1);
    assert.ok(copper.notes.includes('nelze použít'));
    assert.equal(parseMaterialEffect(byName('Olovo')).rollBonus, 1);

    const charcoal = parseMaterialEffect(byName('Dřevěné uhlí'));
    assert.equal(charcoal.rollBonus, 1);
    assert.equal(charcoal.fuel, true);
    assert.equal(charcoal.replaces, null);
    const coke = parseMaterialEffect(byName('Koks'));
    assert.equal(coke.rollBonus, 2);
    assert.equal(coke.fuel, true);

    assert.equal(parseMaterialEffect(byName('Dračí useň')).itemBonusDie, 8);
    assert.equal(parseMaterialEffect(byName('Trolí useň')).itemBonus, 1);
    assert.equal(parseMaterialEffect(byName('Chitinový plát')).itemBonus, 2);
    assert.equal(parseMaterialEffect(byName('Pavoučí hedvábí')).replaces, 'Látka');

    const unknown = parseMaterialEffect({ Efekt: 'Louče vydrží 2x déle.' });
    assert.deepEqual([unknown.penalty, unknown.itemBonus, unknown.rollBonus, unknown.notes], [0, 0, 0, 'Louče vydrží 2x déle.']);
});

/* --- Batoh --- */

test('countMaterial, findSubstitutes, findFuels', () => {
    const char = makeChar({
        items: [['Železo', 2], ['Železo', 1], ['Látka, vlněná', 2], ['Kované železo', 1], ['Ocel', 1], ['Koks', 1], ['Hudební roh', 1]]
    });
    assert.equal(countMaterial(char, 'Železo'), 3);
    assert.equal(countMaterial(char, 'Látka'), 2);
    assert.equal(countMaterial(char, 'Roh'), 0);
    const subs = findSubstitutes(char, 'Železo', CATALOG);
    assert.deepEqual(subs.map(s => s.material).sort(), ['Kované železo', 'Ocel']);
    assert.equal(subs.find(s => s.material === 'Ocel').effect.penalty, 4);
    assert.deepEqual(findSubstitutes(char, 'Useň', CATALOG), []);
    assert.deepEqual(findFuels(char, CATALOG), [{ material: 'Koks', available: 1, bonus: 2 }]);
});

/* --- Plán výroby --- */

const dagger = () => byName('Dýka');

test('plán: Dýka s Kovářom 1 a 1 železom + 1 usňou', () => {
    const char = makeChar({ strength: 4, crafting: 2, talents: { 'Kovář': 1 }, items: [['Železo', 1], ['Useň', 1]] });
    const one = planCraft({ char, recipe: dagger(), catalog: CATALOG });
    assert.equal(one.canCraft, true);
    assert.deepEqual(one.reasons, []);
    assert.equal(one.maxCraftable, 1);
    assert.deepEqual(one.talent.name, 'Kovář');
    assert.equal(one.talent.die, 0);
    assert.deepEqual(one.dice, { base: 4, skill: 2, gear: 0, d8: 0, d10: 0, d12: 0 });
    assert.equal(one.modifier, 0);
    assert.equal(one.components.length, 2);
    assert.deepEqual(one.components.map(c => [c.material, c.needPerItem, c.have, c.ok, c.manual]), [
        ['Železo', 0.5, 1, true, false], ['Useň', 0.5, 1, true, false]
    ]);
    assert.equal(one.timeText, 'jeden den');
    assert.ok(one.tools.includes('kovárna'));

    const two = planCraft({ char, recipe: dagger(), catalog: CATALOG, quantity: 2 });
    assert.equal(two.maxCraftable, 2);
    const three = planCraft({ char, recipe: dagger(), catalog: CATALOG, quantity: 3 });
    assert.equal(three.maxCraftable, 2);
    assert.equal(three.canCraft, true);
});

test('plán: chýbajúci talent a surovina', () => {
    const noTalent = planCraft({
        char: makeChar({ items: [['Železo', 1], ['Useň', 1]] }), recipe: dagger(), catalog: CATALOG
    });
    assert.equal(noTalent.canCraft, false);
    assert.ok(noTalent.reasons.some(reason => reason.includes('Chybí talent') && reason.includes('Kovář')));

    const noLeather = planCraft({
        char: makeChar({ talents: { 'Kovář': 1 }, items: [['Železo', 1]] }), recipe: dagger(), catalog: CATALOG
    });
    assert.equal(noLeather.canCraft, false);
    assert.equal(noLeather.maxCraftable, 0);
    assert.equal(noLeather.components[1].ok, false);
    assert.ok(noLeather.reasons.some(reason => reason.includes('useň')));

    const rankTooLow = planCraft({
        char: makeChar({ talents: { 'Kovář': 2 }, items: [['Železo', 1], ['Useň', 1]] }),
        recipe: byName('Odrážecí dýka'), catalog: CATALOG
    });
    assert.ok(rankTooLow.reasons.some(reason => reason.includes('úroveň 3')));
});

test('plán: kované železo – postih sa znižuje s úrovňou talentu', () => {
    const items = [['Kované železo', 1], ['Useň', 1]];
    const rank2 = planCraft({
        char: makeChar({ crafting: 2, talents: { 'Kovář': 2 }, items }), recipe: dagger(), catalog: CATALOG, substitutes: { 0: 'Kované železo' }
    });
    assert.equal(rank2.canCraft, true);
    assert.equal(rank2.components[0].usedMaterial, 'Kované železo');
    assert.equal(rank2.modifier, -2);
    assert.equal(rank2.itemBonus, 1);
    assert.equal(rank2.talent.die, 6);
    assert.deepEqual(rank2.dice, { base: 4, skill: 1, gear: 0, d8: 0, d10: 0, d12: 0 });

    const rank3 = planCraft({
        char: makeChar({ crafting: 2, talents: { 'Kovář': 3 }, items }), recipe: dagger(), catalog: CATALOG, substitutes: { 0: 'Kované železo' }
    });
    assert.equal(rank3.modifier, -1);
    assert.deepEqual(rank3.dice, { base: 4, skill: 1, gear: 0, d8: 1, d10: 0, d12: 0 });

    const rank1 = planCraft({
        char: makeChar({ talents: { 'Kovář': 1 }, items }), recipe: dagger(), catalog: CATALOG, substitutes: { 0: 'Kované železo' }
    });
    assert.equal(rank1.canCraft, false);
    assert.ok(rank1.reasons.some(reason => reason.includes('Kované železo') && reason.includes('úroveň 2')));

    const wrong = planCraft({
        char: makeChar({ talents: { 'Kovář': 3 }, items }), recipe: dagger(), catalog: CATALOG, substitutes: { 1: 'Kované železo' }
    });
    assert.ok(wrong.reasons.some(reason => reason.includes('nenahrazuje')));
});

test('plán: kvalita podľa úrovne talentu, Krejčí cenou', () => {
    const char = makeChar({ talents: { 'Kovář': 2 }, items: [['Železo', 1], ['Useň', 1]] });
    const refused = planCraft({ char, recipe: dagger(), catalog: CATALOG, quality: 2 });
    assert.equal(refused.canCraft, false);
    assert.ok(refused.reasons.some(reason => reason.includes('Kvalita +2')));

    const plusOne = planCraft({ char, recipe: dagger(), catalog: CATALOG, quality: 1 });
    assert.equal(plusOne.canCraft, true);
    assert.equal(plusOne.itemBonus, 1);
    assert.equal(plusOne.modifier, -1);
    assert.equal(plusOne.timeMultiplier, 2);
    assert.equal(plusOne.timeText, 'jeden den × 2 (kvalita)');
    assert.equal(plusOne.dice.skill, 2); // 2 Řemesla + 1 (k6) − 1

    const tailor = planCraft({
        char: makeChar({ talents: { 'Krejčí': 3 }, items: [['Látka, vlněná', 2]] }), recipe: byName('Plášť'), catalog: CATALOG, quality: 2
    });
    assert.equal(tailor.canCraft, true);
    assert.equal(tailor.priceMultiplier, 4);
    assert.equal(tailor.itemBonus, 0);
    assert.equal(tailor.timeMultiplier, 4);

    const cook = planCraft({
        char: makeChar({ talents: { 'Kuchař': 3 }, items: [['Maso', 1]] }), recipe: byName('Cestovní zásoby'), catalog: CATALOG, quality: 1
    });
    assert.equal(cook.canCraft, false);
});

test('plán: zlomky, palivo, ručné suroviny, postih pod nulu', () => {
    const recipe = dagger();
    assert.equal(unitsFor(0.5, 1), 1);
    assert.equal(unitsFor(0.5, 2), 1);
    assert.equal(unitsFor(0.5, 3), 2);
    assert.equal(unitsFor(0.1, 10), 1);
    const char = makeChar({ talents: { 'Kovář': 1 }, items: [['Železo', 2], ['Useň', 2], ['Koks', 1]] });
    const plan = planCraft({ char, recipe, catalog: CATALOG, quantity: 3, fuel: 'Koks' });
    assert.equal(plan.maxCraftable, 3);
    assert.equal(plan.components[0].needTotal, 2);
    assert.equal(plan.modifier, 2);
    assert.equal(plan.dice.skill, 4);
    assert.deepEqual(plan.fuel, { material: 'Koks', bonus: 2, available: 1 });

    const ink = byName('Inkoust a brk');
    const inkChar = makeChar({ talents: { 'Koželuh': 1 }, items: [['Železo', 1]] });
    const unconfirmed = planCraft({ char: inkChar, recipe: ink, catalog: CATALOG });
    assert.equal(unconfirmed.components[0].manual, true);
    assert.equal(unconfirmed.maxCraftable, 0);
    assert.equal(unconfirmed.canCraft, false);
    const confirmed = planCraft({ char: inkChar, recipe: ink, catalog: CATALOG, manualOk: { 0: true }, quantity: 10 });
    assert.equal(confirmed.canCraft, true);
    assert.equal(confirmed.maxCraftable, 10);

    const steel = planCraft({
        char: makeChar({ crafting: 1, talents: { 'Kovář': 3 }, items: [['Ocel', 1], ['Useň', 1]] }),
        recipe, catalog: CATALOG, substitutes: { 0: 'Ocel' }
    });
    assert.equal(steel.modifier, -4);
    assert.equal(steel.dice.skill, 0);
    assert.ok(steel.notes.some(note => note.includes('zbývá 3')));
});

/* --- Výsledok hodu --- */

test('výsledok: 0 úspechov – nič sa nevyrobí, spáli sa iba palivo', () => {
    const char = makeChar({ talents: { 'Kovář': 1 }, items: [['Železo', 1], ['Useň', 1], ['Dřevěné uhlí', 2]] });
    const plan = planCraft({ char, recipe: dagger(), catalog: CATALOG, fuel: 'Dřevěné uhlí' });
    const result = applyCraftResult({ char, plan, recipe: dagger(), successes: 0 });
    assert.equal(result.crafted, 0);
    assert.equal(qtyOf(result.char, 'Železo'), 1);
    assert.equal(qtyOf(result.char, 'Useň'), 1);
    assert.equal(qtyOf(result.char, 'Dřevěné uhlí'), 1);
    assert.deepEqual(result.consumed, [{ material: 'Dřevěné uhlí', units: 1, fuel: true }]);
    assert.equal(named(result.char, 'Dýka').length, 0);
});

test('výsledok: 1 úspech vyrobí kus a spotrebuje suroviny, vstup sa nemení', () => {
    const char = makeChar({ talents: { 'Kovář': 1 }, items: [['Železo', 1], ['Useň', 3]] });
    const snapshot = JSON.parse(JSON.stringify(char));
    const plan = planCraft({ char, recipe: dagger(), catalog: CATALOG });
    const result = applyCraftResult({ char, plan, recipe: dagger(), successes: 1 });
    assert.deepEqual(char, snapshot);
    assert.equal(result.crafted, 1);
    assert.equal(qtyOf(result.char, 'Železo'), 0);
    assert.equal(qtyOf(result.char, 'Useň'), 2);
    assert.deepEqual(result.consumed, [{ material: 'Železo', units: 1 }, { material: 'Useň', units: 1 }]);
    const [item] = named(result.char, 'Dýka');
    assert.equal(item.kind, 'weapon');
    assert.equal(item.bonus, '+1');
    assert.equal(item.notes, '');
    assert.ok(result.char.inventory.every(entry => !isEmptyItem(entry)));
    assert.equal(result.char.inventory.length, 2); // Useň ×2, Dýka
    assert.ok(result.message.includes('Vyrobeno 1× Dýka'));
});

test('výsledok: 3 úspechy obmedzené surovinami, kusy sa stohujú', () => {
    const char = makeChar({ talents: { 'Kovář': 1 }, items: [['Železo', 1], ['Useň', 1]] });
    const plan = planCraft({ char, recipe: dagger(), catalog: CATALOG, quantity: 3 });
    assert.equal(plan.maxCraftable, 2);
    const result = applyCraftResult({ char, plan, recipe: dagger(), successes: 3 });
    assert.equal(result.crafted, 2);
    assert.equal(qtyOf(result.char, 'Železo'), 0);
    assert.equal(qtyOf(result.char, 'Useň'), 0);
    const daggers = named(result.char, 'Dýka');
    assert.equal(daggers.length, 1);
    assert.equal(daggers[0].qty, 2);
    assert.equal(result.timeText, 'jeden den × 2 ks');

    // Ďalšia rovnaká dýka sa pridá do toho istého stohu.
    const again = makeChar({ talents: { 'Kovář': 1 }, items: [['Železo', 1], ['Useň', 1]] });
    const withDagger = { ...again, inventory: [...result.char.inventory.filter(i => i.name === 'Dýka'), ...again.inventory] };
    const next = applyCraftResult({
        char: withDagger, plan: planCraft({ char: withDagger, recipe: dagger(), catalog: CATALOG }), recipe: dagger(), successes: 1
    });
    assert.equal(named(next.char, 'Dýka').length, 1);
    assert.equal(named(next.char, 'Dýka')[0].qty, 3);
});

test('výsledok: bonus materiálu do zbrane, zbroje a ceny', () => {
    const smith = makeChar({ talents: { 'Kovář': 2 }, items: [['Kované železo', 1], ['Useň', 1]] });
    const weaponPlan = planCraft({ char: smith, recipe: dagger(), catalog: CATALOG, substitutes: { 0: 'Kované železo' }, quality: 1 });
    const weapon = applyCraftResult({ char: smith, plan: weaponPlan, recipe: dagger(), successes: 1 });
    const [steelDagger] = named(weapon.char, 'Dýka');
    assert.equal(steelDagger.bonus, '+3');
    assert.equal(steelDagger.bonusMax, '+3');
    assert.equal(steelDagger.notes, 'Vyrobeno: kované železo, kvalita +1');
    assert.equal(qtyOf(weapon.char, 'Kované železo'), 0);
    assert.deepEqual(weapon.consumed.map(c => c.material), ['Kované železo', 'Useň']);

    const tanner = makeChar({ talents: { 'Koželuh': 2 }, items: [['Lepená tvrzená useň', 2]] });
    const armorRecipe = byName('Kožená zbroj');
    const armorPlan = planCraft({ char: tanner, recipe: armorRecipe, catalog: CATALOG, substitutes: { 0: 'Lepená tvrzená useň' } });
    assert.equal(armorPlan.canCraft, true);
    const armor = applyCraftResult({ char: tanner, plan: armorPlan, recipe: armorRecipe, successes: 2 });
    assert.equal(armor.crafted, 1);
    const [leather] = named(armor.char, 'Kožená zbroj');
    assert.equal(leather.rating, '3');
    assert.equal(leather.ratingMax, '3');

    const tailor = makeChar({ talents: { 'Krejčí': 2 }, items: [['Látka, vlněná', 2]] });
    const cloakPlan = planCraft({ char: tailor, recipe: byName('Plášť'), catalog: CATALOG, quality: 1 });
    const cloak = applyCraftResult({ char: tailor, plan: cloakPlan, recipe: byName('Plášť'), successes: 1 });
    const [made] = named(cloak.char, 'Plášť');
    assert.equal(made.price.value, 4);
    assert.ok(made.notes.includes('cena ×2'));
    assert.equal(qtyOf(cloak.char, 'Látka, vlněná'), 0);
});

test('výsledok: batoh bez prázdnych riadkov, 2× Dýka v jednom stohu', () => {
    const char = makeChar({ talents: { 'Kovář': 2 }, items: [['Kované železo', 1], ['Useň', 1]] });
    const plan = planCraft({ char, recipe: dagger(), catalog: CATALOG, quantity: 2, substitutes: { 0: 'Kované železo' } });
    assert.equal(plan.maxCraftable, 2);
    const result = applyCraftResult({ char, plan, recipe: dagger(), successes: 2 });
    assert.equal(result.crafted, 2);
    assert.ok(result.char.inventory.every(entry => !isEmptyItem(entry)));
    assert.equal(result.char.inventory.length, 1);
    const [daggers] = result.char.inventory;
    assert.equal(daggers.name, 'Dýka');
    assert.equal(daggers.qty, 2);
    assert.equal(daggers.bonus, '+2');
});
