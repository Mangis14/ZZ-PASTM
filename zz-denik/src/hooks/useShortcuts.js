/* Klávesy pre hru za stolom s notebookom. V textovom poli mlčia. */
import { useEffect } from 'react';
import { undo } from '../state/characters.js';
import { getParty } from '../state/party.js';
import { getUi, navigate, openLayer, PAGES, toast } from '../state/ui.js';

const run = {
    k: () => openLayer('quick'),
    '/': () => openLayer('search'),
    f: () => openLayer('search'),
    d: () => { if (getParty().on) navigate('party'); }
};

export const useShortcuts = () => {
    useEffect(() => {
        const onKey = (event) => {
            if (event.defaultPrevented || event.altKey || event.target.closest?.('input,textarea,select,[contenteditable]')) return;
            const key = event.key.toLowerCase();
            if ((event.ctrlKey || event.metaKey) && key === 'z' && !event.shiftKey) {
                event.preventDefault();
                const step = undo();
                toast(step ? `Vráceno${step.label ? `: ${step.label}` : ''}.` : 'Není co vracet.', 'info');
                return;
            }
            if (event.ctrlKey || event.metaKey || getUi().layers.length > 0) return;
            const page = PAGES[Number(key) - 1];
            if (page) navigate(page);
            else if (run[key]) { event.preventDefault(); run[key](); }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);
};
