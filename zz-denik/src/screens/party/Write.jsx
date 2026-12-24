/* Riadok na zápis, ktorý uvidí celá družina. */
import React, { useState } from 'react';
import { sayToParty } from '../../state/actions/party.js';
import { Button } from '../../ui/kit.jsx';
import { PenLine } from '../../ui/icons.jsx';

const Write = ({ onWritten }) => {
    const [text, setText] = useState('');
    const [busy, setBusy] = useState(false);
    const write = async () => {
        if (!text.trim() || busy) return;
        setBusy(true);
        const sent = await sayToParty(text.trim());
        setBusy(false);
        if (!sent) return;
        setText('');
        onWritten?.();
    };
    return (
        <div className="flex items-end gap-2">
            <textarea value={text} onChange={event => setText(event.target.value)} rows={text.length > 60 ? 3 : 1} maxLength={2000} placeholder="Zapsat pro všechny" aria-label="Zápis pro celou družinu" className="field-line prose-book min-h-[46px] min-w-0 flex-1 resize-none bg-transparent px-0.5 py-2 text-[17px] leading-snug outline-none placeholder:text-fl-text-muted" />
            <Button icon={PenLine} disabled={!text.trim() || busy} onClick={write}>Zapsat</Button>
        </div>
    );
};

export default Write;
