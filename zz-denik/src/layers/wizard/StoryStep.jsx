/* Strana 7: meno, viera, hrdosť a tajomstvo. */
import React from 'react';
import { NAMES, PRIDES, SECRETS } from '../../data/beginnings.js';
import { AGE_BY_ID } from '../../data/creation.js';
import { GODS } from '../../data/gods.js';
import GodSign from '../../ui/GodSign.jsx';
import { Field, IconButton } from '../../ui/kit.jsx';
import { Dice5 } from '../../ui/icons.jsx';
import { Label, pick, Tile } from './parts.jsx';

const Written = ({ label, hint, value, options, placeholder, onChange }) => (
    <div className="mb-4 flex items-start gap-1">
        <Field className="flex-1" label={label} multiline value={value} placeholder={placeholder} hint={hint} onChange={onChange} inputClass="prose-book !text-[18px]" />
        {options && <IconButton icon={Dice5} size={26} label={`${label}: navrhnout`} className="mt-4 text-fl-primary" onClick={() => onChange(pick(options, value))} />}
    </div>
);

const StoryStep = ({ draft, change }) => (
    <>
        <div className="mb-4 flex items-end gap-1">
            <Field className="flex-1" label="Jméno" value={draft.name} onChange={value => change({ name: value })} placeholder="Jak ti říkají?" inputClass="!font-display !text-[29px] !font-semibold" />
            <IconButton icon={Dice5} size={27} label="Navrhnout jméno" className="!h-[48px] !w-[48px] text-fl-primary" onClick={() => change(state => ({ ...state, name: pick(NAMES[state.kin] || [], state.name) }))} />
        </div>
        <Written label="Hrdost" value={draft.pride} options={PRIDES[draft.profession]} placeholder="Na co jsi hrdý?" hint="Jednou za sezení přidá k12, když se ti hod nepovede." onChange={value => change({ pride: value })} />
        <Written label="Temné tajemství" value={draft.darkSecret} options={SECRETS[draft.profession]} placeholder="Co nesmí nikdo vědět?" hint="Když ti zkomplikuje život, máš zkušenost navíc." onChange={value => change({ darkSecret: value })} />
        <Written label="Vzhled" value={draft.appearance} placeholder="Tvář, oblečení, co si na tobě každý zapamatuje" onChange={value => change({ appearance: value })} />
        <Label>V koho věříš</Label>
        <div role="radiogroup" aria-label="Bůh" className="grid grid-cols-3 gap-1.5">
            {GODS.map(god => (
                <Tile key={god.id} active={draft.god === god.id} onClick={() => change(state => ({ ...state, god: state.god === god.id ? '' : god.id }))} className="flex min-h-[104px] flex-col items-center justify-center gap-1.5 px-1 py-2">
                    <GodSign god={god.id} size={54} />
                    <b className="text-center text-[14px] leading-[1.1]">{god.id}</b>
                </Tile>
            ))}
        </div>
        <p className="mt-3 text-[14.5px] leading-snug text-fl-text-muted">Nikoho vybírat nemusíš. Reputace začíná na {AGE_BY_ID[draft.ageGroup].reputation}, vztahy k družině dopíšeš v deníku.</p>
    </>
);

export default StoryStep;
