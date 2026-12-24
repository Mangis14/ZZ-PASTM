/* Družina v hlavičke: bodka hovorí, či sme spojení a či už ostatní vedia
   o všetkom, číslo ráta nové zápisy. */
import React from 'react';
import { useParty } from '../state/party.js';
import { navigate, useUi } from '../state/ui.js';
import { tap } from '../native/haptics.js';
import { cx } from '../ui/kit.jsx';
import { Users } from '../ui/icons.jsx';

export const LINK = {
    end: { text: 'družina pro tebe skončila', dot: 'bg-[#e2543a]' },
    offline: { text: 'bez spojení', dot: 'border-2 border-[#d8c9a4]' },
    connecting: { text: 'připojuje se', dot: 'animate-ember border-2 border-[#e7b25c]' },
    waiting: { text: 'posílá se', dot: 'animate-ember bg-[#e7b25c]' },
    online: { text: 've spojení', dot: 'bg-[#a9c25c]' }
};
export const linkOf = ({ end, link, waiting }) => (end ? 'end' : link === 'online' && waiting ? 'waiting' : link);

const PartyButton = () => {
    const open = useUi(state => state.view === 'party');
    const { on, look, fresh } = useParty(state => ({
        on: state.on, look: linkOf(state), fresh: state.log.filter(({ id, by }) => id > state.seenLog && by !== state.me).length
    }));
    if (!on) return null;
    return (
        <button type="button" onClick={() => { tap(); navigate(open ? 'sheet' : 'party'); }} aria-label={`Družina, ${LINK[look].text}${fresh ? `, nových zápisů ${fresh}` : ''}`} aria-current={open ? 'page' : undefined} className={cx('press relative flex h-12 w-11 shrink-0 items-center justify-center', open && 'text-[#f6cf8b]')}>
            <Users size={24} />
            <span className={cx('absolute bottom-[9px] right-[5px] h-[10px] w-[10px] rounded-circle ring-2 ring-fl-nav', LINK[look].dot)} aria-hidden="true" />
            {fresh > 0 && <span className="absolute right-0 top-[3px] min-w-[17px] bg-[#c98a2e] px-1 text-center text-[12px] font-bold leading-[17px] text-[#17110b] cut-block" aria-hidden="true">{fresh > 9 ? '9+' : fresh}</span>}
        </button>
    );
};

export default PartyButton;
