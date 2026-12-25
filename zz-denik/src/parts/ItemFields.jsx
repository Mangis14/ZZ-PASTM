/* Všetky údaje predmetu na úpravu. Každá zmena sa hneď ukladá. */
import React, { useEffect, useRef, useState } from 'react';
import { formatQty } from '../utils/format.js';
import { ITEM_KINDS, usesRating } from '../utils/gear.js';
import { parseGearValue } from '../utils/items.js';
import { Field, Hint, Segmented, Stepper, Switch } from '../ui/kit.jsx';

export const WEIGHTS = [
    { id: 0, label: 'Drobná' },
    { id: 0.5, label: 'Lehká' },
    { id: 1, label: 'Běžná' },
    { id: 2, label: 'Těžká' }
];
export const sayWeight = (weight) => {
    const label = WEIGHTS.find(({ id }) => id === Number(weight))?.label;
    return label ? `${label.toLocaleLowerCase('cs')} váha` : `váha ${formatQty(weight)}`;
};
const DAMAGE_RANGES = ['Paže', 'Krátká', 'Střední', 'Dlouhá'];

/* Aktuálna hodnota a maximum. Zníženie bez maxima = opotrebovanie, takže si
   pôvodnú hodnotu zapamätá. „+X“ a podobné ostávajú textom. */
export const GearValue = ({ label, item, field, onPatch, signed = false, editMax = false }) => {
    const maxField = `${field}Max`;
    const value = parseGearValue(item[field]);
    const max = parseGearValue(item[maxField]);
    const format = (number) => (signed && number > 0 ? `+${number}` : String(number));
    if (value === null && String(item[field] || '').trim()) {
        return <Field label={label} value={item[field]} onChange={next => onPatch({ [field]: next })} />;
    }
    return (
        <div className="flex flex-wrap items-center justify-between gap-x-4">
            <span className="text-[16px] font-bold">{label}</span>
            <span className="flex items-center gap-1">
                <Stepper label={label} value={value ?? 0} min={0} max={editMax ? 20 : max ?? 20} onChange={next => onPatch({
                    [field]: format(next),
                    ...(max === null && value !== null && next < value ? { [maxField]: format(value) } : {}),
                    ...(max !== null && next > max ? { [maxField]: format(next) } : {})
                })} />
                {editMax && <><span className="text-[14px] font-bold text-fl-text-muted">z max.</span><Stepper compact label={`${label} maximum`} value={max ?? value ?? 0} min={0} max={20} onChange={next => onPatch({ [maxField]: format(next), ...(value !== null && value > next ? { [field]: format(next) } : {}) })} /></>}
            </span>
        </div>
    );
};

/* Predmet bez mena je prázdne miesto a prepísala by ho ďalšia vec. Vymazané
   meno preto ostáva len v poli; kto ho nedopíše, dostane späť pôvodné. */
const NameField = ({ value, onChange, autoFocus }) => {
    const [blank, setBlank] = useState(null);
    const state = useRef({});
    state.current = { ...state.current, blank, onChange };
    const restore = () => {
        if (state.current.blank === null) return;
        state.current.onChange(state.current.original);
        state.current.blank = null;
        setBlank(null);
    };
    const type = (text) => {
        if (!text.trim()) { setBlank(text); return; }
        setBlank(null);
        onChange(text);
    };
    const leave = useRef(restore);
    leave.current = restore;
    useEffect(() => () => leave.current(), []);
    return (
        <Field
            label="Název" value={blank ?? value} onChange={type} autoFocus={autoFocus} inputClass="!font-display !text-[23px] !font-semibold"
            onFocus={(event) => { state.current.original = value; if (autoFocus) event.target.select(); }}
            onBlur={restore}
        />
    );
};

const ItemFields = ({ item, onPatch, lockKind = false, autoFocus = false }) => {
    const weapon = item.kind === 'weapon';
    const damage = parseGearValue(item.damage);
    return (
        <div className="space-y-4">
            <NameField value={item.name} onChange={name => onPatch({ name })} autoFocus={autoFocus} />
            {!lockKind && (
                <div>
                    <p className="mb-1 text-[13px] font-bold text-fl-primary">Druh</p>
                    <Segmented wrap label="Druh" value={item.kind} onChange={kind => onPatch({ kind })} options={ITEM_KINDS} className="[&>button]:basis-[28%]" />
                </div>
            )}
            <div>
                <p className="mb-1 text-[13px] font-bold text-fl-primary">Váha</p>
                <Segmented label="Váha" value={Number(item.weight)} onChange={weight => onPatch({ weight })} options={WEIGHTS} />
            </div>
            {weapon && (
                <div className="space-y-2">
                    <GearValue label="Bonus" item={item} field="bonus" signed editMax onPatch={onPatch} />
                    <div className="flex items-center justify-between"><span className="text-[16px] font-bold">Zranění</span>{damage === null && item.damage ? <Field value={item.damage} aria-label="Zranění" className="w-20" onChange={value => onPatch({ damage: value })} /> : <Stepper label="Zranění" value={damage ?? 1} min={0} max={9} onChange={value => onPatch({ damage: String(value) })} />}</div>
                    <Segmented label="Dosah" value={DAMAGE_RANGES.find(range => range.toLocaleLowerCase('cs') === String(item.range || 'paže').toLocaleLowerCase('cs'))} onChange={range => onPatch({ range })} options={DAMAGE_RANGES.map(range => ({ id: range, label: range }))} />
                    <Segmented label="Držení" value={/^\s*2/.test(item.hands || '') ? '2' : '1'} onChange={hands => onPatch({ hands })} options={[{ id: '1', label: 'Jednoruční' }, { id: '2', label: 'Obouruční' }]} />
                    <Switch checked={Boolean(item.ranged)} onChange={ranged => onPatch({ ranged })} label="Střelná zbraň" />
                </div>
            )}
            {usesRating(item) && (
                <div>
                    <GearValue label={item.kind === 'shield' ? 'Bonus štítu' : 'Třída zbroje'} item={item} field="rating" editMax onPatch={onPatch} />
                    <Hint className="mt-1">Lepší materiál (ocel, tvrzená useň, Železná šťáva) zapiš jako vyšší maximum.</Hint>
                </div>
            )}
            <Field label="Vlastnosti" multiline value={item.properties} onChange={properties => onPatch({ properties })} placeholder={weapon ? 'sečná, bodná, lehká…' : 'Mrštnost −1, Třída zbroje 3 proti šípům…'} hint="Postihy dovedností a ochrana proti druhům útoku se počítají samy. Artefaktu sem napiš k8, k10 nebo k12 a bude padat s ním." />
            <Field label="Poznámka" multiline value={item.notes} onChange={notes => onPatch({ notes })} placeholder="Původ, vylepšení, jméno…" />
        </div>
    );
};

export default ItemFields;
