/* Kto postava je: rod, povolanie, vek, viera, hrdosť, tajomstvo a vzťahy. */
import React, { useState } from 'react';
import { useChar } from '../../state/characters.js';
import { setField } from '../../state/actions/vitals.js';
import { openRoll } from '../../state/actions/rolls.js';
import { reputationFrom } from '../../rules/stronghold.js';
import { GODS } from '../../data/gods.js';
import { KINS, PROFESSIONS } from '../../data/creation.js';
import GodSign from '../../ui/GodSign.jsx';
import { useMyDoc } from '../../hooks/useCompanions.js';
import { openLayer } from '../../state/ui.js';
import { useSaid } from '../../parts/SeenPick.jsx';
import { tap } from '../../native/haptics.js';
import { Button, Field, Hint, RowButton, Segmented, Stepper, cx } from '../../ui/kit.jsx';
import { Crown, Dice5, Lock } from '../../ui/icons.jsx';

const rollReputation = (reputation) => openRoll({
    kind: 'skill', title: 'Reputace', base: reputation, level: 0, canPush: false, noTools: true,
    description: 'Hoď při příchodu na nové místo. Jediný úspěch = znají tě. V osadě jiného rodu o 2 kostky méně.', resolveLabel: 'Hotovo'
});

const About = () => {
    const char = useChar();
    const [gods, setGods] = useState(false);
    const relationships = [...(char.relationships || []), '', '', '', ''].slice(0, Math.max(4, (char.relationships || []).length));
    const reputation = Number(char.reputation) || 0;
    const fromHold = reputationFrom(char);
    const session = char.session || {};
    const withParty = Boolean(useMyDoc());
    const secret = useSaid('darkSecret');
    const bonds = useSaid('relationships');
    return (
        <div className="space-y-4">
            <Field label="Jméno" value={char.name} onChange={value => setField('name', value)} placeholder="Jak ti říkají?" inputClass="!font-display !text-[25px] !font-semibold" />
            <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                <Field label="Rod" value={char.kin} onChange={value => setField('kin', value)} list="zz-kins" placeholder="Člověk, Elf…" />
                <Field label="Povolání" value={char.profession} onChange={value => setField('profession', value)} list="zz-professions" placeholder="Válečník, Druid…" />
                <Field label="Věk" value={char.age} inputMode="numeric" onChange={value => setField('age', value.replace(/[^\d]/g, '').slice(0, 4))} placeholder="Roky" />
                <div>
                    <span className="mb-1 block text-[13px] font-bold leading-tight text-fl-primary">Věková skupina</span>
                    <Segmented label="Věková skupina" value={char.ageGroup} onChange={value => setField('ageGroup', value)} options={[{ id: 'Mladá', label: 'Mladá' }, { id: 'Dospělá', label: 'Dosp.' }, { id: 'Stará', label: 'Stará' }]} />
                </div>
            </div>
            <datalist id="zz-kins">{KINS.map(({ id }) => <option key={id} value={id} />)}</datalist>
            <datalist id="zz-professions">{PROFESSIONS.map(({ id }) => <option key={id} value={id} />)}</datalist>

            <div className="flex items-center gap-3">
                <Crown size={24} className="shrink-0 text-fl-primary" />
                <span className="min-w-0 flex-1"><b className="block text-[16px] leading-tight">Reputace</b><span className="block text-[13.5px] leading-tight text-fl-text-muted">{fromHold > 0 ? `s tvrzí ${reputation + fromHold}, hoď na novém místě` : 'hod po příchodu na nové místo'}</span></span>
                <Stepper label="Reputace" value={reputation} max={30} onChange={value => setField('reputation', value)} />
                <Button size="sm" kind="paper" icon={Dice5} aria-label="Hodit na reputaci" disabled={reputation + fromHold < 1} onClick={() => rollReputation(reputation + fromHold)} />
            </div>

            <div>
                <button type="button" onClick={() => { tap(); setGods(value => !value); }} aria-expanded={gods} className="press flex min-h-[56px] w-full items-center gap-3 text-left">
                    {char.god ? <GodSign god={char.god} size={46} className="text-fl-primary" /> : <span className="flex h-[46px] w-[46px] items-center justify-center hair-frame text-fl-text-muted">?</span>}
                    <span className="min-w-0 flex-1"><span className="block text-[13px] font-bold leading-tight text-fl-primary">Bůh</span><b className="block font-display text-[21px] font-semibold leading-tight">{char.god || 'V nikoho nevěří'}</b></span>
                    <span className="text-[14px] font-bold text-fl-primary">{gods ? 'Zavřít' : 'Vybrat'}</span>
                </button>
                {gods && (
                    <div className="grid animate-ink-in grid-cols-3 gap-2 pt-1">
                        {GODS.map(god => (
                            <button key={god.id} type="button" aria-pressed={char.god === god.id} onClick={() => { tap('medium'); setField('god', char.god === god.id ? '' : god.id); }} className={cx('press flex min-h-[104px] flex-col items-center justify-center gap-1.5 px-1 py-2', char.god === god.id ? 'bg-fl-nav text-fl-nav-ink cut-block dark:bg-fl-primary dark:text-[#17120a]' : 'bg-fl-paper cut-block-alt')}>
                                <GodSign god={god.id} size={54} />
                                <b className="text-center text-[14px] leading-[1.1]">{god.id}</b>
                            </button>
                        ))}
                    </div>
                )}
            </div>

            <Field label="Hrdost" multiline value={char.pride} onChange={value => setField('pride', value)} placeholder="Na co jsi hrdý?" hint={session.prideErased ? 'Zklamala tě. Na konci sezení se smaže a příští odehraješ bez ní.' : session.prideGap ? 'Minule tě zklamala. V tomhle sezení jsi bez ní, novou si zvol, až skončí.' : session.prideUsed ? 'V tomhle sezení už použitá.' : 'Jednou za sezení přidá po nepovedeném hodu k12.'} />
            <Field label={`Temné tajemství${secret && ` (${secret})`}`} multiline value={char.darkSecret} onChange={value => setField('darkSecret', value)} placeholder="Co nesmí nikdo vědět?" hint="Když ti zkomplikuje život, máš na konci sezení zkušenost navíc." />
            <Field label="Vzhled" multiline value={char.appearance} onChange={value => setField('appearance', value)} placeholder="Jak vypadáš na první pohled?" />
            <div>
                <span className="mb-1 block text-[13px] font-bold leading-tight text-fl-primary">Vztahy k družině{bonds && ` (${bonds})`}</span>
                {relationships.map((relation, index) => (
                    <Field key={index} value={relation} aria-label={`Vztah ${index + 1}`} placeholder={index === 0 ? 'Jméno a co o něm víš' : '…'} onChange={value => setField('relationships', relationships.map((entry, position) => (position === index ? value : entry)))} />
                ))}
            </div>
            {withParty && <RowButton icon={Lock} title="Co o mně vidí ostatní" text="Věci, mince, tajemství i poznámky" onClick={() => openLayer('privacy')} />}
            <Hint>Rodový talent se k rodu doplní sám.</Hint>
        </div>
    );
};

export default About;
