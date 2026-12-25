/* Tvrz: čísla a tabuľky podľa Příručky (kapitola 8) a napojenie na hody,
   výrobu a zkušenosti. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILDINGS, BUILDING_BY_ID, HIRELINGS, NEGLECT, UNGUARDED, UNPAID, BATTLE_EVENTS, FLAWS, CONVERSIONS, GATHERING, SITES } from '../src/data/stronghold.js';
import {
    addStores, arrive, attackRating, battleRound, breed, buildPlan, buildersFor, closeWeek, createStronghold, defenderLosses, defenseRating, depart, eventNews,
    finishedBetween, homecomingWill, homeOf, homeThatWeek, loseDefender, payroll, putUp, rememberFailure, reputationFrom, rollBattleEvent, shiftDays, siegeSupplies,
    slaughter, startWork, strongholdOf, tearDown, weeklyWages, weeksDue
} from '../src/rules/stronghold.js';
import { createDraft } from '../src/rules/draft.js';
import { skillUpgrade } from '../src/rules/advancement.js';
import { applyCraftResult, canonicalMaterial, planCraft } from '../src/utils/crafting.js';
import { normalizeCharacter } from '../src/state/characterModel.js';
import { catalog, gear, goods, makeChar, talent } from './helpers.js';

const hold = (extra = {}, ...ids) => ids.reduce((next, id) => putUp(next, id), { ...createStronghold({ name: 'Havraní skála', day: 1 }), ...extra });
const withHold = (stronghold, extra = {}) => makeChar({ stronghold, day: 8, ...extra });
/* Predpísané kocky: každé číslo je hodnota na k6. */
const dice = (...values) => { const queue = [...values]; return () => ((queue.length ? queue.shift() : 6) - 0.5) / 6; };

test('tabuľky sú úplné a stavby odkazujú na známe veci', () => {
    [UNPAID, UNGUARDED, NEGLECT, BATTLE_EVENTS, FLAWS].forEach(table => assert.deepEqual(table.map(row => row.roll), [1, 2, 3, 4, 5, 6]));
    const names = new Set(catalog.allItems.map(item => canonicalMaterial(item.Předmět)));
    [...BUILDINGS, ...SITES].forEach(building => (building.needs || []).forEach(({ of }) => Object.keys(of).forEach(material => assert.ok(names.has(material), `${building.name}: ${material}`))));
    BUILDINGS.forEach(building => (building.after || []).forEach(id => assert.ok(BUILDING_BY_ID[id], id)));
    HIRELINGS.forEach(({ id, building }) => assert.ok(!building || BUILDING_BY_ID[building], id));
    [...CONVERSIONS, ...GATHERING].forEach(({ id }) => assert.ok(HIRELINGS.some(person => person.id === id), id));
});

test('reputácia: stavby sa pripočítajú, viac kusov tiež', () => {
    const char = withHold(putUp(hold({}, 'ramparts', 'forge', 'fireplace', 'dungeon'), 'dungeon'), { reputation: 2 });
    assert.equal(reputationFrom(char), 4);
    assert.equal(eventNews({ ...char, stronghold: { ...char.stronghold, rumor: { dice: 2, reputation: 1 } } }).reputation, 7);
    assert.equal(reputationFrom(makeChar()), 0);
});

test('príklad z Příručky (str. 177): obrana 5 proti útoku 7', () => {
    const defended = { ...hold({}, 'ramparts'), hired: { guard: 20 } };
    assert.equal(defenseRating(defended).total, 5);
    assert.equal(attackRating({ soldiers: 90, commander: true, ram: true }).total, 7);
    const round = battleRound({ defense: 5, attack: 7 }, dice(6, 1, 2, 3, 4, 6, 6, 1, 2, 3, 4, 5));
    assert.deepEqual([round.defense, round.attack], [3, 6]);
    // Hradby najprv poškodené (+1), potom prolomené: kameň ostane.
    const damaged = loseDefender(defended, 'ramparts');
    assert.equal(defenseRating(damaged).total, 4);
    const breached = loseDefender(damaged, 'ramparts');
    assert.equal(defenseRating(breached).total, 3);
    assert.equal(breached.stores['Kámen'], 600);
    assert.deepEqual(defenderLosses(breached).map(loss => loss.id), ['guard']);
});

test('obrana: strop strážných, hlad, výpad a tvrz bez obrancov', () => {
    const full = { ...hold({}, 'ramparts', 'forge', 'portcullis', 'guardTower', 'moat'), hired: { guard: 75 } };
    assert.equal(defenseRating(full).total, 1 + 5 + 2 + 1 + 1 + 1);
    assert.equal(defenseRating(full, { hungry: true }).total, 10);
    assert.equal(defenseRating(full, { sally: true }).total, 1 + 4);
    assert.equal(attackRating({ soldiers: 90, ram: true, ladders: true }, { sally: true }).total, 5);
    const empty = defenseRating(hold({ home: false }, 'ramparts'));
    assert.deepEqual([empty.manned, empty.total], [false, 0]);
});

test('udalosti bitky: výška pádu k6+2, nepriateľov k3+1', () => {
    assert.equal(rollBattleEvent(dice(1, 4)).amount, 6);
    assert.equal(rollBattleEvent(dice(2, 5)).amount, 4);
    assert.match(rollBattleEvent(dice(2, 5)).text, /4 nepřátelé/);
});

test('stavba je hotová, keď nadíde jej deň, a vrátenie dňa ju vráti', () => {
    const work = startWork(hold({ stores: { 'Kámen': 620, 'Dřevo': 40 } }), 'ramparts', { of: { 'Kámen': 600 }, days: 30, day: 10 });
    assert.deepEqual(work.stores, { 'Kámen': 20, 'Dřevo': 40 });
    const char = withHold(work, { day: 39 });
    assert.equal(strongholdOf(char).built.ramparts, undefined);
    assert.equal(strongholdOf({ ...char, day: 40 }).built.ramparts.count, 1);
    assert.equal(strongholdOf({ ...char, day: 40 }).works.length, 0);
    assert.equal(strongholdOf(char).works.length, 1);
    assert.deepEqual(finishedBetween(char, { ...char, day: 41 }), ['ramparts']);
    assert.deepEqual(finishedBetween({ ...char, day: 41 }, { ...char, day: 42 }), []);
});

test('plán stavby: podmienky, materiál, cena, čas a kto stavia', () => {
    const char = makeChar({ skills: { ...makeChar().skills, crafting: 2 } });
    const bare = hold({ stores: { 'Kámen': 100, 'Železo': 60 } });
    const forge = BUILDING_BY_ID.forge;
    const alone = buildPlan(char, bare, forge, { pace: 4, prices: { 'Kámen': 2, 'Železo': 10 } });
    assert.deepEqual(alone.requirements.map(item => item.ok), [false, false]);
    assert.deepEqual([alone.enough, alone.cost, alone.days, alone.bonus], [false, 600, 28, 2]);
    assert.deepEqual(alone.tools, ['velké kladivo', 'kladivo']);

    const master = { ...putUp(bare, 'fireplace'), hired: { masterBuilder: 1 } };
    assert.deepEqual(buildersFor(master, forge.needs[0]), ['masterBuilder']);
    const hired = buildPlan(char, master, forge, { by: 'masterBuilder', pace: 4 });
    assert.deepEqual([hired.allowed, hired.auto, hired.days, hired.bonus, hired.tools.length], [true, true, 7, 0, 0]);
    // Tesař len to, čo je celé z dreva.
    const carpenter = { ...bare, hired: { carpenter: 1 } };
    assert.deepEqual(buildersFor(carpenter, BUILDING_BY_ID.guardTower.needs[0]), ['carpenter']);
    assert.deepEqual(buildersFor(carpenter, BUILDING_BY_ID.guardTower.needs[1]), []);
    assert.equal(buildPlan(makeChar({ talents: [talent('stavitel', 1)] }), putUp(bare, 'fireplace'), forge).allowed, true);
});

test('po neúspechu tú istú stavbu skúsi postava až s vyššími Řemesly', () => {
    const char = makeChar({ skills: { ...makeChar().skills, crafting: 2 } });
    const failed = rememberFailure(hold({ stores: { 'Kámen': 20 } }), 'fireplace', 2);
    assert.equal(buildPlan(char, failed, BUILDING_BY_ID.fireplace).failed, true);
    assert.equal(buildPlan({ ...char, skills: { ...char.skills, crafting: 3 } }, failed, BUILDING_BY_ID.fireplace).failed, false);
    assert.equal(buildPlan(char, { ...failed, hired: { masterBuilder: 1 } }, BUILDING_BY_ID.fireplace, { by: 'masterBuilder' }).failed, false);
    assert.deepEqual(startWork(failed, 'fireplace', { of: { 'Kámen': 20 }, days: 1, day: 3 }).failed, {});
});

test('mzdy: kat sa neplatí denne, peniaze idú najprv stráži', () => {
    const staffed = { ...hold(), hired: { guard: 2, handyman: 1, executioner: 1 }, treasury: 150 };
    assert.equal(weeklyWages(staffed), (2 * 10 + 3) * 7);
    const plan = payroll(staffed, 150);
    assert.deepEqual(plan.map(({ id, paid, unpaid }) => [id, paid, unpaid]), [['guard', 2, 0], ['handyman', 0, 1]]);
    assert.equal(payroll(staffed, 999, { guard: false })[0].paid, 0);
});

test('týždeň: mzdy z pokladne, zvyšok z měšce, údržbár a stráž držia tvrz v poriadku', () => {
    const char = withHold({ ...depart(hold(), 1), hired: { guard: 1, handyman: 1 }, treasury: 50 });
    const { hold: next, report } = closeWeek(char, { funds: 91 }, dice());
    assert.deepEqual([report.wages, report.fromTreasury, report.fromPurse], [91, 50, 41]);
    assert.deepEqual(report.events, []);
    assert.equal(next.treasury, 0);
    assert.equal(next.weekDay, 8);
    assert.equal(weeksDue(char), 1);
    assert.equal(weeksDue({ ...char, stronghold: next }), 0);
});

test('týždeň: nezaplatení odchádzajú, pomlouvajú alebo sa vzbúria', () => {
    const staffed = { ...hold(), hired: { guard: 1, handyman: 1, farmer: 1 } };
    const gone = closeWeek(withHold(staffed), { funds: 0, upkeep: 'done' }, dice(1, 5, 4));
    assert.deepEqual(gone.hold.hired, { handyman: 1, farmer: 1 });
    assert.deepEqual(gone.hold.rumor, { dice: 2, reputation: 1 });
    const mutiny = closeWeek(withHold(staffed), { funds: 0, upkeep: 'done' }, dice(3));
    assert.deepEqual(mutiny.hold.hired, {});
    assert.equal(mutiny.report.events.length, 1);
});

test('týždeň bez stráže: obsadenie, harpyje aj pokojný prípad', () => {
    const away = { ...depart(hold({}, 'bakery'), 1), hired: { baker: 1, handyman: 1 }, stores: { 'Jídlo': 9, 'Mouka': 30 }, treasury: 700 };
    const occupied = closeWeek(withHold(away), { funds: 700 }, dice(1, 3, 4));
    assert.equal(occupied.hold.trouble.id, 'occupied');
    assert.match(occupied.hold.trouble.text, /7 mužů/);
    assert.deepEqual(occupied.hold.hired, {});
    assert.deepEqual(occupied.report.made, {});
    assert.equal(homeOf(withHold({ ...occupied.hold, home: true })), null);
    const harpies = closeWeek(withHold(away), { funds: 700 }, dice(3));
    assert.equal(harpies.hold.stores['Jídlo'], undefined);
    assert.equal(harpies.hold.treasury, 0);
    assert.ok(closeWeek(withHold(putUp(away, 'vault')), { funds: 700 }, dice(3)).hold.treasury > 0);
    const calm = closeWeek(withHold(away), { funds: 700 }, dice(6));
    assert.equal(calm.hold.trouble, null);
    assert.deepEqual(calm.report.made, { 'Jídlo': 30 });
});

test('týždeň bez údržby: požiar, zrútenie, krysy a strecha', () => {
    const three = hold({ stores: { 'Jídlo': 5 } }, 'fireplace', 'library', 'well');
    const fire = closeWeek(withHold({ ...three, hired: { guard: 2 } }), { funds: 999 }, dice(1, 2, 1, 1, 1, 6));
    assert.equal(Object.keys(fire.hold.built).length, 1);
    assert.equal(fire.hold.hired.guard, 1);
    assert.match(fire.report.events[0].text, /Mrtví v plamenech: 1 strážný/);
    const collapse = closeWeek(withHold(three), {}, dice(2, 6));
    assert.equal(Object.keys(collapse.hold.built).length, 2);
    const rats = closeWeek(withHold(three), {}, dice(4, 5, 5));
    assert.equal(rats.hold.stores['Jídlo'], undefined);
    assert.match(rats.report.events[0].text, /5 jídel/);
    assert.equal(closeWeek(withHold(three), {}, dice(5)).hold.leak, true);
    assert.deepEqual(closeWeek(withHold(three), { upkeep: 'done' }, dice()).report.events, []);
});

test('týždeň: ťažba, spracovanie, dojenie, záhrada a žatva', () => {
    const base = { ...hold({}, 'fireplace', 'forge', 'mine', 'mill', 'bakery', 'pasture', 'garden', 'field'), herds: { cow: 6 } };
    const char = withHold({ ...base, hired: { handyman: 1, miner: 15, smith: 1, farmer: 1 } });
    const spring = closeWeek(char, { funds: 9999, season: 'spring' }, dice());
    // Do jednej bane sa zmestí 12 horníkov: 12 × 2 rudy × 14 čtvrtdnů; kovář spracuje 168.
    assert.deepEqual(spring.report.made, { 'Železná ruda': 336, 'Jídlo': 42, 'Plodiny': 10, 'Železo': 168 });
    assert.deepEqual(spring.report.spoiled, { 'Plodiny': 10 });
    assert.equal(closeWeek(withHold(putUp(char.stronghold, 'rootCellar')), { funds: 9999 }, dice()).hold.stores['Plodiny'], 10);
    const autumn = closeWeek(char, { funds: 9999, season: 'autumn' }, dice());
    assert.equal(autumn.report.made['Obilí'], 300);
    assert.equal(autumn.report.made['Jídlo'], undefined);
    const later = closeWeek(withHold({ ...autumn.hold, hired: { ...autumn.hold.hired, miller: 1 } }), { funds: 9999, season: 'autumn' }, dice());
    assert.equal(later.report.made['Obilí'], undefined);
    assert.equal(later.report.made['Mouka'], 168);
    assert.equal(closeWeek(withHold(later.hold), { funds: 9999, season: 'winter' }, dice()).hold.harvested, 0);
});

test('týždeň: zával v bani a nebezpečný lov', () => {
    const mine = { ...hold({}, 'mine'), hired: { handyman: 1, miner: 3, hunter: 1 } };
    const bad = closeWeek(withHold(mine), { funds: 999 }, dice(1, 1, 6, 1, 1, 1));
    assert.equal(bad.hold.hired.miner, 1);
    assert.equal(bad.hold.hired.hunter, undefined);
    assert.deepEqual(bad.report.events.map(event => event.title), ['Zával v dole', 'Lovce napadla zvěř']);
});

test('obliehanie: päť ľudí zje jedno jedlo denne', () => {
    const besieged = { ...hold({ stores: { 'Jídlo': 30 } }, 'well'), hired: { guard: 20, handyman: 1 } };
    assert.deepEqual(siegeSupplies(besieged), { people: 21, perDay: 5, food: 30, days: 6, water: true });
    assert.equal(siegeSupplies(hold()).days, null);
});

test('stáda: porážka, lůj zaokrúhlený nahor podľa nášho Zboží a mláďatá', () => {
    const farm = { ...hold({}, 'sheepfold'), herds: { sheep: 3 } };
    const { hold: next, meat, tallow } = slaughter(farm, 'sheep', 2);
    assert.deepEqual([next.herds.sheep, meat, tallow], [1, 10, 6]);
    assert.deepEqual(next.stores, { 'Maso': 10, 'Lůj': 6 });
    assert.equal(breed({ ...farm, herds: { pig: 2 } }, 'pig', dice(3, 5)).hold.herds.pig, 10);
});

test('návrat domov dá 1 Vůli, so Svatyní 2, raz za sedenie', () => {
    assert.equal(homecomingWill(withHold(hold())), 1);
    assert.equal(homecomingWill(withHold(hold({}, 'shrine'))), 2);
    assert.equal(homecomingWill(withHold(hold({}, 'shrine'), { session: { homecoming: true } })), 0);
});

test('hody doma: Strážní věž +2, Knihovna a Skriptorium ako vybavenie, na cestách nič', () => {
    const home = withHold(hold({}, 'guardTower', 'library', 'scriptorium'), { inventory: [{ ...gear('Lano (konopné)'), name: 'Herbář', properties: 'Bonus vybavení +1 na Příběhy' }] });
    const scouting = createDraft(home, { skill: 'scouting' });
    assert.equal(scouting.modifiers.find(item => item.id === 'home-tower').value, 2);
    const lore = createDraft(home, { skill: 'lore' });
    assert.deepEqual(lore.gear.map(item => [item.label, item.dice, item.on]), [['Knihovna', 2, true], ['Herbář', 1, false]]);
    assert.deepEqual(createDraft(home, { skill: 'lore', activity: 'scribe' }).gear.map(item => [item.label, item.on]), [['Skriptorium', true], ['Knihovna', false], ['Herbář', false]]);
    const away = { ...home, stronghold: { ...home.stronghold, home: false } };
    assert.equal(createDraft(away, { skill: 'scouting' }).modifiers.length, 0);
    assert.deepEqual(createDraft(away, { skill: 'lore' }).gear.map(item => [item.label, item.on]), [['Herbář', true]]);
});

test('Stavitel vo vašom znení: II +1, III k8, I bez bonusu', () => {
    const on = (rank) => createDraft(makeChar({ talents: [talent('stavitel', rank)] }), { skill: 'crafting', activity: 'stronghold' }).modifiers.filter(item => item.on).map(item => item.value || `k${item.die}`);
    assert.deepEqual([on(1), on(2), on(3)], [[], [1], ['k8']]);
});

test('cvičenie zlacní len svoju dovednosť o jednu zkušenost', () => {
    const char = makeChar({ practice: { melee: true }, experience: 9, skills: { ...makeChar().skills, melee: 2, marksmanship: 2 } });
    assert.deepEqual([skillUpgrade(char, 'melee').cost, skillUpgrade(char, 'melee').affordable], [9, true]);
    assert.equal(skillUpgrade(char, 'marksmanship').cost, 10);
});

test('výroba doma: suroviny zo skladu, dielňa po ruke a najatý remeselník bez hodu', () => {
    const recipe = goods('Dýka');
    const char = withHold({ ...hold({}, 'fireplace', 'forge'), stores: { 'Železo': 4, 'Useň': 4 }, hired: { smith: 1 } });
    const plan = planCraft({ char, recipe, catalog: catalog.allItems, hired: true });
    assert.deepEqual([plan.canCraft, plan.auto, plan.maxCraftable], [true, true, 1]);
    assert.equal(plan.craftsman.name, 'Kovář');
    assert.deepEqual([plan.workshops, plan.tools], [['kovárna'], []]);
    // Bez Kovárny kováč nepracuje; vlastné náradie sa ho nepýtame.
    const noForge = withHold({ ...hold({}), stores: { 'Železo': 4, 'Useň': 4 }, hired: { smith: 1 } });
    assert.deepEqual(planCraft({ char: noForge, recipe, catalog: catalog.allItems, hired: true }).tools, ['kovárna']);
    const made = applyCraftResult({ char, plan, recipe, successes: 1 });
    assert.equal(made.char.stronghold.stores['Železo'], 3);
    assert.equal(made.char.inventory.length, 1);
    const away = { ...char, stronghold: { ...char.stronghold, home: false } };
    assert.equal(planCraft({ char: away, recipe, catalog: catalog.allItems, hired: true }).canCraft, false);
    // Tesár robí veci len z dreva, na ktoré netreba talent.
    const carpenter = withHold({ ...hold(), stores: { 'Dřevo': 5 }, hired: { carpenter: 1 } });
    const barrel = planCraft({ char: carpenter, recipe: goods('Sud'), catalog: catalog.allItems, hired: true });
    assert.deepEqual([barrel.craftsman.id, barrel.auto, barrel.canCraft, barrel.tools.length], ['carpenter', true, true, 0]);
    assert.equal(planCraft({ char: carpenter, recipe: goods('Křída'), catalog: catalog.allItems, hired: true }).craftsman, null);
    const tailor = withHold({ ...hold({}, 'tailorShop'), stores: { 'Látka': 5 } }, { talents: [talent('krejci', 1)] });
    assert.equal(planCraft({ char: tailor, recipe: goods('Plášť'), catalog: catalog.allItems }).dice.gear, 2);
});

test('spracovanie doma: useň zo skladu ide naspäť do skladu, bez hodu', () => {
    const recipe = goods('Useň');
    const tanner = withHold({ ...hold({}, 'tannery'), stores: { 'Kožešina': 15 } }, { talents: [talent('kozeluh', 1)] });
    const plan = planCraft({ char: tanner, recipe, catalog: catalog.allItems, quantity: 15 });
    assert.deepEqual([plan.auto, plan.process.home, plan.maxCraftable, plan.timeText], [true, true, 15, '2 čtvrtdny']);
    const done = applyCraftResult({ char: tanner, plan, recipe, successes: 1 });
    assert.deepEqual([done.crafted, done.char.stronghold.stores['Useň'], done.char.stronghold.stores['Kožešina'] || 0, done.char.inventory.length], [15, 15, 0, 0]);
});

test('uloženie: tvrz prežije načítanie a stará postava ju nemá', () => {
    const saved = JSON.parse(JSON.stringify(withHold(addStores(hold({}, 'fireplace'), { 'Dřevo': 12 }), { id: 'x1' })));
    const loaded = normalizeCharacter(saved);
    assert.deepEqual(loaded.stronghold, saved.stronghold);
    assert.equal(normalizeCharacter({ id: 'x2', name: 'Bez tvrze' }).stronghold, null);
    assert.equal(tearDown(loaded.stronghold, 'fireplace').built.fireplace, undefined);
});

test('bez stráže rozhoduje, kde družina ten týždeň bola, nie kde je teraz', () => {
    // Odišli v 3. deň, vrátili sa v 24.; teraz je 29. a uzatvárajú sa štyri týždne.
    const back = arrive(depart(hold({ hired: { handyman: 1 } }), 3), 24);
    const weeks = [];
    let char = withHold(back, { day: 29 });
    while (weeksDue(char) > 0) {
        weeks.push(homeThatWeek(strongholdOf(char)));
        char = { ...char, stronghold: closeWeek(char, { funds: 999 }, dice(6)).hold };
    }
    assert.deepEqual(weeks, [false, false, false, true]);
    assert.deepEqual(char.stronghold.trips, []);
    // Kto je stále preč, má cestu otvorenú; druhý odchod bez návratu nič nemení.
    const gone = depart(depart(hold(), 5), 9);
    assert.deepEqual([gone.trips, homeThatWeek(gone), homeThatWeek({ ...gone, weekDay: 8 })], [[{ from: 5, to: null }], true, false]);
    // Stavba od základov: kým stojí len lešenie, nik v nej nebýva.
    assert.equal(homeThatWeek(createStronghold({ day: 1, days: 30 })), false);
});

test('strážny, ktorý bez výplaty prestal pracovať, tvrz neuchráni', () => {
    const lazy = { ...depart(hold({ hired: { guard: 1, handyman: 1 } }), 1) };
    const week = closeWeek(withHold(lazy), { funds: 0, pay: { guard: false } }, dice(4, 6, 2));
    assert.deepEqual(week.report.events.map(({ kind }) => kind), ['unpaid', 'unpaid', 'unguarded']);
    assert.equal(week.hold.trouble.id, 'rivals');
});

test('kto má voľno, v bani ani v lese neumrie', () => {
    const mine = { ...hold({}, 'mine'), hired: { handyman: 1, miner: 3, hunter: 1 } };
    const idle = closeWeek(withHold(mine), { funds: 999, skip: { miner: true, hunter: true } }, dice(1, 1, 1, 1, 1, 1));
    assert.deepEqual([idle.report.events, idle.report.made, idle.hold.hired], [[], {}, mine.hired]);
});

test('tvrz z iného denníka sa prispôsobí jeho dňom', () => {
    const theirs = arrive(depart(startWork(hold({ hired: { guard: 1 } }, 'well'), 'fireplace', { days: 5, day: 40 }), 30), 38);
    const ours = shiftDays({ ...theirs, weekDay: 36 }, 12 - 41);
    assert.deepEqual([ours.weekDay, ours.founded, ours.arrivedOn, ours.works[0].doneOn, ours.trips], [7, -28, 9, 16, [{ from: 1, to: 9 }]]);
    assert.equal(weeksDue(makeChar({ day: 12, stronghold: ours })), 0);
    assert.equal(strongholdOf(makeChar({ day: 16, stronghold: ours })).built.fireplace.count, 1);
});

test('počty v tvrzi sa skloňujú', () => {
    const away = { ...depart(hold({}, 'bakery'), 1), hired: { baker: 1, handyman: 1 }, stores: { 'Jídlo': 9 } };
    const text = (...values) => closeWeek(withHold(away), { funds: 700 }, dice(...values)).report.events[0].text;
    assert.match(text(1, 1, 1), /tu nechal 2 muže\./);
    assert.match(text(1, 3, 4), /tu nechal 7 mužů\./);
    assert.match(text(5, 1, 2), /snědli 3 jídla\./);
    assert.match(text(5, 3, 2), /snědli 5 jídel\./);
    const losses = (guard) => { const [{ label, text: said }] = defenderLosses(hold({ hired: { guard } })); return `${label} ${said}`; };
    assert.deepEqual([losses(1), losses(3), losses(40)], ['1 strážný je vyřazený', '3 strážní jsou vyřazení', '10 strážných je vyřazeno']);
});
