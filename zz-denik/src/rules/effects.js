/* Dočasné účinky: lektvar, kouzlo, světlo, jed na zbrani aj vlastná poznámka.
   Každý má jednotku času a sám vyprší; čas posúva kolo boja, směna, čtvrtden
   a deň. Čisté funkcie – ukladá ich state/actions/effects.js.

   Účinek: { id, kind, name, unit, left, note?, bonus?: [{ target, value?, die?, damage?, activity?, day? }],
             raise?: { attribute, value }, talent?: { id, rank }, will?: { before },
             supply?, poison?: { type, potency }, weapon? } */
import { ATTRIBUTE_BY_ID, SKILLS, getAttribute } from './attributes.js';
import { SOURCE } from './sources.js';
import { DAYS, counted } from '../utils/format.js';

export const UNITS = [
    { id: 'roll', label: 'Příští hod', end: 'na příští hod' },
    { id: 'round', label: 'Kola', forms: ['kolo', 'kola', 'kol'], end: 'do konce kola' },
    { id: 'turn', label: 'Směny', forms: ['směnu', 'směny', 'směn'], end: 'do konce směny' },
    { id: 'quarter', label: 'Čtvrtdny', forms: ['čtvrtden', 'čtvrtdny', 'čtvrtdnů'], end: 'do konce čtvrtdne' },
    { id: 'day', label: 'Dny', forms: DAYS, end: 'do konce dne' },
    { id: 'free', label: 'Napořád', end: 'dokud to nezrušíš' }
];
const UNIT_BY_ID = Object.fromEntries(UNITS.map(unit => [unit.id, unit]));
/* Kratšie trvanie skončí, len čo ubehne dlhší úsek času. Boj sám nič neodpočíta,
   ale jeho koncom sa končia kolá. */
const SHORTER = { round: [], fight: ['round'], turn: ['round'], quarter: ['round', 'turn'], day: [] };

export const effectsOf = (char, kind) => (Array.isArray(char?.effects) ? char.effects : []).filter(effect => !kind || effect.kind === kind);

export const effectTime = ({ unit, left }) => {
    const info = UNIT_BY_ID[unit] || UNIT_BY_ID.free;
    if (!info.forms || left <= 1) return info.end;
    return `ještě ${counted(left, info.forms)}`;
};

const raiseBy = (char, { attribute, value }) => {
    const { current, max } = getAttribute(char, attribute);
    const top = Math.max(0, max + value);
    return { ...char, attributes: { ...char.attributes, [attribute]: { ...char.attributes[attribute], max: top, current: Math.max(0, Math.min(top, current + Math.max(0, value))) } } };
};

/* Vráti, čo účinok postave požičal. Vyprchanie nikoho nevyradí. */
const undoEffect = (char, effect) => {
    let next = char;
    if (effect.raise) next = raiseBy(next, { attribute: effect.raise.attribute, value: -effect.raise.value });
    if (effect.will) next = { ...next, willpower: Math.min(Number(next.willpower) || 0, effect.will.before) };
    return next;
};

const newId = () => `eff-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/* Čo je „to isté“: na jednej zbrani je len jeden jed, nepomenovaný účinok sa
   pozná podľa toho, čo robí, ostatné podľa mena. */
const identity = ({ kind, name, weapon, unnamed, bonus, note }) => (
    kind === 'venom' ? `venom ${weapon}` : `${kind} ${name} ${unnamed ? JSON.stringify([bonus, note]) : ''}`
);

/* Druhá dávka toho istého sa nesčítava, len obnoví trvanie. */
export const addEffect = (char, effect) => {
    const entry = { id: newId(), kind: 'custom', unit: 'quarter', left: 1, ...effect };
    const same = effectsOf(char).find(item => identity(item) === identity(entry));
    if (same) return { ...char, effects: effectsOf(char).map(item => (item.id === same.id ? { ...entry, id: item.id, raise: item.raise, will: item.will } : item)) };
    if (entry.will) entry.will = { before: Number(char.willpower) || 0 };
    const next = entry.raise ? raiseBy(char, entry.raise) : char;
    return { ...next, effects: [...effectsOf(next), entry] };
};

export const removeEffect = (char, id) => {
    const effect = effectsOf(char).find(item => item.id === id);
    if (!effect) return char;
    return undoEffect({ ...char, effects: effectsOf(char).filter(item => item.id !== id) }, effect);
};

/* Ubehol jeden úsek času. Vráti postavu a zoznam toho, čo vyprchalo. */
export const tickEffects = (char, unit) => {
    const ended = [];
    let moved = false;
    const kept = effectsOf(char).flatMap(effect => {
        const over = SHORTER[unit]?.includes(effect.unit);
        if (!over && effect.unit !== unit) return [effect];
        moved = true;
        const left = over ? 0 : (Number(effect.left) || 1) - 1;
        if (left > 0) return [{ ...effect, left }];
        ended.push(effect);
        return [];
    });
    if (!moved) return { char, ended };
    return { char: ended.reduce(undoEffect, { ...char, effects: kept }), ended };
};

/* Požičaný talent (Smrtiklam, Bolezdar) platí namiesto nižšieho vlastného. */
export const lentTalentRank = (char, sameTalent) => effectsOf(char).reduce((best, effect) => (
    effect.talent && sameTalent(effect.talent.id) ? Math.max(best, Number(effect.talent.rank) || 0) : best
), 0);

/* Na čo sa dá účinok naviazať. */
export const EFFECT_TARGETS = [
    { id: 'all', label: 'Všechny hody' },
    { id: 'attack', label: 'Útok' },
    { id: 'parry', label: 'Odražení' },
    { id: 'dodge', label: 'Úhyb' },
    ...Object.values(ATTRIBUTE_BY_ID).map(attribute => ({ id: `attribute:${attribute.id}`, label: attribute.name })),
    ...Object.values(SKILLS).map(skill => ({ id: `skill:${skill.id}`, label: skill.name }))
];
const TARGET_LABEL = Object.fromEntries(EFFECT_TARGETS.map(target => [target.id, target.label]));

/* Účinok na jeden hod sa hodom minie. */
export const effectsSpentBy = (char, modifiers) => effectsOf(char).filter(effect => (
    effect.unit === 'roll' && modifiers.some(modifier => modifier.on && modifier.id.startsWith(`effect-${effect.id}-`))
));

const fits = (target, { kind, skill, attribute }) => (
    target === 'all' || target === kind || target === `skill:${skill}` || target === `attribute:${attribute}`
);

const sign = (value) => (value > 0 ? `+${value}` : `−${Math.abs(value)}`);
const bonusText = (bonus) => [bonus.value && sign(bonus.value), bonus.die && `+k${bonus.die}`, bonus.damage && `${sign(bonus.damage)} zranění`].filter(Boolean).join(', ');

/* Čo účinok robí, jednou vetou bez trvania. */
export const effectText = (effect) => [
    effect.raise && `${ATTRIBUTE_BY_ID[effect.raise.attribute].name} ${sign(effect.raise.value)}`,
    ...(effect.bonus || []).map(bonus => `${TARGET_LABEL[bonus.target]} ${bonusText(bonus)}${bonus.hint ? ` (${bonus.hint})` : ''}`),
    effect.note
].filter(Boolean).join('. ');

/* Modifikátory do prípravy hodu. */
export const effectModifiers = (char, ctx) => effectsOf(char).flatMap(effect => (effect.bonus || []).flatMap((bonus, index) => {
    if (!fits(bonus.target, ctx)) return [];
    if (bonus.day && Number(char.timeOfDay) > 1) return [];
    return [{
        id: `effect-${effect.id}-${index}`, label: effect.name, hint: effectTime(effect), source: SOURCE.manual,
        value: bonus.value || 0, die: bonus.die || 0, ...(bonus.damage ? { damage: bonus.damage } : {}),
        on: bonus.activity ? ctx.activity === bonus.activity : true
    }];
}));

/* --- Svetlo --------------------------------------------------------------- */

/* Podľa Zboží: čo svieti, ako ďaleko a čo pri tom ubúda. */
export const LIGHTS = {
    torch: { id: 'torch', name: 'Pochodeň', range: 'na krátkou vzdálenost', unit: 'turn', supply: 'torches' },
    'Svíčka, lojová': { name: 'Svíčka', range: 'na délku paže', unit: 'quarter', burns: 'self' },
    'Lampička, olejová': { name: 'Olejová lampička', range: 'na krátkou vzdálenost, jen uvnitř', unit: 'quarter', burns: 'Olej, lampový' },
    'Lucerna': { name: 'Lucerna', range: 'na krátkou vzdálenost', unit: 'quarter', burns: 'Olej, lampový' }
};
export const lightOf = (item) => LIGHTS[String(item?.name || '').trim()] || null;

/* --- Kúzla ---------------------------------------------------------------- */

/* „jeden čtvrtden za každý stupeň síly kouzla“ → { unit: 'quarter', left: sila }.
   V časti textov je „za úroveň“ až v popise, preto sa pozrie aj tam. */
const PER_LEVEL = /^\s*\(za úroveň\)|(?:směnu|den|kolo|čtvrtden|čtvrtdne) za (?:každou )?úroveň/u;
export const spellDuration = (duration, power = 1, description = '', will = 1) => {
    // Magický maják „směna/čtvrtden“: dlhší čas je od druhej Vůle.
    const [short, long = short] = String(duration || '').toLocaleLowerCase('cs').split('/');
    const text = will >= 2 ? long : short;
    const times = /za (?:každ|úrove)/.test(text) || PER_LEVEL.test(description) ? Math.max(1, Number(power) || 1) : 1;
    if (/okamž|různ|speciál/.test(text) && !/čtvrtden|směn|kolo/.test(text)) return null;
    if (/permanent/.test(text)) return { unit: 'free', left: 1 };
    if (/rok/.test(text)) return { unit: 'day', left: 365 };
    if (/týden/.test(text)) return { unit: 'day', left: 7 };
    if (/směn/.test(text)) return { unit: 'turn', left: times };
    if (/čtvrtden/.test(text)) return { unit: 'quarter', left: times };
    if (/kolo|kola/.test(text)) return { unit: 'round', left: times };
    if (/den|dny|dní/.test(text)) return { unit: 'day', left: times };
    return null;
};
