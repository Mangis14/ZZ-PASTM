import test from 'node:test';
import assert from 'node:assert/strict';
import { createDraft, resolveDraft, toggleGear, toggleModifier } from '../src/rules/draft.js';
import { SOURCE, resolveRule } from '../src/rules/sources.js';
import { attackDamage, actionSpeed, canUseAction, createRound, drawInitiative, initiativeCards, reactionCost, remainingActions, spendAction } from '../src/rules/combat.js';
import { attackTypesFor, critTableFor, weaponTraits } from '../src/rules/weapons.js';
import { parseToolBonus, toolsFor } from '../src/rules/tools.js';
import { smallKinWeaponIssue } from '../src/rules/kinRules.js';
import { carryLimit, encumbrance } from '../src/rules/encumbrance.js';
import { advanceQuarter, consume, restQuarter, shortRest } from '../src/rules/rest.js';
import { castPlan, castResult, canLearnSpell, magicSchools, mishapShift, reducedDice, rollMagicMishap, shiftD66, spellBook, spellLimit } from '../src/rules/magic.js';
import { advancementCost, finishSession, skillUpgrade, talentUpgrade } from '../src/rules/advancement.js';
import { countsAsRest, hikeDistance, isDark, journeyModifiers, marchCheck, rollMishap, TERRAIN_BY_ID, MISHAP_TABLES } from '../src/rules/journey.js';
import { careForInjury, coupDeGraceRules, createInjury, criticalForBroken, findCritical, healInjuriesOneDay, helmetCanSave, performCoupDeGrace, rollHelmetSave, saveLife, swapDigits } from '../src/rules/criticals.js';
import { armorDice, resolveArmor } from '../src/rules/armor.js';
import { applyRepair, repairInfo } from '../src/rules/repair.js';
import { CRIT_TABLES } from '../src/data/crit_tables.js';
import { MAGIC_MISHAPS } from '../src/data/mishaps.js';
import { emptyItem } from '../src/utils/gear.js';

const attr = (current, max = current) => ({ current, max });
const makeChar = (extra = {}) => ({
    kin: 'Člověk',
    attributes: { strength: attr(4), agility: attr(3), wits: attr(4), empathy: attr(3) },
    skills: { melee: 2, stealth: 1, move: 1 },
    talents: [], spells: [], conditions: {}, consumables: {}, money: {},
    weapons: [emptyItem('weapon')], armor: emptyItem('armor'), helmet: emptyItem('helmet'), shield: emptyItem('shield'),
    inventory: [], willpower: 0, experience: 0, criticalInjuries: [], timeOfDay: 0,
    ...extra
});
const sword = { name: 'Krátký meč', kind: 'weapon', bonus: '+2', damage: '1', range: 'Paže', hands: '1', weight: 1, properties: 'Sečná, bodná, odrážecí' };
const talent = (id, rank) => ({ id, name: id, rank });
const on = (draft, id) => draft.modifiers.find(modifier => modifier.id === id);

test('poradie pravidiel: domáce → talenty skupiny → príručka', () => {
    assert.equal(resolveRule([
        { source: SOURCE.handbook, value: 'phb' }, { source: SOURCE.talent, value: 'talent' }, { source: SOURCE.homebrew, value: 'home' }
    ]).value, 'home');
    assert.equal(resolveRule([{ source: SOURCE.handbook, value: 'phb' }, { source: SOURCE.talent, value: 'talent' }]).value, 'talent');
});

test('útok sám zloží vlastnosť, dovednosť, zbraň a talent', () => {
    const char = makeChar({ weapons: [sword], talents: [talent('sermir', 3)] });
    const draft = createDraft(char, { kind: 'attack', weaponIndex: 0, action: 'slash' });
    const { pool } = resolveDraft(draft);
    assert.equal(pool.base, 4);
    assert.equal(pool.skill, 2); // k8 Šermíře III nahrádza jeho +1
    assert.equal(pool.gear, 2);
    assert.deepEqual(pool.artifacts, [8]); // Šermíř III
    assert.equal(draft.critTable, 'slash');
    assert.equal(createDraft(char, { kind: 'attack', weaponIndex: 0, action: 'stab' }).critTable, 'stab');
});

test('vypnutie modifikátora a obtiažnosť menia hŕstku', () => {
    const char = makeChar({ weapons: [sword], talents: [talent('sermir', 1)] });
    let draft = createDraft(char, { kind: 'attack', weaponIndex: 0, action: 'slash', difficulty: -3 });
    assert.deepEqual([resolveDraft(draft).pool.skill, resolveDraft(draft).pool.negative], [0, 0]);
    draft = toggleModifier(draft, 'talent-sermir-skill-1');
    assert.equal(resolveDraft(draft).pool.negative, 1);
});

test('odraženie zbraňou proti bodnutiu má -2, štítom +2', () => {
    const shield = { name: 'Velký štít', kind: 'shield', rating: '2', ratingMax: '2', weight: 1 };
    const char = makeChar({ weapons: [sword], shield });
    assert.equal(on(createDraft(char, { kind: 'parry', source: 'weapon', weaponIndex: 0, attack: 'stab' }), 'vs-stab').value, -2);
    const byShield = createDraft(char, { kind: 'parry', source: 'shield', attack: 'stab' });
    assert.equal(on(byShield, 'vs-stab').value, 2);
    assert.equal(resolveDraft(byShield).pool.gear, 2);
});

test('strelba: vzdialenosť, Ostrostřelec II ruší postih', () => {
    const bow = { name: 'Dlouhý luk', kind: 'weapon', ranged: true, bonus: '+2', damage: '2', range: 'Dlouhá', hands: '2', weight: 1 };
    const plain = createDraft(makeChar({ weapons: [bow] }), { kind: 'attack', weaponIndex: 0, action: 'shoot', range: 'long' });
    assert.equal(on(plain, 'range').value, -2);
    const expert = createDraft(makeChar({ weapons: [bow], talents: [talent('ostrostrelec', 2)] }), { kind: 'attack', weaponIndex: 0, action: 'shoot', range: 'long' });
    assert.equal(on(expert, 'range').value, 0);
});

test('nástroj sa ponúkne sám a na rovnaký účel pomáha len jeden', () => {
    assert.deepEqual(parseToolBonus('Bonus vybavení +2 při lovu.'), { bonus: 2, skill: 'survival', activity: 'hunt' });
    const texts = { 'Lovecké pasti': 'Bonus vybavení +2 při lovu.', 'Past': 'Bonus vybavení +1 při lovu.' };
    const inventory = Object.keys(texts).map(name => ({ id: name, name, qty: 1, weight: 1 }));
    const char = makeChar({ inventory, skills: { survival: 1 } });
    const describe = (item) => texts[item.name] || '';
    assert.equal(toolsFor(char, { skill: 'survival', activity: 'hunt' }, describe).length, 2);
    let draft = createDraft(char, { skill: 'survival', activity: 'hunt' }, { describe });
    assert.equal(resolveDraft(draft).pool.gear, 2);
    draft = toggleGear(draft, draft.gear.find(item => item.label === 'Past').id);
    assert.equal(resolveDraft(draft).pool.gear, 1);
});

test('malé druhy: +1 Plížení, postih a zákaz ťažkých zbraní', () => {
    const goblin = makeChar({ kin: 'Skřet' });
    assert.equal(resolveDraft(createDraft(goblin, { skill: 'stealth' })).pool.skill, 2);
    const heavy = { name: 'Obouruční sekera', kind: 'weapon', hands: '2', weight: 2, properties: 'Těžká, sečná' };
    assert.equal(smallKinWeaponIssue(goblin, heavy).level, 'forbidden');
    assert.equal(smallKinWeaponIssue(makeChar(), heavy), null);
    assert.equal(resolveDraft(createDraft({ ...goblin, weapons: [heavy] }, { skill: 'move' })).pool.skill, 0);
});

test('kritické zranenie dáva postih samo', () => {
    const injury = createInjury(findCritical('slash', 41), () => 0);
    const char = makeChar({ skills: { scouting: 2 }, criticalInjuries: [injury] });
    assert.equal(resolveDraft(createDraft(char, { skill: 'scouting' })).pool.skill, 0);
    const shaking = makeChar({ criticalInjuries: [createInjury(findCritical('horror', 11), () => 0)] });
    assert.equal(resolveDraft(createDraft(shaking, { skill: 'move' })).pool.skill, 0);
});

test('typy útokov a tabuľky podľa zbrane', () => {
    assert.deepEqual(attackTypesFor(sword), ['slash', 'stab']);
    assert.equal(critTableFor({ name: 'Palcát', properties: 'Tupá' }, 'slash'), 'blunt');
    assert.equal(critTableFor({ name: 'Prak', ranged: true }, 'shoot'), 'blunt');
    assert.equal(weaponTraits({ name: 'Kuše', ranged: true }).ammoKind, 'bolts');
});

test('kolo: dlhá + krátka, alebo dve krátke', () => {
    let round = createRound();
    round = spendAction(round, { id: 'slash', speed: 'slow' });
    assert.deepEqual(remainingActions(round), { slow: 0, total: 1 });
    round = spendAction(round, { id: 'dodge', speed: 'fast' });
    assert.equal(canUseAction(round, 'fast'), false);
    assert.equal(canUseAction(round, 'free'), true);
    let fast = spendAction(createRound(), { id: 'run', speed: 'fast' });
    assert.equal(canUseAction(fast, 'slow'), true);
    fast = spendAction(fast, { id: 'aim', speed: 'fast' });
    assert.equal(canUseAction(fast, 'slow'), false);
});

test('talenty v boji: úhyb zadarmo, rýchle akcie, karty iniciatívy', () => {
    const nimble = makeChar({ talents: [talent('hbite_nohy', 1), talent('rvac', 2), talent('rychlost_blesku', 3)] });
    assert.equal(reactionCost(nimble, createRound(), 'dodge'), 0);
    assert.equal(reactionCost(nimble, { dodges: 1 }, 'dodge'), 1);
    assert.equal(reactionCost(makeChar(), createRound(), 'dodge'), 1);
    assert.equal(actionSpeed(nimble, 'punch', {}), 'fast');
    assert.equal(initiativeCards(nimble), 4);
    const { drawn, best } = drawInitiative(4, () => 0.5);
    assert.equal(new Set(drawn).size, 4);
    assert.equal(best, Math.min(...drawn));
});

test('zranenie útoku: zbraň + úspechy navyše + bonus', () => {
    assert.equal(attackDamage({ successes: 0, weaponDamage: 2, bonus: 3 }), 0);
    assert.equal(attackDamage({ successes: 3, weaponDamage: 2, bonus: 1 }), 5);
});

test('zbroj sa opotrebuje len keď cez ňu niečo prejde', () => {
    assert.equal(resolveArmor({ damage: 1, values: [6, 1, 1], ratingTotal: 3 }).wear, 0);
    const hit = resolveArmor({ damage: 3, values: [6, 1, 1], ratingTotal: 3 });
    assert.deepEqual([hit.penetrated, hit.wear], [2, 2]);
    assert.equal(resolveArmor({ damage: 5, coverValues: [6, 6], values: [] }).penetrated, 3);
    const char = makeChar({ armor: { name: 'Kroužková zbroj', kind: 'armor', rating: '6', properties: 'Třída zbroje 3 proti šípům a bodnutí' } });
    assert.equal(armorDice(char, { attackType: 'stab' }).worn, 3);
    assert.equal(armorDice(char, { attackType: 'slash', doubled: true }).worn, 12);
});

test('nosnosť: Síla × 2 + Soumar, zásoby a mince sa počítajú', () => {
    const char = makeChar({ talents: [talent('soumar', 2)], consumables: { food: 'K8', water: 'K6', torches: 0 }, money: { copper: 250 } });
    assert.equal(carryLimit(char), 13);
    assert.equal(encumbrance(char).total, 3);
    assert.equal(encumbrance(char, { countSupplies: false }).total, 0);
});

test('krátky odpočinok: raz za čtvrtden, bod vlastnosti bez ohľadu na zdroj', () => {
    const hurt = makeChar({ consumables: { food: 'K6' } });
    hurt.attributes.strength = attr(1, 4);
    const rested = shortRest(hurt, 'strength', () => 0);
    assert.equal(rested.char.attributes.strength.current, 2);
    assert.equal(rested.char.consumables.food, 0);
    assert.equal(shortRest(rested.char, 'agility').reason, 'used');
    assert.equal(shortRest(makeChar(), 'strength').reason, 'empty');
});

test('odpočinok dopĺňa len +1 a stavy blokujú obnovu', () => {
    const char = makeChar({ conditions: { hungry: true, sleepy: true } });
    char.attributes = { strength: attr(1, 4), agility: attr(1, 3), wits: attr(1, 4), empathy: attr(0, 3) };
    const awake = restQuarter(char);
    assert.deepEqual(['strength', 'agility', 'wits', 'empathy'].map(id => awake.char.attributes[id].current), [1, 2, 1, 0]);
    const slept = restQuarter(char, { sleep: true });
    assert.equal(slept.char.attributes.wits.current, 2);
    assert.equal(slept.char.conditions.sleepy, false);
});

test('prelom dňa sleduje jedlo, vodu a spánok', () => {
    let char = makeChar({ timeOfDay: 2, consumables: { food: 'K12', water: 'K12' } });
    char = consume(char, 'food', () => 0.9).char;
    char = advanceQuarter(char).char;
    const morning = advanceQuarter(char);
    assert.equal(morning.newDay, true);
    assert.equal(Boolean(morning.char.conditions.hungry), false);
    assert.equal(morning.char.conditions.thirsty, true);
    assert.equal(morning.char.attributes.strength.current, 4); // smäd ešte neublížil
    let next = morning.char;
    for (let index = 0; index < 4; index += 1) next = advanceQuarter(next).char;
    assert.equal(next.attributes.strength.current, 3);
    assert.equal(advanceQuarter({ ...char }, { track: false }).events.length, 0);
});

test('mágia: školy, limit a upcasting', () => {
    const mage = makeChar({ talents: [talent('path_of_blood', 2), talent('kurator_magie', 1), talent('path_of_the_blade', 3)] });
    assert.deepEqual(magicSchools(mage), { Krev: 2 });
    assert.equal(spellLimit(mage).limit, 10); // 2 stupne × (4 + 1)
    assert.equal(spellLimit(mage, { countRanks: false }).limit, 5);
    assert.equal(canLearnSpell(mage, { id: 'a', school: 'Krev', rank: 3 }).upcast, true);
    assert.equal(canLearnSpell({ ...mage, spells: [{ id: 'b', school: 'Krev', rank: 3 }] }, { id: 'a', school: 'Krev', rank: 3 }).ok, false);
    assert.equal(canLearnSpell(mage, { id: 'a', school: 'Smrt', rank: 1 }).ok, false);
    assert.equal(canLearnSpell(mage, { id: 'a', school: 'Obecná', rank: 2 }).ok, true);
    assert.equal(spellBook({ ...mage, spells: [{ id: 'b', school: 'Krev', rank: 3 }, { id: 'c', school: 'Krev', rank: 1 }] }).used, 1);
});

test('bezpečné kúzlenie podľa príkladu z domácich pravidiel', () => {
    const spells = [...Array(4)].map((_, index) => ({ id: `r2-${index}`, school: 'Symbolismus', rank: 2 })).concat({ id: 'r3', school: 'Symbolismus', rank: 3 });
    const mage = makeChar({ talents: [talent('cesta_symbolu', 3)], spells });
    const plan = castPlan(mage, { id: 'x', school: 'Symbolismus', rank: 1 }, { spent: 3 });
    assert.equal(plan.safeBonus, 5);
    assert.equal(plan.maxReduction, 2);
    assert.equal(reducedDice(plan, 1), 2);
    assert.equal(reducedDice(plan, 5), 1);
    assert.equal(castPlan(mage, { id: 'x', school: 'Symbolismus', rank: 1 }, { spent: 3, grimoire: true }).dice, 2);
});

test('nehody: závažnosť podľa lebiek, upcasting +2, půlelf má silnejší prvý bod', () => {
    assert.deepEqual([1, 2, 3, 4].map(mishapShift), [-10, 0, 10, 20]);
    assert.equal(shiftD66(64, 10), 66);
    assert.equal(shiftD66(14, -10), 11);
    assert.equal(shiftD66(36, 10), 46);
    const plan = castPlan(makeChar({ kin: 'Půlelf', talents: [talent('cesta_krve', 1)] }), { school: 'Krev', rank: 2 }, { spent: 2, ingredient: true });
    assert.equal(plan.dice, 3);
    assert.deepEqual(castResult(plan, [6, 1, 3]), { power: 5, swords: 1, skulls: 3 });
    assert.equal(rollMagicMishap(0), null);
    assert.ok(rollMagicMishap(2, () => 0.5).entry);
    // Tabuľka nehôd pokrýva celé k66 bez dier.
    for (let tens = 1; tens <= 6; tens += 1) for (let ones = 1; ones <= 6; ones += 1) {
        const value = tens * 10 + ones;
        assert.equal(MAGIC_MISHAPS.filter(entry => value >= entry.from && value <= entry.to).length, 1, `nehoda ${value}`);
    }
});

test('ceny rozvoja 5/5/10/15/25, magické talenty bez učiteľa ×3', () => {
    assert.deepEqual([1, 2, 3, 4, 5].map(rank => advancementCost(rank)), [5, 5, 10, 15, 25]);
    assert.equal(advancementCost(2, { magic: true }), 15);
    assert.equal(advancementCost(2, { magic: true, teacher: true }), 5);
    const char = makeChar({ experience: 9, skills: { melee: 2 } });
    assert.deepEqual([skillUpgrade(char, 'melee').cost, skillUpgrade(char, 'melee').affordable], [10, false]);
    assert.equal(talentUpgrade(char, { id: 'sermir', ranks: [1, 2, 3] }).cost, 5);
});

test('koniec sedenia pripíše skúsenosti a vymaže stratenú Hrdosť', () => {
    const char = makeChar({ experience: 24, pride: 'Nikdy neprohraju', session: { number: 3, prideErased: true, prideUsed: true } });
    const { char: next, earned, gained, capped } = finishSession(char, { played: true, hex: true, pride: true });
    assert.deepEqual([earned, gained, capped, next.experience, next.pride, next.session.number], [3, 1, true, 25, '', 4]);
});

test('cestovanie: vzdialenosti, tma, terén a nútený pochod', () => {
    assert.equal(hikeDistance(TERRAIN_BY_ID.plains, true), 3);
    assert.equal(hikeDistance(TERRAIN_BY_ID.mountains, true), 1);
    assert.equal(hikeDistance(TERRAIN_BY_ID.highMountains, false), 0);
    assert.equal(isDark('summer', 2), false);
    assert.equal(isDark('winter', 0), true);
    assert.deepEqual(journeyModifiers('forage', { terrain: 'mountains', season: 'winter' }).map(item => item.value), [-2, -2]);
    assert.equal(journeyModifiers('lead', { terrain: 'plains', season: 'spring', quarter: 3 })[0].value, -2);
    assert.deepEqual([marchCheck(makeChar(), 1).required, marchCheck(makeChar(), 2).difficulty, marchCheck(makeChar(), 3).difficulty], [false, 0, -2]);
    assert.equal(countsAsRest(makeChar({ talents: [talent('rybar', 2)] }), 'fish'), true);
    assert.equal(countsAsRest(makeChar(), 'fish'), false);
});

test('tabuľky nehôd nemajú diery', () => {
    Object.entries(MISHAP_TABLES).forEach(([id, definition]) => {
        const values = definition.dice === 'd66'
            ? Array.from({ length: 36 }, (_, index) => (Math.floor(index / 6) + 1) * 10 + (index % 6) + 1)
            : [1, 2, 3, 4, 5, 6];
        values.forEach(value => assert.equal(definition.table.filter(entry => value >= entry.from && value <= entry.to).length, 1, `${id} ${value}`));
        assert.ok(rollMishap(id, () => 0.3).entry);
    });
});

test('tabuľky kritických zranení pokrývajú k66', () => {
    Object.entries(CRIT_TABLES).forEach(([id, table]) => {
        for (let tens = 1; tens <= 6; tens += 1) for (let ones = 1; ones <= 6; ones += 1) {
            const value = tens * 10 + ones;
            assert.equal(table.ranges.filter(range => value >= range.min && value <= range.max).length, 1, `${id} ${value}`);
        }
    });
    assert.equal(findCritical('slash', 63).limit, 'k6 směn');
    assert.equal(findCritical('stab', 61).healPenalty, -1);
});

test('liečenie: záchrana života, starostlivosť, odpočet dní', () => {
    let injury = createInjury(findCritical('slash', 51), () => 0.99);
    assert.deepEqual([injury.lethal, injury.limit.value, injury.limit.unit, injury.remainingDays], [true, 6, 'hodin', 6]);
    assert.equal(healInjuriesOneDay(makeChar({ criticalInjuries: [injury] })).char.criticalInjuries[0].remainingDays, 6);
    injury = careForInjury(saveLife(injury));
    assert.equal(injury.remainingDays, 3);
    assert.equal(careForInjury(injury).remainingDays, 3);
    let char = makeChar({ criticalInjuries: [injury] });
    char = healInjuriesOneDay(healInjuriesOneDay(char).char).char;
    const last = healInjuriesOneDay(char);
    assert.equal(last.healed.length, 1);
    assert.equal(last.char.criticalInjuries.length, 0);
    // Ručne zapísané staré zranenie bez čísel sa nestratí.
    assert.equal(healInjuriesOneDay(makeChar({ criticalInjuries: [{ description: 'Jizva', healingTime: '3 dny' }] })).char.criticalInjuries.length, 1);
    assert.equal(swapDigits(46), 64);
    assert.equal(criticalForBroken('strength', { selfPushed: true }), null);
    assert.equal(criticalForBroken('wits'), 'horror');
});

test('helma zachráni lebku a pritom sa zničí', () => {
    const char = makeChar({ helmet: { name: 'Přilba', kind: 'helmet', rating: '2', ratingMax: '2' } });
    assert.equal(helmetCanSave(char, 'slash', 65), 2);
    assert.equal(helmetCanSave(char, 'slash', 66), 0);
    assert.equal(helmetCanSave(char, 'blunt', 64), 2);
    const saved = rollHelmetSave(char, 'slash', 65, () => 0.99);
    assert.equal(saved.entry.effect, 'Omráčený');
    assert.equal(saved.char.helmet.rating, '0');
    assert.equal(rollHelmetSave(char, 'slash', 65, () => 0).char.helmet.rating, '2');
});

test('rána z milosti: hod treba pokaziť, talent mení cenu', () => {
    const char = makeChar({ willpower: 2 });
    assert.equal(coupDeGraceRules(char).needsRoll, true);
    assert.equal(performCoupDeGrace(char, [6, 2]).reason, 'mercy');
    const done = performCoupDeGrace(char, [2, 3, 5]);
    assert.deepEqual([done.char.willpower, done.char.attributes.empathy.current], [1, 2]);
    assert.equal(performCoupDeGrace(makeChar(), [2]).reason, 'willpower');
    const cold = makeChar({ talents: [talent('chladnokrevny', 3)] });
    cold.attributes.empathy = attr(1, 3);
    assert.equal(performCoupDeGrace(cold).char.attributes.empathy.current, 2);
});

test('oprava: úspech vracia body, neúspech znižuje maximum, z nuly ničí', () => {
    const blade = { ...sword, bonus: '0', bonusMax: '+2' };
    assert.equal(applyRepair(blade, 1).item.bonus, '+1');
    assert.equal(applyRepair(blade, 0).destroyed, true);
    const worn = applyRepair({ ...sword, bonus: '+1', bonusMax: '+3' }, 0);
    assert.deepEqual([worn.item.bonusMax, worn.lowered], ['+1', 2]);
    const smith = makeChar({ talents: [talent('kovar', 3)] });
    assert.deepEqual([repairInfo(smith, blade).die, repairInfo(smith, blade).allowed], [8, true]);
    assert.equal(repairInfo(makeChar(), blade).allowed, false);
    assert.equal(repairInfo(smith, { ...sword, bonusMax: '+2' }), null);
});
