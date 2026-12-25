/* Cestovanie po čtvrtdňoch (Příručka str. 144–158) s talentami skupiny. */
import { getTalentRank } from '../utils/talents.js';
import { isEmptyItem } from '../utils/gear.js';
import { rollDie, rollD66 } from './dice.js';
import { SOURCE } from './sources.js';
import { weaponDice, weaponTraits } from './weapons.js';
import {
    CAMP_MISHAPS, FISH_MISHAPS, FORAGE_MISHAPS, HUNT_MISHAPS, LEAD_MISHAPS, MAGIC_MISHAPS, SAIL_MISHAPS, mishapFor
} from '../data/mishaps.js';

export const TERRAINS = [
    { id: 'plains', name: 'Pláně', difficult: false, forage: -1, hunt: 1 },
    { id: 'forest', name: 'Les', difficult: false, forage: 1, hunt: 1 },
    { id: 'darkForest', name: 'Temný les', difficult: true, forage: -1, hunt: 0 },
    { id: 'hills', name: 'Kopce', difficult: false, forage: 0, hunt: 0 },
    { id: 'mountains', name: 'Hory', difficult: true, forage: -2, hunt: -1 },
    { id: 'highMountains', name: 'Velehory', blocked: true, difficult: true, forage: null, hunt: null },
    { id: 'lake', name: 'Jezero a řeka', boat: true, difficult: false, forage: null, hunt: 0 },
    { id: 'marsh', name: 'Mokřiny', boat: true, difficult: false, forage: 1, hunt: -1 },
    { id: 'quagmire', name: 'Bažina', difficult: true, forage: -1, hunt: 0 },
    { id: 'ruins', name: 'Ruiny', difficult: true, forage: -2, hunt: -1 }
];
export const TERRAIN_BY_ID = Object.fromEntries(TERRAINS.map(terrain => [terrain.id, terrain]));

/* Sezóny počasia (Orsvärn) → ročné obdobie Příručky. */
export const SEASONS = {
    spring: { id: 'spring', name: 'Jaro', forage: -1, light: [true, true, false, false] },
    summer: { id: 'summer', name: 'Léto', forage: 0, light: [true, true, true, false] },
    autumn: { id: 'autumn', name: 'Podzim', forage: 1, light: [true, true, false, false] },
    winter: { id: 'winter', name: 'Zima', forage: -2, light: [false, true, false, false] }
};

export const seasonFromWeather = (seasonId) => {
    const text = String(seasonId || '').toLowerCase();
    return Object.keys(SEASONS).find(key => text.startsWith(key)) || 'spring';
};

export const isDark = (season, quarter) => !(SEASONS[season] || SEASONS.spring).light[Math.max(0, Math.min(3, Number(quarter) || 0))];

/* Hexov za čtvrtden: pešo 2/1, na koni 3/1. Cez vodu a mokřiny len na lodi. */
export const hikeDistance = (terrain, mounted) => {
    if (!terrain || terrain.blocked || terrain.boat) return 0;
    if (terrain.difficult) return 1;
    return mounted ? 3 : 2;
};

const modifier = (id, label, value, source = SOURCE.handbook, hint = '') => ({ id, label, value, die: 0, on: true, source, hint });

export const JOURNEY_ACTIVITIES = [
    { id: 'lead', name: 'Udávat směr', skill: 'survival', withHike: true, mishaps: 'lead', text: 'Hoď pro každý nový hex. Neúspěch: dojdete, ale s nehodou.' },
    { id: 'hike', name: 'Pochodovat', withHike: true, text: 'Dva čtvrtdny denně bez hodu, třetí a čtvrtý je nucený pochod.' },
    { id: 'sail', name: 'Plavit se', skill: 'survival', withHike: true, mishaps: 'sail', text: 'Kormidelník hází pro každý nový hex.' },
    { id: 'watch', name: 'Hlídkovat', skill: 'scouting', withHike: true, text: 'Hodíš, když se blíží nebezpečí.' },
    { id: 'forage', name: 'Hledat potravu', skill: 'survival', mishaps: 'forage', text: 'Plodiny, nebo voda pro celou skupinu.' },
    { id: 'hunt', name: 'Lovit', skill: 'survival', mishaps: 'hunt', text: 'Najdi stopu, pak kořist zastřel nebo chyť do pasti.' },
    { id: 'fish', name: 'Rybařit', skill: 'survival', mishaps: 'fish', text: 'U vody a s náčiním. Jeden úspěch = jedna ryba.' },
    { id: 'camp', name: 'Utábořit se', skill: 'survival', mishaps: 'camp', text: 'Jeden hod za skupinu, obvykle večer.' },
    { id: 'rest', name: 'Odpočívat', text: 'Celý čtvrtden v klidu: +1 ke každé vlastnosti.' },
    { id: 'sleep', name: 'Spát', text: 'Aspoň jeden čtvrtden denně, jinak přijde ospalost.' },
    { id: 'rough', name: 'Spát pod širákem', skill: 'survival', text: 'Bez tábora: Přežití, jinak se nevyspíš, a k tomu hod na zimu.' },
    { id: 'explore', name: 'Prozkoumávat', text: 'Dobrodružné místo. Nejde spojit s odpočinkem.' }
];
export const JOURNEY_ACTIVITY_BY_ID = Object.fromEntries(JOURNEY_ACTIVITIES.map(activity => [activity.id, activity]));

export const MISHAP_TABLES = {
    lead: { label: 'Nehody při udávání směru', dice: 'd66', table: LEAD_MISHAPS },
    forage: { label: 'Nehody při hledání potravy', dice: 'd6', table: FORAGE_MISHAPS },
    hunt: { label: 'Nehody při lovu', dice: 'd6', table: HUNT_MISHAPS },
    fish: { label: 'Nehody při rybaření', dice: 'd6', table: FISH_MISHAPS },
    camp: { label: 'Nehody při táboření', dice: 'd66', table: CAMP_MISHAPS },
    magic: { label: 'Magická nehoda', dice: 'd66', table: MAGIC_MISHAPS },
    sail: { label: 'Nehody při plavbě', dice: 'd6', table: SAIL_MISHAPS }
};

export const rollMishap = (tableId, random) => {
    const definition = MISHAP_TABLES[tableId];
    if (!definition) return null;
    const value = definition.dice === 'd66' ? rollD66(random) : rollDie(6, random);
    return { tableId, label: definition.label, value, entry: mishapFor(definition.table, value) };
};

/* Terén, ročné obdobie a tma pre hod v divočine. */
export const journeyModifiers = (activity, { terrain, season = 'spring', quarter = 0, nightVision = false } = {}) => {
    const info = TERRAIN_BY_ID[terrain];
    const list = [];
    if (activity === 'forage') {
        if (info?.forage) list.push(modifier('terrain', info.name, info.forage, SOURCE.handbook, 'terén'));
        const seasonal = SEASONS[season]?.forage;
        if (seasonal) list.push(modifier('season', SEASONS[season].name, seasonal, SOURCE.handbook, 'roční období'));
    }
    if (activity === 'hunt' && info?.hunt) list.push(modifier('terrain', info.name, info.hunt, SOURCE.handbook, 'terén'));
    if ((activity === 'lead' || activity === 'sail') && isDark(season, quarter)) {
        list.push({ ...modifier('dark', 'Tma', -2, SOURCE.handbook, 'průvodce ve tmě'), on: !nightVision });
    }
    return list;
};

/* Nucený pochod: 3. čtvrtden Výdrž, 4. čtvrtden Výdrž −2 a ospalosť. */
export const marchCheck = (char, marchedToday) => {
    const marched = Math.max(0, Number(marchedToday) || 0);
    if (marched < 2) return { required: false };
    if (getTalentRank(char, 'poutnik') >= 2) return { required: false, automatic: true, sleepy: marched >= 3 };
    return { required: true, difficulty: marched >= 3 ? -2 : 0, sleepy: marched >= 3 };
};

/* Ktoré činnosti sa hráčovi počítajú ako odpočinok (talenty skupiny, stupeň II). */
const ACTIVITY_REST_TALENTS = {
    forage: ['bylinkar', 2],
    lead: ['pruzkumnik', 2],
    sail: ['namornik', 2],
    fish: ['rybar', 2],
    hunt: ['stopar', 2],
    hike: ['poutnik', 3]
};
export const countsAsRest = (char, activity) => {
    if (activity === 'rest' || activity === 'sleep') return true;
    const rule = ACTIVITY_REST_TALENTS[activity];
    return Boolean(rule) && getTalentRank(char, rule[0]) >= rule[1];
};

/* Udávanie smeru, hliadka a pochod idú naraz, preto stačí, aby bola odpočinkom
   jedna z nich – nech ju hráč ťukne pred pochodom alebo po ňom. */
export const quarterRests = (char, activity) => {
    if (countsAsRest(char, activity)) return true;
    const together = [activity, char?.quarter?.activity].every(id => JOURNEY_ACTIVITY_BY_ID[id]?.withHike);
    return together && Boolean(char.quarter.restful);
};

/* Lov: tabuľka koristi (str. 153). */
export const PREY = [
    { roll: 1, name: 'Myš', difficulty: 1, trap: true, meat: 1, pelts: 0 },
    { roll: 2, name: 'Vrána', difficulty: 0, trap: false, meat: 1, pelts: 0 },
    { roll: 3, name: 'Králík', difficulty: 1, trap: true, meat: 2, pelts: 1 },
    { roll: 4, name: 'Liška', difficulty: -1, trap: true, meat: 3, pelts: 1 },
    { roll: 5, name: 'Divočák', difficulty: -1, trap: false, meat: 4, pelts: 2, attacks: true },
    { roll: 6, name: 'Jelen', difficulty: 0, trap: false, meat: 5, pelts: 3 }
];
export const rollPrey = (random) => PREY[rollDie(6, random) - 1];

/* Stopař III hádže na korisť dvakrát a vyberá si. */
export const findPrey = (char, random) => Array.from({ length: getTalentRank(char, 'stopar') >= 3 ? 2 : 1 }, () => rollPrey(random));
/* Stopař IV: za úspech navyše ďalšie zviera, z dvoch hodov to väčšie. */
export const canFindMore = (char) => getTalentRank(char, 'stopar') >= 4;
export const findAnother = (char, random) => findPrey(char, random).reduce((best, animal) => (animal.meat > best.meat ? animal : best));

/* Jediný hod na celú korisť: prvý ⚔ zloží vybrané zviera, každý ďalší jedno
   z ostatných, od najväčšieho. Do pasce sa chytí len to, čo sa do nej chytiť dá. */
export const huntBag = (successes, prey, others = [], { trap = false } = {}) => {
    const targets = [prey, ...others.filter(animal => !trap || animal.trap).sort((a, b) => b.meat - a.meat)];
    const bag = targets.slice(0, Math.max(0, Math.floor(Number(successes) || 0)));
    return {
        bag,
        meat: bag.reduce((sum, animal) => sum + animal.meat, 0),
        pelts: bag.reduce((sum, animal) => sum + animal.pelts, 0),
        attacked: bag.length === 0 && [prey, ...others].some(animal => animal.attacks)
    };
};

/* Čím sa dá strieľať: zbrane v ruke, potom tie z batohu. */
export const huntingWeapons = (char) => {
    const ranged = (item) => !isEmptyItem(item) && weaponTraits(item).ranged;
    return [
        ...(char?.weapons || []).flatMap((weapon, weaponIndex) => (ranged(weapon) ? [{ id: `hand-${weaponIndex}`, label: weapon.name, weaponIndex }] : [])),
        ...(char?.inventory || []).flatMap((weapon, index) => (weapon?.kind === 'weapon' && ranged(weapon)
            ? [{ id: `bag-${index}`, label: weapon.name, weapon, gearTarget: { slot: 'inventory', index, itemId: weapon.id, base: weaponDice(weapon) } }]
            : []))
    ];
};

/* Zisk z hľadania potravy a rybolovu: Bylinkář III a Rybář III dvojnásobok. */
export const forageYield = (char, successes) => Math.max(0, successes) * (getTalentRank(char, 'bylinkar') >= 3 ? 2 : 1);
export const fishYield = (char, successes) => Math.max(0, successes) * (getTalentRank(char, 'rybar') >= 3 ? 2 : 1);
