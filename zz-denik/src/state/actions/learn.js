/* Učenie: dovednosti, talenty, kúzla, koniec sedenia. */
import { SKILLS } from '../../rules/attributes.js';
import { finishSession, skillUpgrade, talentUpgrade } from '../../rules/advancement.js';
import { polishTalent } from '../../context/polishCatalog.js';
import { canLearnSpell } from '../../rules/magic.js';
import { buzz } from '../../native/haptics.js';
import { playStamp } from '../../ui/sound.js';
import { getChar, updateChar } from '../characters.js';
import { ALL_TALENTS } from '../characterModel.js';
import { logEvent } from '../chronicle.js';
import { toast } from '../ui.js';

/* Definícia s upraveným textom; pripraví sa, až keď ju niekto chce čítať. */
const read = new Map();
export const definitionOf = (talent) => {
    const id = talent?.id;
    if (!read.has(id)) {
        const source = ALL_TALENTS.find(item => item.id === id);
        if (!source) return talent;
        read.set(id, polishTalent(source));
    }
    return read.get(id);
};
const ROMAN = ['0', 'I', 'II', 'III', 'IV', 'V'];

export const setSkill = (id, value) => updateChar(char => ({
    ...char, skills: { ...char.skills, [id]: Math.max(0, Math.min(5, value)) }
}), { label: SKILLS[id].name, merge: `skill:${id}` });

export const buySkill = (id) => {
    const upgrade = skillUpgrade(getChar(), id);
    if (!upgrade.available || !upgrade.affordable) return false;
    updateChar(char => ({
        ...char,
        experience: (Number(char.experience) || 0) - upgrade.cost,
        skills: { ...char.skills, [id]: upgrade.next },
        practice: { ...char.practice, [id]: false }
    }), { label: SKILLS[id].name });
    logEvent('learn', `${SKILLS[id].name} ${upgrade.next} za ${upgrade.cost} zk.`);
    playStamp();
    buzz('success');
    return true;
};

const withRank = (talent, definition, rank) => ({
    ...talent,
    id: definition.id,
    name: definition.name,
    rank,
    description: definition.ranks?.[rank - 1]?.description || definition.description || talent?.description || '',
    profession: definition.profession || talent?.profession || '',
    ...(definition.school ? { school: definition.school } : {})
});

/* Zvýši talent o stupeň; `pay` zaplatí Zkušenostmi. */
export const learnTalent = (talentDefinition, { pay = false, teacher = false } = {}) => {
    const definition = definitionOf(talentDefinition);
    const char = getChar();
    const owned = (char.talents || []).find(talent => talent.id === definition.id);
    const maxRank = definition.ranks?.length || 1;
    if (owned && owned.rank >= maxRank) {
        toast(`${definition.name} už ovládáš naplno.`, 'info');
        return false;
    }
    const upgrade = talentUpgrade(char, definition, { teacher });
    if (pay && !upgrade.affordable) {
        toast(`Chybí zkušenosti – potřebuješ ${upgrade.cost}.`, 'error');
        return false;
    }
    const rank = (owned?.rank || 0) + 1;
    updateChar(current => ({
        ...current,
        experience: pay ? (Number(current.experience) || 0) - upgrade.cost : current.experience,
        talents: owned
            ? current.talents.map(talent => (talent.id === owned.id ? withRank(talent, definition, rank) : talent))
            : [...(current.talents || []), withRank({}, definition, rank)]
    }), { label: definition.name });
    logEvent('learn', `${definition.name} ${ROMAN[rank]}${pay ? ` za ${upgrade.cost} zk.` : ''}`);
    playStamp();
    toast(owned ? `${definition.name} je teď na ${ROMAN[rank]}. stupni.` : `${definition.name} zapsán do deníku.`);
    return true;
};

/* Pripravené bojové efekty zmiznú s talentom, z ktorého pochádzajú. */
const clearEffects = (char, id, rank) => {
    if (!['path_of_the_blade', 'path_of_the_arrow'].includes(id) || rank >= 2) return char;
    return { ...char, talentState: { ...char.talentState, extraAttackReady: false } };
};

export const lowerTalent = (id) => {
    const owned = (getChar().talents || []).find(talent => talent.id === id);
    if (!owned) return;
    const rank = Math.max(0, (Number(owned.rank) || 1) - 1);
    const definition = definitionOf(owned);
    updateChar(char => clearEffects({
        ...char,
        talents: rank > 0
            ? char.talents.map(talent => (talent.id === id ? withRank(talent, definition, rank) : talent))
            : char.talents.filter(talent => talent.id !== id)
    }, id, rank), { label: owned.name });
    toast(rank > 0 ? `${owned.name} je teď na ${ROMAN[rank]}. stupni.` : `${owned.name} zapomenut.`, 'info');
};

export const forgetTalent = (id) => {
    const owned = (getChar().talents || []).find(talent => talent.id === id);
    updateChar(char => clearEffects({ ...char, talents: char.talents.filter(talent => talent.id !== id) }, id, 0), { label: owned?.name });
    if (owned) toast(`${owned.name} zapomenut.`, 'info');
};

export const learnSpell = (definition, { force = true } = {}) => {
    const char = getChar();
    const school = definition.school || definition._school;
    if ((char.spells || []).some(spell => spell.id === definition.id)) {
        toast(`${definition.name} už v deníku máš.`, 'info');
        return false;
    }
    const check = canLearnSpell(char, { ...definition, school });
    if (!check.ok && !force) {
        toast(check.reason, 'error');
        return false;
    }
    updateChar(current => ({
        ...current,
        spells: [...(current.spells || []), {
            id: definition.id, name: definition.name, rank: definition.rank, range: definition.range,
            duration: definition.duration, ingredient: definition.ingredient, description: definition.description, school
        }]
    }), { label: definition.name });
    logEvent('learn', `Kouzlo ${definition.name} (${school} ${definition.rank})`);
    playStamp();
    toast(check.ok ? `${definition.name} zapsáno do deníku.` : `${definition.name} zapsáno. Pozor: ${check.reason}`, check.ok ? 'success' : 'info');
    return true;
};
export const forgetSpell = (id) => {
    const spell = (getChar().spells || []).find(item => item.id === id);
    updateChar(char => ({ ...char, spells: char.spells.filter(item => item.id !== id) }), { label: spell?.name });
    if (spell) toast(`${spell.name} zapomenuto.`, 'info');
};

export const endSession = (answers) => {
    const number = Number(getChar().session?.number) || 1;
    const result = finishSession(getChar(), answers);
    updateChar(result.char, { label: 'Konec sezení' });
    logEvent('session', `Sezení ${number} – zkušenosti +${result.gained}`);
    playStamp();
    buzz('success');
    return result;
};
