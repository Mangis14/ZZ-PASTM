/* Mágia. Domáce pravidlá majú prednosť: limit kúziel, učenie, bezpečné
   kúzlenie cez Vystupování, závažnosť nehôd a upcasting (+2 lebky). */
import { GENERAL_SCHOOL, schoolForTalent } from '../data/magic_talents.js';
import { MAGIC_MISHAPS, mishapFor } from '../data/mishaps.js';
import { getTalentRank } from '../utils/talents.js';
import { effectiveWillpower, hasPsychicPower } from '../utils/kinModel.js';
import { getAttribute } from './attributes.js';
import { rollD66, rollDie } from './dice.js';

/* { škola: stupeň } z magických talentov postavy. */
export const magicSchools = (char) => {
    const schools = {};
    (Array.isArray(char?.talents) ? char.talents : []).forEach(talent => {
        const school = schoolForTalent(talent);
        if (!school) return;
        schools[school] = Math.max(schools[school] || 0, Math.max(1, Number(talent.rank) || 1));
    });
    return schools;
};

export const isCaster = (char) => Object.keys(magicSchools(char)).length > 0 || (char?.spells || []).length > 0;

/* Stupeň, na akom postava ovláda školu; obecná mágia = najvyšší magický talent. */
export const schoolRank = (char, school) => {
    const schools = magicSchools(char);
    if (school === GENERAL_SCHOOL) return Math.max(0, ...Object.values(schools));
    return schools[school] || 0;
};

/* Limit známych kúziel = magické talenty × (Bystrost + Kurátor magie).
   Dokument hovorí „celkový počet magických talentů“ a v príkladoch má čarodej
   s jednou školou aj sedem kúziel – to vychádza len pri súčte stupňov, preto je
   predvolený. `countRanks: false` počíta iba školy. */
export const spellLimit = (char, { countRanks = true } = {}) => {
    const schools = magicSchools(char);
    const talents = countRanks
        ? Object.values(schools).reduce((sum, rank) => sum + rank, 0)
        : Object.keys(schools).length;
    const wits = getAttribute(char, 'wits').max;
    const curator = getTalentRank(char, 'kurator_magie');
    const upcastSlots = Object.values(schools).filter(rank => rank < 3).length;
    return { limit: talents * (wits + curator), talents, wits, curator, upcastSlots };
};

/* Rozdelí známe kúzla na bežné a upcasting (o stupeň vyššie než talent školy). */
export const spellBook = (char, options) => {
    const known = Array.isArray(char?.spells) ? char.spells : [];
    const { limit, ...parts } = spellLimit(char, options);
    const upcast = [];
    const regular = [];
    const tooHigh = [];
    known.forEach(spell => {
        const rank = schoolRank(char, spell.school);
        const spellRank = Number(spell.rank) || 1;
        if (spellRank <= rank || rank === 0) regular.push(spell);
        else if (spellRank === rank + 1 && !upcast.some(item => item.school === spell.school)) upcast.push(spell);
        else tooHigh.push(spell);
    });
    return { limit, ...parts, used: regular.length + tooHigh.length, regular, upcast, tooHigh, over: limit > 0 && regular.length + tooHigh.length > limit };
};

export const canLearnSpell = (char, spell) => {
    const rank = schoolRank(char, spell.school);
    const spellRank = Number(spell.rank) || 1;
    if (rank === 0) return { ok: false, reason: 'Nemáš magický talent téhle školy.' };
    if (spellRank <= rank) return { ok: true, upcast: false };
    if (spellRank === rank + 1 && spellRank <= 3) {
        const taken = (char.spells || []).some(item => item.school === spell.school && Number(item.rank) === spellRank);
        return taken
            ? { ok: false, reason: 'Jedno kouzlo o stupeň výš z téhle školy už umíš.' }
            : { ok: true, upcast: true };
    }
    return { ok: false, reason: `Na ${spellRank}. stupeň potřebuješ vyšší talent.` };
};

/* Bonus k učeniu: +1 za každé známe kúzlo školy na učenom alebo vyššom stupni. */
export const learningBonus = (char, spell) => (
    (char?.spells || []).filter(known => known.school === spell.school && known.id !== spell.id && Number(known.rank) >= Number(spell.rank)).length
);

/* --- Sesielanie ----------------------------------------------------------- */

export const isPowerWord = (spell) => /slůvko|mocné slovo/i.test(`${spell?.tags || ''} ${spell?.casting || ''}`);
export const isRitual = (spell) => /rituál/i.test(`${spell?.tags || ''} ${spell?.casting || ''}`) || /^\s*rituál[.:]/i.test(spell?.description || '');

/* Pomôcka pridá +1 k sile, ak o nej kúzlo nepíše inak („krev (nedává bonus)“). */
export const ingredientHelps = (spell) => Boolean(spell?.ingredient) && !/^[-–—\s]*$|nedává bonus/.test(spell.ingredient);
/* Čo sa s pomôckou po seslaní stane; znamenie platí raz (dokument Symbolismu). */
export const ingredientFate = (spell) => {
    if (/nespotřebuj|opakovaně/.test(spell?.ingredient || '')) return '';
    if (/symbol$/.test(spell?.ingredient || '') && spell.school === 'Symbolismus') return 'Nakreslit ho trvá pár minut, v boji to nejde. Platí jednou.';
    return 'Při ⚔ na ní se nespotřebuje.';
};

/* Príprava seslania: koľko kociek, aký upcasting, bonus k bezpečnému hodu. */
export const castPlan = (char, spell, { spent = 1, grimoire = false, ingredient = false } = {}) => {
    const rank = schoolRank(char, spell.school);
    const spellRank = Math.max(1, Number(spell.rank) || 1);
    const upcast = rank > 0 && spellRank > rank;
    const wp = effectiveWillpower(Math.max(1, Math.floor(Number(spent) || 1)), hasPsychicPower(char));
    const known = char?.spells || [];
    // „bonus za každé kouzlo z aktuální školy vyšší úrovně“
    const safeBonus = known.filter(item => item.school === spell.school && Number(item.rank) > spellRank).length;
    const highestKnown = known.filter(item => item.school === spell.school).reduce((max, item) => Math.max(max, Number(item.rank) || 1), 0);
    const maxReduction = Math.max(0, Math.max(highestKnown, rank) - spellRank);
    const grimoireReduction = grimoire ? 1 : 0;
    return {
        rank,
        spellRank,
        upcast,
        extraSkulls: upcast ? 2 : 0,
        powerFromWill: wp,
        dice: Math.max(0, wp - grimoireReduction),
        grimoireReduction,
        safeAvailable: maxReduction > 0,
        safeBonus,
        maxReduction,
        ingredientPower: ingredient ? 1 : 0
    };
};

/* Kocky po bezpečnom hode: každý úspech ubere jednu, najviac rozdiel stupňov. */
export const reducedDice = (plan, safeSuccesses = 0) => (
    Math.max(0, plan.dice - Math.min(plan.maxReduction, Math.max(0, Number(safeSuccesses) || 0)))
);

/* Domáca závažnosť nehody: 1 lebka −10, 2 lebky bez zmeny, každá ďalšia +10;
   upcasting pridáva 2 lebky. */
export const mishapShift = (skulls) => (skulls > 0 ? (skulls - 2) * 10 : 0);

export const shiftD66 = (roll, shift) => {
    const tens = Math.floor(roll / 10) + shift / 10;
    if (tens < 1) return 11;
    if (tens > 6) return 66;
    return tens * 10 + (roll % 10);
};

export const rollMagicMishap = (skulls, random) => {
    if (skulls < 1) return null;
    const rolled = rollD66(random);
    const shift = mishapShift(skulls);
    const value = shiftD66(rolled, shift);
    const entry = mishapFor(MAGIC_MISHAPS, value);
    const extra = entry?.effects?.roll?.sides ? rollDie(entry.effects.roll.sides, random) : null;
    return { rolled, shift, value, skulls, entry, extra };
};

/* Výsledok hodu na seslanie: sila kúzla a lebky. */
export const castResult = (plan, values = []) => {
    const swords = values.filter(value => value === 6).length;
    const skulls = values.filter(value => value === 1).length + plan.extraSkulls;
    return { power: plan.powerFromWill + plan.ingredientPower + swords, swords, skulls };
};
