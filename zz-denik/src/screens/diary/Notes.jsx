/* Poznámky na linajkovom papieri, ktorý rastie s textom. */
import React, { useLayoutEffect, useRef } from 'react';
import { useChar } from '../../state/characters.js';
import { setField } from '../../state/actions/vitals.js';
import { useSaid } from '../../parts/SeenPick.jsx';

const Notes = () => {
    const notes = useChar(char => char.notes || '');
    const area = useRef(null);
    const said = useSaid('notes');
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
        <>
            {said && <p className="mb-1 px-1 text-[13.5px] font-bold text-fl-text-muted">Zápisky: {said}.</p>}
            <textarea
                ref={area}
                value={notes}
                onChange={event => setField('notes', event.target.value)}
                aria-label="Poznámky"
                placeholder="Jména, místa, dluhy, zvěsti…"
                className="ruled block w-full resize-none overflow-hidden bg-transparent px-1 text-[17px] text-fl-surface outline-none placeholder:text-fl-text-muted/70"
            />
        </>
    );
};

export default Notes;
