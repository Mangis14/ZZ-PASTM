/* Bitka o tvrz: Obrana proti Útoku, kolo po kole. Kto stráca bod, vyberie si,
   čo to bolo, a appka to rovno odpíše. */
import React, { useState } from 'react';
import { ATTACK_EXTRAS, attackerLosses, attackRating, battleRound, defenderLosses, defenseRating, rollBattleEvent, strongholdOf } from '../rules/stronghold.js';
import { useChar } from '../state/characters.js';
import { endBattle, loseEnemy, loseOwn, setBattle, throwLadders } from '../state/actions/stronghold.js';
import { navigate, openLayer } from '../state/ui.js';
import { buzz } from '../native/haptics.js';
import { counted } from '../utils/format.js';
import Amount from '../parts/Amount.jsx';
import DiceRow, { useDiceRow } from '../parts/DiceRow.jsx';
import { DieChip } from '../ui/FlatDie.jsx';
import Sheet from '../ui/Sheet.jsx';
import { playFail, playHurt, playStamp } from '../ui/sound.js';
import { Button, Chip, Hint, Stamp, Stepper, Switch, cx } from '../ui/kit.jsx';
import { Shield, Swords } from '../ui/icons.jsx';

const NEW = { force: { soldiers: 40, commander: true, ladders: false, ram: false, flying: false, monsters: 0 }, sally: false, hungry: false, round: 0, owe: 0, reap: 0 };

/* Pred prvým hodom čakajú prázdne kocky: koľko bodov, toľko sa bude hádzať. */
const Side = ({ icon: Icon, name, value, row, tone, kind }) => (
    <div className="flex min-w-0 flex-1 flex-col items-center">
        <span className="flex items-center gap-1.5 text-[14.5px] font-bold opacity-80"><Icon size={17} />{name}</span>
        <b key={value} className={cx('animate-press-in font-display text-[76px] font-bold leading-[0.95] tabular-nums', tone)}>{value}</b>
        {row.dice.length > 0
            ? <DiceRow dice={row.dice} rolling={row.rolling} size={34} className="mt-1 min-h-[76px] content-start !gap-1.5" />
            : <span className="mt-1 flex min-h-[76px] flex-wrap content-start items-center justify-center gap-1.5">{Array.from({ length: value }, (_, index) => <DieChip key={index} kind={kind} size={34} className="animate-press-in" />)}</span>}
    </div>
);

const Parts = ({ parts }) => <p className="text-[14px] leading-snug opacity-80">{parts.map(part => `${part.label} ${part.value < 0 ? `−${-part.value}` : `+${part.value}`}`).join(', ') || 'nic'}</p>;

const Losses = ({ title, count, options, onPick, onSkip }) => (count > 0 && options.length > 0 ? (
    <section className="animate-ink-in">
        <p className="text-[16.5px] font-bold leading-tight">{title}{count > 1 && ` (${count}×)`}</p>
        <div className="mt-1.5 grid grid-cols-1 gap-1.5">
            {options.map(({ id, label, text }) => (
                <button key={id} type="button" onClick={() => { buzz('light'); onPick(id); }} className="press flex min-h-[46px] items-center gap-2 bg-white/[0.08] px-3 text-left text-[15.5px] leading-tight cut-block-alt"><b>{label}</b><span className="opacity-75">{text}</span></button>
            ))}
        </div>
        <button type="button" onClick={() => { buzz('light'); onSkip(); }} className="press mt-1 min-h-[40px] text-[14.5px] font-bold underline decoration-1 underline-offset-4 opacity-80">Něco jiného</button>
    </section>
) : null);

/* Čo sa počas kola stane práve tebe. */
const Fate = ({ close }) => {
    const [event, setEvent] = useState(null);
    const row = useDiceRow();
    const roll = async () => {
        setEvent(null);
        const next = rollBattleEvent();
        await row.roll([next.value], { kind: 'number' });
        setEvent(next);
    };
    const act = {
        fall: { label: 'Hodit pád', run: () => close(() => openLayer('hazard', { kind: 'fall', meters: event.amount })) },
        ladders: { label: 'Hodit na Svaly', run: () => close(throwLadders) }
    }[event?.id] || { label: 'Do boje', run: () => close(() => navigate('fight')) };
    return (
        <section className="border-t border-white/15 pt-3">
            <div className="flex items-center gap-3">
                {row.dice.length > 0 && <DiceRow dice={row.dice} rolling={row.rolling} size={44} highlight={false} />}
                <span className="min-w-0 flex-1">{event ? <><b className="block font-display text-[21px] font-semibold leading-tight">{event.title}</b><span className="block text-[15px] leading-snug opacity-85">{event.text}</span></> : <span className="block text-[15px] leading-snug opacity-85">Aspoň jednou za kolo se někomu z vás něco přihodí.</span>}</span>
            </div>
            <div className="mt-2 flex gap-1.5">
                <Button size="sm" kind="onDark" className="flex-1" disabled={row.rolling} feel={null} onClick={roll}>{event ? 'Hodit znovu' : 'Co potká mě'}</Button>
                {event && <Button size="sm" kind="ember" className="flex-1" onClick={act.run}>{act.label}</Button>}
            </div>
        </section>
    );
};

const BattleSheet = ({ onClose }) => {
    const char = useChar();
    const hold = strongholdOf(char);
    const ours = useDiceRow();
    const theirs = useDiceRow();
    const [busy, setBusy] = useState(false);
    if (!hold) return null;
    const battle = hold.battle || { ...NEW, heroes: hold.home };
    const { force, sally, hungry, heroes, round, owe, reap } = battle;
    const set = (changes) => setBattle({ ...battle, ...changes });
    const defense = defenseRating(hold, { heroes, hungry, sally });
    const attack = attackRating(force, { sally });
    const fighting = round > 0 || battle.defense !== undefined;
    const over = fighting && (battle.defense < 1 || battle.attack < 1);

    const fight = async () => {
        const start = fighting ? battle : { ...battle, defense: defense.total, attack: attack.total };
        const result = battleRound(start);
        setBusy(true);
        await Promise.all([ours.roll(result.ours.dice, { kind: 'base' }), theirs.roll(result.theirs.dice, { kind: 'negative' })]);
        setBusy(false);
        setBattle({ ...start, round: start.round + 1, defense: result.defense, attack: result.attack, owe: start.defense - result.defense, reap: start.attack - result.attack });
        if (result.defense < 1) playFail();
        else if (result.attack < 1) playStamp();
        else if (result.theirs.hits) playHurt();
        buzz(result.defense < 1 ? 'error' : result.attack < 1 ? 'success' : 'medium');
    };

    return (
        <Sheet dark tall title={sally ? 'Výpad z tvrze' : 'Bitva o tvrz'} subtitle={`${hold.name}: ${round > 0 ? counted(round, ['kolo za vámi', 'kola za vámi', 'kol za vámi']) : 'kdo na vás jde?'}`} onClose={onClose} footer={(close) => (over ? (
            <Button kind="ember" size="lg" className="w-full" onClick={() => close(endBattle)}>Konec bitvy</Button>
        ) : (
            <div className="flex gap-2">
                {fighting && <Button kind="onDark" size="lg" onClick={() => close(endBattle)}>Ukončit</Button>}
                <Button kind="blood" size="lg" icon={Swords} className="flex-1" feel="heavy" disabled={busy || attack.total < 1 || defense.total < 1} onClick={fight}>{defense.total < 1 && !fighting ? 'Nemá kdo bránit' : round > 0 ? 'Další kolo' : 'První kolo'}</Button>
            </div>
        ))}>
            {(close) => (
                <div className="space-y-4">
                    <div className="flex gap-3">
                        <Side icon={Shield} name="Obrana" value={fighting ? battle.defense : defense.total} row={ours} kind="base" tone="text-[#e7b25c]" />
                        <Side icon={Swords} name="Útok" value={fighting ? battle.attack : attack.total} row={theirs} kind="negative" tone="text-[#e8765c]" />
                    </div>
                    {over && <p className="text-center"><Stamp tone={battle.defense < 1 ? 'text-[#e8765c]' : 'text-[#b8cb78]'}>{battle.defense < 1 && battle.attack < 1 ? 'Obě strany na dně' : battle.defense < 1 ? 'Tvrz padla' : 'Útok odražen'}</Stamp></p>}
                    {fighting && !busy && (
                        <>
                            <Losses title="Co jste ztratili?" count={owe} options={defenderLosses(hold)} onPick={loseOwn} onSkip={() => set({ owe: owe - 1 })} />
                            <Losses title="Co ztratili oni?" count={reap} options={attackerLosses(force)} onPick={loseEnemy} onSkip={() => set({ reap: reap - 1 })} />
                        </>
                    )}
                    {fighting && !over && round > 0 && <Fate close={close} />}
                    {!fighting && (
                        <>
                            <section>
                                <div className="flex items-center justify-between gap-3"><span><b className="block text-[16.5px] leading-tight">Útočníků</b><span className="block text-[13.5px] opacity-75">každých 20 dá +1, nejvýš +5</span></span><Amount label="Útočníků" value={force.soldiers} step={10} max={999} onChange={soldiers => set({ force: { ...force, soldiers } })} /></div>
                                <div className="flex items-center justify-between gap-3"><b className="text-[16.5px] leading-tight">Nestvůr</b><Stepper label="Nestvůr" value={force.monsters} max={9} onChange={monsters => set({ force: { ...force, monsters } })} /></div>
                                <div className="mt-1.5 flex flex-wrap gap-1.5">{ATTACK_EXTRAS.map(({ id, label, siege }) => <Chip key={id} dark active={Boolean(force[id]) && !(sally && siege)} disabled={sally && siege} onClick={() => set({ force: { ...force, [id]: !force[id] } })}>{label}</Chip>)}</div>
                            </section>
                            <section className="border-t border-white/15 pt-1">
                                <Switch checked={heroes} onChange={value => set({ heroes: value })} label="Bojujeme taky" hint="Družina dá +1, ať je vás kolik chce" />
                                <Switch checked={sally} onChange={value => set({ sally: value })} label="Výpad z obležení" hint="Hradby nepomůžou a na bod je potřeba 20 strážných" />
                                {hold.hired.guard > 0 && <Switch checked={hungry} onChange={value => set({ hungry: value })} label="Strážní mají hlad" hint="Obrana −1" />}
                            </section>
                            <section className="space-y-1"><Parts parts={defense.parts} /><Parts parts={attack.parts} /></section>
                        </>
                    )}
                    {fighting && round === 0 && <Hint>Každý úspěch ubere druhé straně bod.</Hint>}
                </div>
            )}
        </Sheet>
    );
};

export default BattleSheet;
