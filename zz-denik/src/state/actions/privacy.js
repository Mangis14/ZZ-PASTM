/* Čo z postavy uvidia ostatní v družine (party/privacy.js). */
import { updateChar } from '../characters.js';
import { patchItem } from './gear.js';

/* Bez údaja vec vidia všetci, preto sa „všichni“ nezapisuje. */
export const setSeen = (target, seen) => {
    const value = seen === 'all' ? undefined : seen;
    if (target.slot !== 'mount') { patchItem(target, { seen: value }); return; }
    updateChar(char => ({
        ...char,
        mounts: char.mounts.map((mount, index) => (index === target.index
            ? { ...mount, inventory: mount.inventory.map(item => (item.id === target.itemId ? { ...item, seen: value } : item)) } : mount))
    }), { label: 'Kdo to vidí', merge: `item-${target.itemId}` });
};
export const setPartSeen = (id, seen) => updateChar(char => ({ ...char, privacy: { ...char.privacy, [id]: seen } }), { label: 'Kdo to vidí', merge: `privacy-${id}` });
