/* Rozpoznanie druhu zbrane z názvu, vlastností a váhy (tvar položky batohu). */
import { parseGearValue } from '../utils/items.js';
import { getAttribute } from './attributes.js';

const lower = (value) => String(value ?? '').toLocaleLowerCase('cs');

/* Holé päste ako zbraň – útok „Úder pěstí / kopnutí“ (Příručka str. 92). */
export const UNARMED = { id: 'unarmed', name: 'Holé ruce', kind: 'weapon', bonus: '', damage: '1', range: 'Paže', hands: '1', properties: 'tupá', weight: 0, unarmed: true };

export const weaponTraits = (item) => {
    const name = lower(item?.name);
    const properties = lower(item?.properties);
    const hands = lower(item?.hands);
    const weight = Number(item?.weight);
    const heavyByProperty = /těžká/.test(properties);
    const bow = /\bluk|luk\b/.test(name) || /luk/.test(name);
    const crossbow = /kuš/.test(name);
    const sling = /prak/.test(name);
    const blowgun = /foukačk/.test(name);
    const spearThrown = /oštěp|harpun/.test(name);
    const thrown = spearThrown || /vrhac/.test(name);
    const ranged = Boolean(item?.ranged) || bow || crossbow || sling || blowgun || thrown;
    return {
        unarmed: Boolean(item?.unarmed),
        ranged,
        melee: !ranged,
        bow,
        crossbow,
        sling,
        blowgun,
        thrown,
        spearThrown,
        needsAmmo: bow || crossbow || blowgun,
        ammoKind: crossbow || blowgun ? 'bolts' : bow ? 'arrows' : null,
        sword: /meč|šavl|tesák|bastard|kord|rapír/.test(name),
        axe: /seker|sekyr/.test(name),
        spear: /kopí|halapart|píka|trojzub/.test(name),
        knife: /nůž|nože|dýk/.test(name),
        staff: /(^|\s)h(ů|o)l/.test(name),
        blunt: /tup/.test(properties) || Boolean(item?.unarmed),
        edged: /sečn/.test(properties),
        pointed: /bodn/.test(properties),
        parrying: /odráž/.test(properties),
        hooked: /zahnut/.test(properties),
        twoHanded: /^\s*2/.test(hands),
        heavy: heavyByProperty || weight >= 2,
        light: !heavyByProperty && Number.isFinite(weight) && weight <= 0.5,
        longbow: bow && /dlouh/.test(name)
    };
};

export const weaponDice = (item) => Math.max(0, parseGearValue(item?.bonus) ?? 0);
export const weaponDamage = (item) => Math.max(0, parseGearValue(item?.damage) ?? 0);

/* Válečný luk (Zboží): Obratnost sa hádže najviac do výšky Síly a Střelba do výšky
   Svalov. `active` = pravidlo hráčovi práve niečo berie. */
export const strengthLimit = (char, item) => {
    if (!/kolik máš sílu/i.test(item?.properties || '')) return null;
    const base = getAttribute(char, 'strength').current;
    const level = Math.max(0, Number(char?.skills?.might) || 0);
    return { base, level, active: getAttribute(char, 'agility').current > base || (Number(char?.skills?.marksmanship) || 0) > level };
};
/* Zboží mu píše bonus „+X“ a zranění „X+1“: je to úprava obyčajného luku. */
export const isUnfinished = (item) => item?.kind === 'weapon' && /x/i.test(`${item.bonus || ''}${item.damage || ''}`);

/* Aké typy útokov sa dajú touto zbraňou urobiť. Bez vlastností dovolíme všetko –
   ručne zapísaná zbraň nesmie hráča zablokovať. */
export const attackTypesFor = (item) => {
    const traits = weaponTraits(item);
    if (traits.unarmed) return ['punch'];
    if (traits.ranged) return ['shoot'];
    const types = [];
    if (traits.edged || traits.blunt) types.push('slash');
    if (traits.pointed) types.push('stab');
    return types.length > 0 ? types : ['slash', 'stab'];
};

/* Tabuľka kritického zranenia podľa zbrane a útoku (Příručka str. 92, 98). */
export const critTableFor = (item, attackType) => {
    const traits = weaponTraits(item);
    if (attackType === 'stab') return 'stab';
    if (attackType === 'shoot') return traits.sling ? 'blunt' : traits.axe ? 'slash' : 'stab';
    if (attackType === 'punch') return 'blunt';
    return traits.edged || !traits.blunt ? 'slash' : 'blunt';
};
