/* Tvar postavy: predvolené hodnoty, doplnenie starších uložení a rodové talenty.
   Čisté funkcie – používa ich appka, import aj testy. */
import { TALENTS_DATA } from '../data/talents_data.js';
import { KIN_TALENTS } from '../data/kin_talents.js';
import { MAGIC_TALENTS } from '../data/magic_talents.js';
import { titleOf } from '../utils/prose.js';
import { normalizeSearchText } from '../utils/search.js';
import { createRound } from '../rules/combat.js';
import { createQuarter } from '../rules/rest.js';
import { emptyItem, isEmptyItem, migrateCharacter, SCHEMA_VERSION } from '../utils/gear.js';
import { syncKinTalents } from '../utils/kinModel.js';
import { clampCharacterResources } from '../utils/resources.js';

export const ALL_TALENTS = [
    ...(TALENTS_DATA.profession || []),
    ...(TALENTS_DATA.general || []),
    ...KIN_TALENTS,
    ...MAGIC_TALENTS
];

const defaults = () => ({
    id: null,
    lastSaved: null,
    name: '',
    kin: '',
    profession: '',
    age: '',
    ageGroup: '',
    god: '',
    reputation: 0,
    pride: '',
    darkSecret: '',
    appearance: '',
    relationships: ['', '', '', ''],
    attributes: {
        strength: { current: 0, max: 0 },
        agility: { current: 0, max: 0 },
        wits: { current: 0, max: 0 },
        empathy: { current: 0, max: 0 }
    },
    conditions: { hungry: false, thirsty: false, sleepy: false, cold: false },
    skills: {
        might: 0, endurance: 0, melee: 0, crafting: 0,
        stealth: 0, sleightOfHand: 0, move: 0, marksmanship: 0,
        scouting: 0, lore: 0, survival: 0, insight: 0,
        manipulation: 0, performance: 0, healing: 0, animalHandling: 0
    },
    talents: [],
    spells: [],
    // Zbrane, zbroj aj batoh držia rovnaký tvar predmetu (utils/gear.js).
    weapons: Array.from({ length: 3 }, () => emptyItem('weapon')),
    armor: emptyItem('armor'),
    helmet: emptyItem('helmet'),
    shield: emptyItem('shield'),
    inventory: [],
    consumables: { food: 0, water: 0, arrows: 0, torches: 0, alcohol: 0, tobacco: 0, rawFood: 0 },
    money: { gold: 0, silver: 0, copper: 0 },
    experience: 0,
    willpower: 0,
    carryBonus: 0,
    talentState: {
        isBerserking: false,
        berserkerUsedThisFight: false,
        painResistUsesThisFight: 0,
        fearWillpowerUsedThisFight: false,
        extraAttackReady: false
    },
    timeOfDay: 0,
    day: 1,
    quarter: createQuarter(),
    combat: createRound(),
    journey: { terrain: 'plains', mounted: false },
    session: { number: 1, prideUsed: false, prideErased: false, prideGap: false, usedSkills: {} },
    criticalInjuries: [],
    afflictions: [],
    effects: [],
    mounts: [],
    // Tvrz (rules/stronghold.js), zkušenosti z cvičiště a nevydarená výroba.
    stronghold: null,
    practice: {},
    craftFails: {},
    notes: '',
    schemaVersion: SCHEMA_VERSION
});

export const createDefaultCharacter = () => defaults();

const nameKey = (name) => normalizeSearchText(String(name || ''));
const talentByName = (name) => (nameKey(name) ? ALL_TALENTS.find(item => nameKey(item.name) === nameKey(name)) : undefined);

/* Rodové talenty skôr niesli vymyslené názvy a popisy – zrovnáme ich s Průvodcem
   hráče. Cesta zlata sa v domácich pravidlách volá Cesta pokladu. Talent, ktorý
   má iné id (starší sprievodca, ručný zápis), spoznáme podľa mena. */
const repairTalents = (talents) => talents.map(talent => {
    if (talent?.id === 'path_of_gold') {
        const treasure = ALL_TALENTS.find(item => item.id === 'kupec-cesta-pokladu');
        const rank = Math.max(1, Math.min(3, Number(talent.rank) || 1));
        return {
            ...talent,
            id: 'kupec-cesta-pokladu',
            name: 'Cesta pokladu',
            description: treasure?.ranks?.[rank - 1]?.description || talent.description
        };
    }
    const kinTalent = KIN_TALENTS.find(item => item.id === talent?.id);
    if (kinTalent) return { ...talent, name: kinTalent.name, description: kinTalent.ranks[0].description };
    const known = ALL_TALENTS.find(item => item.id === talent?.id);
    if (known) return titleOf(talent.name) !== talent.name ? { ...talent, name: known.name } : talent;
    const same = talentByName(talent?.name);
    return same ? { ...talent, id: same.id, name: same.name } : talent;
});

/* Rovnaký talent dvakrát (staršie uloženie či ručne upravená záloha): platí
   vyšší stupeň, pri zhode prvý zápis. */
const withoutTwins = (talents) => {
    const best = new Map();
    talents.forEach((talent, index) => {
        const key = talent?.id || `bez-id-${index}`;
        if (!best.has(key) || (Number(talent?.rank) || 1) > (Number(best.get(key).rank) || 1)) best.set(key, talent);
    });
    return [...best.values()];
};

/* Pripísaný náklad zvierat skôr nemal id. Id podľa miesta vyjde na každom
   zariadení rovnaké, takže sa v družine nezdvojí. */
const nameCargo = (mounts) => (Array.isArray(mounts) ? mounts : []).map((mount, index) => {
    if (!Array.isArray(mount?.inventory) || mount.inventory.every(item => item?.id)) return mount;
    return { ...mount, inventory: mount.inventory.map((item, position) => (!item || item.id ? item : { ...item, id: `naklad-${index}-${position}` })) };
});

/* Zlúči uloženú alebo importovanú postavu s predvolenou schémou, opraví
   staré talenty a prevedie výbavu na jednotný tvar predmetu. */
export const normalizeCharacter = (saved) => {
    const merged = createDefaultCharacter();
    if (!saved) return merged;

    Object.keys(saved).forEach(key => {
        const value = saved[key];
        if (value && typeof value === 'object' && !Array.isArray(value)) merged[key] = { ...merged[key], ...value };
        else if (value !== undefined) merged[key] = value;
    });
    if (Array.isArray(merged.talents)) merged.talents = withoutTwins(repairTalents(merged.talents));
    // Šťastlivec sa predtým značil mimo čtvrtdne.
    if (saved.luckUsedThisQuarterDay && !saved.quarter) merged.quarter = { ...merged.quarter, luckUsed: true };
    delete merged.luckUsedThisQuarterDay;

    // Verzia schémy sa berie z uloženej postavy, nie z predvolenej.
    const migrated = migrateCharacter({ ...merged, schemaVersion: saved.schemaVersion });
    // Vůle a Zkušenosti majú pevný strop – orežú sa aj staré/importované hodnoty.
    return finishCharacter(clampCharacterResources({
        ...migrated,
        mounts: nameCargo(migrated.mounts),
        inventory: (migrated.inventory || []).filter(item => !isEmptyItem(item))
    }));
};

/* Posledná úprava po každej zmene: rodový talent patrí k rodu automaticky. */
export const finishCharacter = (char) => {
    const talents = syncKinTalents(char);
    return talents === char.talents ? char : { ...char, talents };
};
