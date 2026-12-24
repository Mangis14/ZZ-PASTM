/* Lektvary zo Zboží: čo sa stane, keď ich vypiješ. Text ostáva v katalógu,
   tu je len účinok na postavu. */
import { ATTRIBUTE_BY_ID, CONDITION_BY_ID, changeAttribute, getAttribute } from './attributes.js';
import { formatDuration } from './criticals.js';
import { rollDie } from './dice.js';
import { addEffect } from './effects.js';
import { createQuarter } from './rest.js';
import { gainWillpower } from '../utils/resources.js';
import { isEmptyItem } from '../utils/gear.js';

const lent = (id, rank, name) => ({ effect: { talent: { id, rank }, note: `Máš talent ${name}` } });

/* tone = farba lektvaru v baňke */
const POTIONS = {
    'Elixír síly': { tone: 'strength', effect: { raise: { attribute: 'strength', value: 1 } } },
    'Elixír rychlosti': { tone: 'agility', effect: { raise: { attribute: 'agility', value: 1 } } },
    'Elixír mazanosti': { tone: 'wits', effect: { raise: { attribute: 'wits', value: 1 } } },
    'Elixír moudrosti': { tone: 'empathy', effect: { raise: { attribute: 'empathy', value: 1 } } },
    'Lektvar léčení': { tone: 'strength', heal: 'strength' },
    'Lektvar vzpružení': { tone: 'agility', heal: 'agility' },
    'Uklidňující lektvar': { tone: 'wits', heal: 'wits' },
    'Opojný lektvar': { tone: 'empathy', heal: 'empathy' },
    'Břichopln': { tone: 'amber', cure: 'hungry', flag: 'ateToday' },
    'Žízněhnal': { tone: 'wits', cure: 'thirsty', flag: 'drankToday' },
    'Dlouhochod': { tone: 'amber', cure: 'sleepy', flag: 'sleptToday' },
    'Medové uhlí': { tone: 'ember', cure: 'cold' },
    'Léčivá voda': { tone: 'pale', wounds: true },
    'Železná šťáva': { tone: 'iron', armor: true, verb: 'Natřít' },
    'Kapky proroctví': { tone: 'will', vision: true },
    'Smrtiklam': { tone: 'strength', ...lent('berserker', 2, 'Berserker II') },
    'Bolezdar': { tone: 'iron', ...lent('odolny_proti_bolesti', 2, 'Odolný proti bolesti II') },
    'Odvar noci': { tone: 'night', effect: { note: 'Vidíš i v noci', bonus: [{ target: 'skill:scouting', activity: 'watch', value: -2, day: true, hint: 'hlídka ve dne' }] } },
    'Lektvar nelhářů': { tone: 'pale', effect: { note: 'Musíš mluvit pravdu', bonus: [{ target: 'skill:manipulation', value: 1 }] } },
    'Dušežár': { tone: 'will', will: true },
    'Nektar života': { tone: 'amber', text: 'Rok nezestárneš.' }
};
const BY_NAME = new Map(Object.entries(POTIONS).map(([name, potion]) => [name.toLocaleLowerCase('cs'), { name, verb: 'Vypít', ...potion }]));
export const POTION_NAMES = Object.keys(POTIONS);
export const potionOf = (item) => BY_NAME.get(String(item?.name || '').trim().toLocaleLowerCase('cs')) || null;

/* Prečo by lektvar teraz neurobil nič. Vypiť sa dá aj tak. */
export const potionWaste = (char, potion) => {
    if (potion.cure && !char.conditions?.[potion.cure]) return `${CONDITION_BY_ID[potion.cure].name} teď nejsi.`;
    if (potion.heal && getAttribute(char, potion.heal).current >= getAttribute(char, potion.heal).max) return `${ATTRIBUTE_BY_ID[potion.heal].name} je plná.`;
    if (potion.wounds && !(char.criticalInjuries || []).some(injury => Number(injury.remainingDays) > 1 && !injury.permanent)) return 'Nemáš zranění, které by se hojilo.';
    if (potion.armor && isEmptyItem(char.armor) && isEmptyItem(char.helmet)) return 'Nemáš na sobě zbroj.';
    return '';
};

const raiseArmor = (char) => {
    const slot = isEmptyItem(char.armor) ? 'helmet' : 'armor';
    const item = char[slot];
    if (isEmptyItem(item)) return { char, text: 'Nemáš na sobě zbroj.' };
    const up = (value) => String((Number(value) || 0) + 1);
    return { char: { ...char, [slot]: { ...item, rating: up(item.rating), ratingMax: up(item.ratingMax || item.rating) } }, text: `${item.name}: zbroj +1` };
};

const halveInjuries = (char) => {
    const names = [];
    const criticalInjuries = (char.criticalInjuries || []).map(injury => {
        const days = Number(injury.remainingDays);
        if (injury.permanent || injury.remainingDays === null || !(days > 1)) return injury;
        const left = Math.ceil(days / 2);
        names.push(`${String(injury.injury || 'zranění').split(':')[0]}: ještě ${formatDuration(left)}`);
        return { ...injury, remainingDays: left, healingTime: injury.lethal ? injury.healingTime : formatDuration(left) };
    });
    return { char: { ...char, criticalInjuries }, text: names.join(', ') || 'Nic se nehojí' };
};

/* Vypitie: nová postava, čo sa stalo (`lines`), prípadná hodená k3
   a vlastnosť, ktorá klesla na nulu. `potion.seen` = účinok skrytého lektvaru je skrytý tiež. */
export const drinkPotion = (char, potion, random) => {
    const done = (next, lines, extra = {}) => ({ char: next, lines: lines.filter(Boolean), die: null, broken: null, ...extra });
    if (potion.effect) return done(addEffect(char, { kind: 'potion', name: potion.name, seen: potion.seen, unit: 'quarter', ...potion.effect }), [
        potion.effect.raise && `${ATTRIBUTE_BY_ID[potion.effect.raise.attribute].name} +${potion.effect.raise.value} na čtvrtden`,
        potion.effect.note
    ]);
    if (potion.heal) {
        const die = rollDie(3, random);
        const healed = changeAttribute(char, potion.heal, die);
        const gained = healed.after - healed.before;
        return done(healed.char, [`${ATTRIBUTE_BY_ID[potion.heal].name} ${gained ? `+${gained}` : 'už byla plná'}`], { die });
    }
    if (potion.cure) {
        const had = Boolean(char.conditions?.[potion.cure]);
        return done({
            ...char,
            conditions: { ...char.conditions, [potion.cure]: false },
            quarter: potion.flag ? { ...createQuarter(), ...char.quarter, [potion.flag]: true } : char.quarter
        }, [had ? `${CONDITION_BY_ID[potion.cure].name} už nejsi` : potion.flag ? `${CONDITION_BY_ID[potion.cure].name} dnes nebudeš` : 'Příjemně tě zahřálo']);
    }
    if (potion.wounds) { const result = halveInjuries(char); return done(result.char, [result.text]); }
    if (potion.armor) { const result = raiseArmor(char); return done(result.char, [result.text]); }
    if (potion.vision) {
        const fallen = changeAttribute(char, 'wits', -getAttribute(char, 'wits').current);
        return done(fallen.char, ['Zeptej se. Vypravěč ti ukáže vidinu', 'Bystrost 0'], { broken: fallen.broken ? 'wits' : null });
    }
    if (potion.will) {
        const die = rollDie(3, random);
        const lit = addEffect(char, { kind: 'potion', name: potion.name, seen: potion.seen, unit: 'turn', will: true, note: 'Nevyužitá Vůle po směně zmizí' });
        const gain = gainWillpower(lit.willpower, die);
        return done({ ...lit, willpower: gain.value }, [`Vůle +${gain.gained} na jednu směnu`], { die });
    }
    return done(char, [potion.text]);
};
