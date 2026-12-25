/* Odolný proti bolesti III: za zranenie Sily si hráč doplní bod inej vlastnosti. */
import React from 'react';
import { ATTRIBUTE_BY_ID, getAttribute } from '../rules/attributes.js';
import { useChar } from '../state/characters.js';
import { dropPain, usePainPoint } from '../state/actions/vitals.js';
import { counted } from '../utils/format.js';
import { tap } from '../native/haptics.js';
import { IconButton, cx } from '../ui/kit.jsx';
import { X } from '../ui/icons.jsx';
import { ATTRIBUTE_ICON } from '../shell/Header.jsx';
import { ATTRIBUTE_BLOCK } from '../screens/diary/AttributeBoard.jsx';

const PainPoints = () => {
    const char = useChar();
    const points = Number(char.talentState?.painPoints) || 0;
    if (points < 1) return null;
    return (
        <div className="relative animate-ink-in bg-fl-paper p-3 cut-block-alt">
            <p className="pr-9 text-[15px] font-bold leading-snug">Odolný proti bolesti: doplň si {counted(points, ['bod', 'body', 'bodů'])}</p>
            <div className="mt-2 grid grid-cols-3 gap-1.5">
                {['agility', 'wits', 'empathy'].map(id => {
                    const Icon = ATTRIBUTE_ICON[id];
                    const { current, max } = getAttribute(char, id);
                    return <button key={id} type="button" disabled={current >= max} onClick={() => { tap('medium'); usePainPoint(id); }} className={cx('press flex min-h-[48px] items-center justify-center gap-1.5 text-[14.5px] font-bold text-[#fdf3dd] cut-block disabled:opacity-35', ATTRIBUTE_BLOCK[id])}><Icon size={18} />{ATTRIBUTE_BY_ID[id].name}</button>;
                })}
            </div>
            <IconButton icon={X} size={18} label="Nedoplňovat" className="absolute right-0 top-0 opacity-60" onClick={dropPain} />
        </div>
    );
};

export default PainPoints;
