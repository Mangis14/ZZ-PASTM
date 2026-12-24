/* Čo tento čtvrtden robia ostatní z družiny, aby sa traja nehlásili na hliadku. */
import React from 'react';
import { JOURNEY_ACTIVITY_BY_ID } from '../rules/journey.js';
import { useCompanions } from '../hooks/useCompanions.js';
import { getChar } from '../state/characters.js';
import { openLayer } from '../state/ui.js';
import { tap } from '../native/haptics.js';
import { cx } from '../ui/kit.jsx';
import Sigil from '../ui/Sigil.jsx';
import { Hourglass } from '../ui/icons.jsx';
import { ACTIVITY_ICON } from './activities.js';

const OthersNow = () => {
    const open = getChar().id;
    const others = useCompanions().filter(({ id }) => id !== open);
    if (others.length === 0) return null;
    return (
        <ul className="mb-2 flex flex-wrap gap-1.5" aria-label="Co dělají ostatní">
            {others.map(({ doc, char }) => {
                const activity = JOURNEY_ACTIVITY_BY_ID[char.quarter?.activity];
                const Icon = ACTIVITY_ICON[activity?.id] || Hourglass;
                return (
                    <li key={doc} className="min-w-0 max-w-full">
                        <button type="button" onClick={() => { tap(); openLayer('member', { doc }); }} className="press flex min-h-[46px] max-w-full items-center gap-2 bg-fl-paper py-1 pl-1.5 pr-3 text-left cut-block-alt">
                            <Sigil char={char} size={34} className="shrink-0" />
                            <span className="min-w-0">
                                <b className="block truncate text-[14.5px] leading-tight">{char.name || 'Bezejmenný'}</b>
                                <span className={cx('flex items-center gap-1 text-[13.5px] font-bold leading-tight', activity ? 'text-fl-primary' : 'text-fl-text-muted')}><Icon size={14} className="shrink-0" /><span className="truncate">{activity ? activity.name : 'zatím nic'}</span></span>
                            </span>
                        </button>
                    </li>
                );
            })}
        </ul>
    );
};

export default OthersNow;
