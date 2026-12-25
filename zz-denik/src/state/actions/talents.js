/* Talenty, ktoré sa aktivujú z denníka (Vůle → účinok). */
import { VOW_DIE } from '../../rules/paths.js';
import { createPoisonInventoryItem } from '../../utils/poisons.js';
import { createRound, parryChoices } from '../../rules/combat.js';
import { putInInventory } from '../../utils/gear.js';
import { clampWillpower } from '../../utils/resources.js';
import { counted } from '../../utils/format.js';
import { getChar, updateChar } from '../characters.js';
import { logEvent } from '../chronicle.js';
import { openLayer, toast } from '../ui.js';
import { openRoll } from './rolls.js';
import { drawInitiativeCard, extraAttackUsed, openParry, readyExtraAttack } from './combat.js';
import { setQuarterFlag } from './time.js';

const boost = (value) => updateChar(char => ({ ...char, talentState: { ...char.talentState, boost: value } }), { merge: 'talent' });

/* Čo denník urobí sám, keď je talent zaplatený. */
const AFTER = {
    swapInitiative: () => openLayer('initiative', { mode: 'swap', borrowed: true }),
    drawInitiative: () => { drawInitiativeCard(); openLayer('initiative', { mode: 'choose' }); },
    parryAlly: () => openParry(),
    parryFree: () => openParry({ free: true }),
    sated: () => { setQuarterFlag('ateToday', true); setQuarterFlag('drankToday', true); },
    extraAttack: ({ actionId }) => readyExtraAttack(actionId),
    moveDie: () => openRoll({ kind: 'skill', skill: 'move', modifiers: [{ id: 'acrobatics', label: 'Cesta akrobacie', die: 8, value: 0, on: true, source: 'talent', paid: true }] }),
    vow: ({ rank }) => boost({ label: 'Svatý slib', die: VOW_DIE[Math.min(3, rank)], value: 0, until: 'roll' }),
    edge: () => boost({ label: 'Cesta osudu', die: 0, value: 1, until: 'round' }),
    legend: () => openRoll({ kind: 'skill', skill: 'lore', title: 'Cesta učence' }, {
        onResolve: (successes) => {
            if (successes < 2) return;
            boost({ label: 'Cesta učence', die: 0, value: successes - 1, until: 'roll' });
            toast(`Znalost ti dá +${successes - 1} k hodu, který s ní souvisí. Do té doby si ji v hodu vypni.`, 'info');
        }
    }),
    inspire: () => openRoll({ kind: 'skill', skill: 'insight', title: 'Inspirovat spojence', description: 'První ⚔ dá spojenci +2, každý další +1. Při neúspěchu mu překážíš.' }, {
        onResolve: (successes) => toast(successes > 0 ? `Spojenec má k hodu +${successes + 1}.` : 'Spíš překážíš: co se stane jemu, stane se i tobě.', successes > 0 ? 'success' : 'error')
    })
};
/* Čo nechá odkaz o výsledku samo, aby sa hlásenia neprekrývali. */
const SILENT = new Set(['swapInitiative', 'drawInitiative', 'parryAlly', 'parryFree', 'moveDie', 'legend', 'inspire']);

const heal = (char, action) => {
    let remaining = Math.max(0, Number(action.amount) || 0);
    let healed = 0;
    const attributes = { ...char.attributes };
    Object.entries(action.healing || {}).forEach(([key, requested]) => {
        if (!attributes[key] || remaining <= 0) return;
        const { current, max } = attributes[key];
        if (current > 0) return;
        const amount = Math.min(remaining, Math.max(0, Number(requested) || 0), Math.max(0, max - current));
        attributes[key] = { ...attributes[key], current: current + amount };
        remaining -= amount;
        healed += amount;
    });
    return { char: { ...char, attributes }, healed };
};

export const applyTalentAction = (action) => {
    if (!action) return;
    const char = getChar();
    const spent = Math.max(0, Number(action.spent) || 0);
    if (spent < 1 || spent > (Number(char.willpower) || 0)) {
        toast('Na použití talentu nemáš dost Vůle.', 'error');
        return;
    }
    if (['parryAlly', 'parryFree'].includes(action.run) && parryChoices(char).length === 0) {
        toast('Nemáš čím odrazit.', 'error');
        return;
    }
    if (action.run === 'extraAttack' && extraAttackUsed(char, action.actionId)) {
        toast('Útok navíc jde jen jednou za kolo.', 'info');
        return;
    }
    const label = action.actionLabel || 'Talent';
    const paid = { ...char, willpower: clampWillpower((Number(char.willpower) || 0) - spent) };
    const amount = Math.max(0, Number(action.amount) || 0);
    let next = paid;
    let message = `${label}.`;

    if (action.type === 'money') {
        next = { ...paid, money: { ...paid.money, silver: (Number(paid.money?.silver) || 0) + amount } };
        message = `${label}: +${action.resultText}.`;
    } else if (action.type === 'item' && action.item?.name) {
        next = putInInventory(paid, { name: action.item.name, weight: Number(action.item.weight) || 0 }).char;
        message = `${label}: ${action.item.name} je v batohu.`;
    } else if (action.type === 'poison') {
        const entry = createPoisonInventoryItem({ type: action.poisonType, potency: action.amount, quickApply: Boolean(action.quickApply) });
        next = putInInventory(paid, entry).char;
        message = `${label}: ${entry.name} je v batohu.`;
    } else if (action.type === 'simple') {
        message = `${label}. ${action.description || ''}`.trim();
    } else if (action.type === 'heal') {
        const result = heal(paid, action);
        if (result.healed < 1) {
            toast('Vyber aspoň jeden bod k obnovení.', 'error');
            return;
        }
        next = result.char;
        message = `${label}: obnoveno ${result.healed}.`;
    } else if (action.actionId === 'fate-actions') {
        next = { ...paid, combat: { ...createRound(), ...paid.combat, bonusActions: (Number(paid.combat?.bonusActions) || 0) + amount } };
        message = `Zpomalení času: ${counted(amount, ['akce', 'akce', 'akcí'])} navíc v tomhle kole.`;
    } else {
        message = `${label}${action.resultText ? `: ${action.resultText}` : ''}.`;
    }
    updateChar(next, { label });
    logEvent('talent', `${(action.type === 'simple' ? label : message).replace(/\.$/, '')} (Vůle −${spent})`);
    if (!SILENT.has(action.run)) toast(message, 'info');
    AFTER[action.run]?.(action);
};
