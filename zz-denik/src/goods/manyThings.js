/* Talent Cesta mnoha věcí (Kupec): z tlumoku lze vytáhnout zboží (od II. stupně
   i zbraně), nikdy TĚŽKÝ předmět, za cenu max 1 stříbrný (III. stupeň 1 zlatý)
   za každý utracený bod vůle. */
import { parseWeight } from '../utils/items.js';
import { priceToCopper } from '../utils/money.js';
import { effectiveWillpower } from '../utils/kinModel.js';

export const MANY_THINGS_RANKS = [1, 2, 3];
export const MANY_THINGS_MAX_WP = 10;
export const MANY_THINGS_RANK_LABELS = { 1: 'I.', 2: 'II.', 3: 'III.' };
export const MANY_THINGS_CATEGORIES = {
    1: ['Zboží'],
    2: ['Zboží', 'Zbraně nablízko', 'Střelné zbraně'],
    3: ['Zboží', 'Zbraně nablízko', 'Střelné zbraně']
};
export const MANY_THINGS_RANK_HINTS = {
    1: 'Zboží, ne těžké, max 1 stříbrný za bod vůle',
    2: 'Zboží a zbraně, ne těžké, max 1 stříbrný za bod vůle',
    3: 'Zboží a zbraně, ne těžké, max 1 zlatý za bod vůle'
};
export const PSYCHIC_POWER_HINTS = {
    1: '1 VŮLE = až 2 stříbrné, 2 VŮLE = 3 stříbrné…',
    2: '1 VŮLE = až 2 stříbrné, 2 VŮLE = 3 stříbrné…',
    3: '1 VŮLE = až 2 zlaté, 2 VŮLE = 3 zlaté…'
};

// Kolik bodů vůle stojí vytažení předmětu z tlumoku; null = pro daný stupeň nedostupné.
// Půlelfovi (Duševní síla) se první utracený bod počítá za dva.
export const getManyThingsWpCost = (item, rank, psychicPower = false) => {
    if (!rank || !MANY_THINGS_CATEGORIES[rank]?.includes(item.Category)) return null;
    if (parseWeight(item.Váha) >= 2) return null;
    const copper = priceToCopper(item.price);
    if (!(copper > 0)) return null;
    const copperPerWp = rank >= 3 ? 100 : 10;
    const neededWp = Math.ceil(copper / copperPerWp - 1e-9);
    let cost = 1;
    while (effectiveWillpower(cost, psychicPower) < neededWp) cost += 1;
    return cost <= MANY_THINGS_MAX_WP ? cost : null;
};
