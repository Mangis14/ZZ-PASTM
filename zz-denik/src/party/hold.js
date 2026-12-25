/* Spoločná tvrz. Celá družina má jeden list, no v každej postave je jeho odraz,
   takže všetko, čo s tvrzou pracuje, ju nájde tam, kde vždy. Osobné ostáva len
   to, čo sa komu nepodarilo postaviť a či už má Vůli za návrat domov. */
import { shiftDays } from '../rules/stronghold.js';
import { same } from './merge.js';

export const isShared = (stronghold) => Boolean(stronghold?.shared);

/* Spoločný list → odraz v postave. */
export const holdFor = (hold, char) => ({
    ...hold,
    shared: true,
    failed: isShared(char.stronghold) ? char.stronghold.failed || {} : {},
    arrivedOn: hold.arrivedOn === char.settledOn ? null : hold.arrivedOn ?? null
});

/* Odraz v postave → spoločný list. Kto si už za návrat vzal Vůli, nesmie ho
   vymazať ostatným. */
export const holdFrom = ({ shared: _mark, failed: _mine, ...hold }, common) => ({
    ...hold,
    arrivedOn: hold.home && hold.arrivedOn === null ? common?.arrivedOn ?? null : hold.arrivedOn
});

/* Vlastná kópia po odchode z družiny. */
export const ownHold = ({ shared: _mark, ...hold }) => hold;

/* Vlastná tvrz, ktorá sa od spoločnej v ničom nelíši: postava odišla a hneď sa
   vrátila, alebo sa zdieľanie práve ruší. */
const plain = ({ shared: _mark, failed: _mine, arrivedOn: _on, ...hold }) => hold;
export const isCopy = (stronghold, common) => Boolean(stronghold && common) && same(plain(stronghold), plain(common));

/* Postava mimo družiny: bez spoločných hodín a pošty, tvrz ako vlastná kópia. */
export const unbound = ({ clock: _clock, mail: _mail, ...char }) => char;
export const isBound = (char) => Boolean(char.clock || char.mail || isShared(char.stronghold));
export const free = (char) => ({ ...unbound(char), stronghold: char.stronghold ? ownHold(char.stronghold) : null });

/* Postava vstúpi do iného kalendára: posunú sa aj dni, ktoré si pamätá. */
export const moveCalendar = (char, by) => (by === 0 ? char : {
    ...char,
    day: Math.max(1, (Number(char.day) || 1) + by),
    ...(char.stronghold && !isShared(char.stronghold) ? { stronghold: shiftDays({ trips: [], works: [], built: {}, ...char.stronghold }, by) } : {}),
    ...(Array.isArray(char.afflictions) ? { afflictions: char.afflictions.map(item => (Number.isFinite(item.day) ? { ...item, day: item.day + by } : item)) } : {})
});
