/* Úkol družiny: čo treba spraviť, prečo a koľkokrát. */
import React, { useState } from 'react';
import { removeGoal, saveGoal } from '../../state/actions/party.js';
import { useParty } from '../../state/party.js';
import { confirmAction } from '../../shell/Confirm.jsx';
import Sheet from '../../ui/Sheet.jsx';
import { Button, Field, Stepper } from '../../ui/kit.jsx';
import { Flag, Trash2 } from '../../ui/icons.jsx';

const BLANK = { title: '', text: '', of: 0 };

const GoalSheet = ({ id = null, onClose }) => {
    const goal = useParty(({ shared }) => shared.goals?.list?.find(item => item.id === id) || BLANK);
    const [draft, setDraft] = useState(() => ({ title: goal.title, text: goal.text || '', of: goal.of || 0 }));
    const change = (patch) => setDraft(current => ({ ...current, ...patch }));
    const save = (close) => {
        const title = draft.title.trim();
        saveGoal({ ...(id ? { id } : {}), ...draft, title, text: draft.text.trim(), ...(draft.of < (goal.count || 0) ? { count: draft.of } : {}) });
        close();
    };
    const remove = async (close) => {
        if (await confirmAction({ title: 'Smazat úkol?', message: 'Zmizí všem.', confirmLabel: 'Smazat', danger: true })) close(() => removeGoal(id));
    };
    return (
        <Sheet title={id ? 'Úkol' : 'Nový úkol'} onClose={onClose} footer={(close) => (
            <div className="flex gap-2">
                {id && <Button kind="paper" size="lg" icon={Trash2} aria-label="Smazat úkol" className="!px-4" onClick={() => remove(close)} />}
                <Button kind="ember" size="lg" icon={Flag} className="flex-1" disabled={!draft.title.trim()} onClick={() => save(close)}>{id ? 'Uložit' : 'Přidat úkol'}</Button>
            </div>
        )}>
            <div className="space-y-4">
                <Field label="Co máte udělat" autoFocus={!id} maxLength={120} value={draft.title} onChange={title => change({ title })} placeholder="Najít zvon ze Stříbrné hory" inputClass="!text-[20px] !font-bold" />
                <Field label="Podrobnosti" multiline maxLength={2000} value={draft.text} onChange={text => change({ text })} placeholder="Kdo to chce, co slíbil, kam jít" />
                <div className="flex items-center gap-3">
                    <span className="min-w-0 flex-1"><b className="block text-[16px] leading-tight">Kolikrát</b><span className="block text-[14px] leading-snug text-fl-text-muted">Třeba 5 kožek nebo 3 svědci. U každého kusu přidáš čárku.</span></span>
                    <Stepper label="Kolikrát" value={draft.of} min={0} max={99} display={draft.of === 0 ? '–' : draft.of} onChange={of => change({ of })} />
                </div>
            </div>
        </Sheet>
    );
};

export default GoalSheet;
