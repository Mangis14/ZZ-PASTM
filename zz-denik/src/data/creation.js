/* Tvorba postavy podľa domácich pravidiel (tabuľky „Tabulky pro nové postavy“).
   Jezdec v tabuľke kľúčových vlastností chýba – platí Obratnost z Příručky. */
import { ATTRIBUTE_IDS, SKILLS, SKILL_IDS } from '../rules/attributes.js';

export const AGE_GROUPS = [
    { id: 'Mladá', attributes: 15, skills: 10, talents: 1, reputation: 0, text: 'Víc vlastností, méně zkušeností' },
    { id: 'Dospělá', attributes: 14, skills: 14, talents: 2, reputation: 1, text: 'Vyvážená, už ji někdo zná' },
    { id: 'Stará', attributes: 13, skills: 18, talents: 3, reputation: 2, text: 'Slabší tělo, spousta dovedností' }
];
export const AGE_BY_ID = Object.fromEntries(AGE_GROUPS.map(group => [group.id, group]));

export const KINS = [
    { id: 'Člověk', key: 'empathy', ages: { Mladá: [16, 25], Dospělá: [26, 50], Stará: [51, 90] }, text: 'Dobyvatelé z jihu, co se uchytí všude.' },
    { id: 'Elf', key: 'agility', ages: { Dospělá: [100, 900] }, text: 'Nesmrtelní s rudým rubínem v srdci.' },
    { id: 'Trpaslík', key: 'strength', ages: { Mladá: [16, 30], Dospělá: [31, 100], Stará: [101, 180] }, text: 'Stavitelé světa, tvrdí jako skála.' },
    { id: 'Půlelf', key: 'wits', ages: { Mladá: [16, 30], Dospělá: [31, 100], Stará: [101, 180] }, text: 'Dvojí krev, magie jim jde sama.' },
    { id: 'Půlčík', key: 'empathy', small: true, ages: { Mladá: [20, 40], Dospělá: [41, 80], Stará: [81, 130] }, text: 'Malí, veselí a těžko k chycení.' },
    { id: 'Vlken', key: 'agility', ages: { Mladá: [16, 25], Dospělá: [26, 60], Stará: [61, 90] }, text: 'Vlčí tlapy, smečka a dobrý nos.' },
    { id: 'Ork', key: 'strength', ages: { Mladá: [13, 20], Dospělá: [21, 40], Stará: [41, 70] }, text: 'Bývalí otroci, které nic nezlomí.' },
    { id: 'Skřet', key: 'agility', small: true, ages: { Mladá: [13, 20], Dospělá: [21, 45], Stará: [46, 75] }, text: 'Tvorové noci s bystrýma očima.' }
];
export const KIN_BY_ID = Object.fromEntries(KINS.map(kin => [kin.id, kin]));

/* `catalog` = názov povolania v dokumente talentov skupiny. */
export const PROFESSIONS = [
    { id: 'Válečník', catalog: 'Bojovník', key: 'strength', skills: ['might', 'endurance', 'melee', 'crafting', 'move'], text: 'Meč, štít a místo v první řadě.' },
    { id: 'Šampion', catalog: 'Šampión', key: 'strength', skills: ['might', 'endurance', 'melee', 'move', 'survival'], text: 'Hrdina arén a velkých zbraní.' },
    { id: 'Řemeslník', catalog: 'Řemeslník', key: 'strength', skills: ['might', 'endurance', 'crafting', 'sleightOfHand', 'lore'], text: 'Vyrobí, opraví, postaví.' },
    { id: 'Zloděj', catalog: 'Zloděj', key: 'agility', skills: ['melee', 'stealth', 'sleightOfHand', 'move', 'manipulation'], text: 'Stíny, dýky a cizí měšce.' },
    { id: 'Lovec', catalog: 'Lovec', key: 'agility', skills: ['stealth', 'move', 'marksmanship', 'scouting', 'survival'], text: 'Luk, stopy a večeře pro všechny.' },
    { id: 'Lupič', catalog: 'Lupič', key: 'agility', skills: ['endurance', 'stealth', 'sleightOfHand', 'move', 'scouting'], text: 'Hrobky, zámky a pasti.' },
    { id: 'Jezdec', catalog: 'Jezdec', key: 'agility', skills: ['endurance', 'melee', 'marksmanship', 'survival', 'animalHandling'], text: 'V sedle se narodil, v sedle umře.' },
    { id: 'Druid', catalog: 'Druid', key: 'wits', magic: true, skills: ['endurance', 'survival', 'insight', 'healing', 'animalHandling'], text: 'Magie přírody, léčení a proměn.' },
    { id: 'Kouzelník', catalog: 'Kouzelník', key: 'wits', magic: true, skills: ['crafting', 'sleightOfHand', 'lore', 'insight', 'manipulation'], text: 'Krev, smrt, kámen a symboly.' },
    { id: 'Švihák', catalog: 'Švíhák', key: 'wits', skills: ['melee', 'lore', 'insight', 'manipulation', 'animalHandling'], text: 'Ostrý jazyk i čepel.' },
    { id: 'Bard', catalog: 'Bard', key: 'empathy', skills: ['lore', 'insight', 'manipulation', 'healing', 'performance'], text: 'Píseň, která hojí i zabíjí.' },
    { id: 'Kupec', catalog: 'Kupec', key: 'empathy', skills: ['crafting', 'sleightOfHand', 'scouting', 'insight', 'manipulation'], text: 'Všechno má svou cenu.' }
];
export const PROFESSION_BY_ID = Object.fromEntries(PROFESSIONS.map(profession => [profession.id, profession]));

/* Každá vlastnosť 2–4; 5, keď je kľúčová pre rod alebo povolanie; 6, keď pre oboje. */
export const attributeLimit = (attribute, kinId, professionId) => (
    4 + (KIN_BY_ID[kinId]?.key === attribute ? 1 : 0) + (PROFESSION_BY_ID[professionId]?.key === attribute ? 1 : 0)
);
export const MIN_ATTRIBUTE = 2;

/* Úroveň 1 a 2 stojí po bode, tretia dva: 1 / 2 / 4. */
export const skillPoints = (level) => [0, 1, 2, 4][Math.max(0, Math.min(3, level))];
export const skillLimit = (skill, professionId) => (PROFESSION_BY_ID[professionId]?.skills.includes(skill) ? 3 : 1);
export const spentSkillPoints = (skills) => SKILL_IDS.reduce((sum, id) => sum + skillPoints(Number(skills?.[id]) || 0), 0);

export const isProfessionSkill = (professionId, skill) => Boolean(PROFESSION_BY_ID[professionId]?.skills.includes(skill));
export const ageGroupsFor = (kinId) => AGE_GROUPS.filter(group => KIN_BY_ID[kinId]?.ages[group.id]);

/* --- Rozdelenie na jedno ťuknutie ------------------------------------------ */

/* Body idú tam, kde ich povolanie a rod využije najviac. */
export const suggestAttributes = (kinId, professionId, ageId) => {
    const profession = PROFESSION_BY_ID[professionId];
    const values = Object.fromEntries(ATTRIBUTE_IDS.map(id => [id, MIN_ATTRIBUTE]));
    let left = (AGE_BY_ID[ageId]?.attributes || 14) - ATTRIBUTE_IDS.length * MIN_ATTRIBUTE;
    const need = (id) => (profession?.key === id ? 3.2 : 0) + (KIN_BY_ID[kinId]?.key === id ? 1.2 : 0)
        + (profession?.skills || []).filter(skill => SKILLS[skill].attribute === id).length * 0.8 + (id === 'strength' ? 0.6 : 0);
    while (left > 0) {
        const open = ATTRIBUTE_IDS.filter(id => values[id] < attributeLimit(id, kinId, professionId));
        if (open.length === 0) break;
        const next = open.sort((a, b) => (need(b) - values[b] * 1.15) - (need(a) - values[a] * 1.15))[0];
        values[next] += 1;
        left -= 1;
    }
    return values;
};

const USEFUL = ['scouting', 'move', 'endurance', 'survival', 'melee', 'insight', 'stealth', 'healing', 'might', 'manipulation', 'marksmanship', 'lore'];
export const suggestSkills = (professionId, ageId) => {
    const own = PROFESSION_BY_ID[professionId]?.skills || [];
    const skills = Object.fromEntries(SKILL_IDS.map(id => [id, 0]));
    let left = AGE_BY_ID[ageId]?.skills || 14;
    const raise = (id, level) => {
        const cost = skillPoints(level) - skillPoints(skills[id]);
        if (cost <= 0 || cost > left) return;
        skills[id] = level;
        left -= cost;
    };
    [1, 2].forEach(level => own.forEach(id => raise(id, level)));
    own.slice(0, 2).forEach(id => raise(id, 3));
    USEFUL.filter(id => !own.includes(id)).forEach(id => raise(id, 1));
    return skills;
};
