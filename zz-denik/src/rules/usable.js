/* Čo sa dá z batohu rovno použiť: vypiť, natrieť na zbraň, rozsvietiť, zjesť
   alebo presypať k zásobám. */
import { goodsEffect } from '../goods/effects.js';
import { venomOf } from '../utils/poisons.js';
import { isEmptyItem } from '../utils/gear.js';
import { lightOf } from './effects.js';
import { potionOf } from './potions.js';

export const usableOf = (item) => {
    if (isEmptyItem(item)) return null;
    const potion = potionOf(item);
    if (potion) return { kind: 'potion', verb: potion.verb, potion };
    const venom = venomOf(item);
    if (venom) return { kind: 'venom', verb: venom.antidote ? 'Použít' : 'Natřít', venom };
    const light = lightOf(item);
    if (light) return { kind: 'light', verb: 'Rozsvítit', light };
    const effect = goodsEffect({ Předmět: item.name.trim() });
    if (effect) return { kind: 'supply', verb: effect.supply || effect.raw ? 'Do zásob' : 'Sníst', effect };
    return null;
};
