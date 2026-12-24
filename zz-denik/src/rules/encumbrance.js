/* Nosnosť a zaťaženie. Limit = maximum Síly × 2, náš talent Soumar +2/+5/+10,
   ručná úprava (napr. spoločník so Soumarom IV). Zásoby a mince vážia podľa
   Příručky str. 36–37: každý druh zásob je jeden normálny predmet, 100 mincí
   je ľahký predmet. */
import { getTalentRank } from '../utils/talents.js';
import { stackWeight } from '../utils/items.js';

const PACK_RAT_BONUS = [0, 2, 5, 10, 10];
const SUPPLY_WEIGHT = 1;
const COINS_PER_LIGHT_ITEM = 100;

export const coinWeight = (money = {}) => {
    const coins = ['gold', 'silver', 'copper'].reduce((sum, key) => sum + Math.max(0, Math.floor(Number(money?.[key]) || 0)), 0);
    return Math.floor(coins / COINS_PER_LIGHT_ITEM) * 0.5;
};

/* Tabak, čaj a suroviny sú zásoby ako každé iné; toulec podľa Zboží nezaťažuje,
   šípy v ňom áno. */
export const supplyWeight = (consumables = {}) => (
    Object.values(consumables).reduce((sum, amount) => sum + (amount && amount !== '0' ? SUPPLY_WEIGHT : 0), 0)
);

export const carryLimit = (char) => (
    (Math.max(0, Number(char?.attributes?.strength?.max) || 0) * 2)
    + (PACK_RAT_BONUS[Math.min(4, getTalentRank(char, 'soumar'))] || 0)
    + (Math.trunc(Number(char?.carryBonus) || 0))
);

export const encumbrance = (char, { countSupplies = true } = {}) => {
    const gear = [
        ...(char?.weapons || []),
        ...(char?.inventory || []),
        char?.armor, char?.helmet, char?.shield
    ].reduce((sum, item) => sum + (item ? stackWeight(item) : 0), 0);
    const supplies = countSupplies ? supplyWeight(char?.consumables) : 0;
    const coins = countSupplies ? coinWeight(char?.money) : 0;
    const total = gear + supplies + coins;
    const limit = carryLimit(char);
    return { total, limit, gear, supplies, coins, over: limit > 0 && total > limit, ratio: limit > 0 ? total / limit : 0 };
};
