/* Vlastná stavba skupiny: čokoľvek, čo v Příručke nie je. */
import React, { useState } from 'react';
import { strongholdOf } from '../rules/stronghold.js';
import { useChar } from '../state/characters.js';
import { removeCustom, saveCustom } from '../state/actions/stronghold.js';
import BuildingSign from '../ui/BuildingSign.jsx';
import Sheet from '../ui/Sheet.jsx';
import { Button, Field, Stepper } from '../ui/kit.jsx';
import { Trash2 } from '../ui/icons.jsx';

const EMPTY = { name: '', reputation: 0, defense: 0, note: '' };

const CustomSheet = ({ id = null, onClose }) => {
    const hold = useChar(strongholdOf);
    const [draft, setDraft] = useState(() => hold?.custom.find(item => item.id === id) || { ...EMPTY, id: `own-${Date.now().toString(36)}` });
    const set = (changes) => setDraft(current => ({ ...current, ...changes }));
    return (
        <Sheet
            onClose={onClose}
            label="Vlastní stavba"
            header={<div className="flex items-end gap-3"><BuildingSign id="own" size={84} className="shrink-0" cut="var(--fl-card)" /><b className="pb-1 font-display text-[27px] font-semibold leading-none">{draft.name || 'Vlastní stavba'}</b></div>}
            footer={(close) => (
                <div className="flex gap-2">
                    {id && <Button kind="paper" size="lg" icon={Trash2} aria-label="Odstranit stavbu" className="!px-4" onClick={() => { removeCustom(id); close(); }} />}
                    <Button kind="ember" size="lg" className="flex-1" disabled={!draft.name.trim()} onClick={() => { saveCustom({ ...draft, name: draft.name.trim() }); close(); }}>{id ? 'Uložit' : 'Postaveno'}</Button>
                </div>
            )}
        >
            <div className="space-y-3">
                <Field label="Co to je" value={draft.name} onChange={name => set({ name })} placeholder="Vinný sklep, přístav, aréna…" autoFocus={!id} />
                <div className="flex items-center justify-between gap-3"><b className="text-[16.5px]">Přidá Reputaci</b><Stepper label="Reputace" value={draft.reputation} max={9} onChange={reputation => set({ reputation })} /></div>
                <div className="flex items-center justify-between gap-3"><b className="text-[16.5px]">Přidá Obranu</b><Stepper label="Obrana" value={draft.defense} max={9} onChange={defense => set({ defense })} /></div>
                <Field label="K čemu je" multiline value={draft.note} onChange={note => set({ note })} placeholder="Co umí a kdo to povolil" />
            </div>
        </Sheet>
    );
};

export default CustomSheet;
