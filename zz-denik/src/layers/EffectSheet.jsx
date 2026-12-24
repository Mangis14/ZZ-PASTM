/* Vlastný dočasný účinok: pokřik barda, prekliatie, postih od Vypravěče.
   Do hodov sa započíta sám a sám aj vyprší. */
import React, { useState } from 'react';
import { ATTRIBUTES, SKILLS } from '../rules/attributes.js';
import { effectText, UNITS } from '../rules/effects.js';
import { startEffect } from '../state/actions/effects.js';
import { tap } from '../native/haptics.js';
import Sheet from '../ui/Sheet.jsx';
import { Button, Chip, ChipRow, Field, Hint, Segmented, Stepper } from '../ui/kit.jsx';
import { Horn, Hourglass, Skull, Sparkles } from '../ui/icons.jsx';

const PRESETS = [
    { icon: Horn, name: 'Válečný pokřik', target: 'attack', value: 1, unit: 'round' },
    { icon: Sparkles, name: 'Inspirace', target: 'all', value: 2, unit: 'roll' },
    { icon: Skull, name: 'Postih od Vypravěče', target: 'all', value: -1, unit: 'quarter' }
];

const EffectSheet = ({ onClose, ...preset }) => {
    const [name, setName] = useState(preset.name || '');
    const [target, setTarget] = useState(preset.target || 'all');
    const [value, setValue] = useState(preset.value ?? 1);
    const [die, setDie] = useState(preset.die || 0);
    const [damage, setDamage] = useState(0);
    const [unit, setUnit] = useState(preset.unit || 'quarter');
    const [left, setLeft] = useState(preset.left || 1);
    const [note, setNote] = useState('');

    const counted = target !== 'none' && (value || die || (target === 'attack' && damage));
    const effect = {
        name: name.trim() || 'Účinek', ...(name.trim() ? {} : { unnamed: true }), unit, left: ['roll', 'free'].includes(unit) ? 1 : left, note: note.trim() || undefined,
        bonus: counted ? [{ target, value, ...(die ? { die } : {}), ...(target === 'attack' && damage ? { damage } : {}) }] : undefined
    };
    const apply = ({ name: title, target: where, value: amount, unit: time }) => { setName(title); setTarget(where); setValue(amount); setUnit(time); setLeft(1); setDie(0); };

    return (
        <Sheet
            title="Dočasný účinek"
            subtitle="Do hodů se započítá sám a sám i vyprší."
            onClose={onClose}
            footer={(close) => <Button kind="ember" size="lg" icon={Hourglass} className="w-full" disabled={!counted && !effect.note && !name.trim()} onClick={() => close(() => startEffect(effect))}>Začít počítat</Button>}
        >
            <ChipRow className="mb-3">{PRESETS.map(item => <Chip key={item.name} icon={item.icon} active={name === item.name} onClick={() => apply(item)}>{item.name}</Chip>)}</ChipRow>
            <Field label="Co to je" value={name} onChange={setName} placeholder="Požehnání, kletba, rada mudrce…" maxLength={48} />

            <label className="mt-4 block">
                <span className="mb-0.5 block text-[13px] font-bold leading-tight text-fl-primary">Na co působí</span>
                <select value={target} onChange={event => { tap(); setTarget(event.target.value); }} className="field-line min-h-[46px] w-full bg-transparent text-[17px] font-medium text-fl-surface outline-none">
                    <option value="none">Na hody ne, jen poznámka</option>
                    <option value="all">Všechny hody</option>
                    <optgroup label="Boj"><option value="attack">Útok</option><option value="parry">Odražení</option><option value="dodge">Úhyb</option></optgroup>
                    <optgroup label="Vlastnosti">{ATTRIBUTES.map(item => <option key={item.id} value={`attribute:${item.id}`}>{item.name} a její dovednosti</option>)}</optgroup>
                    <optgroup label="Dovednosti">{Object.values(SKILLS).map(item => <option key={item.id} value={`skill:${item.id}`}>{item.name}</option>)}</optgroup>
                </select>
            </label>
            {target !== 'none' && (
                <div className="mt-2">
                    <div className="flex items-center justify-between"><span className="text-[16.5px] font-bold">Kostky navíc</span><Stepper label="Kostky" value={value} min={-6} max={6} display={value > 0 ? `+${value}` : value < 0 ? `−${-value}` : '0'} onChange={setValue} tone={value < 0 ? 'text-fl-blood' : value > 0 ? 'text-fl-good' : ''} /></div>
                    {target === 'attack' && <div className="flex items-center justify-between"><span className="text-[16.5px] font-bold">Zranění navíc</span><Stepper label="Zranění" value={damage} max={6} onChange={setDamage} /></div>}
                    <Segmented className="mt-1" label="Artefaktová kostka" value={die} onChange={setDie} options={[{ id: 0, label: 'bez kostky' }, { id: 8, label: '+k8' }, { id: 10, label: '+k10' }, { id: 12, label: '+k12' }]} />
                </div>
            )}

            <p className="mb-1 mt-4 text-[13px] font-bold leading-tight text-fl-primary">Jak dlouho</p>
            <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Jak dlouho">
                {UNITS.map(item => <Chip key={item.id} role="radio" aria-checked={unit === item.id} active={unit === item.id} className="justify-center !px-1" onClick={() => setUnit(item.id)}>{item.label}</Chip>)}
            </div>
            {!['roll', 'free'].includes(unit) && <div className="mt-1 flex items-center justify-between"><span className="text-[16.5px] font-bold">Kolik</span><Stepper label="Kolik" value={left} min={1} max={30} onChange={setLeft} /></div>}
            <Field className="mt-3" label="Poznámka" value={note} onChange={setNote} placeholder="Co si máš pamatovat" maxLength={90} />
            {effectText(effect) && <Hint className="mt-3 font-bold">{effectText(effect)}.</Hint>}
        </Sheet>
    );
};

export default EffectSheet;
