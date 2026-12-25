import test from 'node:test';
import assert from 'node:assert/strict';
import { answer, char, layers, message, play, roll, top, wait } from './play.js';
import { gear, goods, makeChar, talent } from './helpers.js';
import { findAnother, findPrey, hikeDistance, huntBag, huntingWeapons, PREY, TERRAIN_BY_ID } from '../src/rules/journey.js';
import { cargoLimit, createMount, hurtMount, restMounts, ridingMount, startingMount } from '../src/rules/mounts.js';
import { createDraft } from '../src/rules/draft.js';
import { advanceQuarter, brokenDangers, createQuarter, shortRest } from '../src/rules/rest.js';
import { createInjury, criticalForBroken, findCritical, healInjuriesOneDay } from '../src/rules/criticals.js';
import { finishSession } from '../src/rules/advancement.js';
import { emptyItem, itemFromCatalog } from '../src/utils/gear.js';

const { finishQuarter, forageRoll, startActivity, travelContext } = await import('../src/state/actions/journey.js');
const { applyPoison, resistCold, tickPoison } = await import('../src/state/actions/hazards.js');
const { lameMount, saveMount, treatLame } = await import('../src/state/actions/mounts.js');
const { applyPushConsequences } = await import('../src/state/actions/rolls.js');
const { nextQuarter, restForQuarter, setClock, takeShortRest } = await import('../src/state/actions/time.js');
const { useFightAction } = await import('../src/state/actions/combat.js');

const attr = (current, max = current) => ({ current, max });
const day = (extra = {}) => ({ timeOfDay: 1, quarter: { ...createQuarter(), ...extra } });
const animal = (name) => PREY.find(entry => entry.name === name);
const start = (id) => { wait(); startActivity(id); };
const heavy = Array.from({ length: 12 }, (_, index) => ({ id: `k${index}`, name: `Kámen ${index}`, kind: 'gear', weight: 1, qty: 1 }));

/* --- Pochod --------------------------------------------------------------- */

test('pochod: prvé dva čtvrtdny bez hodu, tretí je nútený', async () => {
    play(day());
    start('hike');
    assert.deepEqual([char().quarter.marchedToday, char().quarter.marchedNow, layers()], [1, true, []]);
    // V tom istom čtvrtdni sa druhý raz pochodovať nedá.
    start('hike');
    assert.equal(char().quarter.marchedToday, 1);

    play(day({ marchedToday: 2 }));
    start('hike');
    const asked = await roll(1);
    assert.deepEqual([asked.skill, asked.activity, asked.difficulty], ['endurance', 'march', 0]);
    assert.equal(char().quarter.marchedToday, 3);
    assert.equal(char().conditions.sleepy, false);
});

test('štvrtý čtvrtden je o 2 ťažší a prinesie ospalosť', async () => {
    play(day({ marchedToday: 3 }));
    start('hike');
    assert.equal((await roll(1)).difficulty, -2);
    assert.equal(char().conditions.sleepy, true);
});

test('nútený pochod nevyšiel: Obratnosť −1 a zostáva len odpočinok', async () => {
    play(day({ marchedToday: 2 }));
    start('hike');
    await roll(0);
    assert.deepEqual([char().attributes.agility.current, char().quarter.marchedToday, char().quarter.mustRest], [2, 2, true]);
    start('forage');
    assert.deepEqual(layers(), []);
    message().action.onAction();
    assert.equal(char().timeOfDay, 2);
    assert.equal(char().quarter.mustRest, false);
    assert.equal(char().attributes.agility.current, 3);
});

test('Poutník II pochoduje aj tretí a štvrtý čtvrtden bez hodu', () => {
    play({ ...day({ marchedToday: 2 }), talents: [talent('poutnik', 2)] });
    start('hike');
    assert.deepEqual([layers(), char().quarter.marchedToday], [[], 3]);
});

test('preťažený pred pochodom hádže na Výdrž a môže ísť ďalej za zranenie', async () => {
    play({ ...day(), inventory: heavy });
    start('hike');
    assert.equal((await roll(1)).activity, 'encumbered');
    assert.equal(char().quarter.marchedToday, 1);

    play({ ...day(), inventory: heavy });
    answer(false);
    start('hike');
    await roll(0);
    assert.deepEqual([char().quarter.marchedToday, char().quarter.activity, char().attributes.agility.current], [0, null, 3]);
    answer(true);
    start('hike');
    await roll(0);
    assert.deepEqual([char().quarter.marchedToday, char().quarter.activity, char().attributes.agility.current], [1, 'hike', 2]);
});

test('beh v boji s preťažením chce Výdrž, bez neho nie', async () => {
    play({ inventory: heavy });
    useFightAction('run');
    assert.equal((await roll(1)).title, 'Běh s přetížením');
    play();
    useFightAction('run');
    assert.deepEqual(layers(), []);
});

test('cez vodu a mokřiny sa pešo nejde', () => {
    const wet = Object.values(TERRAIN_BY_ID).filter(({ boat }) => boat);
    assert.ok(wet.length >= 2);
    wet.forEach(terrain => assert.deepEqual([hikeDistance(terrain, false), hikeDistance(terrain, true)], [0, 0]));
    const [water] = wet;
    play({ ...day(), journey: { terrain: water.id, mounted: false } });
    start('hike');
    assert.equal(char().quarter.marchedToday, 0);
    assert.equal(message().action.label, 'Plavit se');
});

test('potme hádže na Ostražitosť, kto nevidí', async () => {
    play({ timeOfDay: 3 });
    start('hike');
    const asked = await roll(0);
    assert.deepEqual([asked.skill, char().attributes.strength.current], ['scouting', 3]);
    play({ timeOfDay: 3, talents: [talent('nocni_tvor', 1)] });
    start('hike');
    assert.deepEqual(layers(), []);
});

test('dvojité ťuknutie posunie čas len raz', () => {
    play(day());
    wait();
    finishQuarter();
    finishQuarter();
    assert.equal(char().timeOfDay, 2);
    wait();
    finishQuarter();
    assert.equal(char().timeOfDay, 3);
});

/* --- Zvieratá ------------------------------------------------------------- */

test('v sedle: kto na čom smie jazdiť', () => {
    const riding = (kin, type, extra = {}) => ridingMount(makeChar({ kin, mounts: [{ ...createMount(type), ...extra }] }));
    assert.deepEqual([riding('Člověk', 'Kůň'), riding('Skřet', 'Kůň'), riding('Skřet', 'Vlk'), riding('Půlčík', 'Poník'), riding('Člověk', 'Vlk'), riding('Člověk', 'Pes')], [0, -1, 0, 0, -1, -1]);
    assert.deepEqual([riding('Člověk', 'Kůň', { lame: true }), riding('Člověk', 'Kůň', { strength: 0 })], [-1, -1]);
    assert.deepEqual([startingMount('Člověk', 'Kůň'), startingMount('Půlčík', 'Kůň'), startingMount('Skřet', 'Kůň')], ['Kůň', 'Poník', 'Vlk']);
});

test('nosnosť: s jezdcom dvojnásobok Sily, na uzde dvakrát toľko', () => {
    const led = makeChar({ mounts: [createMount('Kůň')] });
    assert.equal(cargoLimit(led, 0), 20);
    assert.equal(cargoLimit({ ...led, journey: { terrain: 'plains', mounted: true } }, 0), 10);
    assert.equal(cargoLimit(makeChar({ mounts: [createMount('Sluha')] }), 0), 6);
});

test('nútený pochod v sedle hádže Silu zvieraťa a neúspech ho ochromí', async () => {
    play({ ...day({ marchedToday: 2 }), mounts: [createMount('Kůň')], journey: { terrain: 'plains', mounted: true }, skills: { animalHandling: 2 } });
    assert.equal(travelContext().mounted, true);
    start('hike');
    const asked = await roll(0);
    assert.equal(asked.activity, 'rideMarch');
    const draft = createDraft(makeChar({ mounts: [createMount('Kůň')], skills: { animalHandling: 2 } }), asked);
    assert.deepEqual([draft.base, draft.attribute, draft.beast.stat, draft.skillLevel], [5, null, 'strength', 2]);
    assert.deepEqual([char().mounts[0].lame, char().journey.mounted, char().quarter.marchedToday, char().attributes.agility.current], [true, false, 2, 3]);
    // Ošetrené zviera môže ísť až na druhý deň, nech čas posunie čokoľvek.
    treatLame(0);
    await roll(1);
    assert.deepEqual([char().mounts[0].lame, ridingMount(char())], ['healing', -1]);
    nextQuarter();
    assert.equal(ridingMount(char()), -1);
    nextQuarter();
    nextQuarter();
    assert.deepEqual([char().timeOfDay, char().mounts[0].lame, ridingMount(char())], [0, false, 0]);
    lameMount(0);
    treatLame(0);
    await roll(1);
    setClock({ day: Number(char().day) + 1 });
    assert.equal(ridingMount(char()), 0);
    lameMount(0);
    treatLame(0);
    await roll(0);
    assert.deepEqual([char().mounts[0].lost, ridingMount(char())], [true, -1]);
});

test('štěstí v sedle vyčerpá zviera, nie jezdca, a Vůle z toho nie je', () => {
    play({ mounts: [createMount('Kůň')], willpower: 2 });
    const draft = createDraft(char(), { kind: 'skill', skill: 'animalHandling', activity: 'ride' });
    applyPushConsequences({ attribute: draft.attribute, beast: draft.beast, baseBanes: 2, gear: [], title: 'Jízda' });
    assert.deepEqual([char().mounts[0].agility, char().mounts[0].agilityMax, char().willpower, char().attributes.empathy.current], [2, 4, 2, 3]);
    restForQuarter();
    assert.equal(char().mounts[0].agility, 3);
});

test('zviera na nule umiera a odpočinok ho nezachráni, hod áno', async () => {
    const dying = hurtMount(createMount('Osel'), 'strength', 9);
    assert.deepEqual([dying.strength, dying.strengthMax], [0, 4]);
    assert.deepEqual(restMounts([dying]), [dying]);
    play({ mounts: [dying] });
    saveMount(0);
    await roll(1);
    assert.equal(char().mounts[0].strength, 1);
    assert.equal(restMounts(char().mounts)[0].strength, 2);
});

/* --- Lov a potrava ---------------------------------------------------------- */

test('korisť: Stopař III vyberá z dvoch, na IV je ďalšie zviera to väčšie', () => {
    const at = (rank) => makeChar({ talents: rank ? [talent('stopar', rank)] : [] });
    assert.deepEqual([0, 1, 2, 3, 4].map(rank => findPrey(at(rank), () => 0).length), [1, 1, 1, 2, 2]);
    const dice = [0, 0.99];
    assert.equal(findAnother(at(4), () => dice.shift()).name, 'Jelen');
});

test('jediná rana: prvý úspech zloží korisť, ďalšie zvieratá naviac', () => {
    const deer = animal('Jelen');
    const rabbit = animal('Králík');
    const crow = animal('Vrána');
    const boar = animal('Divočák');
    assert.deepEqual(huntBag(0, deer), { bag: [], meat: 0, pelts: 0, attacked: false });
    assert.equal(huntBag(0, boar).attacked, true);
    assert.deepEqual([huntBag(3, deer).meat, huntBag(1, deer, [rabbit]).meat, huntBag(2, deer, [crow, rabbit]).meat, huntBag(3, deer, [crow, rabbit]).pelts], [5, 5, 7, 4]);
    // Vrána sa do pasce nechytí.
    assert.deepEqual(huntBag(3, rabbit, [crow], { trap: true }).bag, [rabbit]);
});

test('výstrel na zver: bez vzdialenosti a Míření, so zbraňou z ruky aj z batohu', () => {
    const hunter = makeChar({
        skills: { marksmanship: 2 }, weapons: [gear('Krátký luk'), emptyItem('weapon'), emptyItem('weapon')],
        inventory: [itemFromCatalog(goods('Prak')), itemFromCatalog(goods('Dýka'))]
    });
    const weapons = huntingWeapons(hunter);
    assert.deepEqual(weapons.map(({ label }) => label), ['Krátký luk', 'Prak']);
    const shoot = ({ weaponIndex, weapon, gearTarget }) => createDraft(hunter, { kind: 'attack', quarry: true, attack: 'shoot', weaponIndex, weapon, gearTarget, difficulty: -1 }, { round: { aimed: true } });
    const bow = shoot(weapons[0]);
    assert.deepEqual([bow.skill, bow.range, bow.difficulty, bow.quarry], ['marksmanship', null, -1, true]);
    assert.equal(bow.modifiers.some(({ id }) => ['aim', 'range', 'swing'].includes(id)), false);
    assert.equal(shoot(weapons[1]).gear[0].target.slot, 'inventory');
});

test('hľadanie potravy: voda pre všetkých, bylinky do batohu', async () => {
    play({ talents: [talent('alchymista', 1), talent('bylinkar', 3)] });
    forageRoll('herbs', travelContext());
    await roll(2);
    assert.deepEqual(char().inventory.filter(({ name }) => name === 'Bylinky').map(({ qty }) => qty), [2]);
    forageRoll('food', travelContext());
    await roll(2);
    assert.equal(char().consumables.rawFood, 4);
    forageRoll('water', travelContext());
    await roll(1);
    assert.equal(char().consumables.water, 'K12');
});

test('Rybář IV: návnada je kostka jídla a pri 1 a 2 ubudne', async () => {
    play({ ...day(), journey: { terrain: 'forest', mounted: false }, talents: [talent('rybar', 4)], consumables: { food: 'K8' } });
    start('fish');
    const draftOf = (request) => {
        const draft = createDraft(char(), request);
        return { ...draft, modifiers: draft.modifiers.map(item => (item.id === 'bait' ? { ...item, on: true } : item)) };
    };
    const { request } = (await import('../src/state/ui.js')).getUi().layers.at(-1).props;
    const draft = draftOf(request);
    const dice = draft.modifiers.filter(item => item.on && item.die).map(item => ({ kind: 'artifact', sides: item.die, value: item.id === 'bait' ? 2 : 8 }));
    await roll(1, { draft, roll: { dice } });
    assert.equal(char().consumables.food, 'K6');
    assert.equal(char().consumables.rawFood, 2);
});

/* --- Noc -------------------------------------------------------------------- */

test('pod širákom: Přežití, potom zima, a až tak spánok', async () => {
    play({ timeOfDay: 3, attributes: { strength: attr(2, 4), agility: attr(3), wits: attr(4), empathy: attr(3) }, conditions: { sleepy: true } });
    start('rough');
    assert.equal((await roll(1)).skill, 'survival');
    assert.equal((await roll(1)).activity, 'cold');
    assert.deepEqual([char().timeOfDay, char().day, char().conditions.sleepy, char().attributes.strength.current], [0, 2, false, 3]);

    play({ timeOfDay: 2, conditions: { sleepy: true } });
    start('rough');
    await roll(0);
    await roll(0);
    assert.deepEqual([char().timeOfDay, char().conditions.sleepy, char().conditions.cold, char().attributes.strength.current], [3, true, true, 3]);
});

test('Teplokrevný vynechá každý druhý hod na zimu', async () => {
    play({ talents: [talent('teplokrevny', 1)] });
    const cold = () => {
        resistCold();
        const open = (layers().at(-1) === 'roll');
        return open;
    };
    const { getUi } = await import('../src/state/ui.js');
    assert.equal(cold(), true);
    getUi().layers.at(-1).props.onThrow({ modifiers: [] });
    await roll(1);
    assert.equal(cold(), false);
    assert.equal(cold(), true);
});

test('Zálesák IV: v hotovom tábore sa dá spať hneď', async () => {
    play({ timeOfDay: 2, talents: [talent('zalesak', 4)] });
    start('camp');
    await roll(1);
    assert.equal(message().action.label, 'Spát');
    message().action.onAction();
    assert.deepEqual([char().timeOfDay, char().quarter.sleptToday], [3, true]);
    finishQuarter();
    assert.equal(char().timeOfDay, 0);
});

/* --- Odpočinok a zranenia ----------------------------------------------------- */

test('krátky odpočinok vlastnosť na nule nezdvihne', () => {
    const down = makeChar({ attributes: { strength: attr(0, 4), agility: attr(1, 3), wits: attr(4), empathy: attr(3) }, consumables: { food: 'K8', water: 'K8' } });
    const result = shortRest(down, 'strength');
    assert.deepEqual([result.ok, result.reason, result.char], [false, 'broken', down]);
    assert.equal(shortRest(down, 'agility').ok, true);
    play({ attributes: down.attributes, consumables: down.consumables });
    assert.equal(takeShortRest('strength'), null);
    assert.equal(char().consumables.food, 'K8');
});

test('nový čtvrtden vráti pochod, svačinku aj povinný odpočinok', () => {
    const next = advanceQuarter(makeChar({ quarter: { ...createQuarter(), marchedNow: true, mustRest: true, snackUsed: true, shortRestUsed: true, activity: 'hike' } })).char || {};
    const { marchedNow, mustRest, snackUsed, shortRestUsed, activity } = next.quarter;
    assert.deepEqual([marchedNow, mustRest, snackUsed, shortRestUsed, activity], [false, false, false, false, null]);
});

test('přeražený vaz bez péče zostane navždy, s péčí sa zahojí', () => {
    const neck = { ...createInjury(findCritical('blunt', 64), () => 0), id: 'vaz', remainingDays: 1 };
    assert.equal(neck.needsCare, true);
    const alone = healInjuriesOneDay(makeChar({ criticalInjuries: [neck] }));
    assert.deepEqual([alone.healed.length, alone.lasting.length, alone.char.criticalInjuries[0].permanent], [0, 1, true]);
    const nursed = healInjuriesOneDay(makeChar({ criticalInjuries: [{ ...neck, cared: true }] }));
    assert.deepEqual([nursed.healed.length, nursed.lasting.length, nursed.char.criticalInjuries.length], [1, 0, 0]);
});

test('stratená Hrdost: jedno celé sedenie bez nej', () => {
    const lost = finishSession(makeChar({ pride: 'Lovím medvědy', session: { number: 3, prideUsed: true, prideErased: true, usedSkills: {} } })).char;
    assert.deepEqual([lost.pride, lost.session.prideGap], ['', true]);
    assert.equal(finishSession(lost).char.session.prideGap, false);
});

test('udávanie smeru je pre Průzkumníka II odpočinok, nech ho ťukne kedykoľvek', async () => {
    const tired = { attributes: { strength: attr(2, 4), agility: attr(3), wits: attr(4), empathy: attr(3) }, talents: [talent('pruzkumnik', 2)] };
    const quarterWith = async (...ids) => {
        play({ ...day(), ...tired });
        for (const id of ids) {
            start(id);
            if (layers().length) await roll(1);
        }
        finishQuarter();
        return char().attributes.strength.current;
    };
    assert.deepEqual([await quarterWith('lead', 'hike'), await quarterWith('hike', 'lead'), await quarterWith('lead', 'hike', 'watch')], [3, 3, 3]);
    // Samotný pochod ani hľadanie potravy po ňom odpočinkom nie je.
    assert.equal(await quarterWith('hike'), 2);
    play({ ...day(), ...tired });
    start('lead');
    await roll(1);
    start('explore');
    finishQuarter();
    assert.equal(char().attributes.strength.current, 2);
});

test('na jazere sa plodiny nehľadajú, vo velehorách ani neloví', () => {
    const at = (terrain, id) => {
        play({ ...day(), journey: { terrain, mounted: false } });
        start(id);
        return [layers(), char().quarter.activity];
    };
    assert.deepEqual(at('lake', 'forage'), [[], null]);
    assert.deepEqual(at('highMountains', 'hunt'), [[], null]);
    assert.deepEqual(at('forest', 'forage'), [['forage'], 'forage']);
    assert.deepEqual(at('lake', 'hunt'), [['hunt'], 'hunt']);
});

/* --- Jed a vyradenie ---------------------------------------------------------- */

test('jed berie každé kolo, čtvrtden ho dokoná a len smrteľný dá kritické zranenie', () => {
    play(day());
    applyPoison('deadly', 'full', 6);
    assert.deepEqual([char().attributes.strength.current, char().afflictions.length], [3, 1]);
    tickPoison(char().afflictions[0].id);
    assert.equal(char().attributes.strength.current, 2);
    nextQuarter();
    assert.deepEqual([char().attributes.strength.current, char().afflictions.length, layers()], [0, 0, ['broken']]);
    assert.equal(criticalForBroken('strength', top().props), 'other');

    play({ ...day(), attributes: { strength: attr(4), agility: attr(3), wits: attr(1, 4), empathy: attr(3) } });
    applyPoison('sleeping', 'full', 3);
    assert.deepEqual([char().attributes.wits.current, char().afflictions.length], [0, 0]);
    assert.equal(criticalForBroken('wits', top().props), null);
    assert.match(top().props.note, /Usneš/);
});

test('hlad, smäd a zima vyradia bez kritického zranenia a povedia, čo hrozí', () => {
    play({ timeOfDay: 3, quarter: { ...createQuarter(), ateToday: true, sleptToday: true }, conditions: { hungry: false, thirsty: true, sleepy: false, cold: false }, attributes: { strength: attr(4), agility: attr(1, 3), wits: attr(4), empathy: attr(3) } });
    nextQuarter();
    assert.deepEqual([layers(), top().props.attribute, criticalForBroken('strength', top().props)], [['broken'], 'agility', null]);
    assert.deepEqual(brokenDangers(char(), 'agility').map(({ id }) => id), ['thirsty']);
    assert.deepEqual(brokenDangers(char(), 'wits'), []);
});

test('Odolný proti bolesti III dostane bod aj za štěstí a smäd', () => {
    const hurt = { attributes: { strength: attr(4), agility: attr(1, 3), wits: attr(1, 4), empathy: attr(1, 3) }, talents: [talent('odolny_proti_bolesti', 3)] };
    play(hurt);
    applyPushConsequences({ attribute: 'strength', baseBanes: 2, gear: [], title: 'Hod' });
    assert.equal(char().talentState.painPoints, 2);
    play(hurt);
    applyPushConsequences({ attribute: 'agility', baseBanes: 1, gear: [], title: 'Hod' });
    assert.equal(char().talentState.painPoints || 0, 0);
    play({ ...hurt, timeOfDay: 3, conditions: { hungry: false, thirsty: true, sleepy: false, cold: false } });
    nextQuarter();
    assert.equal(char().talentState.painPoints, 1);
    play({ ...hurt, talents: [talent('odolny_proti_bolesti', 2)] });
    applyPushConsequences({ attribute: 'strength', baseBanes: 2, gear: [], title: 'Hod' });
    assert.equal(char().talentState.painPoints || 0, 0);
});
