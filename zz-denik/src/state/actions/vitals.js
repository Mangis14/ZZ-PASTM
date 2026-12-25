/* Vlastnosti, stavy, Vôľa, Skúsenosti, zásoby a peniaze. */
import { ATTRIBUTE_BY_ID, CONDITION_BY_ID, changeAttribute, getAttribute } from '../../rules/attributes.js';
import { consume, useSupply } from '../../rules/rest.js';
import { getTalentRank } from '../../utils/talents.js';
import { effectiveWillpower, hasPsychicPower } from '../../utils/kinModel.js';
import { adjustSupply, EXPERIENCE_MAX, supplyRoom, WILLPOWER_MAX, clampExperience, clampWillpower } from '../../utils/resources.js';
import { counted, RAW_FOOD, willPrice } from '../../utils/format.js';
import { formatCoins, settlePurse } from '../../utils/money.js';
import { buzz, tap } from '../../native/haptics.js';
import { playCoins, playHurt } from '../../ui/sound.js';
import { getChar, updateChar } from '../characters.js';
import { logEvent, logTally } from '../chronicle.js';
import { openLayer, toast } from '../ui.js';

const signed = (value) => (value > 0 ? `+${value}` : `−${Math.abs(value)}`);

export const SUPPLIES = [
    { id: 'food', name: 'Jídlo', accusative: 'jídlo', icon: 'Meat' },
    { id: 'water', name: 'Voda', accusative: 'vodu', icon: 'Droplets' },
    { id: 'arrows', name: 'Šípy', accusative: 'šípy', icon: 'Arrow' },
    { id: 'torches', name: 'Pochodně', accusative: 'pochodně', icon: 'Torch' },
    { id: 'alcohol', name: 'Alkohol', accusative: 'alkohol', icon: 'Wine' },
    { id: 'tobacco', name: 'Tabák a čaj', accusative: 'tabák nebo čaj', icon: 'Cigarette' }
];
export const SUPPLY_BY_ID = Object.fromEntries(SUPPLIES.map(supply => [supply.id, supply]));

/* Zápis hodnoty na cestu „attributes.strength.max“. */
export const setPath = (char, path, value) => {
    const parts = path.split('.');
    const next = { ...char };
    let target = next;
    let source = char;
    parts.slice(0, -1).forEach(key => {
        const inner = source?.[key];
        target[key] = Array.isArray(inner) ? [...inner] : { ...(inner || {}) };
        target = target[key];
        source = inner;
    });
    const last = parts[parts.length - 1];
    target[last] = path === 'willpower' ? clampWillpower(value) : path === 'experience' ? clampExperience(value) : value;
    return next;
};

export const setField = (path, value, options = {}) => updateChar(char => setPath(char, path, value), { merge: `field:${path}`, ...options });

/* --- Vlastnosti ----------------------------------------------------------- */

/* Čo môže postava urobiť, keď vlastnosť klesne na nulu (naše talenty). */
export const brokenOptions = (char, attribute, { exact = true } = {}) => {
    const options = [];
    const state = char.talentState || {};
    const berserker = getTalentRank(char, 'berserker');
    if (berserker > 0 && !state.berserkerUsedThisFight) options.push({ id: 'berserker', rank: berserker });
    const tough = getTalentRank(char, 'odolny_proti_bolesti');
    const uses = Number(state.painResistUsesThisFight) || 0;
    if (attribute === 'strength' && tough > 0 && exact && (tough >= 2 || uses < 1)) options.push({ id: 'painResist', rank: tough });
    return options;
};

/* Zmení vlastnosť o `delta`. Pri páde na nulu otvorí list „Vyřazen“. */
export const adjustAttribute = (id, delta, { reason = '', damageType = null, selfPushed = false, silent = false, note, merge } = {}) => {
    const char = getChar();
    const before = getAttribute(char, id);
    const result = changeAttribute(char, id, delta);
    const change = result.after - result.before;
    if (!change) return { ...result, change: 0 };

    const name = ATTRIBUTE_BY_ID[id].name;
    updateChar(result.char, { label: `${name} ${signed(change)}`, merge: merge === undefined ? `attr:${id}` : merge });
    logTally(change < 0 ? 'damage' : 'heal', `attr:${id}:${reason}`, change, total => `${name} ${signed(total)}${reason ? ` – ${reason}` : ''}`);
    if (change < 0 && !silent) {
        playHurt();
        tap(change < -1 ? 'heavy' : 'medium');
    }
    if (id === 'strength' && change < 0) owePain(-change);
    if (result.broken) {
        buzz('error');
        openLayer('broken', { attribute: id, damageType, selfPushed, note, exact: before.current + delta === 0 });
    }
    return { ...result, change };
};

/* Odolný proti bolesti III: za každé zranenie Sily bod inam, aj za to zo štěstí,
   z hladu alebo z nemoci. Kam, vyberie hráč (parts/PainPoints.jsx); čo sa nemá
   kam vojsť, prepadne. */
const setPain = (points) => updateChar(char => ({ ...char, talentState: { ...char.talentState, painPoints: Math.max(0, points) } }), { merge: 'pain' });
export const owePain = (points) => {
    if (points < 1 || getTalentRank(getChar(), 'odolny_proti_bolesti') < 3) return;
    const room = ['agility', 'wits', 'empathy'].reduce((sum, id) => { const { current, max } = getAttribute(getChar(), id); return sum + max - current; }, 0);
    setPain(Math.min(room, (Number(getChar().talentState?.painPoints) || 0) + points));
};
export const usePainPoint = (id) => {
    if (!(getChar().talentState?.painPoints > 0)) return;
    adjustAttribute(id, 1, { reason: 'Odolný proti bolesti' });
    setPain(getChar().talentState.painPoints - 1);
};
export const dropPain = () => setPain(0);

export const setAttributeMax = (id, max) => updateChar(char => {
    const { current } = getAttribute(char, id);
    const before = getAttribute(char, id).max;
    const next = Math.max(0, Math.min(10, max));
    return {
        ...char,
        attributes: { ...char.attributes, [id]: { ...char.attributes[id], max: next, current: current === before ? next : Math.min(current, next) } }
    };
}, { merge: `max:${id}` });

/* Zúrivosť zdvihne postavu, až keď je v ďalšom kole na rade. */
export const igniteBerserker = (attribute) => {
    const rank = getTalentRank(getChar(), 'berserker');
    updateChar(char => ({
        ...char, talentState: { ...char.talentState, isBerserking: true, berserkerUsedThisFight: true, berserkerRise: { attribute, points: rank } }
    }), { label: 'Běsnění' });
    logEvent('talent', 'Běsnění');
    buzz('warning');
    if (!getChar().combat?.active) riseBerserker();
};
export const riseBerserker = () => {
    const rise = getChar().talentState?.berserkerRise;
    if (!rise) return;
    updateChar(char => ({ ...changeAttribute(char, rise.attribute, rise.points).char, talentState: { ...char.talentState, berserkerRise: null } }), { merge: 'round' });
    logEvent('talent', `Běsnění – ${ATTRIBUTE_BY_ID[rise.attribute].name} +${rise.points}`);
};

/* Keď talent zabráni zraneniu zo štěstí, bod Vôle za tú lebku nepatrí.
   `gained` = koľko Vôle za štěstí naozaj pribudlo (pri plnej nič). */
export const resistPain = ({ gained = 0 } = {}) => {
    const back = Math.min(1, Math.max(0, gained));
    updateChar(char => {
        const healed = changeAttribute(char, 'strength', 1).char;
        return {
            ...healed,
            willpower: Math.max(0, (Number(healed.willpower) || 0) - back),
            talentState: { ...healed.talentState, painResistUsesThisFight: (Number(healed.talentState?.painResistUsesThisFight) || 0) + 1 }
        };
    }, { label: 'Odolný proti bolesti' });
    logEvent('talent', `Odolný proti bolesti – Síla zůstala na 1${back ? ', bez bodu Vůle za štěstí' : ''}`);
    buzz('success');
};

/* Pomoc druhého: toľko bodov späť, koľko mal léčitel úspechov. */
export const reviveAttribute = (id, successes) => {
    adjustAttribute(id, successes, { reason: 'pomoc', merge: null });
    buzz('success');
};

/* Nezlomný (Ork): Vůle hneď postaví na nohy. */
export const standUnbroken = (id, spent) => {
    if (!spendWillpower(spent, 'Nezlomný')) return;
    const points = effectiveWillpower(spent, hasPsychicPower(getChar()));
    adjustAttribute(id, points, { reason: 'Nezlomný', merge: null });
    buzz('success');
};

/* --- Stavy ---------------------------------------------------------------- */

export const toggleCondition = (id) => {
    const active = !getChar().conditions?.[id];
    const condition = CONDITION_BY_ID[id];
    updateChar(char => ({ ...char, conditions: { ...char.conditions, [id]: active } }), { label: condition.name });
    logEvent('condition', active ? condition.name : `${condition.name} – pryč`);
    tap(active ? 'medium' : 'light');
    return active;
};

/* --- Vůle a zkušenosti ---------------------------------------------------- */

const adjustCounter = (key, max, name) => (delta, reason = '') => {
    const before = Number(getChar()[key]) || 0;
    const after = Math.max(0, Math.min(max, before + delta));
    if (after === before) return 0;
    updateChar(char => ({ ...char, [key]: after }), { label: reason || `${name} ${signed(after - before)}`, merge: `count:${key}` });
    logTally(key, `${key}:${reason}`, after - before, total => `${name} ${signed(total)}${reason ? ` – ${reason}` : ''}`);
    return after - before;
};
export const adjustWillpower = adjustCounter('willpower', WILLPOWER_MAX, 'Vůle');
export const adjustExperience = adjustCounter('experience', EXPERIENCE_MAX, 'Zkušenosti');

export const spendWillpower = (amount, reason) => {
    if ((Number(getChar().willpower) || 0) < amount) {
        toast(`Na to potřebuješ ${willPrice(amount)}.`, 'error');
        return false;
    }
    adjustWillpower(-amount, reason);
    return true;
};

/* --- Zásoby --------------------------------------------------------------- */

export const stepSupply = (id, delta) => {
    updateChar(char => ({
        ...char,
        consumables: { ...char.consumables, [id]: adjustSupply(char.consumables?.[id], delta) }
    }), { label: SUPPLY_BY_ID[id]?.name, merge: `supply:${id}` });
};

/* Hod kostkou zdroje. Jídlo a voda zároveň zrušia hlad a smäd. */
export const rollSupply = (id, { reason = '' } = {}) => {
    const char = getChar();
    const used = ['food', 'water'].includes(id) ? consume(char, id) : useSupply(char, id);
    if (!used.result) return null;
    updateChar(used.char, { label: `Hod na ${SUPPLY_BY_ID[id].accusative}` });
    const { sides, value, dropped, nextSides } = used.result;
    logEvent('supply', `${SUPPLY_BY_ID[id].name} k${sides}: ${value}${dropped ? (nextSides ? ` → k${nextSides}` : ' → došlo') : ''}${reason ? ` (${reason})` : ''}`);
    return { ...used.result, cleared: used.cleared };
};

export const adjustRawFood = (delta) => updateChar(char => ({
    ...char,
    consumables: { ...char.consumables, rawFood: Math.max(0, (Number(char.consumables?.rawFood) || 0) + delta) }
}), { merge: 'raw' });

/* Varenie: suroviny → jídlo (kocka zásob o stupeň hore za každú jednotku).
   Nad k12 už nič neunesieš, tak zvyšné suroviny ostanú surovinami. `mood` =
   Kuchař III: jedlo poteší, aj keď sa do zásob nezmestí. */
export const cookRaw = (units, { reason = 'vaření', extra = 0, mood = false } = {}) => {
    const char = getChar();
    const raw = Math.max(0, Number(char.consumables?.rawFood) || 0);
    if (raw < 1) {
        toast('Nemáš žádné suroviny.', 'error');
        return null;
    }
    const room = supplyRoom(char.consumables?.food);
    if (room < 1 && !mood) {
        toast('Jídla máš plno, kostka je na k12.', 'info');
        return null;
    }
    const used = Math.min(raw, units, Math.max(1, room - extra));
    const gained = Math.min(room, used + extra);
    updateChar(current => {
        const next = { ...current, consumables: { ...current.consumables, rawFood: raw - used, food: adjustSupply(current.consumables?.food, gained) } };
        return mood ? changeAttribute(next, 'empathy', 1).char : next;
    }, { label: 'Vaření' });
    logEvent('supply', `Uvařeno: ${counted(used, RAW_FOOD)} → jídlo +${gained}${mood ? ', Osobnost +1' : ''} (${reason})`);
    buzz('success');
    return { used, gained };
};

/* Porcia zo surovín namiesto hodu na jídlo – do dňa, kým sa nepokazí. */
export const eatRaw = () => {
    const raw = Math.max(0, Number(getChar().consumables?.rawFood) || 0);
    if (raw < 1) return false;
    updateChar(char => ({
        ...char,
        consumables: { ...char.consumables, rawFood: raw - 1 },
        conditions: { ...char.conditions, hungry: false },
        quarter: { ...char.quarter, ateToday: true }
    }), { label: 'Jídlo' });
    logEvent('supply', 'Porce z čerstvých surovin – bez hodu na jídlo');
    return true;
};

/* --- Měšec ---------------------------------------------------------------- */

export const setCoins = (currency, value) => updateChar(char => ({ ...char, money: { ...char.money, [currency]: Math.max(0, Math.floor(Number(value) || 0)) } }), { merge: `money:${currency}` });

/* Pripíše alebo odpočíta sumu v meďákoch; pri výdaji sa mešec rozmení. */
export const changeMoney = (copper, reason = '') => {
    const amount = Math.trunc(Number(copper) || 0);
    if (!amount) return true;
    const { ok, missing, money } = settlePurse(getChar().money, amount);
    if (!ok) {
        toast(`Nedostatek peněz – chybí ${formatCoins(missing)}.`, 'error');
        return false;
    }
    updateChar(char => ({ ...char, money }), { label: 'Měšec' });
    logEvent('money', `${amount > 0 ? '+' : '−'}${formatCoins(Math.abs(amount))}${reason ? ` – ${reason}` : ''}`);
    playCoins();
    return true;
};
