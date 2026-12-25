/* Nákup, ktorý sa v hre prejaví hneď: šípy, pochodne a jedlo dvíhajú kocku
   zdroja o stupeň, jedlo v hostinci pokryje dnešnú potrebu (podľa Zboží). */
import { createQuarter } from '../rules/rest.js';
import { adjustSupply, clampWillpower } from '../utils/resources.js';

const EFFECTS = {
    'Pochodně': { supply: 'torches' },
    'Cestovní zásoby': { supply: 'food' },
    'Šípy, železný hrot': { supply: 'arrows' },
    'Šípy, dřevěný hrot': { supply: 'arrows' },
    'Šípy, pazourkový hrot': { supply: 'arrows' },
    'Šipky, železný hrot': { supply: 'arrows' },
    'Šipky, dřevěný hrot': { supply: 'arrows' },
    'Maso': { raw: true },
    'Ryby': { raw: true },
    'Plodiny': { raw: true },
    'Miska dušeného masa': { meals: ['food'] },
    'Vydatné jídlo': { meals: ['food', 'water'] },
    'Hostina': { meals: ['food', 'water'], willpower: 1 },
    'Žejdlík piva': { meals: ['water'] }
};

export const goodsEffect = (item) => EFFECTS[item?.Předmět] || null;

/* Veci, ktoré sa po kúpe rovno použijú, ak hráč nepovie inak. Suroviny na
   jedlo sú aj materiál na výrobu, preto idú najprv do batohu. */
export const usedByDefault = (item) => Boolean(goodsEffect(item)) && !goodsEffect(item).raw;

const SUPPLY_NAME = { torches: 'pochodní', food: 'jídla', arrows: 'šípů' };
export const effectLabel = (effect) => {
    if (effect.supply) return `Kostka ${SUPPLY_NAME[effect.supply]} o stupeň výš`;
    if (effect.raw) return 'K surovinám na jídlo';
    const fed = effect.meals.length > 1 ? 'Dnes najedený i napitý' : effect.meals[0] === 'food' ? 'Dnes najedený' : 'Dnes napitý';
    return `${fed}${effect.willpower ? ', jednou za sezení Vůle +1' : ''}`;
};

const NEEDS = { food: ['hungry', 'ateToday'], water: ['thirsty', 'drankToday'] };

export const applyGoodsEffect = (char, effect, qty = 1) => {
    let next = char;
    if (effect.supply) next = { ...next, consumables: { ...next.consumables, [effect.supply]: adjustSupply(next.consumables?.[effect.supply], qty) } };
    if (effect.raw) next = { ...next, consumables: { ...next.consumables, rawFood: (Number(next.consumables?.rawFood) || 0) + qty } };
    (effect.meals || []).forEach(need => {
        const [condition, flag] = NEEDS[need];
        next = {
            ...next,
            conditions: { ...next.conditions, [condition]: false },
            quarter: { ...createQuarter(), ...next.quarter, [flag]: true }
        };
    });
    if (effect.willpower && !next.session?.feastUsed) {
        next = {
            ...next,
            willpower: clampWillpower((Number(next.willpower) || 0) + effect.willpower),
            session: { ...next.session, feastUsed: true }
        };
    }
    return next;
};
