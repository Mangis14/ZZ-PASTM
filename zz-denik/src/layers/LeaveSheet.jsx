/* Odchod na cesty: mzdy na pár týždňov dopredu a kto bude strážiť. */
import React, { useState } from 'react';
import { HIRELING_BY_ID } from '../data/stronghold.js';
import { hiredOf, strongholdOf, weeklyWages } from '../rules/stronghold.js';
import { useChar } from '../state/characters.js';
import { leaveHome } from '../state/actions/stronghold.js';
import { formatCoins, moneyToCopper } from '../utils/money.js';
import { HirelingRow } from '../parts/HoldRows.jsx';
import Sheet from '../ui/Sheet.jsx';
import { Button, Hint, Stepper } from '../ui/kit.jsx';
import { Boot } from '../ui/icons.jsx';

const LeaveSheet = ({ onClose }) => {
    const char = useChar();
    const hold = strongholdOf(char);
    const [weeks, setWeeks] = useState(2);
    if (!hold) return null;
    const wages = weeklyWages(hold);
    const advance = Math.max(0, weeks * wages - hold.treasury);
    const short = advance - moneyToCopper(char.money);
    return (
        <Sheet title="Na cesty" subtitle={hold.name} onClose={onClose} footer={(close) => (
            <div className="flex gap-2">
                {advance > 0 && <Button kind="paper" size="lg" onClick={() => { leaveHome(); close(); }}>Bez peněz</Button>}
                <Button kind="ember" size="lg" icon={Boot} className="flex-1" feel="medium" disabled={short > 0} onClick={() => { if (leaveHome(advance)) close(); }}>{short > 0 ? `Chybí ${formatCoins(short)}` : advance > 0 ? `Nechat ${formatCoins(advance)}` : 'Vyrazit'}</Button>
            </div>
        )}>
            <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                    <span className="min-w-0"><b className="block text-[17px] leading-tight">Na kolik týdnů</b><span className="block text-[14px] leading-snug text-fl-text-muted">mzdy {formatCoins(wages)} týdně, v pokladně {formatCoins(hold.treasury)}</span></span>
                    <Stepper label="Týdnů" value={weeks} min={1} max={52} onChange={setWeeks} />
                </div>
                <div className="border-t border-fl-border/45 pt-1">
                    <HirelingRow hireling={HIRELING_BY_ID.guard} hold={hold} />
                    {hiredOf(hold, 'guard') < 1 && <p className="text-[15px] font-bold leading-snug text-fl-blood">Bez strážného se každý týden hází, kdo se v tvrzi usadil místo vás.</p>}
                </div>
                <Hint>Kdo nedostane zaplaceno, může odejít, pomlouvat, nebo vzbouřit ostatní.</Hint>
            </div>
        </Sheet>
    );
};

export default LeaveSheet;
