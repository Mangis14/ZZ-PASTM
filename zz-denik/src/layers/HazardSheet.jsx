/* Nebezpečenstvá: pád, zima, jed, nemoc, voda a tma. Vypravěč povie číslo,
   zvyšok (hody, odčítanie, zápis stavu) spraví list. */
import React, { useState } from 'react';
import { afflictionsOf, fallDice, isMetalArmor, POISONS, rollThreat } from '../rules/hazards.js';
import { useChar } from '../state/characters.js';
import { applyPoison, cureAffliction, getCold, holdBreath, resistCold, resistDisease, resistPoison, runInDark, scoutInDark, treadWater } from '../state/actions/hazards.js';
import { openLayer } from '../state/ui.js';
import { DICE, counted } from '../utils/format.js';
import DiceRow, { useDiceRow } from '../parts/DiceRow.jsx';
import { tap } from '../native/haptics.js';
import Sheet from '../ui/Sheet.jsx';
import { Button, Hint, Segmented, Stepper, cx } from '../ui/kit.jsx';
import { ChevronDown, Droplets, FlaskConical, HeartPulse, Moon, Snowflake } from '../ui/icons.jsx';

const KINDS = [
    { id: 'fall', name: 'Pád', icon: ChevronDown },
    { id: 'cold', name: 'Zima', icon: Snowflake },
    { id: 'poison', name: 'Jed', icon: FlaskConical },
    { id: 'disease', name: 'Nemoc', icon: HeartPulse },
    { id: 'water', name: 'Voda', icon: Droplets },
    { id: 'dark', name: 'Tma', icon: Moon }
];


const Fall = ({ close, height }) => {
    const [meters, setMeters] = useState(height);
    const armor = useChar(char => char.armor);
    const row = useDiceRow();
    const dice = fallDice(meters);
    const [damage, setDamage] = useState(null);
    const roll = async () => {
        const threat = rollThreat(dice);
        await row.roll(threat.values, { kind: 'negative' });
        setDamage(threat.successes);
    };
    return (
        <>
            <div className="flex items-center justify-between"><span className="text-[17px] font-bold">Výška v metrech</span><Stepper label="Výška" value={meters} min={1} max={40} onChange={value => { setMeters(value); setDamage(null); row.clear(); }} tone="!text-[40px]" /></div>
            <Hint>{dice > 0 ? `Útok na Sílu, ${counted(dice, DICE)}. ${isMetalArmor(armor) ? 'Tvoje kovová zbroj proti pádu nechrání.' : 'Kovová zbroj proti pádu nechrání.'}` : 'Z výšky pod tři metry se nic nestane.'}</Hint>
            {row.dice.length > 0 && <DiceRow dice={row.dice} rolling={row.rolling} className="mt-4" />}
            {damage !== null && <p className="mt-2 text-center font-display text-[24px] font-semibold">{damage > 0 ? `Zranění ${damage}` : 'Dopadl jsi měkce.'}</p>}
            {damage > 0
                ? <Button kind="blood" size="lg" className="mt-4 w-full" onClick={() => close(() => openLayer('hit', { damage, damageType: 'blunt', ignoreArmor: isMetalArmor(armor) }))}>Zapsat zásah za {damage}</Button>
                : <Button kind="ember" size="lg" className="mt-4 w-full" disabled={dice < 1 || row.rolling} feel={null} onClick={roll}>Hodit pád</Button>}
        </>
    );
};

const Opposed = ({ label, hint, potency, setPotency, presets, children, onReady }) => {
    const row = useDiceRow();
    const roll = async () => {
        const threat = rollThreat(potency);
        await row.roll(threat.values, { kind: 'negative' });
        setTimeout(() => onReady(threat.successes), 550);
    };
    return (
        <>
            {children}
            <div className="mt-3 flex items-center justify-between"><span className="text-[17px] font-bold">{label}</span><Stepper label={label} value={potency} min={1} max={18} onChange={setPotency} tone="!text-[40px]" /></div>
            <div className="flex gap-1.5">{presets.map(([value, name]) => <button key={value} type="button" onClick={() => { tap(); setPotency(value); }} className={cx('press min-h-[40px] flex-1 text-[14.5px] font-bold cut-block-alt', potency === value ? 'bg-fl-primary text-white' : 'bg-fl-paper')}>{name} {value}</button>)}</div>
            <Hint className="mt-2">{hint}</Hint>
            {row.dice.length > 0 && <DiceRow dice={row.dice} rolling={row.rolling} className="mt-4" />}
            <Button kind="ember" size="lg" className="mt-4 w-full" disabled={row.rolling} feel={null} onClick={roll}>Hodit a bránit se</Button>
        </>
    );
};

const HazardSheet = ({ kind: initial = 'fall', meters = 4, potency: initialPotency = 3, type: initialType = 'deadly', onClose }) => {
    const [kind, setKind] = useState(initial);
    const [potency, setPotency] = useState(initialPotency);
    const [type, setType] = useState(initialType);
    const char = useChar();
    const poisons = afflictionsOf(char, 'poison');
    const [sickness] = afflictionsOf(char, 'disease');
    return (
        <Sheet title="Nebezpečí" onClose={onClose}>
            {(close) => (
                <>
                    <div className="grid grid-cols-6 gap-1" role="tablist" aria-label="Druh nebezpečí">
                        {KINDS.map(({ id, name, icon: Icon }) => (
                            <button key={id} type="button" role="tab" aria-selected={kind === id} onClick={() => { tap(); setKind(id); }} className={cx('press flex min-h-[60px] min-w-0 flex-col items-center justify-center gap-1', kind === id ? 'bg-fl-primary text-white cut-block' : 'bg-fl-paper cut-block-alt')}><Icon size={22} /><b className="text-[13px] leading-none">{name}</b></button>
                        ))}
                    </div>
                    <div key={kind} className="animate-ink-in pt-4">
                        {kind === 'fall' && <Fall close={close} height={meters} />}
                        {kind === 'cold' && (
                            <>
                                <p className="text-[16px] leading-snug">Chladný podzimní den chce jeden hod denně, uprostřed zimy klidně každou hodinu. Úkryt nebo oheň hod ruší.</p>
                                <Button kind="ember" size="lg" icon={Snowflake} className="mt-4 w-full" onClick={() => close(() => resistCold())}>Hodit na Výdrž</Button>
                                <Button kind="paper" className="mt-2 w-full" onClick={() => close(getCold)}>Neodolal jsem: zapsat prochladnutí</Button>
                            </>
                        )}
                        {kind === 'poison' && (
                            <>
                                {poisons.map(item => (
                                    <div key={item.id} className="mb-3 flex items-center gap-3 bg-[#8f2416] p-3 text-[#fbeee0] cut-block-alt">
                                        <FlaskConical size={26} className="shrink-0" /><span className="min-w-0 flex-1"><b className="block text-[16px] leading-tight">{POISONS[item.type]?.name} jed koluje v těle</b><span className="text-[14px] leading-snug">Každé kolo 1 zranění.</span></span>
                                        <Button size="sm" kind="onDark" onClick={() => cureAffliction(item.id, 'protijed')}>Protijed</Button>
                                    </div>
                                ))}
                                <Opposed label="Účinnost jedu" potency={potency} setPotency={setPotency} presets={[[3, 'Slabý'], [6, 'Silný'], [9, 'Krutý']]} hint={`Plný účinek: každé kolo 1 zranění, dokud nepadneš. ${POISONS[type].end} Když odoláš, ztratíš jen 1.`} onReady={threat => close(() => (threat > 0 ? resistPoison({ type, potency, threat }) : applyPoison(type, 'limited', potency)))}>
                                    <Segmented wrap label="Druh jedu" value={type} onChange={setType} options={Object.values(POISONS).map(poison => ({ id: poison.id, label: poison.name }))} className="[&>button]:basis-[45%]" />
                                </Opposed>
                            </>
                        )}
                        {kind === 'disease' && (
                            <Opposed label="Nakažlivost" potency={sickness ? sickness.potency : potency} setPotency={sickness ? () => {} : setPotency} presets={sickness ? [] : [[3, 'Běžná'], [6, 'Zlá'], [9, 'Mor']]} hint={sickness ? 'Hoď jednou denně. Úspěch tě uzdraví, neúspěch stojí 1 Sílu a 1 Obratnost.' : 'Neúspěch: zítra nemoc propukne za 1 Sílu a 1 Obratnost a hází se každý den.'} onReady={threat => close(() => resistDisease({ potency: sickness ? sickness.potency : potency, threat, affliction: sickness || null }))}>
                                {sickness && (
                                    <div className="flex items-center gap-3 bg-[#8f2416] p-3 text-[#fbeee0] cut-block-alt">
                                        <HeartPulse size={26} className="shrink-0" /><span className="min-w-0 flex-1"><b className="block text-[16px] leading-tight">Jsi nemocný</b><span className="text-[14px] leading-snug">Síla a Obratnost se odpočinkem nevrací.</span></span>
                                        <Button size="sm" kind="onDark" onClick={() => cureAffliction(sickness.id, 'vyléčen')}>Vyléčen</Button>
                                    </div>
                                )}
                            </Opposed>
                        )}
                        {kind === 'water' && (
                            <>
                                <p className="text-[16px] leading-snug">Plavat umí každý. Hází se jednou za směnu, v kovové zbroji každé kolo.</p>
                                <Button kind="ember" size="lg" icon={Droplets} className="mt-4 w-full" onClick={() => close(treadWater)}>Udržet se nad vodou</Button>
                                <Button kind="blood" size="lg" className="mt-2 w-full" onClick={() => close(holdBreath)}>Pod vodou: zadržet dech</Button>
                            </>
                        )}
                        {kind === 'dark' && (
                            <>
                                <p className="text-[16px] leading-snug">Úplná tma bez nočního vidění. Střílet jde nejdál na krátkou vzdálenost, vždy s −2, a nejdřív musíš cíl najít.</p>
                                <Button kind="ember" size="lg" className="mt-4 w-full" onClick={() => close(runInDark)}>Běžet potmě</Button>
                                <Button kind="ink" size="lg" className="mt-2 w-full" onClick={() => close(scoutInDark)}>Najít cíl, než zaútočím</Button>
                            </>
                        )}
                    </div>
                </>
            )}
        </Sheet>
    );
};

export default HazardSheet;
