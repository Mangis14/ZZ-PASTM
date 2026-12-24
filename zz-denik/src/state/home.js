/* Domov appky: denník otvorenej postavy, alebo karta družiny, keď je tu len
   Vypravěč (alebo hráč, ktorý postavu ešte nemá). */
import { getChar, useChar, useHasChar } from './characters.js';
import { getParty, mayMoveTime, onCalendar, sharesParty, useParty } from './party.js';
import { getUi, useUi } from './ui.js';

export const homeView = () => (getParty().on && !getChar().id ? 'party' : 'sheet');
export const useHomeView = () => {
    const on = useParty(state => state.on);
    const id = useChar(char => char.id);
    return on && !id ? 'party' : 'sheet';
};
/* Bez postavy nie je kto by bojoval ani cestoval: tie stránky vedú domov. */
const OWN_CHAR = ['sheet', 'fight', 'journey'];
const pageOf = (view, played, home) => (!played && OWN_CHAR.includes(view) ? home : view);
export const currentView = () => pageOf(getUi().view, Boolean(getChar().id), homeView());
export const useView = () => {
    const home = useHomeView();
    const played = useHasChar();
    return useUi(state => pageOf(state.view, played, home));
};
/* Beží otvorenej postave čas spolu s družinou a smiem ho posunúť? */
export const useSharedTime = () => {
    const id = useChar(char => char.id);
    return useParty(state => { const shared = sharesParty(id); return { shared, mayMove: !shared || mayMoveTime(state) }; });
};
/* Hovorí sa dňu tejto postavy podľa kalendára družiny? */
export const useCalendar = () => {
    const id = useChar(char => char.id);
    return useParty(() => onCalendar(id));
};
/* Aký je práve deň: podľa postavy, Vypravěč bez nej podľa spoločných hodín. */
export const useToday = () => {
    const world = useParty(({ on, end, shared }) => (on && !end ? shared.world : null));
    const { id, day, timeOfDay } = useChar(char => ({ id: char.id, day: char.day, timeOfDay: char.timeOfDay }));
    const now = id || !world ? { day, quarter: timeOfDay } : world;
    return { day: Number(now.day) || 1, quarter: Number(now.quarter) || 0 };
};
