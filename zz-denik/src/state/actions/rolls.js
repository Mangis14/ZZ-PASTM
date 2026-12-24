/* Hody: otvorenie prípravy hodu, následky zkoušení štěstí a zápis do kroniky. */
import { ATTRIBUTE_BY_ID, changeAttribute, getAttribute } from '../../rules/attributes.js';
import { withoutPaid } from '../../rules/draft.js';
import { hurtMount } from '../../rules/mounts.js';
import { SOURCE } from '../../rules/sources.js';
import { gainWillpower } from '../../utils/resources.js';
import { parseGearValue } from '../../utils/items.js';
import { getSlotItem, isEmptyItem, wearGear } from '../../utils/gear.js';
import { buzz } from '../../native/haptics.js';
import { playHurt } from '../../ui/sound.js';
import { getChar, updateChar } from '../characters.js';
import { logEvent } from '../chronicle.js';
import { openLayer } from '../ui.js';
import { owePain } from './vitals.js';

/* Posledné hody na dovednosť alebo zbraň – v rýchlom hode sa dajú zopakovať.
   Hody s následkami (výroba, oprava, učenie) sem nepatria. */
let recent = [];
export const recentRolls = () => recent.filter(entry => entry.who === getChar().id);
const remember = (request, handlers) => {
    if (handlers.onResolve || !['skill', 'attack', 'parry', 'dodge'].includes(request.kind)) return;
    const { skill = null, attribute = null, weaponIndex = null, attack = null, source = null, action = null, kind } = request;
    if (kind === 'skill' && !skill && !attribute) return;
    const who = getChar().id;
    const key = [who, kind, skill, attribute, weaponIndex, attack, source, kind === 'skill' ? action : null].join('|');
    // Každá postava má svoje štyri.
    const others = recent.filter(entry => entry.key !== key);
    recent = [{ key, who, request: withoutPaid(request) }, ...others.filter(entry => entry.who === who).slice(0, 3), ...others.filter(entry => entry.who !== who)];
};

/* handlers: onThrow(draft), onResolve(successes, { roll, draft, pushed, damage }) */
export const openRoll = (request = {}, handlers = {}) => {
    remember(request, handlers);
    const boost = getChar().talentState?.boost;
    const fits = boost && (boost.until === 'roll' || ['attack', 'parry', 'dodge'].includes(request.kind));
    if (!fits) return openLayer('roll', { request, ...handlers });
    // Zaplatený talent (Svatý slib, Cesta osudu) čaká na hod, ku ktorému patrí.
    const modifier = { id: 'boost', label: boost.label, value: boost.value, die: boost.die, on: true, source: SOURCE.talent, hint: 'zaplaceno Vůlí', paid: boost.until === 'roll' };
    return openLayer('roll', {
        request: { ...request, modifiers: [...(request.modifiers || []), modifier] },
        ...handlers,
        onThrow: (draft) => {
            // Hod, na ktorý chýba Vůle, sa nekoná a zaplatený talent čaká ďalej.
            if (handlers.onThrow?.(draft) === false) return false;
            if (boost.until === 'roll' && draft.modifiers.some(item => item.id === 'boost' && item.on)) {
                updateChar(char => ({ ...char, talentState: { ...char.talentState, boost: null } }), { merge: 'boost' });
            }
            return true;
        }
    });
};

/* Hod na holú hŕstku kociek bez postavy (voľný hod, výroba…). */
export const openPool = ({ title, description, base = 0, skill = 0, gear = 0, artifacts = [], ...rest }, handlers) => openRoll({
    kind: 'skill', skill: null, title, description, base, level: skill,
    gear: gear > 0 ? [{ id: 'gear', label: 'Vybavení', dice: gear, hint: 'kostky vybavení' }] : [],
    artifacts,
    ...rest
}, handlers);

/* Ktorá výbava dostala koľko lebiek: kocky idú za sebou v poradí predmetov. */
export const gearBanesByItem = (dice, gearItems) => {
    const slots = gearItems.flatMap(item => Array(item.dice).fill(item));
    const totals = new Map();
    dice.filter(die => die.kind === 'gear').forEach((die, index) => {
        const item = slots[index];
        if (die.value === 1 && item?.target) totals.set(item, (totals.get(item) || 0) + 1);
    });
    return [...totals.entries()].map(([item, amount]) => ({ item, amount }));
};

const wearTarget = (char, target, amount) => {
    if (target.slot !== 'inventory') return wearGear(char, target, amount);
    const index = (char.inventory || []).findIndex(item => item.id === target.itemId);
    if (index < 0) return char;
    const item = char.inventory[index];
    const current = parseGearValue(item.bonus) ?? target.base ?? 0;
    const inventory = [...char.inventory];
    inventory[index] = { ...item, bonus: String(Math.max(0, current - amount)), bonusMax: item.bonusMax || String(target.base ?? current) };
    return { ...char, inventory };
};

/* Následky štěstí: každá lebka vlastnosti = 1 zranenie a 1 Vůle, každá lebka
   výbavy = −1 k jej bonusu. V sedle to odnesie zviera (`beast`) a Vůle nie je.
   Vracia, čo sa stalo, aby to list vedel ukázať. */
export const applyPushConsequences = ({ attribute, baseBanes, gear, title, beast = null }) => {
    const char = getChar();
    let next = char;
    const effects = [];
    const before = attribute ? getAttribute(char, attribute).current : 0;
    let broken = false;
    let gained = 0;
    let pain = 0;
    if (attribute && baseBanes > 0) {
        const hurt = changeAttribute(next, attribute, -baseBanes);
        next = hurt.char;
        broken = hurt.broken;
        const lost = hurt.before - hurt.after;
        if (attribute === 'strength') pain = lost;
        if (lost) effects.push({ id: 'attribute', attribute, text: `${ATTRIBUTE_BY_ID[attribute].name} −${lost}`, tone: 'bad' });
        const will = gainWillpower(next.willpower, baseBanes);
        gained = will.gained;
        next = { ...next, willpower: will.value };
        if (will.gained) effects.push({ id: 'willpower', text: `Vůle +${will.gained}`, tone: 'good' });
        else effects.push({ id: 'willpower', text: 'Vůle je plná', tone: 'muted' });
    }
    if (beast && baseBanes > 0) {
        next = { ...next, mounts: next.mounts.map((mount, index) => (index === beast.index ? hurtMount(mount, beast.stat, baseBanes) : mount)) };
        effects.push({ id: 'beast', text: `${beast.name}: ${ATTRIBUTE_BY_ID[beast.stat].name} −${baseBanes}`, tone: 'bad' });
    }
    gear.forEach(({ item, amount }) => {
        const worn = wearTarget(next, item.target, amount);
        if (worn === next) return;
        next = worn;
        const piece = item.target.slot === 'inventory' ? null : getSlotItem(next, item.target);
        const left = piece && !isEmptyItem(piece) ? parseGearValue(item.target.slot === 'shield' ? piece.rating : piece.bonus) : null;
        effects.push({ id: `gear-${item.id}`, text: `${item.label} −${amount}${left === 0 ? ' (rozbité)' : ''}`, tone: 'bad' });
    });
    if (next !== char) {
        updateChar(next, { label: 'Zkoušení štěstí' });
        logEvent('damage', `Štěstí při hodu ${title}: ${effects.map(effect => effect.text).join(', ')}`);
        if (baseBanes > 0) playHurt();
        owePain(pain);
    }
    if (broken) {
        buzz('error');
        openLayer('broken', { attribute, damageType: null, selfPushed: true, exact: before - baseBanes === 0, gained });
    }
    return effects;
};

/* Zápis hodu: do kroniky ide aj podoba kociek, aby sa dal hod znova ukázať. */
export const logRoll = ({ title, roll, summary, text = '' }) => logEvent('roll', title, {
    detail: text,
    successes: summary.successes,
    pushes: roll.pushes,
    dice: roll.dice.map(die => [die.kind, die.sides, die.value])
});

/* Hrdost: raz za sedenie po neúspechu +k12; ďalší neúspech ju na nasledujúce
   sedenie vymaže (str. 32). */
export const usePride = () => {
    updateChar(char => ({ ...char, session: { ...char.session, prideUsed: true } }), { label: 'Hrdost' });
    logEvent('talent', `Hrdost – ${getChar().pride}`);
};
export const losePride = () => {
    updateChar(char => ({ ...char, session: { ...char.session, prideErased: true } }), { label: 'Hrdost' });
    logEvent('talent', 'Hrdost zklamala – příští sezení bez ní, pak si zvol novou');
};

/* Dovednosť použitá s úspechom sa dá po odpočinku kúpiť zo stupňa 0 na 1. */
export const markSkillUsed = (skill) => {
    if (!skill || getChar().session?.usedSkills?.[skill]) return;
    updateChar(char => ({ ...char, session: { ...char.session, usedSkills: { ...(char.session?.usedSkills || {}), [skill]: true } } }), { merge: 'used-skill' });
};
