import React, { useEffect, useState } from 'react';
import { Button } from '../ui/kit.jsx';
import useDialog from '../hooks/useDialog.js';
import { onConfirm } from '../state/confirm.js';

export { confirmAction } from '../state/confirm.js';

/* Náhrada za window.confirm: rovnaká „opýtaj sa a počkaj" sémantika
   (`await confirmAction(...)` vráti true/false), ale v dizajne aplikácie
   a so správaním natívneho dialógu (Späť/Escape = zrušiť). */

const ConfirmDialog = ({ request }) => {
    const close = (result) => request.resolve(result);
    const panelRef = useDialog(() => close(false));

    return (
        <div className="fixed inset-0 z-[10000] flex items-end justify-center p-3 pb-[calc(var(--safe-bottom)+12px)] sm:items-center">
            <div className="sheet-fade-in absolute inset-0 bg-[#0b0805]/75" onClick={() => close(false)} aria-hidden="true" />
            <div
                ref={panelRef}
                tabIndex={-1}
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="fl-confirm-title"
                aria-describedby={request.message ? 'fl-confirm-message' : undefined}
                className="leaf hair-frame relative w-full max-w-sm animate-ink-in p-4 text-fl-surface outline-none"
            >
                <h2 id="fl-confirm-title" className="font-display text-[26px] font-semibold leading-tight">{request.title}</h2>
                {request.message && <p id="fl-confirm-message" className="mt-1.5 text-[15.5px] leading-snug text-fl-text-muted">{request.message}</p>}
                <div className="mt-5 flex gap-2">
                    <Button kind="paper" className="flex-1" onClick={() => close(false)}>{request.cancelLabel}</Button>
                    <Button kind={request.danger ? 'blood' : 'ember'} className="flex-1" autoFocus onClick={() => close(true)}>{request.confirmLabel}</Button>
                </div>
            </div>
        </div>
    );
};

/** Jediný hostiteľ dialógov — vykresľuje ho App, volá sa cez confirmAction(). */
export function ConfirmHost() {
    const [request, setRequest] = useState(null);

    useEffect(() => onConfirm(next => setRequest({
        ...next,
        resolve: (result) => {
            setRequest(null);
            next.resolve(result);
        }
    })), []);

    if (!request) return null;
    return <ConfirmDialog request={request} />;
}

export default ConfirmDialog;
