/* Výbava: batoh, sloty, nákup, výroba a oprava. */
import { applyRepair, repairInfo } from '../../rules/repair.js';
import { toRoman } from '../../rules/talentBonuses.js';
import { createItem, getSlotItem, defaultEquipTarget, equipFromInventory, equipItem, isEmptyItem, isEquippable, itemFromCatalog, linkItemToCatalog, putInInventory, setSlotItem, unequipToInventory, emptyItem } from '../../utils/gear.js';
import { applyCraftResult, planCraft, sayMaterial, spendMaterial } from '../../utils/crafting.js';
import { formatCoins, payFromPurse, priceToCopper } from '../../utils/money.js';
import { formatQty } from '../../utils/format.js';
import { supplyRoom } from '../../utils/resources.js';
import { applyGoodsEffect, effectLabel, goodsEffect } from '../../goods/effects.js';
import { playCoins, playStamp } from '../../ui/sound.js';
import { getChar, updateChar } from '../characters.js';
import { logEvent } from '../chronicle.js';
import { toast } from '../ui.js';
import { openPool, openRoll } from './rolls.js';
import { spendWillpower } from './vitals.js';

const lower = (value) => String(value || '').toLocaleLowerCase('cs');

export const addItem = (item, { silent = false } = {}) => {
    if (!item?.name?.trim()) return;
    updateChar(char => putInInventory(char, item).char, { label: item.name });
    logEvent('gear', `Do batohu: ${item.name}`);
    if (!silent) toast(`${item.name} je v batohu.`);
};

const pay = (cost) => {
    const payment = payFromPurse(getChar().money, cost);
    if (!payment.ok) toast(`Nedostatek peněz – chybí ${formatCoins(payment.missing)}.`, 'error');
    return payment;
};

/* Zboží → Koupit & Vybavit: cena ide z mešca, pôvodný kus zo slotu do batohu. */
export const buyAndEquip = (catalogItem, { free = false } = {}) => {
    const cost = free ? 0 : priceToCopper(catalogItem?.price);
    const payment = pay(cost);
    if (!payment.ok) return false;
    const item = itemFromCatalog(catalogItem);
    const target = defaultEquipTarget(getChar(), item);
    const displaced = target ? getSlotItem(getChar(), target) : null;
    updateChar(char => {
        const paid = { ...char, money: payment.money };
        return target ? equipItem(paid, item, target).char : putInInventory(paid, item).char;
    }, { label: item.name });
    logEvent(cost ? 'money' : 'gear', cost ? `Koupeno: ${item.name} za ${formatCoins(cost)}` : `Nasazeno: ${item.name}`);
    if (cost) playCoins();
    const paid = cost > 0 ? ` Zaplaceno ${formatCoins(cost)}.` : '';
    if (!target) toast(`Sloty zbraní jsou plné – ${item.name} je v batohu.${paid}`, 'info');
    else if (displaced && !isEmptyItem(displaced)) toast(`${item.name} nasazeno, ${displaced.name} je v batohu.${paid}`);
    else toast(`${item.name} nasazeno.${paid}`);
    return true;
};

/* Výber výbavy pre slot alebo batoh – kúpou, alebo zadarmo (nájdené). */
export const acquireCatalogItem = (catalogItem, { pay: paid = false, target = null } = {}) => {
    const cost = paid ? priceToCopper(catalogItem?.price) : 0;
    const payment = pay(cost);
    if (!payment.ok) return false;
    const item = itemFromCatalog(catalogItem);
    updateChar(char => {
        const next = cost > 0 ? { ...char, money: payment.money } : char;
        return target ? equipItem(next, item, target).char : putInInventory(next, item).char;
    }, { label: item.name });
    logEvent(cost ? 'money' : 'gear', cost ? `Koupeno: ${item.name} za ${formatCoins(cost)}` : `${target ? 'Nasazeno' : 'Do batohu'}: ${item.name}`);
    if (cost) playCoins();
    toast(`${item.name} ${target ? 'nasazeno' : 'v batohu'}.${cost > 0 ? ` Zaplaceno ${formatCoins(cost)}.` : ''}`);
    return true;
};

/* Nákup viacerých vecí naraz. `use`: rovno do zásob / zjesť, inak do batohu. */
export const buyGoods = (lines, cost) => {
    const payment = pay(cost);
    if (!payment.ok) return false;
    const service = (item) => item.Category === 'Služby';
    let packed = false;
    updateChar(char => lines.reduce((current, { item, qty, use }) => {
        const effect = goodsEffect(item);
        const used = !effect || !(use || service(item)) ? 0
            : effect.supply ? Math.min(qty, supplyRoom(current.consumables?.[effect.supply])) : qty;
        const next = used > 0 ? applyGoodsEffect(current, effect, used) : current;
        if (service(item) || used >= qty) return next;
        // Čo sa nezmestí do kocky zásob, ostane zabalené v batohu.
        packed = true;
        return Array.from({ length: qty - used }).reduce(pack => putInInventory(pack, itemFromCatalog(item)).char, next);
    }, { ...char, money: payment.money }), { label: 'Nákup' });
    const names = lines.map(({ item, qty }) => `${qty > 1 ? `${qty}× ` : ''}${item.Předmět}`);
    const list = `${names.slice(0, 6).join(', ')}${names.length > 6 ? ` a další (${names.length - 6})` : ''}`;
    logEvent(cost ? 'money' : 'gear', `${cost ? 'Nákup' : 'Získáno'}: ${list}${cost ? ` za ${formatCoins(cost)}` : ''}`);
    if (cost) playCoins();
    const [only] = lines;
    const effect = lines.length === 1 && !packed && (only.use || service(only.item)) ? goodsEffect(only.item) : null;
    toast(`${lines.length === 1 ? names[0] : 'Nákup'}: ${effect ? lower(effectLabel(effect)) : lines.length === 1 && service(only.item) ? 'zaplaceno' : 'v batohu'}${cost > 0 ? `, ${formatCoins(cost)}` : ''}.`);
    return true;
};

/* Predmet v slote alebo v batohu – jedna adresa pre obe miesta. */
export const itemAt = (char, target) => (
    target.slot === 'inventory' ? (char.inventory || []).find(entry => entry.id === target.itemId) : getSlotItem(char, target)
);
export const patchItem = (target, patch) => updateChar(char => (
    target.slot === 'inventory'
        ? { ...char, inventory: char.inventory.map(entry => (entry.id === target.itemId ? { ...entry, ...patch } : entry)) }
        : setSlotItem(char, target, { ...getSlotItem(char, target), ...patch })
), { label: 'Úprava předmětu', merge: `item-${target.itemId || `${target.slot}${target.index ?? ''}`}` });

/* Nasadenie z batohu. Starý záznam iba s menom si najprv vezme hodnoty
   z katalógu. Vráti false, keď sú sloty zbraní plné a treba vybrať, čo zložiť. */
export const equipFromPack = (itemId, { target = null, catalogItem = null } = {}) => {
    const char = getChar();
    const index = char.inventory.findIndex(entry => entry.id === itemId);
    const source = char.inventory[index];
    if (!source) return true;
    const item = !isEquippable(source) && catalogItem ? linkItemToCatalog(source, catalogItem) : source;
    const goal = target || defaultEquipTarget(char, item);
    if (!goal) return false;
    const displaced = getSlotItem(char, goal);
    updateChar(current => {
        const inventory = current.inventory.map(entry => (entry.id === itemId ? item : entry));
        const next = equipFromInventory({ ...current, inventory }, index, goal).char;
        return { ...next, inventory: next.inventory.filter(entry => !isEmptyItem(entry)) };
    }, { label: item.name });
    logEvent('gear', `Nasazeno: ${item.name}`);
    toast(isEmptyItem(displaced) ? `${item.name} nasazeno.` : `${item.name} nasazeno, ${displaced.name} je v batohu.`);
    return true;
};

/* Vlastný predmet od nuly: založí ho a vráti jeho adresu pre úpravu. */
export const createCustomItem = (name, kind, target = null) => {
    const item = createItem({ name, kind });
    if (target) {
        updateChar(char => equipItem(char, item, target).char, { label: name });
        return target;
    }
    updateChar(char => ({ ...char, inventory: [...(char.inventory || []).filter(entry => !isEmptyItem(entry)), item] }), { label: name });
    return { slot: 'inventory', itemId: item.id };
};

export const discardItem = (target) => {
    const item = itemAt(getChar(), target);
    if (!item) return;
    const before = getChar();
    updateChar(char => (target.slot === 'inventory'
        ? { ...char, inventory: char.inventory.filter(entry => entry.id !== target.itemId) }
        : setSlotItem(char, target, emptyItem(item.kind))), { label: item.name });
    logEvent('gear', `Pryč: ${item.name}`);
    toast(`Zahozeno: ${item.name}`, 'info', {
        label: 'Vrátit',
        onAction: () => updateChar(char => {
            if (target.slot !== 'inventory') return setSlotItem(char, target, item);
            const at = before.inventory.findIndex(entry => entry.id === target.itemId);
            return { ...char, inventory: [...char.inventory.slice(0, at), item, ...char.inventory.slice(at)] };
        }, { label: item.name })
    });
};

export const unequip = (target) => {
    const item = getSlotItem(getChar(), target);
    updateChar(char => unequipToInventory(char, target), { label: item?.name });
    if (item?.name) toast(`${item.name} je v batohu.`, 'info');
};

/* Smlouvanie Cestou pokladu. */
export const bargain = (spent, discountPercent, talentName = 'Cesta pokladu') => {
    if (!spendWillpower(Math.max(1, Math.min(4, Number(spent) || 0)), talentName)) return false;
    toast(`${talentName}: cena o ${discountPercent} % níž.`, 'info');
    return true;
};

/* Plán sa prepočíta s najnovšou postavou a výsledok ide do batohu. */
const finishCraft = (options, successes) => {
    const char = getChar();
    const result = applyCraftResult({ char, plan: planCraft({ ...options, char }), recipe: options.recipe, successes });
    updateChar(result.char, { label: 'Výroba' });
    logEvent('gear', result.message);
    if (result.crafted > 0) playStamp();
    toast(result.message, result.crafted > 0 ? 'success' : 'error');
};

/* Výroba z katalógu: Síla + Řemesla + kocka talentu. Najatý remeselník v tvrzi
   uspeje vždy, jedným úspechom a bez hodu. */
export const craftItem = (recipe, options = {}) => {
    const planOptions = { ...options, recipe };
    const plan = planCraft({ ...planOptions, char: getChar() });
    if (!plan.canCraft) {
        toast(plan.reasons[0] || 'Na výrobu nemáš vše potřebné.', 'error');
        return;
    }
    if (plan.auto) {
        finishCraft(planOptions, 1);
        return;
    }
    const name = recipe?.Předmět || recipe?.name || 'předmět';
    const perItem = plan.components
        .flatMap(({ manual, label, needPerItem, usedMaterial, rest }) => [
            `${formatQty(needPerItem)}× ${manual ? label : sayMaterial(usedMaterial)}`, ...(rest ? [`${formatQty(rest.needPerItem)}× ${sayMaterial(rest.material)}`] : [])
        ])
        .join(', ');
    const batch = plan.process?.bare === 'batch';
    openPool({
        title: `${plan.process ? 'Zpracování' : 'Výroba'}: ${name}`,
        description: [
            perItem ? `Na kus: ${perItem}.` : '',
            batch ? `Každý úspěch zpracuje k6 kusů, nejvýš ${plan.maxCraftable}.`
                : plan.poison?.stronger ? 'Účinnost 3, každý úspěch navíc ji zvýší o 1.'
                    : plan.process || plan.maxCraftable < 2 ? '' : `Každý úspěch je jeden kus, nejvýš ${plan.maxCraftable}.`,
            plan.fuel ? `Palivo: ${sayMaterial(plan.fuel.material)} (spálí se vždy).` : '',
            plan.timeText ? `Čas${plan.process ? '' : ' na kus'}: ${plan.timeText}.` : '',
            batch ? `Neúspěch zničí všechno, co do toho dáváš (${plan.maxCraftable}×).` : 'Neúspěch zničí suroviny na jeden kus.'
        ].filter(Boolean).join(' '),
        attribute: plan.roll.attribute,
        base: plan.dice.base,
        // Postih pod nulu sa v hode zmení na záporné kocky.
        skill: plan.dice.skill - plan.dice.negative,
        gear: plan.dice.gear,
        artifacts: [...Array(plan.dice.d8 || 0).fill(8), ...Array(plan.dice.d10 || 0).fill(10), ...Array(plan.dice.d12 || 0).fill(12)],
        resolveLabel: plan.process ? 'Dokončit' : 'Dokončit výrobu'
    }, {
        onResolve: (successes) => finishCraft(planOptions, successes)
    });
};

/* Oprava: neúspech natrvalo zníži maximum. Vylepšený predmet je o bod ťažší za
   každú kocku nad pôvodnú hodnotu; jednotka suroviny, z ktorej je, to ruší. */
export const repairGear = (target, { withMaterial = false, source = null } = {}) => {
    const item = itemAt(getChar(), target);
    const info = repairInfo(getChar(), item, source);
    if (!info) return;
    const used = withMaterial && info.better > 0 && info.have > 0 ? info.material : null;
    const harder = withMaterial ? 0 : info.better;
    const damp = Number(String(item.notes || '').match(/\+(\d+) k opravě/)?.[1]) || 0;
    openRoll({
        kind: 'skill', skill: 'crafting', title: `Oprava: ${item.name}`,
        description: `Trvá čtvrtden a chce správné nářadí. Každý úspěch vrátí 1 bod (chybí ${info.missing}). Neúspěch natrvalo sníží maximum na ${info.current}${info.current < 1 ? ' – předmět bude zničený' : ''}.${used ? ` Spotřebuje se 1× ${sayMaterial(used)}.` : ''}`,
        modifiers: [
            ...(info.die ? [{ id: 'craft-talent', label: `${info.talent} ${toRoman(info.rank)}`, die: info.die, value: 0, on: true, source: 'homebrew', hint: 'kostka za talent' }] : []),
            ...(harder ? [{ id: 'better-item', label: 'Lepší než běžný kus', value: -harder, on: true, source: 'homebrew', hint: 'oprava bez suroviny' }] : []),
            ...(damp ? [{ id: 'damp-wood', label: 'Namočené dřevo', value: damp, on: false, source: 'homebrew', hint: 'dřevo z enta' }] : [])
        ],
        resolveLabel: 'Dokončit opravu'
    }, {
        onResolve: (successes) => {
            const result = applyRepair(item, successes);
            updateChar(current => {
                const char = used ? spendMaterial(current, used, 1).char : current;
                if (target.slot === 'inventory') {
                    return { ...char, inventory: char.inventory.flatMap(entry => (entry.id === target.itemId ? (result.item ? [result.item] : []) : [entry])) };
                }
                return setSlotItem(char, target, result.item || emptyItem(item.kind));
            }, { label: 'Oprava' });
            const message = [
                result.destroyed ? `${item.name}: rozpadlo se to docela.`
                    : result.repaired ? `${item.name}: opraveno, +${result.repaired}.` : `${item.name}: oprava nevyšla, maximum kleslo.`,
                used && `Spotřebováno: 1× ${sayMaterial(used)}.`
            ].filter(Boolean).join(' ');
            logEvent('gear', `Oprava – ${message}`);
            toast(message, result.repaired ? 'success' : 'error');
        }
    });
};

/* Lup sa rozdelí medzi družinu; zvyšok po delení dostane táto postava. */
export const splitLoot = (copper, people) => {
    const share = Math.floor(copper / Math.max(1, people));
    return { share, rest: copper - share * Math.max(1, people) };
};
