/* Zostavenie novej postavy. Rozpracovaný „draft“ drží len to, čo hráč vybral;
   body, limity a hotová postava sa z neho počítajú tu. */
import { BEGINNINGS } from '../data/beginnings.js';
import { AGE_BY_ID, ageGroupsFor, attributeLimit, KIN_BY_ID, MIN_ATTRIBUTE, PROFESSION_BY_ID, skillLimit, spentSkillPoints, suggestAttributes, suggestSkills } from '../data/creation.js';
import { GENERAL_SCHOOL, MAGIC_TALENTS } from '../data/magic_talents.js';
import { applyGoodsEffect, goodsEffect, usedByDefault } from '../goods/effects.js';
import { defaultEquipTarget, equipItem, itemFromCatalog, putInInventory } from '../utils/gear.js';
import { ATTRIBUTE_BY_ID, ATTRIBUTE_IDS, SKILL_IDS } from './attributes.js';
import { createMount, startingMount } from './mounts.js';
import { dieLabel } from './rest.js';

export const createNewCharacterDraft = () => ({
    version: 1, step: 0,
    name: '', kin: '', profession: '', ageGroup: 'Dospělá', age: '',
    attributes: Object.fromEntries(ATTRIBUTE_IDS.map(id => [id, MIN_ATTRIBUTE])),
    skills: Object.fromEntries(SKILL_IDS.map(id => [id, 0])),
    path: null, pathRank: 1, general: [],
    spells: {},
    gear: [], free: [], silver: null,
    god: '', pride: '', darkSecret: '', appearance: ''
});

export const STEPS = [
    { id: 'who', title: 'Kdo jsi' },
    { id: 'attributes', title: 'Vlastnosti' },
    { id: 'skills', title: 'Dovednosti' },
    { id: 'talents', title: 'Talenty' },
    { id: 'spells', title: 'Kouzla' },
    { id: 'gear', title: 'Výbava' },
    { id: 'story', title: 'Příběh' }
];
export const isMagic = (draft) => Boolean(PROFESSION_BY_ID[draft.profession]?.magic);
export const stepsFor = (draft) => STEPS.filter(step => step.id !== 'spells' || isMagic(draft));

/* --- Body, ktoré ostávajú --------------------------------------------------- */
const sum = (values) => values.reduce((total, value) => total + (Number(value) || 0), 0);
export const attributePointsLeft = (draft) => AGE_BY_ID[draft.ageGroup].attributes - sum(ATTRIBUTE_IDS.map(id => draft.attributes[id]));
export const skillPointsLeft = (draft) => AGE_BY_ID[draft.ageGroup].skills - spentSkillPoints(draft.skills);

/* Dospělí a staří môžu mať nemagický talent povolania na II namiesto jedného obecného. */
export const canDeepenPath = (draft) => draft.ageGroup !== 'Mladá' && !isMagic(draft);
export const generalTalentCount = (draft) => AGE_BY_ID[draft.ageGroup].talents - (canDeepenPath(draft) && draft.pathRank === 2 ? 1 : 0);

/* Cesty povolania: tri z katalógu skupiny, kúzelníci a druidi majú školy. */
export const pathsFor = (draft, professionTalents = []) => {
    const profession = PROFESSION_BY_ID[draft.profession];
    if (!profession) return [];
    return profession.magic
        ? MAGIC_TALENTS.filter(talent => talent.profession === profession.id)
        : professionTalents.filter(talent => talent.profession === profession.catalog);
};

/* Prvé kúzla: 1. stupeň školy, 1. stupeň obecnej a – podľa domácich pravidiel –
   jedno kúzlo školy o stupeň vyššie. */
export const spellSlots = (draft) => {
    const school = MAGIC_TALENTS.find(talent => talent.id === draft.path)?.school;
    if (!school) return [];
    return [
        { id: 'school', school, rank: 1, title: `${school}, I. stupeň` },
        { id: 'general', school: GENERAL_SCHOOL, rank: 1, title: 'Obecná magie, I. stupeň' },
        { id: 'upcast', school, rank: 2, title: `${school}, II. stupeň`, optional: true }
    ];
};

/* --- Zmeny, ktoré ťahajú za sebou ďalšie ------------------------------------- */
const clampAttributes = (draft) => ({
    ...draft,
    attributes: Object.fromEntries(ATTRIBUTE_IDS.map(id => [id, Math.max(MIN_ATTRIBUTE, Math.min(attributeLimit(id, draft.kin, draft.profession), draft.attributes[id]))]))
});
export const chooseKin = (draft, kin) => {
    const groups = ageGroupsFor(kin).map(group => group.id);
    const ageGroup = groups.includes(draft.ageGroup) ? draft.ageGroup : groups[0];
    return clampAttributes(chooseAge({ ...draft, kin, name: draft.name, age: '' }, ageGroup));
};
export const chooseAge = (draft, ageGroup) => {
    const next = { ...draft, ageGroup, pathRank: ageGroup === 'Mladá' ? 1 : draft.pathRank };
    const [from, to] = KIN_BY_ID[draft.kin]?.ages[ageGroup] || [];
    const age = Number(draft.age);
    return { ...next, age: from && (age < from || age > to) ? '' : draft.age, general: next.general.slice(0, generalTalentCount(next)) };
};
export const chooseProfession = (draft, profession) => {
    if (draft.profession === profession) return draft;
    return clampAttributes({
        ...draft, profession,
        skills: Object.fromEntries(SKILL_IDS.map(id => [id, Math.min(draft.skills[id] || 0, skillLimit(id, profession))])),
        path: null, pathRank: 1, spells: {},
        gear: (BEGINNINGS[profession]?.choices || []).map(choice => choice.options[0]),
        free: [], silver: null
    });
};
export const suggested = (draft, part) => (part === 'attributes'
    ? { ...draft, attributes: suggestAttributes(draft.kin, draft.profession, draft.ageGroup) }
    : { ...draft, skills: suggestSkills(draft.profession, draft.ageGroup) });

/* Čo na strane ešte chýba; prázdny text = dá sa ísť ďalej. */
export const missingIn = (draft, step) => {
    if (step === 'who') {
        if (!draft.kin) return 'Vyber rod';
        if (!draft.profession) return 'Vyber povolání';
        return '';
    }
    if (step === 'attributes') {
        const left = attributePointsLeft(draft);
        return left > 0 ? `Zbývá ${left}` : left < 0 ? `O ${-left} moc` : '';
    }
    if (step === 'skills') {
        const left = skillPointsLeft(draft);
        return left > 0 ? `Zbývá ${left}` : left < 0 ? `O ${-left} moc` : '';
    }
    if (step === 'talents') {
        if (!draft.path) return 'Vyber cestu';
        const left = generalTalentCount(draft) - draft.general.length;
        return left > 0 ? `Vyber ještě ${left}` : '';
    }
    if (step === 'spells') {
        const left = spellSlots(draft).filter(slot => !slot.optional && !draft.spells[slot.id]).length;
        return left > 0 ? `Vyber ještě ${left}` : '';
    }
    if (step === 'gear') {
        const left = (BEGINNINGS[draft.profession]?.free || 0) - draft.free.length;
        if (left > 0) return `Vyber ještě ${left}`;
        return draft.silver === null ? 'Hoď na stříbro' : '';
    }
    return draft.name.trim() ? '' : 'Chybí jméno';
};

/* --- Hotová postava ------------------------------------------------------------ */
const talentAt = (talent, rank) => ({
    id: talent.id,
    name: talent.name,
    rank,
    description: talent.ranks?.[rank - 1]?.description || talent.description || '',
    profession: talent.profession || '',
    ...(talent.school ? { school: talent.school } : {})
});

export const buildCharacter = (draft, base, { talents = {}, spells = {}, items = [] } = {}) => {
    const profession = PROFESSION_BY_ID[draft.profession];
    const beginning = BEGINNINGS[draft.profession] || { supplies: {} };
    const path = pathsFor(draft, talents.profession).find(talent => talent.id === draft.path);
    const known = Object.values(spells).flat();
    const item = (name) => items.find(entry => entry.Předmět === name);

    let char = {
        ...base,
        name: draft.name.trim(), kin: draft.kin, profession: profession.id, ageGroup: draft.ageGroup, age: String(draft.age || ''),
        god: draft.god, pride: draft.pride.trim(), darkSecret: draft.darkSecret.trim(), appearance: draft.appearance.trim(),
        reputation: AGE_BY_ID[draft.ageGroup].reputation,
        attributes: Object.fromEntries(ATTRIBUTE_IDS.map(id => [id, { current: draft.attributes[id], max: draft.attributes[id] }])),
        skills: { ...base.skills, ...draft.skills },
        talents: [
            ...(path ? [talentAt(path, canDeepenPath(draft) ? draft.pathRank : 1)] : []),
            ...draft.general.map(id => (talents.general || []).find(talent => talent.id === id)).filter(Boolean).map(talent => talentAt(talent, 1))
        ],
        spells: isMagic(draft) ? spellSlots(draft).map(slot => {
            const spell = known.find(entry => entry.id === draft.spells[slot.id]);
            return spell && { ...spell, school: spell.school || slot.school };
        }).filter(Boolean) : [],
        consumables: { ...base.consumables, ...Object.fromEntries(Object.entries(beginning.supplies).map(([id, sides]) => [id, dieLabel(sides)])) },
        money: { ...base.money, silver: Number(draft.silver) || 0 },
        mounts: beginning.mount ? [createMount(startingMount(draft.kin, beginning.mount))] : []
    };
    draft.gear.forEach(name => {
        const entry = item(name);
        if (!entry) return;
        const piece = itemFromCatalog(entry);
        const target = defaultEquipTarget(char, piece);
        char = target ? equipItem(char, piece, target).char : putInInventory(char, piece).char;
    });
    draft.free.forEach(name => {
        const entry = item(name);
        if (!entry) return;
        const effect = goodsEffect(entry);
        char = effect?.supply && usedByDefault(entry) ? applyGoodsEffect(char, effect, 1) : putInInventory(char, itemFromCatalog(entry)).char;
    });
    return char;
};

/* Prečo má vlastnosť vyšší strop: „Trpaslík a Válečník“. */
export const limitReason = (draft, attribute) => [
    KIN_BY_ID[draft.kin]?.key === attribute && draft.kin,
    PROFESSION_BY_ID[draft.profession]?.key === attribute && draft.profession
].filter(Boolean).join(' a ') || ATTRIBUTE_BY_ID[attribute].name;
