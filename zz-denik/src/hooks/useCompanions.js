/* Postavy družiny pohromade: moje zo zariadenia, cudzie tak, ako mi ich server
   ukáže. Poradie je podľa toho, kedy kto prišiel. `here` je null, keď sme bez
   spojenia a nevieme, kto je práve pri stole. */
import { useMemo } from 'react';
import { charDoc } from '../party/protocol.js';
import { useCharacters } from '../state/characters.js';
import { useParty } from '../state/party.js';

export const useCompanions = () => {
    const { views, members, me, here, chars } = useParty(state => ({ views: state.views, members: state.members, me: state.me, here: state.link === 'online' ? state.here : null, chars: state.chars }));
    const { saved, char } = useCharacters(state => ({ saved: state.saved, char: state.char }));
    return useMemo(() => {
        const mine = chars.map(id => ({ doc: charDoc(me, id), owner: me, id, mine: true, char: char.id === id ? char : saved[id] }));
        const others = Object.entries(views).map(([doc, { owner, body }]) => ({ doc, owner, mine: false, char: body }));
        const order = (owner) => members.findIndex(({ id }) => id === owner);
        return [...mine, ...others].filter(entry => entry.char)
            .map(entry => ({ ...entry, member: members.find(({ id }) => id === entry.owner) || { id: entry.owner, name: '' }, here: here && here.includes(entry.owner) }))
            .sort((a, b) => order(a.owner) - order(b.owner) || String(a.char.name).localeCompare(String(b.char.name), 'cs'));
    }, [views, members, me, here, chars, saved, char]);
};

/* List mojej otvorenej postavy v družine; null, keď s družinou nejde. */
export const useMyDoc = () => {
    const id = useCharacters(state => state.char.id);
    return useParty(({ me, chars }) => (id && chars.includes(id) ? charDoc(me, id) : null));
};
