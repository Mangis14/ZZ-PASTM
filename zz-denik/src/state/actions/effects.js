/* Dočasné účinky a veci z batohu, ktoré sa dajú rovno použiť. */
import { effectLabel, applyGoodsEffect } from '../../goods/effects.js';
import { seenLike } from '../../party/privacy.js';
import { addEffect, effectsOf, effectsSpentBy, effectTime, lightOf, LIGHTS, removeEffect, tickEffects } from '../../rules/effects.js';
import { drinkPotion, potionOf } from '../../rules/potions.js';
import { dieSides } from '../../rules/rest.js';
import { usableOf } from '../../rules/usable.js';
import { isEmptyItem, takeOneFromInventory } from '../../utils/gear.js';
import { itemQty } from '../../utils/items.js';
import { supplyRoom } from '../../utils/resources.js';
import { venomOf } from '../../utils/poisons.js';
import { buzz } from '../../native/haptics.js';
import { getChar, updateChar } from '../characters.js';
import { logEvent } from '../chronicle.js';
import { toast } from '../ui.js';
import { spendFightAction } from './combat.js';
import { cureAffliction } from './hazards.js';
import { rollSupply, SUPPLY_BY_ID } from './vitals.js';

const inPack = (char, itemId) => (char.inventory || []).find(item => item.id === itemId) || null;
const spendOne = (char, itemId) => {
    const taken = takeOneFromInventory(char, char.inventory.findIndex(item => item.id === itemId)).char;
    return { ...taken, inventory: taken.inventory.filter(item => !isEmptyItem(item)) };
};

/* --- Trvanie -------------------------------------------------------------- */

export const startEffect = (effect) => {
    updateChar(char => addEffect(char, effect), { label: effect.name });
    logEvent(effect.kind === 'spell' ? 'magic' : 'note', `${effect.name} platí ${effectTime({ left: 1, unit: 'quarter', ...effect })}`);
    buzz('success');
};
export const endEffect = (id) => {
    const effect = effectsOf(getChar()).find(item => item.id === id);
    if (!effect) return;
    updateChar(char => removeEffect(char, id), { label: effect.name });
    logEvent('note', `${effect.name} – konec`);
};

/* Inšpirácia alebo rada platia na jeden hod – hodom sa minú. */
export const spendRollEffects = (modifiers) => {
    const spent = effectsSpentBy(getChar(), modifiers);
    if (spent.length) updateChar(char => spent.reduce((next, effect) => removeEffect(next, effect.id), char), { merge: 'attack' });
};

/* Štvrť hodina v hre: pochodeň si vypýta hod, krátke účinky vyprchajú. */
export const passTurn = () => {
    const torch = effectsOf(getChar(), 'light').find(effect => effect.supply);
    const burnt = torch ? rollSupply(torch.supply, { reason: 'další směna' }) : null;
    const burning = Boolean(torch) && (burnt ? burnt.nextSides > 0 : false);
    const { char, ended } = tickEffects(getChar(), 'turn');
    updateChar(burning ? { ...char, effects: [torch, ...effectsOf(char)] } : char, { label: 'Směna' });
    const over = ended.filter(effect => !(burning && effect.id === torch.id)).map(effect => effect.name);
    if (over.length) logEvent('time', `Po směně skončilo: ${over.join(', ')}`);
    const flame = burnt ? `${SUPPLY_BY_ID[torch.supply].name}: padlo ${burnt.value}, ${burnt.dropped ? (burnt.nextSides ? `zbývá k${burnt.nextSides}` : 'došly') : 'drží'}` : '';
    toast([flame, over.length ? `Skončilo: ${over.join(', ')}` : ''].filter(Boolean).join('. ') || 'Uběhla směna.', over.length || burnt?.dropped ? 'info' : 'success');
    if (over.length) buzz('warning');
};

/* --- Batoh ---------------------------------------------------------------- */

export const drink = (itemId) => {
    const item = inPack(getChar(), itemId);
    const potion = potionOf(item);
    if (!potion) return null;
    const result = drinkPotion(spendOne(getChar(), itemId), { ...potion, ...seenLike(item) });
    updateChar(result.char, { label: item.name });
    logEvent('gear', `${item.name}: ${result.lines.join(', ')}`);
    spendFightAction('useItem', { label: item.name });
    return result;
};

/* Jed na zbrani vydrží do zásahu, najdlhšie čtvrtden (str. 111). */
export const coatWeapon = (itemId, weaponIndex) => {
    const item = inPack(getChar(), itemId);
    const venom = venomOf(item);
    const weapon = getChar().weapons?.[weaponIndex];
    if (!venom || isEmptyItem(weapon)) return;
    updateChar(char => addEffect(spendOne(char, itemId), {
        kind: 'venom', name: `${venom.label}: ${weapon.name}`, note: `Účinnost ${venom.potency}, spotřebuje se zásahem`,
        poison: { type: venom.type, potency: venom.potency }, weapon: weapon.id, ...seenLike(item, weapon)
    }), { label: venom.label });
    logEvent('gear', `${venom.label} na zbrani ${weapon.name}`);
    if (!venom.quick) spendFightAction('coat', { speed: 'slow', label: 'Natření jedu' });
    toast(`${weapon.name}: jed je natřený.`);
};
export const useVenom = (id) => updateChar(char => removeEffect(char, id), { merge: 'attack' });

export const drinkAntidote = (itemId, afflictionId) => {
    updateChar(char => spendOne(char, itemId), { label: 'Protijed' });
    cureAffliction(afflictionId, 'protijed');
    spendFightAction('useItem', { label: 'Protijed' });
};

/* Svetlo: sviečka zhorí, lampa chce olej, pochodeň kocku zdroja. */
export const lightUp = (itemId = null) => {
    const char = getChar();
    const item = itemId ? inPack(char, itemId) : null;
    const light = itemId ? lightOf(item) : LIGHTS.torch;
    if (!light) return;
    if (light.supply && !dieSides(char.consumables?.[light.supply])) {
        toast('Pochodně došly.', 'error');
        return;
    }
    const fuel = light.burns === 'self' ? itemId : light.burns ? char.inventory.find(item => item.name?.trim() === light.burns)?.id : null;
    if (light.burns && !fuel) {
        toast('Chybí lampový olej.', 'error');
        return;
    }
    const next = fuel ? spendOne(char, fuel) : char;
    updateChar(addEffect(next, { kind: 'light', name: light.name, unit: light.unit, note: `Svítí ${light.range}`, ...(light.supply ? { supply: light.supply } : {}), ...seenLike(item) }), { label: light.name });
    logEvent('supply', `Svítí ${light.name.toLocaleLowerCase('cs')}`);
    toast(`${light.name} svítí ${light.range}.`);
};

/* Jedlo, šípy a pochodne z batohu k zásobám (najviac do k12, zvyšok ostane
   zabalený), hostina rovno do žalúdka. */
export const useSupplies = (itemId) => {
    const item = inPack(getChar(), itemId);
    const { effect } = usableOf(item) || {};
    if (!effect) return;
    const room = effect.supply ? supplyRoom(getChar().consumables?.[effect.supply]) : Infinity;
    if (room < 1) {
        toast(`${SUPPLY_BY_ID[effect.supply].name}: víc neuneseš, kostka je na k12.`, 'info');
        return;
    }
    const all = effect.supply || effect.raw ? Math.min(room, itemQty(item)) : 1;
    updateChar(char => applyGoodsEffect(Array.from({ length: all }).reduce(next => spendOne(next, itemId), char), effect, all), { label: item.name });
    logEvent('supply', `${item.name}${all > 1 ? ` ${all}×` : ''}: ${effectLabel(effect).toLocaleLowerCase('cs')}`);
    toast(`${effectLabel(effect)}${all > 1 ? ` (${all}×)` : ''}.`);
};
