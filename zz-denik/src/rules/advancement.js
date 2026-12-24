/* Zkušenosti: otázky na konci sedenia (Příručka str. 40) a domáca cena
   dovedností a talentov 5/5/10/15/25; magické talenty bez učiteľa ×3. */
import { schoolForTalent } from '../data/magic_talents.js';
import { getTalentRank } from '../utils/talents.js';
import { EXPERIENCE_MAX, clampExperience } from '../utils/resources.js';

export const RANK_COST = [0, 5, 5, 10, 15, 25];

export const advancementCost = (rank, { magic = false, teacher = false } = {}) => {
    const base = RANK_COST[Math.max(0, Math.min(5, Math.floor(Number(rank) || 0)))] || 0;
    return magic && !teacher ? base * 3 : base;
};

export const SKILL_CONDITIONS = {
    1: 'Úspěšně použij dovednost v tomhle sezení a pak si odpočiň nebo se vyspi.',
    2: 'Odpočinek nebo spánek.',
    3: 'Odpočinek nebo spánek.',
    4: 'Kniha, učitel nebo nadlidský výkon.',
    5: 'Kniha, učitel nebo nadlidský výkon.'
};

export const TALENT_CONDITIONS = {
    1: 'Hod na Bystrost bez zkoušení štěstí, nebo učitel na jeden čtvrtden.',
    2: 'Odpočinek nebo spánek.',
    3: 'Odpočinek nebo spánek.',
    4: 'Kniha nebo učitel.',
    5: 'Kniha nebo učitel.'
};

export const skillUpgrade = (char, skillId) => {
    const current = Math.max(0, Number(char?.skills?.[skillId]) || 0);
    const next = current + 1;
    if (next > 5) return { available: false, current, next: null, cost: 0 };
    // Cvičenie na Střelnici alebo Cvičišti: jedna zkušenost len na túto dovednost.
    const practiced = Boolean(char?.practice?.[skillId]);
    const cost = Math.max(0, advancementCost(next) - (practiced ? 1 : 0));
    return { available: true, current, next, cost, practiced, affordable: (Number(char?.experience) || 0) >= cost, condition: SKILL_CONDITIONS[next] };
};

export const talentUpgrade = (char, talent, { teacher = false } = {}) => {
    const current = getTalentRank(char, talent.id);
    const maxRank = talent.ranks?.length || 1;
    const next = current + 1;
    const magic = Boolean(schoolForTalent(talent));
    if (next > maxRank) return { available: false, current, next: null, cost: 0, magic };
    const cost = advancementCost(next, { magic, teacher });
    return {
        available: true, current, next, cost, magic,
        affordable: (Number(char?.experience) || 0) >= cost,
        condition: TALENT_CONDITIONS[next]
    };
};

export const SESSION_QUESTIONS = [
    { id: 'played', text: 'Zúčastnil ses sezení?' },
    { id: 'hex', text: 'Prošel jsi aspoň jedním hexem, kde jsi ještě nebyl?' },
    { id: 'site', text: 'Objevil jsi nové dobrodružné místo?' },
    { id: 'monster', text: 'Porazil jsi nestvůru, nebo víc?' },
    { id: 'treasure', text: 'Získal jsi poklad za aspoň 1 zlatý?' },
    { id: 'stronghold', text: 'Postavil jsi v tvrzi nějaké zařízení?' },
    { id: 'pride', text: 'Aktivoval jsi svou Hrdost?' },
    { id: 'secret', text: 'Zkomplikovalo ti život tvé Temné tajemství?' },
    { id: 'sacrifice', text: 'Riskoval jsi život pro jinou hráčskou postavu?' },
    { id: 'extraordinary', text: 'Provedl jsi něco mimořádného?' }
];

export const finishSession = (char, answers = {}) => {
    const earned = SESSION_QUESTIONS.filter(question => answers[question.id]).length;
    const before = Math.max(0, Number(char?.experience) || 0);
    const after = clampExperience(before + earned);
    const session = char?.session || {};
    return {
        char: {
            ...char,
            experience: after,
            session: {
                number: (Number(session.number) || 1) + 1,
                prideUsed: false,
                prideErased: false,
                // Stratená Hrdost: celé ďalšie sedenie bez nej, až potom nová (str. 34).
                prideGap: Boolean(session.prideErased),
                usedSkills: {}
            },
            pride: session.prideErased ? '' : char?.pride
        },
        earned,
        gained: after - before,
        capped: before + earned > EXPERIENCE_MAX
    };
};
