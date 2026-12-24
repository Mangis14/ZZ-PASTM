/* Bonusy nástrojov z batohu: „Bonus vybavení +1 při lezení.“ → kocky vybavenia
   k správnej dovednosti. Text ide z katalógu alebo z vlastného zápisu hráča. */
import { SKILLS } from './attributes.js';
import { parseGearValue } from '../utils/items.js';
import { getTalentRank } from '../utils/talents.js';
import { ridingMount } from './mounts.js';

const lower = (value) => String(value ?? '').toLocaleLowerCase('cs').replace(/−/g, '-');

/* Činnosti, ktoré hod upresňujú – talenty aj nástroje platia len pri nich.
   `words` sú slová, ktorými ich hráč hľadá, `talent` = kto to takto smie,
   `mount` = hádže sa vlastnosťou zvieraťa, na ktorom sedíš. */
export const ACTIVITIES = {
    climb: { id: 'climb', label: 'Lezení', skill: 'move', words: 'vylézt šplhat zeď skála provaz' },
    swim: { id: 'swim', label: 'Plavání', skill: 'move', words: 'plavat řeka jezero' },
    cold: { id: 'cold', label: 'Odolat podchlazení', skill: 'endurance', words: 'zima mráz promrznout' },
    march: { id: 'march', label: 'Nucený pochod', skill: 'endurance', words: 'únava dlouhá cesta' },
    encumbered: { id: 'encumbered', label: 'Běh s přetížením', skill: 'endurance', words: 'přetížený těžký náklad' },
    disease: { id: 'disease', label: 'Odolat nemoci nebo jedu', skill: 'endurance', words: 'nakažený jed otrava' },
    camp: { id: 'camp', label: 'Utáboření', skill: 'survival', words: 'tábor stan přespat' },
    forage: { id: 'forage', label: 'Hledání potravy', skill: 'survival', words: 'jídlo bylinky houby bobule voda' },
    hunt: { id: 'hunt', label: 'Lov', skill: 'survival', words: 'zvěř stopa kořist' },
    fish: { id: 'fish', label: 'Rybaření', skill: 'survival', words: 'ryba ryby udice síť' },
    lead: { id: 'lead', label: 'Udávání směru', skill: 'survival', words: 'navigace cesta mapa zabloudit' },
    sail: { id: 'sail', label: 'Plavba', skill: 'survival', words: 'loď člun vor řeka' },
    ride: { id: 'ride', label: 'Jízda v sedle', skill: 'animalHandling', mount: 'agility', words: 'kůň skok přeskočit sedlo jezdit' },
    rideMarch: { id: 'rideMarch', label: 'Hnát zvíře dál', skill: 'animalHandling', mount: 'strength', words: 'kůň nucený pochod sedlo' },
    watch: { id: 'watch', label: 'Hlídka', skill: 'scouting', words: 'stráž noc nebezpečí' },
    ambushed: { id: 'ambushed', label: 'Přepadení', skill: 'scouting', words: 'past léčka zálohy' },
    lockpick: { id: 'lockpick', label: 'Odemykání zámku', skill: 'sleightOfHand', words: 'zámek odemknout paklíč dveře truhla' },
    steal: { id: 'steal', label: 'Krádež a ukrývání', skill: 'sleightOfHand', words: 'ukrást kapsa schovat zloděj' },
    pry: { id: 'pry', label: 'Páčení', skill: 'might', words: 'páčidlo vypáčit vyrazit dveře' },
    threaten: { id: 'threaten', label: 'Vyhrožování', skill: 'manipulation', words: 'vyhrožovat zastrašit výhrůžka' },
    threatenMight: { id: 'threatenMight', label: 'Vyhrožování silou', skill: 'might', talent: 'desivy', words: 'vyhrožovat zastrašit výhrůžka děsivý' },
    insult: { id: 'insult', label: 'Urážení', skill: 'manipulation', words: 'urazit posmívat' },
    resistManipulation: { id: 'resistManipulation', label: 'Odolat manipulaci', skill: 'insight', words: 'nenechat se přemluvit' },
    readPeople: { id: 'readPeople', label: 'Čtení lidí', skill: 'insight', words: 'lež poznat lže úmysl' },
    fear: { id: 'fear', label: 'Odolat strachu', skill: 'insight', words: 'děs hrůza nestvůra' },
    scribe: { id: 'scribe', label: 'Zápis do grimoáru', skill: 'lore', words: 'zapsat kouzlo kniha svitek skriptorium' },
    recall: { id: 'recall', label: 'Vybavit si pověst', skill: 'lore', words: 'legenda vzpomenout dějiny znalost' },
    distract: { id: 'distract', label: 'Rozptýlení', skill: 'performance', words: 'odvést pozornost zabavit' },
    safeCast: { id: 'safeCast', label: 'Bezpečné kouzlení', skill: 'performance', words: 'magie kouzlo nehoda' },
    potion: { id: 'potion', label: 'Výroba lektvaru', skill: 'healing', words: 'uvařit lektvar bylinky elixír' },
    poison: { id: 'poison', label: 'Výroba jedu', skill: 'crafting', words: 'namíchat jed' },
    stronghold: { id: 'stronghold', label: 'Stavba tvrze', skill: 'crafting', words: 'postavit budova hrad' },
    destroy: { id: 'destroy', label: 'Rozbíjení předmětu', skill: 'might', words: 'rozbít zničit dveře ničení' },
    destroyCraft: { id: 'destroyCraft', label: 'Rozebrat nářadím', skill: 'crafting', talent: 'path_of_destruction', words: 'rozbít zničit dveře ničení cesta' }
};
export const activitiesFor = (char) => Object.values(ACTIVITIES).filter(({ talent, mount }) => (
    (!talent || getTalentRank(char, talent) > 0) && (!mount || ridingMount(char) >= 0)
));

const ACTIVITY_PATTERNS = [
    [/lezen|šplh/, 'climb'],
    [/podchlaz|proti zim|prochlad/, 'cold'],
    [/pochod/, 'march'],
    [/tábořen|utáboř/, 'camp'],
    [/lovu|při lov/, 'hunt'],
    [/rybařen|rybolov/, 'fish'],
    [/odemyk|zámk/, 'lockpick'],
    [/páčen/, 'pry'],
    [/hledání potrav/, 'forage'],
    [/udávání směru/, 'lead']
];

/* „na Manipulaci“, „na Střelbu“: názov dovednosti sa hľadá bez koncovky. */
const SKILL_PATTERNS = Object.values(SKILLS).map(skill => [lower(skill.name).replace(/(?:ie|[aey])$/, ''), skill.id]);
const skillIn = (text) => SKILL_PATTERNS.find(([stem]) => text.includes(stem))?.[1] || null;

/* „Bonus vybavení +2 při lovu na cestách.“ → { bonus: 2, skill: 'survival', activity: 'hunt' }
   `when` = platí len za istých okolností, zapne si ho hráč. */
export const parseToolBonus = (text) => {
    const source = lower(text);
    const match = source.match(/bonus(?:\s+vybavení)?\s*\+\s*(\d+)\s*([^.;]*)/);
    if (!match) return null;
    const bonus = Number(match[1]);
    const rest = match[2] || '';
    const activity = ACTIVITY_PATTERNS.find(([pattern]) => pattern.test(rest))?.[1] || null;
    const skill = skillIn(rest) || (activity ? ACTIVITIES[activity].skill : null);
    if (!bonus || !skill) return null;
    const when = rest.match(/na dlouhou vzdálenost/)?.[0];
    return { bonus, skill, activity, ...(when && { when }) };
};

/* Postihy oblečenia: „Postih –2 na Manipulaci.“ */
export const parseToolPenalty = (text) => {
    const source = lower(text).replace(/–/g, '-');
    const match = source.match(/postih\s*-\s*(\d+)\s*na\s*([^.;]*)/);
    if (!match) return null;
    const skill = skillIn(match[2]);
    return skill ? { penalty: Number(match[1]), skill } : null;
};

/* Účinok veci podľa katalógu, ktorý sa sem zapíše po načítaní. Surovina ani
   lektvar v batohu (null) kocky nepridajú, hoci ich text bonus spomína. */
const NOT_TOOLS = new Set(['Suroviny', 'Lektvary']);
let effects = new Map();
export const learnEffects = (allItems) => {
    effects = new Map(allItems.map(item => [item.Předmět, NOT_TOOLS.has(item.Category) ? null : item.Účinek || '']));
};
export const effectOf = (item) => (effects.has(item.name) ? effects.get(item.name) : '');

/* Nástroje z batohu použiteľné k danému hodu. */
export const toolsFor = (char, { skill, activity }, describe = effectOf) => (
    (Array.isArray(char?.inventory) ? char.inventory : []).flatMap((item, index) => {
        if (!item?.name?.trim()) return [];
        const effect = describe(item);
        if (effect === null) return [];
        const parsed = [item.properties, item.notes, effect]
            .map(parseToolBonus)
            .find(Boolean);
        if (!parsed || parsed.skill !== skill) return [];
        const ownBonus = parseGearValue(item.bonus);
        const dice = ownBonus === null ? parsed.bonus : Math.max(0, ownBonus);
        if (dice < 1) return [];
        return [{
            index,
            item,
            dice,
            maxDice: parsed.bonus,
            activity: parsed.activity,
            when: parsed.when,
            matches: !parsed.when && (!parsed.activity || parsed.activity === activity)
        }];
    })
);
