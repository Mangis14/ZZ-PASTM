import test from 'node:test';
import assert from 'node:assert/strict';
import { createDraft, resolveDraft, toggleGear, toggleModifier, withoutPaid } from '../src/rules/draft.js';
import { HOUSE } from '../src/rules/house.js';
import { afterHitTaken, afterHitTalents, ARMOR_TWICE, canUseAction, createRound, nextRound, parryChoices, paysAfterHit, sneakModifiers, spendAction } from '../src/rules/combat.js';
import { extraAttacks, shieldAsWeapon } from '../src/rules/extraAttacks.js';
import { guardNotes, talentNotes } from '../src/rules/talentNotes.js';
import { applyRepair, repairInfo } from '../src/rules/repair.js';
import { talentUses, usesFor, VOW_DIE } from '../src/rules/paths.js';
import { isUnfinished, weaponTraits } from '../src/rules/weapons.js';
import { ALL_TALENTS } from '../src/state/characterModel.js';
import { activitiesFor } from '../src/rules/tools.js';
import { willpowerCost } from '../src/utils/talents.js';
import { goodsEffect } from '../src/goods/effects.js';
import { goodsSummary, isEquippableCatalogItem } from '../src/goods/goodsFormat.js';
import { isEquippable } from '../src/utils/gear.js';
import { armed, catalog, gear, goods, makeChar, talent } from './helpers.js';

const ids = (list) => list.map(entry => entry.id);

test('druhá ruka: postih mizne na III, na IV bodne aj dýka', () => {
    const at = (rank, extra = []) => extraAttacks(makeChar({ weapons: armed('Krátký meč', 'Dýka'), talents: [talent('obouruky', rank), ...extra] }));
    const [first] = at(1);
    assert.deepEqual([first.id, first.speed, first.modifiers[0].value], ['offhand-1', 'fast', -2]);
    assert.deepEqual(at(3)[0].modifiers, []);
    assert.deepEqual(at(4)[0].modifiers.map(modifier => modifier.damage), [1]);
    assert.deepEqual(ids(at(4, [talent('dykar', 2)])), ['offhand-1', 'knife-1']);
    assert.deepEqual(extraAttacks(makeChar({ weapons: armed('Krátký meč'), talents: [talent('obouruky', 4)] })), []);
});

test('ponuka raz za kolo sa po použití označí a v ďalšom kole sa vráti', () => {
    const char = makeChar({ weapons: armed('Krátký meč', 'Dýka'), talents: [talent('obouruky', 2)] });
    const round = spendAction(createRound(), { id: 'slash', speed: 'fast', label: 'Druhou rukou', extra: 'offhand' });
    assert.equal(extraAttacks(char, round)[0].used, true);
    assert.equal(extraAttacks(char, nextRound(round))[0].used, false);
});

test('akcia navyše sa minie až po obyčajných a len raz', () => {
    const slow = (round) => spendAction(round, { id: 'slash', speed: 'slow', label: 'Sek' });
    const fast = (round) => spendAction(round, { id: 'aim', speed: 'fast', label: 'Míření' });
    const tired = fast(slow({ ...createRound(), bonusActions: 1 }));
    assert.deepEqual([tired.slowUsed, tired.fastUsed, tired.bonusUsed], [1, 1, 0]);
    assert.equal(canUseAction(tired, 'slow'), true);
    const done = slow(tired);
    assert.deepEqual([done.slowUsed, done.bonusUsed, canUseAction(done, 'slow'), canUseAction(done, 'fast'), canUseAction(done, 'free')], [1, 1, false, false, true]);
    assert.equal(canUseAction(fast(slow(createRound())), 'slow'), false);
});

test('čo je zaplatené na jeden hod, to v zopakovanom nie je', () => {
    const request = { kind: 'skill', skill: 'move', paidNotes: ['Zaplaceno'], modifiers: [{ id: 'a', value: 1 }, { id: 'b', value: 2, paid: true }] };
    const again = withoutPaid(request);
    assert.deepEqual([again.paidNotes, again.modifiers.map(({ id }) => id), request.modifiers.length], [[], ['a'], 2]);
});

test('úder štítom: II za krátku akciu, IV raz za kolo zadarmo', () => {
    const char = (rank) => makeChar({ shield: gear('Malý štít'), talents: [talent('stitonos', rank)] });
    assert.deepEqual(extraAttacks(char(1)), []);
    assert.equal(extraAttacks(char(2))[0].speed, 'fast');
    assert.equal(extraAttacks(char(4))[0].speed, 'free');
    assert.equal(extraAttacks(char(4), { extras: { bash: true } })[0].speed, 'fast');
    const weapon = shieldAsWeapon(gear('Malý štít'));
    assert.ok(weaponTraits(weapon).blunt && weaponTraits(weapon).melee);
});

test('zákeřný útok ide Zlodějinou a ľahkou zbraňou', () => {
    const offers = extraAttacks(makeChar({ weapons: armed('Dýka', 'Obouruční meč'), talents: [talent('zakernik', 2)] }));
    assert.deepEqual(offers.map(offer => [offer.id, offer.skill, offer.notes.length]), [['sneak-0', 'sleightOfHand', 2]]);
    assert.deepEqual(sneakModifiers('arm').map(modifier => [modifier.id, modifier.value, modifier.on]), [['sneak-arm', -2, true], ['sneak-ambush', 2, false]]);
});

test('nápřah: +1 zranenie, s talentom toľko, koľko padlo na Svaly', () => {
    const char = makeChar({ weapons: armed('Obouruční sekera') });
    const swing = (round) => createDraft(char, { kind: 'attack', weaponIndex: 0, action: 'slash' }, { round: { ...createRound(), ...round } }).modifiers.find(modifier => modifier.id === 'swing');
    assert.deepEqual([swing({}).on, swing({}).damage], [false, 1]);
    assert.deepEqual([swing({ swinging: true }).on, swing({ swinging: true, swingDamage: 3 }).damage], [true, 3]);
    const after = spendAction({ ...createRound(), swinging: true, swingDamage: 3 }, { id: 'slash', speed: 'slow', label: 'Sek' });
    assert.deepEqual([after.swinging, after.swingDamage], [false, null]);
    assert.equal(createDraft(makeChar({ weapons: armed('Krátký meč') }), { kind: 'attack', weaponIndex: 0, action: 'slash' }).modifiers.some(modifier => modifier.id === 'swing'), false);
});

test('poznámky k výsledku podľa talentov a zbrane', () => {
    const char = makeChar({ talents: [talent('sekernik', 2), talent('kladivar', 1), talent('pevny_postoj', 2), talent('pevny_stisk', 1)] });
    const attack = (name) => talentNotes(char, { kind: 'attack', traits: weaponTraits(gear(name)) });
    assert.equal(attack('Obouruční sekera').length, 1);
    assert.match(attack('Obouruční sekera')[0], /^Sekerník II: /);
    assert.deepEqual(attack('Krátký meč'), []);
    assert.deepEqual(guardNotes(char, [weaponTraits(gear('Krátký meč'))]), ['Povalit tě nejde.', 'Odzbrojit tě stojí 2 ⚔.']);
    assert.deepEqual(guardNotes(makeChar(), []), []);
});

test('opraví ten, kto vec vyrába podľa Zboží, a čo talent nechce, opraví každý', () => {
    const broken = (name) => { const item = gear(name); return item.ratingMax ? { ...item, rating: '0' } : { ...item, bonus: '0' }; };
    const allowed = (name, id) => repairInfo(makeChar({ talents: id ? [talent(id, 1)] : [] }), broken(name), goods(name)).allowed;
    assert.deepEqual([allowed('Velký štít', 'kozeluh'), allowed('Velký štít'), allowed('Dřevěný kyj'), allowed('Krátký meč', 'kovar'), allowed('Krátký meč', 'kozeluh')], [true, false, true, true, false]);
});

test('každá cesta povolania s akciami existuje v talentoch a drží stupne', () => {
    const paths = [...catalog.talents.profession, ...ALL_TALENTS];
    paths.forEach(path => {
        const top = path.ranks?.length || 3;
        talentUses({ ...path, rank: 5 }).forEach(action => {
            assert.ok(action.minRank <= top, `${path.name}: ${action.title}`);
            assert.ok(action.title && action.description && ['fight', 'journey', 'social', 'craft'].includes(action.when), `${path.id}: ${action.id}`);
        });
    });
    const withUses = catalog.talents.profession.filter(path => talentUses({ ...path, rank: 3 }).length > 0);
    assert.ok(withUses.length >= 25, String(withUses.length));
});

test('akcie cesty pribúdajú stupňom a triedia sa podľa situácie', () => {
    const at = (rank) => talentUses(talent('path-of-the-forest', rank)).length;
    assert.deepEqual([at(1), at(2), at(3)], [1, 2, 3]);
    const char = makeChar({ talents: [talent('path-of-the-forest', 3), talent('path_of_the_arrow', 2)] });
    assert.ok(usesFor(char, 'journey').every(({ talent: { id } }) => id === 'path-of-the-forest'));
    // Cesta šípu I sa platí až po zásahu, vopred sa ponúka len výstrel navyše.
    assert.deepEqual(usesFor(char, 'fight').map(({ action }) => action.id), ['arrow-extra']);
    assert.deepEqual(afterHitTalents(char, { ranged: true }).map(({ id }) => id), ['arrow-armor']);
    assert.deepEqual(afterHitTalents(char, { melee: true }), []);
    assert.deepEqual(VOW_DIE, [0, 8, 10, 12]);
});

test('brousek: jeden chýbajúci bod kovovej zbrane bez Kováře', () => {
    const worn = (bonus) => ({ ...gear('Krátký meč'), bonus, bonusMax: '+2' });
    const char = makeChar({ inventory: [gear('Brousek')] });
    assert.deepEqual([repairInfo(char, worn('+1')).allowed, repairInfo(char, worn('+1')).whetstone], [true, true]);
    assert.equal(repairInfo(char, worn('0')).allowed, false);
    assert.equal(repairInfo(makeChar(), worn('+1')).allowed, false);
    assert.equal(repairInfo(makeChar({ talents: [talent('kovar', 1)] }), worn('0')).allowed, true);
    assert.equal(applyRepair(worn('+1'), 1).item.bonus, '+2');
    assert.equal(repairInfo(char, gear('Krátký meč')), null);
    // Vlastná zbraň na blízko, ktorú Zboží nepozná, patrí Kovářovi.
    assert.deepEqual(repairInfo(makeChar(), { name: 'Rodinné dědictví', kind: 'weapon', bonus: '1', bonusMax: '2' }).talents, ['Kovář']);
    assert.deepEqual(repairInfo(makeChar(), { name: 'Kápě snů', kind: 'helmet', rating: '1', ratingMax: '2' }).talents, ['Krejčí']);
});

test('príprava hodu nikdy nevyjde pod nulu a šanca je medzi 0 a 100 %', () => {
    const broken = makeChar({ attributes: Object.fromEntries(Object.entries(makeChar().attributes).map(([id, value]) => [id, { ...value, current: 0 }])) });
    [makeChar(), broken].forEach(char => ['skill', 'attack', 'dodge', 'parry'].forEach(kind => [-3, 0, 3].forEach(difficulty => {
        const { pool, chance } = resolveDraft(createDraft(char, { kind, skill: kind === 'skill' ? 'lore' : undefined, difficulty }));
        assert.ok([pool.base, pool.skill, pool.gear, pool.negative].every(count => count >= 0), kind);
        assert.ok(Object.values(chance).every(value => value >= 0 && value <= 1) && chance.pushed >= chance.first, `${kind}: ${JSON.stringify(chance)}`);
    })));
});

/* --- Cesty povolaní podľa vášho znenia --- */

const NONE = () => '';

test('jedna bonusová kocka za talent: k8 nahradí +1, v nastavení sa dá vypnúť', () => {
    const swords = (rank) => createDraft(makeChar({ weapons: armed('Krátký meč'), talents: [talent('sermir', rank)] }), { kind: 'attack', weaponIndex: 0, attack: 'slash' }, { describe: NONE })
        .modifiers.filter(item => item.on && item.source === 'talent').map(item => item.value || `k${item.die}`);
    assert.deepEqual([swords(1), swords(3)], [[1], ['k8']]);
    HOUSE.oneTalentDie = false;
    assert.deepEqual(swords(3), [1, 'k8']);
    HOUSE.oneTalentDie = true;
    // Ze sedla platí +1 pri každom útoku, k8 len pri zteči: naraz sa zapnúť nedajú.
    const rider = createDraft(makeChar({ weapons: armed('Krátký meč'), talents: [talent('bojovnik_v_sedle', 3)] }), { kind: 'attack', weaponIndex: 0, attack: 'slash' }, { describe: NONE });
    const [bonus, die] = rider.modifiers.filter(item => item.group === 'bojovnik_v_sedle').map(item => item.id);
    const both = toggleModifier(toggleModifier(rider, bonus), die).modifiers.filter(item => item.on).map(item => item.id);
    assert.deepEqual([both.includes(bonus), both.includes(die)], [false, true]);
});

test('Děsivý vyhrožuje silou, Cesta ničení rozoberá Řemeslom, inak rozhodujú Svaly', () => {
    const roll = (activity, skill, talents = []) => createDraft(makeChar({ talents }), { skill, activity }, { describe: NONE }).modifiers.filter(item => item.on).map(item => item.value || `k${item.die}`);
    assert.deepEqual(roll('threatenMight', 'might', [talent('desivy', 2)]), [1]);
    assert.deepEqual(roll('threatenMight', 'might', [talent('desivy', 3)]), ['k8']);
    assert.deepEqual(roll('threaten', 'manipulation', [talent('desivy', 3)]), []);
    const allowed = (talents) => activitiesFor(makeChar({ talents })).map(({ id }) => id).filter(id => ['threatenMight', 'destroy', 'destroyCraft'].includes(id));
    assert.deepEqual([allowed([]), allowed([talent('desivy', 1), talent('path_of_destruction', 1)])], [['destroy'], ['threatenMight', 'destroy', 'destroyCraft']]);
});

test('po zásahu platí z jednej cesty jeden účinok a hbité prsty stoja Vůli', () => {
    const blade = makeChar({ talents: [talent('path_of_the_blade', 3)] });
    const [armor, damage] = afterHitTalents(blade, { melee: true });
    assert.deepEqual([armor.id, damage.id], ['blade-armor', 'blade-damage']);
    assert.deepEqual([afterHitTaken(damage, { 'blade-armor': 1 }), afterHitTaken(damage, { 'blade-damage': 2 }), afterHitTaken(damage, {})], [true, false, false]);
    assert.deepEqual([paysAfterHit(talent('path_of_shadows', 1)), paysAfterHit(talent('path_of_shadows', 0)), paysAfterHit(talent('path_of_fate', 3))], [true, false, false]);

    const nimble = makeChar({ weapons: armed('Dýka', 'Krátký meč'), talents: [talent('path_of_dexterity', 2)] });
    const [offer, ...rest] = extraAttacks(nimble);
    assert.deepEqual([offer.skill, offer.will, offer.weaponIndex, rest.length], ['sleightOfHand', 1, 0, 0]);
    assert.deepEqual([afterHitTalents(nimble, { melee: true, light: true }).length, afterHitTalents(nimble, { melee: true }, offer).length], [0, 1]);
    // Cesta zabijáka platí na každú zbraň zo zálohy.
    assert.equal(afterHitTalents(makeChar({ talents: [talent('path_of_the_killer', 1)] }), { melee: true, heavy: true }).length, 1);
});

test('požičaná karta iniciatívy platí jedno kolo', () => {
    const round = { ...createRound(), active: true, initiative: 2, initiativeBefore: 7 };
    assert.deepEqual([nextRound(round).initiative, nextRound(round).initiativeBefore, nextRound({ ...round, initiativeBefore: null }).initiative], [7, null, 2]);
});

test('odrážať sa dá štítom aj zbraňou, odrážacia ide pred ostatné', () => {
    const char = makeChar({ weapons: armed('Dýka', 'Hůl', 'Dlouhý luk'), shield: gear('Malý štít') });
    assert.deepEqual(parryChoices(char).map(({ id, label }) => [id, label])[0], ['shield', 'Malý štít']);
    assert.equal(parryChoices(char).some(({ label }) => label === 'Dlouhý luk'), false);
    assert.deepEqual(parryChoices(makeChar()), []);
});

test('Cesta velitele III stojí dve Vůle, půlelf za ne zaplatí jednu', () => {
    const order = talentUses(talent('path_of_the_commander', 3)).find(({ id }) => id === 'commander-attack');
    const halfElf = makeChar({ talents: [talent('dusevni_sila', 1)], kin: 'Půlelf' });
    assert.deepEqual([order.cost, willpowerCost(makeChar(), order.cost), willpowerCost(halfElf, order.cost), willpowerCost(halfElf, 1)], [2, 2, 1, 1]);
});

test('šípy a šipky sú zásoby, nie zbraň do ruky', () => {
    ['Šípy, železný hrot', 'Šípy, dřevěný hrot', 'Šípy, pazourkový hrot', 'Šipky, železný hrot', 'Šipky, dřevěný hrot'].forEach(name => {
        assert.equal(isEquippableCatalogItem(goods(name)), false, name);
        assert.equal(gear(name).kind, 'gear', name);
        assert.deepEqual(goodsEffect(goods(name)), { supply: 'arrows' }, name);
        assert.notEqual(goodsSummary(goods(name)), '', name);
    });
    // Starý zápis, ktorý má šípy ako zbraň, sa už nasadiť nedá; skutočná zbraň áno.
    assert.equal(isEquippable({ kind: 'weapon', name: 'Šípy, železný hrot' }), false);
    assert.equal(isEquippable(gear('Krátký luk')), true);
    // Otrávené šipky ostávajú vecou v batohu.
    assert.equal(goodsEffect(goods('Šipky s jedem')), null);
});

test('hrot šípu: pazourek pridá zranenie, drevo zdvojí zbroj, naraz platí jeden', () => {
    const char = makeChar({ weapons: armed('Krátký luk', 'Lehká kuše', 'Foukačka') });
    const shot = (weaponIndex) => createDraft(char, { kind: 'attack', attack: 'shoot', weaponIndex });
    const flint = toggleModifier(shot(0), 'tip-flint');
    assert.equal(resolveDraft(flint).damageBonus, 1);
    const wood = toggleModifier(flint, 'tip-wood');
    assert.equal(resolveDraft(wood).damageBonus, 0);
    assert.deepEqual(wood.modifiers.filter(item => item.on && item.note).map(item => item.note), [ARMOR_TWICE]);
    // Pazúrikové sú len šípy, fúkačka zdvojí zbroj vždy.
    assert.deepEqual(ids(shot(1).modifiers).filter(id => id.startsWith('tip-')), ['tip-wood']);
    assert.deepEqual(ids(shot(2).modifiers).filter(id => id.startsWith('tip-')), []);
    assert.ok(shot(2).notes.includes(ARMOR_TWICE));
    assert.ok(!shot(0).notes.includes(ARMOR_TWICE));
});

test('odzbrojenie hádže bonus zbrane, povalenie len zahnutá zbraň; štít si zapne hráč', () => {
    const char = makeChar({ weapons: armed('Dýka', 'Sekyrka'), shield: gear('Velký štít') });
    const dice = (action, who = char) => createDraft(who, { kind: 'skill', skill: 'melee', action }).gear.map(({ label, dice: count, on }) => [label, count, on]);
    assert.deepEqual(dice('disarm'), [['Sekyrka', 2, true], ['Dýka', 1, false]]);
    assert.deepEqual(dice('shove'), [['Sekyrka', 2, true], ['Velký štít', 2, false]]);
    assert.deepEqual(dice('shove', makeChar({ shield: gear('Velký štít') })), [['Velký štít', 2, false]]);
    // Naraz pomáha len jedna vec a v dlani nič.
    const shoved = toggleGear(createDraft(char, { kind: 'skill', skill: 'melee', action: 'shove' }), 'shield');
    assert.deepEqual(resolveDraft(shoved).gearItems.map(({ label }) => label), ['Velký štít']);
    assert.deepEqual(dice('disarm', makeChar()), []);
    assert.deepEqual(dice(undefined), []);
});

test('Bojovník s holí II platí aj pri odzbrojení a povalení', () => {
    const char = makeChar({ weapons: armed('Hůl'), talents: [talent('bojovnik_s_holi', 2)] });
    ['disarm', 'shove'].forEach(action => assert.equal(createDraft(char, { kind: 'skill', skill: 'melee', action }).notes.length, 1, action));
    assert.equal(createDraft(char, { kind: 'skill', skill: 'melee' }).notes.length, 0);
});

test('Válečný luk: Obratnost najviac ako Síla, Střelba ako Svaly', () => {
    const bow = { ...gear('Válečný luk'), bonus: '+2', damage: '3' };
    assert.equal(isUnfinished(gear('Válečný luk')), true);
    assert.equal(isUnfinished(bow), false);
    const shot = (extra) => createDraft(makeChar({ weapons: [bow], ...extra }), { kind: 'attack', attack: 'shoot', weaponIndex: 0 });
    const attributes = { strength: { current: 2, max: 2 }, agility: { current: 5, max: 5 }, wits: { current: 3, max: 3 }, empathy: { current: 3, max: 3 } };
    const weak = shot({ attributes, skills: { marksmanship: 3, might: 1 } });
    assert.deepEqual([weak.base, weak.skillLevel, weak.modifiers.some(({ id }) => id === 'war-bow')], [2, 1, true]);
    const strong = shot({ attributes: { ...attributes, strength: { current: 5, max: 5 } }, skills: { marksmanship: 3, might: 3 } });
    assert.deepEqual([strong.base, strong.skillLevel, strong.modifiers.some(({ id }) => id === 'war-bow')], [5, 3, false]);
    assert.equal(isUnfinished(gear('Krátký luk')), false);
});

test('Zálesák II hliadkuje lepšie v tábore, za pochodu si to zapne hráč', () => {
    const watch = (quarter) => createDraft(makeChar({ talents: [talent('zalesak', 2)], quarter }), { kind: 'skill', skill: 'scouting', activity: 'watch' })
        .modifiers.find(({ label }) => label === 'Zálesák II').on;
    assert.deepEqual([watch({ marchedNow: false }), watch({ marchedNow: true })], [true, false]);
});
