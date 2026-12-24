/* Tvrz: čo už stojí, čo sa stavia, ľudia, týždeň, obrana a bitka (Příručka,
   kapitola 8). Čisté funkcie; hod kockou sa dá v testoch predpísať. */
import {
    BATCH, BUILDINGS, BUILDING_BY_ID, CONVERSIONS, FLAWS, FOOD, GATHERING, HERDS, HERD_SIZE, HIRELINGS, HIRELING_BY_ID,
    NEGLECT, PERISHABLE, SITE_BY_ID, UNGUARDED, UNPAID, BATTLE_EVENTS
} from '../data/stronghold.js';
import { counted, plural } from '../utils/format.js';
import { gainWillpower } from '../utils/resources.js';
import { getTalentRank } from '../utils/talents.js';
import { rollCritical } from './criticals.js';
import { rollDie, successesOnDie } from './dice.js';
import { SOURCE } from './sources.js';

export const WEEK = 7;
/* Najatý človek pracuje dva čtvrtdny denne. */
export const SHIFTS = 2 * WEEK;
const PEOPLE_PER_FOOD = 5;

/* `days` = koľko ešte potrvá stavba od základov; dovtedy je to len stavenisko.
   `trips` = cesty z domu od poslednej uzávierky, `to: null` je tá, čo ešte trvá. */
export const createStronghold = ({ name = '', site = 'ruin', flaw = 0, day = 1, days = 0 } = {}) => ({
    name, site, flaw,
    founded: day,
    readyOn: days > 0 ? day + days : null,
    home: days === 0,
    arrivedOn: days === 0 ? day : null,
    trips: days === 0 ? [] : [{ from: day, to: null }],
    built: {},
    works: [],
    failed: {},
    hired: {},
    stores: {},
    herds: {},
    treasury: 0,
    weekDay: day + days,
    rumor: { dice: 0, reputation: 0 },
    trouble: null,
    leak: flaw === 1,
    harvested: 0,
    custom: [],
    battle: null,
    notes: ''
});

const number = (value) => Math.max(0, Math.floor(Number(value) || 0));
const dayOf = (char) => number(char?.day) || 1;

const addTo = (map, id, amount) => {
    const next = { ...map, [id]: number(map?.[id]) + amount };
    if (next[id] <= 0) delete next[id];
    return next;
};
export const addStores = (hold, changes) => ({
    ...hold,
    stores: Object.entries(changes).reduce((stores, [id, amount]) => addTo(stores, id, amount), hold.stores)
});

/* --- Doma a na cestách ---------------------------------------------------- */

export const arrive = (hold, day) => ({ ...hold, home: true, arrivedOn: day, trips: hold.trips.map(trip => (trip.to === null ? { ...trip, to: day } : trip)) });
export const depart = (hold, day) => ({ ...hold, home: false, arrivedOn: null, trips: hold.home ? [...hold.trips, { from: day, to: null }] : hold.trips });
/* Bola družina väčšinu týždňa, ktorý sa uzatvára, doma? */
export const homeThatWeek = (hold) => {
    const end = hold.weekDay + WEEK;
    return hold.trips.reduce((away, { from, to }) => away + Math.max(0, Math.min(end, to ?? end) - Math.max(hold.weekDay, from)), 0) < WEEK / 2;
};
/* Iný denník má iný kalendár: všetky dni tvrze sa posunú o rozdiel. */
export const shiftDays = (hold, by) => {
    const moved = (day) => (Number.isFinite(day) ? day + by : day);
    return {
        ...hold,
        founded: moved(hold.founded), readyOn: moved(hold.readyOn), arrivedOn: moved(hold.arrivedOn), weekDay: moved(hold.weekDay),
        trips: hold.trips.map(({ from, to }) => ({ from: moved(from), to: moved(to) })),
        works: hold.works.map(work => ({ ...work, startedOn: moved(work.startedOn), doneOn: moved(work.doneOn) })),
        built: Object.fromEntries(Object.entries(hold.built).map(([id, item]) => [id, { ...item, on: moved(item.on) }]))
    };
};

/* --- Stavby --------------------------------------------------------------- */

export const countOf = (hold, id) => number(hold?.built?.[id]?.count);
export const stands = (hold, id) => countOf(hold, id) > 0;
export const hiredOf = (hold, id) => number(hold?.hired?.[id]);
export const peopleOf = (hold) => HIRELINGS.reduce((sum, { id }) => sum + hiredOf(hold, id), 0);

/* `on` = deň, keď stavba vyrástla; obraz tvrze ju ten deň ukáže stavať sa. */
export const putUp = (hold, id, on = null) => ({
    ...hold, built: { ...hold.built, [id]: { ...hold.built[id], count: countOf(hold, id) + 1, damage: 0, on } }
});
/* `salvage` = materiál ostal na mieste (hradby a mríž po bitke, str. 176). */
export const tearDown = (hold, id, { salvage = false } = {}) => {
    const left = countOf(hold, id) - 1;
    const { [id]: gone, ...rest } = hold.built;
    const next = { ...hold, built: left > 0 ? { ...rest, [id]: { ...gone, count: left, damage: 0 } } : rest };
    return salvage ? addStores(next, BUILDING_BY_ID[id].needs[0].of) : next;
};

/* Práca, ktorej deň nadišiel, je hotová – netreba na to myslieť. */
const settle = (hold, day) => {
    const done = hold.works.filter(work => work.doneOn <= day);
    if (done.length === 0) return hold;
    return done.reduce((next, work) => putUp(next, work.building, work.doneOn), { ...hold, works: hold.works.filter(work => work.doneOn > day) });
};

const known = new WeakMap();
export const strongholdOf = (char) => {
    const raw = char?.stronghold;
    if (!raw) return null;
    const day = dayOf(char);
    const last = known.get(raw);
    if (last?.day === day) return last.hold;
    const hold = settle({ ...createStronghold(), ...raw }, day);
    known.set(raw, { day, hold });
    return hold;
};
/* Tvrz, v ktorej postava práve je: stojí a nik ju neobsadil. */
export const isReady = (char, hold = strongholdOf(char)) => Boolean(hold) && !(hold.readyOn > dayOf(char));
export const homeOf = (char) => {
    const hold = strongholdOf(char);
    return hold?.home && !hold.trouble && isReady(char, hold) ? hold : null;
};

export const finishedBetween = (before, after) => {
    const day = dayOf(after);
    return (before?.stronghold?.works || []).filter(work => work.doneOn > dayOf(before) && work.doneOn <= day).map(work => work.building);
};

/* Názov stavby vrátane tých, ktoré si skupina vymyslela. */
export const buildingName = (hold, id) => BUILDING_BY_ID[id]?.name || hold?.custom?.find(item => item.id === id)?.name || id;

/* --- Reputácia ------------------------------------------------------------ */

export const reputationParts = (hold) => (hold ? [
    ...BUILDINGS.filter(({ id, reputation }) => reputation && stands(hold, id)).map(({ id, name, reputation }) => ({ id, label: name, value: reputation * countOf(hold, id) })),
    ...hold.custom.filter(item => item.reputation).map(({ id, name, reputation }) => ({ id, label: name, value: reputation }))
] : []);
const sum = (parts) => parts.reduce((total, part) => total + part.value, 0);
export const reputationFrom = (char) => sum(reputationParts(strongholdOf(char)));
export const reputationOf = (char) => number(char?.reputation) + reputationFrom(char);

/* Čo povedať Vypravěčovi, keď hádže na týždennú udalosť. */
export const eventNews = (char) => {
    const { dice, reputation } = { dice: 0, reputation: 0, ...strongholdOf(char)?.rumor };
    return { reputation: Math.max(0, reputationOf(char) + reputation), dice, shift: reputation };
};

/* --- Obrana a útok (str. 175 – 177) --------------------------------------- */

const RAMPARTS = [2, 1, 0];
/* `sally` = výpad z obliehanej tvrze: hradby nepomáhajú a na bod treba 20 strážných. */
export const defenseRating = (hold, { heroes = Boolean(hold?.home), hungry = false, sally = false } = {}) => {
    const guards = hiredOf(hold, 'guard');
    const walls = sally ? [] : [
        stands(hold, 'ramparts') && { id: 'ramparts', label: hold.built.ramparts.damage ? 'Poškozené hradby' : 'Hradby', value: RAMPARTS[number(hold.built.ramparts.damage)] ?? 0 },
        ...['portcullis', 'guardTower', 'moat'].map(id => stands(hold, id) && { id, label: BUILDING_BY_ID[id].name, value: 1 }),
        ...hold.custom.map(({ id, name, defense }) => defense && { id, label: name, value: defense })
    ].filter(Boolean);
    const parts = [
        heroes && { id: 'heroes', label: 'Vaše družina', value: 1 },
        guards > 0 && { id: 'guard', label: counted(guards, HIRELING_BY_ID.guard.forms), value: Math.min(5, Math.ceil(guards / (sally ? 20 : 10))) },
        guards > 0 && hungry && { id: 'hungry', label: 'Strážní mají hlad', value: -1 },
        ...walls
    ].filter(Boolean);
    const manned = heroes || guards > 0;
    return { manned, total: manned ? Math.max(0, sum(parts)) : 0, parts };
};

export const ATTACK_EXTRAS = [
    { id: 'commander', label: 'Vede je velitel' },
    { id: 'ladders', label: 'Mají žebříky nebo háky', siege: true },
    { id: 'ram', label: 'Mají beranidlo', siege: true },
    { id: 'flying', label: 'Někteří létají' }
];
export const attackRating = (force = {}, { sally = false } = {}) => {
    const soldiers = number(force.soldiers);
    const parts = [
        soldiers > 0 && { id: 'soldiers', label: counted(soldiers, ['útočník', 'útočníci', 'útočníků']), value: Math.min(5, Math.ceil(soldiers / 20)) },
        ...ATTACK_EXTRAS.filter(extra => force[extra.id] && !(sally && extra.siege)).map(({ id, label }) => ({ id, label, value: 1 })),
        number(force.monsters) > 0 && { id: 'monsters', label: counted(number(force.monsters), ['nestvůra', 'nestvůry', 'nestvůr']), value: number(force.monsters) }
    ].filter(Boolean);
    return { total: sum(parts), parts };
};

const baseDice = (count, random) => {
    const dice = Array.from({ length: Math.max(0, count) }, () => rollDie(6, random));
    return { dice, hits: dice.reduce((total, value) => total + successesOnDie('base', value), 0) };
};
/* Kolo bitky: každá ⚔ uberie druhej strane jeden bod. */
export const battleRound = ({ defense, attack }, random) => {
    const ours = baseDice(defense, random);
    const theirs = baseDice(attack, random);
    return { ours, theirs, defense: Math.max(0, defense - theirs.hits), attack: Math.max(0, attack - ours.hits) };
};

/* Z čoho si strana, ktorá stráca bod, môže vybrať (str. 176). */
export const defenderLosses = (hold) => {
    const guards = hiredOf(hold, 'guard');
    const fallen = Math.min(10, guards);
    const damage = number(hold.built.ramparts?.damage);
    return [
        guards > 0 && { id: 'guard', label: counted(fallen, HIRELING_BY_ID.guard.forms), text: plural(fallen, ['je vyřazený', 'jsou vyřazení', 'je vyřazeno']) },
        stands(hold, 'ramparts') && (damage === 0 ? { id: 'ramparts', label: 'Hradby', text: 'poškozené, dají už jen +1' } : { id: 'ramparts', label: 'Hradby', text: 'prolomené, kámen zůstane' }),
        stands(hold, 'portcullis') && { id: 'portcullis', label: 'Padací mříž', text: 'zničená, železo zůstane' }
    ].filter(Boolean);
};
export const loseDefender = (hold, id) => {
    if (id === 'guard') return { ...hold, hired: addTo(hold.hired, 'guard', -Math.min(10, hiredOf(hold, 'guard'))) };
    if (id === 'ramparts' && number(hold.built.ramparts?.damage) === 0) return { ...hold, built: { ...hold.built, ramparts: { ...hold.built.ramparts, damage: 1 } } };
    return tearDown(hold, id, { salvage: true });
};
export const attackerLosses = (force) => [
    number(force.soldiers) > 0 && { id: 'soldiers', label: counted(Math.min(20, number(force.soldiers)), ['voják', 'vojáci', 'vojáků']), text: 'z boje ven' },
    force.commander && { id: 'commander', label: 'Velitel', text: 'je vyřazen' },
    force.ram && { id: 'ram', label: 'Beranidlo', text: 'je rozbité' },
    number(force.monsters) > 0 && { id: 'monsters', label: 'Nestvůra', text: 'je poražena' }
].filter(Boolean);
export const loseAttacker = (force, id) => {
    if (id === 'soldiers') return { ...force, soldiers: Math.max(0, number(force.soldiers) - 20) };
    if (id === 'monsters') return { ...force, monsters: Math.max(0, number(force.monsters) - 1) };
    return { ...force, [id]: false };
};

const AMOUNT = { fall: (random) => rollDie(6, random) + 2, surrounded: (random) => Math.ceil(rollDie(6, random) / 2) + 1 };
export const rollBattleEvent = (random) => {
    const value = rollDie(6, random);
    const entry = BATTLE_EVENTS[value - 1];
    const amount = AMOUNT[entry.id]?.(random) || 0;
    const count = entry.id === 'surrounded' ? counted(amount, ['nepřítel', 'nepřátelé', 'nepřátel']) : amount;
    return { ...entry, value, amount, text: entry.text.replace('{n}', count) };
};

/* Obliehanie: najatí jedia zo skladu, päť ľudí jedno jídlo denne. */
export const siegeSupplies = (hold) => {
    const people = peopleOf(hold);
    const perDay = Math.ceil(people / PEOPLE_PER_FOOD);
    const food = number(hold?.stores?.[FOOD]);
    return { people, perDay, food, days: perDay ? Math.floor(food / perDay) : null, water: stands(hold, 'well') };
};

/* --- Stavanie ------------------------------------------------------------- */

/* Dvojnásobný čas +1, štvornásobný +2 (str. 53). */
export const PACE = { 1: 0, 2: 1, 4: 2 };
const woodOnly = (of) => Object.keys(of).length > 0 && Object.keys(of).every(material => material === 'Dřevo');

/* Kto môže stavať bez hodu: mistr čokoľvek, tesař len to, čo je z dreva. */
export const buildersFor = (hold, option) => [
    hiredOf(hold, 'masterBuilder') > 0 && 'masterBuilder',
    hiredOf(hold, 'carpenter') > 0 && woodOnly(option.of) && 'carpenter'
].filter(Boolean);

/* Všetko, čo treba na jednu stavbu. `prices` = cena suroviny v meďákoch. */
export const buildPlan = (char, hold, target, { option = 0, pace = 1, by = 'me', prices = {} } = {}) => {
    const options = target.needs || [{ of: {} }];
    const chosen = options[Math.min(option, options.length - 1)];
    const auto = by !== 'me';
    const crafting = number(char?.skills?.crafting);
    const requirements = [
        ...(target.after || []).map(id => ({ kind: 'building', id, label: BUILDING_BY_ID[id].name, ok: stands(hold, id) })),
        ...(target.builder ? [{ kind: 'talent', label: 'Stavitel', ok: auto || getTalentRank(char, 'stavitel') > 0 }] : [])
    ];
    const materials = Object.entries(chosen.of).map(([material, need]) => {
        const have = number(hold?.stores?.[material]);
        const missing = Math.max(0, need - have);
        return { material, need, have, missing, cost: missing * (prices[material] || 0) };
    });
    const failed = !auto && hold?.failed?.[target.id] !== undefined && crafting <= hold.failed[target.id];
    const speed = auto ? 1 : pace;
    return {
        option: chosen,
        requirements,
        materials,
        cost: materials.reduce((total, item) => total + item.cost, 0),
        enough: materials.every(item => item.missing === 0),
        allowed: requirements.every(item => item.ok),
        tools: by === 'masterBuilder' ? [] : chosen.tools || [],
        days: (target.days || 0) * speed,
        bonus: PACE[speed] || 0,
        auto,
        failed
    };
};

const spend = (hold, of) => addStores(hold, Object.fromEntries(Object.entries(of).map(([material, amount]) => [material, -Math.min(amount, number(hold.stores[material]))])));

export const startWork = (hold, building, { of = {}, days = 0, day = 1, id = `${building}-${day}-${hold.works.length}` } = {}) => {
    const { [building]: _past, ...failed } = hold.failed;
    return { ...spend(hold, of), failed, works: [...hold.works, { id, building, startedOn: day, doneOn: day + days }] };
};
export const rememberFailure = (hold, building, crafting) => ({ ...hold, failed: { ...hold.failed, [building]: number(crafting) } });

/* --- Čo tvrz dáva pri hodoch a doma --------------------------------------- */

export const homeModifiers = (char, skill) => (
    skill === 'scouting' && stands(homeOf(char), 'guardTower')
        ? [{ id: 'home-tower', label: 'Strážní věž', hint: 'v tvrzi', source: SOURCE.handbook, value: 2, die: 0, on: true }]
        : []
);
export const homeTools = (char, { skill, activity }) => {
    if (skill !== 'lore') return [];
    const hold = homeOf(char);
    return [
        activity === 'scribe' && stands(hold, 'scriptorium') && { id: 'home-scriptorium', label: 'Skriptorium', dice: 2, hint: 'v tvrzi' },
        stands(hold, 'library') && { id: 'home-library', label: 'Knihovna', dice: 2, hint: 'v tvrzi' }
    ].filter(Boolean);
};

/* Dielne, ktoré má postava doma po ruke, slovami receptov. */
export const homeWorkshops = (char) => {
    const hold = homeOf(char);
    return hold ? [...BUILDINGS.filter(({ id }) => stands(hold, id)).map(({ name }) => name), ...(stands(hold, 'fireplace') ? ['Oheň'] : [])] : [];
};
/* Najatý remeselník vyrobí predmet svojho remesla bez hodu. Tesár robí veci
   z dreva, na ktoré netreba talent. */
const CRAFTSMEN = { 'Kovář': 'smith', 'Koželuh': 'tanner', 'Krejčí': 'tailor', 'Lukař': 'bowyer' };
export const craftsmanFor = (char, talents, materials = []) => {
    const hold = homeOf(char);
    if (!hold) return null;
    const talent = talents.find(({ name, minRank = 1 }) => minRank <= 1 && CRAFTSMEN[name] && hiredOf(hold, CRAFTSMEN[name]) > 0);
    if (talent) return HIRELING_BY_ID[CRAFTSMEN[talent.name]];
    const wooden = talents.length === 0 && materials.length > 0 && materials.every(material => material === 'Dřevo');
    return wooden && hiredOf(hold, 'carpenter') > 0 ? HIRELING_BY_ID.carpenter : null;
};

/* Cvičenie: jedna zkušenost len na túto dovednost, raz medzi dvoma zvýšeniami. */
export const practiceFor = (char, building) => {
    const skill = BUILDING_BY_ID[building]?.practice;
    return skill && stands(homeOf(char), building) ? { skill, done: Boolean(char?.practice?.[skill]), full: number(char?.skills?.[skill]) >= 5 } : null;
};

/* Návrat domov: 1 Vůle raz za sedenie, so Svatyní o 1 víc (str. 159 a 171). */
export const homecomingWill = (char) => (char?.session?.homecoming ? 0 : 1 + (stands(strongholdOf(char), 'shrine') ? 1 : 0));
/* Vůle príde, až keď doma prejde deň. */
export const settleAtHome = (char) => {
    const hold = homeOf(char);
    if (!hold || hold.arrivedOn === null || dayOf(char) <= hold.arrivedOn) return { char, will: 0 };
    const { value, gained } = gainWillpower(char.willpower, homecomingWill(char));
    return {
        will: gained,
        // `settledOn` = za ktorý návrat už Vůli má; v družine sa o tvrz delia viacerí.
        char: { ...char, willpower: value, settledOn: hold.arrivedOn, stronghold: { ...hold, arrivedOn: null }, session: { ...char.session, homecoming: true } }
    };
};

/* Čo v tvrzi priniesol čas: dostavané stavby a prvý deň doma. */
export const passTime = (before, after) => {
    const hold = strongholdOf(after);
    if (!hold) return { char: after, notes: [] };
    const notes = finishedBetween(before, after).map(id => `${buildingName(hold, id)}: hotovo`);
    if (hold.readyOn > dayOf(before) && hold.readyOn <= dayOf(after)) notes.push(`${hold.name} stojí, můžete se stěhovat`);
    const { char, will } = settleAtHome(after);
    if (will) notes.push(`den doma: Vůle +${will}`);
    return { char, notes };
};

/* --- Ľudia a mzdy --------------------------------------------------------- */

export const weeklyWages = (hold) => HIRELINGS.reduce((total, { id, wage }) => total + hiredOf(hold, id) * wage * WEEK, 0);
export const weeksDue = (char) => {
    const hold = strongholdOf(char);
    return hold ? Math.max(0, Math.floor((dayOf(char) - hold.weekDay) / WEEK)) : 0;
};

/* Komu sa zaplatí, keď peniaze nestačia: v poradí, ako sú ľudia dôležití. */
export const payroll = (hold, funds, keep = {}) => {
    let left = Math.max(0, funds);
    return HIRELINGS.filter(({ id, wage }) => wage > 0 && hiredOf(hold, id) > 0).map(({ id, wage }) => {
        const count = hiredOf(hold, id);
        const each = wage * WEEK;
        const paid = keep[id] === false ? 0 : Math.min(count, Math.floor(left / each));
        left -= paid * each;
        return { id, count, each, paid, unpaid: count - paid, cost: paid * each };
    });
};

/* --- Týždeň --------------------------------------------------------------- */

const roll2k6 = (random) => rollDie(6, random) + rollDie(6, random);
const eatStores = (hold, amount) => {
    const eaten = Math.min(amount, number(hold.stores[FOOD]));
    return { hold: addStores(hold, { [FOOD]: -eaten }), eaten };
};
const pickOne = (list, random) => list[Math.min(list.length - 1, rollDie(list.length, random) - 1)];
const allBuilt = (hold) => Object.keys(hold.built).flatMap(id => Array(countOf(hold, id)).fill(id));

const payPeople = (hold, plan, random, events) => {
    let next = hold;
    const idle = {};
    const spread = new Set(); // rovnaká pomluva sa za týždeň počíta raz, aj keď ju šíri celá stráž
    for (const { id, unpaid } of plan) {
        const { name, forms } = HIRELING_BY_ID[id];
        const rolls = {};
        for (let index = 0; index < unpaid; index += 1) {
            const value = rollDie(6, random);
            rolls[value] = (rolls[value] || 0) + 1;
            const result = UNPAID[value - 1];
            if (result.rumor && !spread.has(value)) next = { ...next, rumor: { dice: next.rumor.dice + (result.rumor.dice || 0), reputation: next.rumor.reputation + (result.rumor.reputation || 0) } };
            if (result.rumor) spread.add(value);
            if (result.leaves) next = { ...next, hired: addTo(next.hired, id, -1) };
            if (result.idle) idle[id] = (idle[id] || 0) + 1;
            if (result.mutiny) {
                events.push({ kind: 'unpaid', tone: 'bad', dice: [value], title: `${name} bez výplaty`, text: result.text });
                return { hold: { ...next, hired: {} }, idle: {}, mutiny: true };
            }
        }
        Object.entries(rolls).forEach(([value, count]) => {
            const result = UNPAID[value - 1];
            events.push({ kind: 'unpaid', tone: result.leaves || result.idle ? 'bad' : 'plain', dice: [Number(value)], title: count > 1 ? `Bez výplaty: ${counted(count, forms)}` : `${name} bez výplaty`, text: count > 1 ? result.many : result.text });
        });
    }
    return { hold: next, idle, mutiny: false };
};

const leaveUnguarded = (hold, random, events) => {
    const value = rollDie(6, random);
    const result = UNGUARDED[value - 1];
    const amount = result.count || result.food ? roll2k6(random) : 0;
    let next = hold;
    let shown = amount;
    if (result.food) {
        const eaten = eatStores(next, amount);
        next = eaten.hold;
        shown = eaten.eaten;
    }
    if (result.stealsFood) {
        next = eatStores(next, Infinity).hold;
        if (!stands(next, 'vault')) next = { ...next, treasury: 0 };
    }
    if (result.flee) next = { ...next, hired: {} };
    const text = result.forms ? result.text.replace('{n}', counted(shown, result.forms)) : result.text;
    if (result.id) next = { ...next, trouble: { id: result.id, title: result.title, text } };
    events.push({ kind: 'unguarded', tone: result.roll === 6 ? 'good' : 'bad', dice: [value], title: result.title, text: result.food && shown === 0 ? 'Nechali po sobě nepořádek. Jídlo tu žádné nebylo.' : text });
    return { hold: next, fled: Boolean(result.flee) };
};

const neglect = (hold, random, events) => {
    const value = rollDie(6, random);
    const result = NEGLECT[value - 1];
    let next = hold;
    let { text } = result;
    if (result.id === 'fire' || result.id === 'collapse') {
        const count = Math.min(allBuilt(next).length, result.id === 'fire' ? rollDie(6, random) : 1);
        const lost = [];
        for (let index = 0; index < count; index += 1) {
            const id = pickOne(allBuilt(next), random);
            lost.push(buildingName(next, id));
            next = tearDown(next, id);
        }
        const dead = {};
        if (result.id === 'fire') {
            HIRELINGS.forEach(({ id }) => {
                for (let index = hiredOf(next, id); index > 0; index -= 1) if (rollDie(6, random) === 1) dead[id] = (dead[id] || 0) + 1;
            });
            Object.entries(dead).forEach(([id, amount]) => { next = { ...next, hired: addTo(next.hired, id, -amount) }; });
        }
        const victims = Object.entries(dead).map(([id, amount]) => counted(amount, HIRELING_BY_ID[id].forms));
        text = [lost.length ? `Zničeno: ${lost.join(', ')}.` : 'Naštěstí nebylo co zničit.', victims.length ? `Mrtví v plamenech: ${victims.join(', ')}.` : ''].filter(Boolean).join(' ');
    }
    if (result.id === 'accident') {
        const people = HIRELINGS.flatMap(({ id, name }) => Array(hiredOf(next, id)).fill(name));
        if (people.length === 0) text = 'Naštěstí nikdo z najatých, protože žádné nemáte.';
        else {
            const injury = rollCritical('blunt', random);
            text = `${pickOne(people, random)}: ${injury?.injury || 'otřes'}.`;
        }
    }
    if (result.id === 'rats') {
        const eaten = eatStores(next, roll2k6(random));
        next = eaten.hold;
        text = eaten.eaten > 0 ? text.replace('{n}', counted(eaten.eaten, result.forms)) : 'Naštěstí bez jídla dlouho nezůstanou.';
    }
    if (result.id === 'leak') next = { ...next, leak: true };
    events.push({ kind: 'neglect', tone: result.roll === 6 ? 'good' : 'bad', dice: [value], title: result.title, text });
    return next;
};

const SEASONS_OF_GARDEN = ['spring', 'summer'];

/* Čo za týždeň vznikne; `working` = koľko ktorých ľudí naozaj robilo. */
const produce = (hold, { working, season, skip = {} }, random, events) => {
    let next = hold;
    const made = {};
    const used = {};
    const gain = (material, amount) => {
        if (amount <= 0) return;
        made[material] = (made[material] || 0) + amount;
        next = addStores(next, { [material]: amount });
    };

    GATHERING.forEach(({ id, gives }) => {
        const { building, crew } = HIRELING_BY_ID[id];
        const workers = Math.min(working[id] || 0, building ? countOf(next, building) * crew : Infinity);
        if (workers < 1 || skip[id]) return;
        Object.entries(gives).forEach(([material, amount]) => gain(material, amount * workers * SHIFTS));
    });

    let farm = (working.farmer || 0) * SHIFTS;
    const fields = countOf(next, 'field') - next.harvested;
    if (season === 'autumn' && fields > 0 && !skip.harvest) {
        const reaped = Math.min(fields, Math.floor(farm / SHIFTS));
        if (reaped > 0) {
            gain('Obilí', reaped * 300);
            next = { ...next, harvested: next.harvested + reaped };
            farm -= reaped * SHIFTS;
        }
    }
    if (season !== 'autumn' && next.harvested) next = { ...next, harvested: 0 };
    const cows = Math.min(number(next.herds.cow), countOf(next, 'pasture') * HERD_SIZE);
    const herdsmen = Math.min(Math.ceil(cows / HERD_SIZE), Math.floor(farm / WEEK));
    if (herdsmen > 0 && !skip.milk) {
        gain(FOOD, Math.min(cows, herdsmen * HERD_SIZE) * WEEK);
        farm -= herdsmen * WEEK;
    }
    if (SEASONS_OF_GARDEN.includes(season) && !skip.garden) gain('Plodiny', Math.min(countOf(next, 'garden'), farm) * 10);

    CONVERSIONS.forEach(({ id, from, to }) => {
        if (skip[id]) return;
        let limit = Math.min(working[id] || 0, countOf(next, HIRELING_BY_ID[id].building)) * SHIFTS * BATCH;
        from.forEach(material => {
            const amount = Math.min(limit, number(next.stores[material]));
            if (amount < 1) return;
            limit -= amount;
            used[material] = (used[material] || 0) + amount;
            next = addStores(next, { [material]: -amount });
            gain(to, amount);
        });
    });

    // Riziko práce: zával v dole a zver v lese. Kto má voľno, neriskuje.
    let miners = skip.miner ? 0 : working.miner || 0;
    for (let mine = countOf(next, 'mine'); mine > 0 && miners > 0; mine -= 1) {
        const crew = Math.min(HIRELING_BY_ID.miner.crew, miners);
        miners -= crew;
        if (rollDie(6, random) !== 1) continue;
        const dead = Array.from({ length: crew }, () => rollDie(6, random)).filter(value => value === 1).length;
        next = { ...next, hired: addTo(next.hired, 'miner', -dead) };
        const text = dead === 0 ? 'Všichni stihli utéct.' : `Pod kamením ${dead === 1 ? 'zůstal' : dead < 5 ? 'zůstali' : 'zůstalo'} ${counted(dead, HIRELING_BY_ID.miner.forms)}.`;
        events.push({ kind: 'danger', tone: 'bad', dice: [1], title: 'Zával v dole', text });
    }
    for (let hunter = skip.hunter ? 0 : working.hunter || 0; hunter > 0; hunter -= 1) {
        if (rollDie(6, random) !== 1) continue;
        const killed = rollDie(6, random) === 1;
        if (killed) next = { ...next, hired: addTo(next.hired, 'hunter', -1) };
        events.push({ kind: 'danger', tone: 'bad', dice: [1], title: 'Lovce napadla zvěř', text: killed ? 'Nevrátil se.' : 'Vyvázl se škrábanci.' });
    }
    return { hold: next, made, used };
};

/* Uzavrie týždeň: mzdy, stráž, údržba, úroda a nebezpečenstvá.
   options: { funds, pay, present (družina bola ten týždeň doma), upkeep ('done' = postaral
   sa niekto z vás), season, skip }. Vráti novú tvrz a správu, čo sa stalo. */
export const closeWeek = (char, options = {}, random) => {
    const start = strongholdOf(char);
    const { funds = start.treasury, pay = {}, present = homeThatWeek(start), upkeep = 'none', season = 'spring', skip = {} } = options;
    const events = [];
    const plan = payroll(start, funds, pay);
    const wages = plan.reduce((total, item) => total + item.cost, 0);
    let hold = { ...start, treasury: Math.max(0, start.treasury - wages) };

    const paid = payPeople(hold, plan, random, events);
    hold = paid.hold;
    let fled = paid.mutiny;
    // Strážny, ktorý bez peňazí nehne prstom, nestráži.
    if (!present && hiredOf(hold, 'guard') - (paid.idle.guard || 0) < 1 && !start.trouble) {
        const night = leaveUnguarded(hold, random, events);
        hold = night.hold;
        fled = fled || night.fled;
    }
    const working = Object.fromEntries(HIRELINGS.map(({ id }) => [id, Math.max(0, hiredOf(hold, id) - (paid.idle[id] || 0))]));
    const lost = ['occupied', 'rivals', 'harpies'].includes(hold.trouble?.id);
    let made = {};
    let used = {};
    if (!lost) {
        if (upkeep !== 'done' && working.handyman < 1) hold = neglect(hold, random, events);
        if (!fled) {
            const survivors = Object.fromEntries(Object.entries(working).map(([id, count]) => [id, Math.min(count, hiredOf(hold, id))]));
            const result = produce(hold, { working: survivors, season, skip }, random, events);
            hold = result.hold;
            made = result.made;
            used = result.used;
        }
    }
    const spoiled = {};
    if (!stands(hold, 'rootCellar')) {
        PERISHABLE.forEach(material => {
            const amount = number(hold.stores[material]);
            if (amount > 0) spoiled[material] = amount;
        });
        hold = addStores(hold, Object.fromEntries(Object.entries(spoiled).map(([id, amount]) => [id, -amount])));
    }
    const weekDay = Math.max(hold.weekDay, Math.min(dayOf(char), hold.weekDay + WEEK));
    hold = { ...hold, weekDay, trips: hold.trips.filter(({ to }) => to === null || to > weekDay) };
    return {
        hold,
        report: { wages, fromTreasury: Math.min(start.treasury, wages), fromPurse: Math.max(0, wages - start.treasury), events, made, used, spoiled }
    };
};

/* --- Stáda ---------------------------------------------------------------- */

export const herdRoom = (hold, id) => countOf(hold, HERDS[id].building) * HERD_SIZE;
export const setHerd = (hold, id, count) => ({ ...hold, herds: addTo({ ...hold.herds, [id]: 0 }, id, number(count)) });
export const slaughter = (hold, id, count = 1) => {
    const killed = Math.min(count, number(hold.herds[id]));
    const meat = killed * HERDS[id].meat;
    const tallow = killed * Math.ceil(HERDS[id].meat / 2);
    return { hold: addStores({ ...hold, herds: addTo(hold.herds, id, -killed) }, { 'Maso': meat, 'Lůj': tallow }), killed, meat, tallow };
};
export const breed = (hold, id, random) => {
    const born = HERDS[id].young === '2k6' ? roll2k6(random) : rollDie(6, random);
    return { hold: { ...hold, herds: addTo(hold.herds, id, born) }, born };
};
export const shear = (hold) => {
    const wool = number(hold.herds.sheep) * HERDS.sheep.wool;
    return { hold: addStores(hold, { 'Vlna': wool }), wool };
};

export const rollFlaw = (random) => FLAWS[rollDie(6, random) - 1];
export const flawOf = (hold) => FLAWS.find(flaw => flaw.roll === hold?.flaw) || null;
export const siteOf = (hold) => SITE_BY_ID[hold?.site] || SITE_BY_ID.ruin;
