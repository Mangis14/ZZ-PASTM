/* Postava má pri kúzle text z dňa, keď si ho zapísala. Číta sa vždy ten
   z katalógu; vlastný ostáva len kúzlam, ktoré katalóg nepozná. */
import { useCallback, useMemo } from 'react';
import { useCatalog } from '../context/CatalogContext.jsx';
import { polishSpell } from '../context/polishCatalog.js';

export const useSpellText = () => {
    const { spells } = useCatalog();
    const book = useMemo(() => new Map(Object.values(spells || {}).flat().map(spell => [spell.id, spell])), [spells]);
    return useCallback(spell => (spell ? book.get(spell.id) || polishSpell(spell) : spell), [book]);
};
