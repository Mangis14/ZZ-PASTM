/* Odpočinok, čas a stavy. Domáce pravidlo má prednosť: odpočinok aj spánok
   dopĺňajú len +1 ku každej vlastnosti; krátky odpočinok raz za čtvrtden. */
import { ATTRIBUTES, ATTRIBUTE_IDS, CONDITIONS, brokenAttributes, changeAttribute, getAttribute } from './attributes.js';
import { RESOURCE_STEPS, rollResourceDie } from './dice.js';
import { tickEffects } from './effects.js';
import { isSick } from './hazards.js';

export const QUARTERS = [
    { id: 0, name: 'Ráno', when: 'ráno', label: 'Ranní čtvrtden', icon: 'sunrise' },
    { id: 1, name: 'Den', when: 'přes den', label: 'Denní čtvrtden', icon: 'sun' },
    { id: 2, name: 'Večer', when: 'večer', label: 'Večerní čtvrtden', icon: 'sunset' },
    { id: 3, name: 'Noc', when: 'v noci', label: 'Noční čtvrtden', icon: 'moon' }
];

/* Krátky odpočinok (domáce pravidlo): vlastnosť ↔ zdroj. */
export const SHORT_REST = [
    { attribute: 'strength', supply: 'food', label: 'Jídlo' },
    { attribute: 'agility', supply: 'water', label: 'Voda' },
    { attribute: 'wits', supply: 'tobacco', label: 'Tabák nebo čaj' },
    { attribute: 'empathy', supply: 'alcohol', label: 'Alkohol' }
];

export const dieSides = (value) => {
    const match = String(value ?? '').match(/(\d+)/);
    const sides = match ? Number(match[1]) : 0;
    return RESOURCE_STEPS.includes(sides) ? sides : 0;
};
export const dieLabel = (sides) => (sides ? `K${sides}` : 0);

/* Nemoc sa správa ako stav: kým trvá, Síla ani Obratnost sa nevracajú (str. 114). */
export const SICKNESS = { id: 'sick', name: 'Nemocný', blocks: ['strength', 'agility'], effect: 'Neobnovuješ Sílu ani Obratnost. Každý den hod na nemoc.', broken: { strength: 'Když se do dne neuzdravíš, zemřeš.' } };

const activeConditions = (char) => [...CONDITIONS.filter(condition => char?.conditions?.[condition.id]), ...(isSick(char) ? [SICKNESS] : [])];
/* Stav, ktorý bráni obnove vlastnosti (Příručka str. 111). */
export const blockedBy = (char, attributeId) => activeConditions(char).filter(condition => condition.blocks.includes(attributeId));
/* Stavy, v ktorých je vyradenie touto vlastnosťou horšie než inokedy. */
export const brokenDangers = (char, attributeId) => activeConditions(char).filter(condition => condition.broken?.[attributeId]);

/* Hod kostkou zdroje a zápis do zásob. */
export const useSupply = (char, supplyId, random) => {
    const sides = dieSides(char?.consumables?.[supplyId]);
    if (!sides) return { char, result: null };
    const result = rollResourceDie(sides, random);
    return {
        char: { ...char, consumables: { ...char.consumables, [supplyId]: dieLabel(result.nextSides) } },
        result: { ...result, supply: supplyId }
    };
};

/* Krátky odpočinok: hod na zdroj a +1 k jeho vlastnosti bez ohľadu na výsledok.
   Vlastnosť na nule odpočinok nevráti, vyradeného musí najprv niekto zdvihnúť. */
export const shortRest = (char, attributeId, random) => {
    const link = SHORT_REST.find(item => item.attribute === attributeId);
    if (!link) return { char, ok: false, reason: 'unknown' };
    if (char?.quarter?.shortRestUsed) return { char, ok: false, reason: 'used' };
    if (getAttribute(char, attributeId).current <= 0) return { char, ok: false, reason: 'broken', link };
    if (!dieSides(char?.consumables?.[link.supply])) return { char, ok: false, reason: 'empty', link };
    const blocked = blockedBy(char, attributeId);
    const used = useSupply(char, link.supply, random);
    const recovered = blocked.length > 0
        ? { char: used.char, before: getAttribute(char, attributeId).current, after: getAttribute(char, attributeId).current }
        : changeAttribute(used.char, attributeId, 1);
    return {
        ok: true,
        link,
        blocked,
        supply: used.result,
        recovered: recovered.after - recovered.before,
        char: { ...recovered.char, quarter: { ...recovered.char.quarter, shortRestUsed: true } }
    };
};

/* Odpočinok alebo spánok na celý čtvrtden: +1 ku všetkým vlastnostiam,
   ktoré neblokuje stav a ktoré nie sú na nule (vyradenú postavu musí najprv
   niekto postaviť na nohy). Spánok zruší ospalosť. */
export const restQuarter = (char, { sleep = false, amount = 1 } = {}) => {
    let next = char;
    const changes = [];
    const skipped = [];
    ATTRIBUTE_IDS.forEach(id => {
        const { current, max } = getAttribute(char, id);
        if (max === 0 || current >= max) return;
        if (current <= 0) {
            skipped.push({ attribute: id, reason: 'broken' });
            return;
        }
        const conditions = blockedBy(sleep ? { ...char, conditions: { ...char.conditions, sleepy: false } } : char, id);
        if (conditions.length > 0) {
            skipped.push({ attribute: id, reason: 'condition', conditions });
            return;
        }
        const result = changeAttribute(next, id, amount);
        next = result.char;
        changes.push({ attribute: id, gained: result.after - result.before });
    });
    if (sleep && next.conditions?.sleepy) {
        next = { ...next, conditions: { ...next.conditions, sleepy: false } };
        changes.push({ condition: 'sleepy' });
    }
    return { char: next, changes, skipped };
};

/* Vyradený a bez pomoci: po k6 hodinách 1 bod späť (str. 108). */
export const recoverAlone = (char) => {
    const broken = brokenAttributes(char);
    let next = char;
    broken.forEach(id => { next = changeAttribute(next, id, 1).char; });
    return { char: next, recovered: broken };
};

/* Stavy si berú daň na konci dňa: smäd −1 Síla a Obratnost, nevyspanie −1 Bystrost,
   hlad −1 Síla raz za týždeň. */
export const applyDailyConditions = (char) => {
    let next = char;
    const effects = [];
    const hit = (attribute, condition) => {
        const result = changeAttribute(next, attribute, -1);
        if (result.before !== result.after) effects.push({ attribute, condition, broken: result.broken });
        next = result.char;
    };
    if (char?.conditions?.thirsty) {
        hit('strength', 'thirsty');
        hit('agility', 'thirsty');
    }
    if (char?.conditions?.sleepy) hit('wits', 'sleepy');
    if (char?.conditions?.hungry) {
        const days = (Number(char?.quarter?.hungryDays) || 0) + 1;
        if (days % 7 === 0) hit('strength', 'hungry');
        next = { ...next, quarter: { ...next.quarter, hungryDays: days } };
    } else if (next?.quarter?.hungryDays) {
        next = { ...next, quarter: { ...next.quarter, hungryDays: 0 } };
    }
    return { char: next, effects };
};

export const createQuarter = () => ({
    shortRestUsed: false,
    luckUsed: false,
    cookUsed: false,
    snackUsed: false,
    activity: null,
    restful: false,
    ateToday: false,
    drankToday: false,
    sleptToday: false,
    marchedToday: 0,
    marchedNow: false,
    mustRest: false,
    hungryDays: 0
});

/* Posun o čtvrtden. Na prelome noc → ráno sa vyhodnotí deň: kto nejedol, je
   hladný; kto nepil, smädný; kto nespal, ospalý (str. 111). `track` = false
   vypne automatické stavy (hráč si ich označuje sám). */
export const advanceQuarter = (char, { track = true } = {}) => {
    const current = Math.max(0, Math.min(3, Number(char?.timeOfDay) || 0));
    const timeOfDay = (current + 1) % 4;
    const newDay = timeOfDay === 0;
    const quarter = { ...createQuarter(), ...(char?.quarter || {}) };
    let next = {
        ...char,
        timeOfDay,
        day: (Number(char?.day) || 1) + (newDay ? 1 : 0),
        quarter: { ...quarter, shortRestUsed: false, luckUsed: false, cookUsed: false, snackUsed: false, activity: null, restful: false, marchedNow: false, mustRest: false }
    };
    const events = [];
    ['quarter', ...(newDay ? ['day'] : [])].forEach(unit => {
        const ticked = tickEffects(next, unit);
        next = ticked.char;
        ticked.ended.forEach(effect => events.push({ type: 'effect', name: effect.name }));
    });
    if (newDay && track) {
        const conditions = { ...next.conditions };
        if (!quarter.ateToday && !conditions.hungry) { conditions.hungry = true; events.push({ type: 'condition', id: 'hungry' }); }
        if (!quarter.drankToday && !conditions.thirsty) { conditions.thirsty = true; events.push({ type: 'condition', id: 'thirsty' }); }
        if (!quarter.sleptToday && !conditions.sleepy) { conditions.sleepy = true; events.push({ type: 'condition', id: 'sleepy' }); }
        // Daň sa platí až za stavy, ktoré trvali už predtým.
        const paid = applyDailyConditions(next);
        next = { ...paid.char, conditions };
        paid.effects.forEach(effect => events.push({ type: 'damage', ...effect }));
    }
    if (newDay) {
        next = { ...next, quarter: { ...next.quarter, ateToday: false, drankToday: false, sleptToday: false, marchedToday: 0 } };
    }
    return { char: next, timeOfDay, newDay, events };
};

/* Zjesť / napiť sa: hod na kostku zdroje, zruší hlad alebo smäd. */
export const consume = (char, supplyId, random) => {
    const used = useSupply(char, supplyId, random);
    if (!used.result) return { char, result: null };
    const condition = supplyId === 'food' ? 'hungry' : supplyId === 'water' ? 'thirsty' : null;
    const flag = supplyId === 'food' ? 'ateToday' : supplyId === 'water' ? 'drankToday' : null;
    const next = {
        ...used.char,
        conditions: condition ? { ...used.char.conditions, [condition]: false } : used.char.conditions,
        quarter: flag ? { ...createQuarter(), ...used.char.quarter, [flag]: true } : used.char.quarter
    };
    return { char: next, result: used.result, cleared: Boolean(condition && char.conditions?.[condition]) };
};

export const attributeName = (id) => ATTRIBUTES.find(attribute => attribute.id === id)?.name || id;
