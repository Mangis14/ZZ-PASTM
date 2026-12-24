/* Poznámky na linajkovom papieri, ktorý rastie s textom. */
import React, { useLayoutEffect, useRef } from 'react';
import { useChar } from '../../state/characters.js';
import { setField } from '../../state/actions/vitals.js';

const Notes = () => {
    const notes = useChar(char => char.notes || '');
    const area = useRef(null);
    useLayoutEffect(() => {
        const node = area.current;
        if (!node) return;
        // Zmeranie pole na okamih skráti, stránka by preto pri písaní poskočila.
        const top = window.scrollY;
        node.style.height = 'auto';
        node.style.height = `${Math.max(240, Math.ceil(node.scrollHeight / 30) * 30)}px`;
        if (window.scrollY !== top) window.scrollTo({ top, behavior: 'instant' });
    }, [notes]);
    return (
        <textarea
            ref={area}
            value={notes}
            onChange={event => setField('notes', event.target.value)}
            aria-label="Poznámky"
            placeholder="Jména, místa, dluhy, zvěsti…"
            className="ruled block w-full resize-none overflow-hidden bg-transparent px-1 text-[17px] text-fl-surface outline-none placeholder:text-fl-text-muted/70"
        />
    );
};

export default Notes;
