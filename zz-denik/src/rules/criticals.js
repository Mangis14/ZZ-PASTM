/* Kritické zranenia, záchrana života, liečenie a rána z milosti. */
import { CRIT_TABLES, NON_TYPICAL_INJURY } from '../data/crit_tables.js';
import { getTalentRank } from '../utils/talents.js';
import { parseGearValue } from '../utils/items.js';
import { DAYS, counted } from '../utils/format.js';
import { isEmptyItem } from '../utils/gear.js';
import { changeAttribute, getAttribute } from './attributes.js';
import { rollD66, rollDie } from './dice.js';

export const findCritical = (table, roll) => {
    if (table === 'other') return { ...NON_TYPICAL_INJURY, table, roll: null };
    const entry = CRIT_TABLES[table]?.ranges.find(range => roll >= range.min && roll <= range.max);
    return entry ? { ...entry, table, roll } : null;
};

export const rollCritical = (table, random) => findCritical(table, table === 'other' ? null : rollD66(random));

export const isInstantDeath = (entry) => Boolean(entry) && entry.lethal !== 'Ne' && entry.lethal !== 'Ano';
export const isLethal = (entry) => entry?.lethal === 'Ano';

/* Šťastlivec II: prehodenie číslic (46 → 64). */
export const swapDigits = (roll) => (roll % 10) * 10 + Math.floor(roll / 10);

/* „2k6 dní“ → { value, unit }. Text bez kocky vráti null. */
export const rollDuration = (text, random) => {
    const match = String(text || '').match(/(\d*)\s*k\s*(\d+)\s*(\S+)?/i);
    if (!match) return null;
    const amount = Math.max(1, Number(match[1]) || 1);
    const sides = Number(match[2]);
    const rolls = Array.from({ length: amount }, () => rollDie(sides, random));
    return { value: rolls.reduce((sum, value) => sum + value, 0), rolls, unit: match[3] || 'dní' };
};

const UNIT_FORMS = {
    dní: DAYS,
    hodin: ['hodina', 'hodiny', 'hodin'],
    minut: ['minuta', 'minuty', 'minut'],
    směn: ['směna', 'směny', 'směn'],
    kol: ['kolo', 'kola', 'kol']
};
export const formatDuration = (value, unit = 'dní') => counted(value, UNIT_FORMS[unit] || [unit, unit, unit]);

let injuryCounter = 0;
const newInjuryId = () => {
    injuryCounter = (injuryCounter + 1) % 10000;
    return `inj_${Date.now().toString(36)}${injuryCounter.toString(36)}`;
};

/* Zápis zranenia do denníka: hneď hodí dni liečenia aj čas do smrti.
   `description`, `lethal` a `healingTime` zostávajú kvôli starším postavám. */
export const createInjury = (entry, random) => {
    const heal = rollDuration(entry.heal, random);
    const limit = isLethal(entry) ? rollDuration(entry.limit, random) : null;
    return {
        id: newInjuryId(),
        table: entry.table || null,
        roll: entry.roll ?? null,
        injury: entry.effect,
        description: entry.effect,
        note: entry.note || '',
        lethal: isLethal(entry),
        treated: false,
        limit: limit ? { value: limit.value, unit: limit.unit } : null,
        healPenalty: entry.healPenalty || 0,
        healingDays: heal ? heal.value : null,
        remainingDays: heal ? heal.value : null,
        permanent: entry.heal === 'Trvalé',
        needsCare: Boolean(entry.permanentUnlessTreated),
        cared: false,
        modifiers: entry.mods || [],
        rules: entry.rules || [],
        hurts: entry.hurts || [],
        disease: entry.disease || null,
        healingTime: limit ? formatDuration(limit.value, limit.unit) : heal ? formatDuration(heal.value, heal.unit) : (entry.heal === '-' ? '' : entry.heal)
    };
};

/* Zapísané zranenie slovami: čo to je, čo spôsobuje a ako dlho ešte. */
export const describeInjury = (injury) => {
    const dying = injury.lethal === true ? !injury.treated : injury.lethal === 'Ano';
    const days = Number(injury.remainingDays);
    const hasDays = injury.remainingDays !== null && injury.remainingDays !== undefined && Number.isFinite(days);
    // Staršie zápisy majú názov aj následok v jednej vete.
    const [title, ...effect] = String(injury.injury || injury.description || 'Kritické zranění').split(/:\s+/);
    const time = dying ? `Smrtelné: ${injury.healingTime || 'zbývá málo času'}`
        : injury.permanent ? 'Trvalé'
            : hasDays ? `Hojí se ještě ${formatDuration(days)}`
                : injury.healingTime || 'Bez trvalých následků';
    return {
        title, dying, hasDays,
        note: [...effect.map(text => text.toLocaleLowerCase('cs')), injury.note].filter(Boolean).join('. '),
        time: `${time}${injury.cared && !dying ? ' · v péči' : ''}`
    };
};

/* Zranenie bez trvania a bez smrti („Omráčený“) sa nemusí zapisovať. */
export const isWorthRecording = (entry) => Boolean(entry) && (isLethal(entry) || entry.heal !== '-' );

/* Deň liečenia. Smrteľné neošetrené zranenie sa nehojí; hotové zmizne. Zlomený
   väz, o ktorý sa celý čas nikto nestaral, ostane navždy (str. 197). */
export const healInjuriesOneDay = (char) => {
    const injuries = Array.isArray(char?.criticalInjuries) ? char.criticalInjuries : [];
    const healed = [];
    const lasting = [];
    const next = injuries.flatMap(injury => {
        if (injury.lethal && !injury.treated) return [injury];
        const remaining = Number(injury.remainingDays);
        if (!Number.isFinite(remaining) || injury.remainingDays === null || injury.permanent) return [injury];
        if (remaining <= 1 && injury.needsCare && !injury.cared) {
            lasting.push(injury);
            return [{ ...injury, permanent: true, remainingDays: null, healingTime: 'Trvalé' }];
        }
        if (remaining <= 1) {
            healed.push(injury);
            return [];
        }
        return [{ ...injury, remainingDays: remaining - 1, healingTime: injury.lethal ? injury.healingTime : formatDuration(remaining - 1) }];
    });
    return { char: { ...char, criticalInjuries: next }, healed, lasting };
};

/* Úspešné LÉČENÍ smrteľného zranenia: postava prežije, zranenie sa začne hojiť. */
export const saveLife = (injury) => {
    const days = Number(injury.remainingDays);
    return {
        ...injury,
        treated: true,
        lethal: false,
        limit: null,
        healingTime: injury.permanent ? 'Trvalé' : Number.isFinite(days) && injury.remainingDays !== null ? formatDuration(days) : ''
    };
};

/* Starostlivosť počas hojenia: zvyšok dní na polovicu (raz). */
export const careForInjury = (injury) => {
    const days = Number(injury.remainingDays);
    if (injury.cared || injury.remainingDays === null || !Number.isFinite(days)) return injury;
    const halved = Math.max(1, Math.ceil(days / 2));
    return { ...injury, cared: true, remainingDays: halved, healingTime: formatDuration(halved) };
};

/* Vyradená vlastnosť po LÉČENÍ (Síla, Obratnost) alebo VYSTUPOVÁNÍ (Bystrost,
   Osobnost): obnoví sa toľko bodov, koľko padlo úspechov. */
export const reviveSkillFor = (attributeId) => (['strength', 'agility'].includes(attributeId) ? 'healing' : 'performance');
export const revive = (char, attributeId, successes) => changeAttribute(char, attributeId, Math.max(0, Math.floor(Number(successes) || 0)));

/* Aká tabuľka sa hádže, keď vlastnosť klesne na nulu; null = bez kritického. */
export const criticalForBroken = (attributeId, { selfPushed = false, damageType = 'slash' } = {}) => {
    if (selfPushed || damageType === 'none') return null;
    if (attributeId === 'strength') return ['slash', 'blunt', 'stab', 'other'].includes(damageType) ? damageType : 'slash';
    if (attributeId === 'wits') return 'horror';
    return null;
};

/* --- Helma ----------------------------------------------------------------
   Kritický zásah do lebky (seknutie 65, bodnutie 64, tupé 64–66): hoď triedou
   helmy, jediný ⚔ zmení zranenie na Omráčený a helma je zničená (str. 106). */
export const helmetCanSave = (char, table, roll) => {
    if (isEmptyItem(char?.helmet)) return 0;
    const applies = (table === 'slash' && roll === 65)
        || (table === 'stab' && roll === 64)
        || (table === 'blunt' && roll >= 64 && roll <= 66);
    return applies ? Math.max(0, parseGearValue(char.helmet.rating) ?? 0) : 0;
};

export const rollHelmetSave = (char, table, roll, random) => {
    const dice = helmetCanSave(char, table, roll);
    const values = Array.from({ length: dice }, () => rollDie(6, random));
    const saved = values.includes(6);
    return {
        dice: values,
        saved,
        entry: saved ? findCritical('blunt', 11) : findCritical(table, roll),
        char: saved ? { ...char, helmet: { ...char.helmet, rating: '0', ratingMax: char.helmet.ratingMax || char.helmet.rating } } : char
    };
};

/* --- Rána z milosti -------------------------------------------------------
   Podľa príručky musíš hod na Osobnost POKAZIŤ (súcit ťa nezastaví), potom
   stojí 1 Vůli a 1 bod Osobnosti. Náš Chladnokrevný: I bez hodu, II bez ceny,
   III vráti bod Osobnosti, IV je to útok strachom na okolie. */
export const coupDeGraceRules = (char) => {
    const rank = getTalentRank(char, 'chladnokrevny');
    return {
        rank,
        needsRoll: rank < 1,
        willpowerCost: rank >= 2 ? 0 : 1,
        empathyDamage: rank >= 2 ? 0 : 1,
        empathyGain: rank >= 3 ? 1 : 0,
        fearAttack: rank >= 4,
        dice: getAttribute(char, 'empathy').current,
        affordable: rank >= 2 || (Number(char?.willpower) || 0) >= 1
    };
};

export const performCoupDeGrace = (char, rollValues = null) => {
    const rules = coupDeGraceRules(char);
    if (!rules.affordable) return { char, done: false, reason: 'willpower' };
    // Súcit zvíťazil: jediný úspech znamená, že ruka neposlúchne.
    if (rules.needsRoll && (rollValues || []).includes(6)) return { char, done: false, reason: 'mercy' };
    let next = { ...char, willpower: Math.max(0, (Number(char.willpower) || 0) - rules.willpowerCost) };
    if (rules.empathyDamage) next = changeAttribute(next, 'empathy', -rules.empathyDamage).char;
    if (rules.empathyGain) next = changeAttribute(next, 'empathy', rules.empathyGain).char;
    return { char: next, done: true, rules };
};

/* Čo zranenia práve teraz zakazujú alebo stoja. */
export const injuryRules = (char) => {
    const injuries = Array.isArray(char?.criticalInjuries) ? char.criticalInjuries : [];
    const rules = new Set(injuries.flatMap(injury => injury.rules || []));
    return {
        noTwoHanded: rules.has('twoHanded'),
        slowRun: rules.has('slowRun'),
        immobile: rules.has('prone'),
        dying: injuries.filter(injury => injury.lethal && !injury.treated),
        hurtsOn: (skillId) => injuries.filter(injury => (injury.hurts || []).includes(skillId))
    };
};
