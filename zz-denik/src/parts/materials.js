/* Suroviny z katalógu pod menami, ktoré používa sklad tvrze a stavby. */
import { useMemo } from 'react';
import { useCatalog } from '../context/CatalogContext.jsx';
import { FOOD } from '../data/stronghold.js';
import { itemCopper } from '../goods/goodsFormat.js';
import { canonicalMaterial } from '../utils/materials.js';

const COMMON = ['Dřevo', 'Kámen', 'Železo', FOOD, 'Železná ruda', 'Obilí', 'Mouka', 'Maso', 'Plodiny', 'Kožešina', 'Useň', 'Vlna', 'Látka'];
/* Jedno jídlo stojí toľko čo chlieb. */
const FOOD_AS = 'Chleba';

export const useMaterials = () => {
    const { allItems } = useCatalog();
    return useMemo(() => {
        const items = new Map();
        allItems.forEach(item => {
            if (item.Category !== 'Suroviny') return;
            const name = canonicalMaterial(item.Předmět) || item.Předmět;
            if (!items.has(name)) items.set(name, item);
        });
        if (items.has(FOOD_AS)) items.set(FOOD, items.get(FOOD_AS));
        const others = [...items.keys()].filter(name => !COMMON.includes(name) && name !== FOOD_AS).sort((a, b) => a.localeCompare(b, 'cs'));
        const names = [...COMMON, ...others];
        return { names, common: COMMON, prices: Object.fromEntries(names.map(name => [name, itemCopper(items.get(name)) || 0])), itemOf: (name) => (name === FOOD ? null : items.get(name) || null) };
    }, [allItems]);
};
