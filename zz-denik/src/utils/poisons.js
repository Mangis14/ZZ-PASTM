export const POISON_TYPES = [
    { id: 'deadly', label: 'Smrtelný jed' },
    { id: 'paralyzing', label: 'Ochromující jed' },
    { id: 'sleeping', label: 'Uspávací jed' },
    { id: 'hallucinogenic', label: 'Halucinogenní jed' }
];

export const getPoisonType = (id) => (
    POISON_TYPES.find(poison => poison.id === id) || POISON_TYPES[0]
);

/* Jed v batohu podľa názvu: „Smrtelný jed (účinnost 5, nanesení bez akce)“
   z talentu, alebo „Smrtelný jed / protijed“ zo Zboží (účinnosť 3). */
export const venomOf = (item) => {
    const name = String(item?.name || '').trim().toLocaleLowerCase('cs');
    const poison = POISON_TYPES.find(type => name.startsWith(type.label.toLocaleLowerCase('cs')));
    if (!poison) return null;
    return {
        type: poison.id,
        label: poison.label,
        potency: Number(name.match(/účinnost\s*(\d+)/)?.[1]) || 3,
        quick: name.includes('bez akce'),
        antidote: name.includes('protijed')
    };
};

export const createPoisonInventoryItem = ({ type, potency, quickApply = false }) => {
    const poison = getPoisonType(type);
    const safePotency = Math.max(1, Number(potency) || 1);
    return {
        name: `${poison.label} (účinnost ${safePotency}${quickApply ? ', nanesení bez akce' : ''})`,
        weight: 0
    };
};
