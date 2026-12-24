/* Kritické zranenie: dve kocky k66, Šťastlivec a Popravčí, helma a zápis. */
import React, { useMemo, useState } from 'react';
import { CRIT_TABLES, CRIT_TYPES, NON_TYPICAL_INJURY } from '../data/crit_tables.js';
import { findCritical, helmetCanSave, isInstantDeath, isLethal, isWorthRecording, swapDigits } from '../rules/criticals.js';
import { rollD66 } from '../rules/dice.js';
import { DICE, counted } from '../utils/format.js';
import { getTalentRank } from '../utils/talents.js';
import { useChar } from '../state/characters.js';
import { recordCritical, tryHelmet, useLuck } from '../state/actions/combat.js';
import { toast } from '../state/ui.js';
import DiceRow, { useDiceRow } from '../parts/DiceRow.jsx';
import { buzz, tap } from '../native/haptics.js';
import { playHurt } from '../ui/sound.js';
import RuleText from '../ui/RuleText.jsx';
import Sheet from '../ui/Sheet.jsx';
import { Button, Hint, Segmented, Stamp, cx } from '../ui/kit.jsx';
import * as Icons from '../ui/icons.jsx';

const digits = (roll) => [{ value: Math.floor(roll / 10), kind: 'number' }, { value: roll % 10, kind: 'number' }];

const EntryCard = ({ entry, chosen, onClick, compact }) => {
    const death = isInstantDeath(entry);
    const Tag = onClick ? 'button' : 'div';
    return (
        <Tag
            {...(onClick ? { type: 'button', 'aria-pressed': chosen, onClick: () => { tap(); onClick(); } } : {})}
            className={cx('block w-full p-3 text-left cut-block-alt', onClick && 'press', death ? 'bg-[#17110b] text-[#f7e7cd]' : isLethal(entry) ? 'bg-[#8f2416] text-[#fbeee0]' : 'bg-fl-paper', onClick && !chosen && 'opacity-75')}
        >
            <span className="flex items-baseline gap-2.5">
                {entry.roll && <b className="shrink-0 font-display text-[26px] font-bold leading-none opacity-80">{entry.roll}</b>}
                <b className="min-w-0 flex-1 font-display text-[24px] font-semibold leading-[1.05]">{entry.effect}</b>
            </span>
            {!compact && entry.note && <span className="mt-1 block text-[15px] leading-snug"><RuleText>{entry.note}</RuleText></span>}
            {!compact && (
                <span className="mt-1 block text-[14.5px] font-bold leading-snug opacity-90">
                    {death ? 'Okamžitá smrt' : [isLethal(entry) && `Smrtelné do ${entry.limit}`, entry.heal && entry.heal !== '-' && (entry.heal === 'Trvalé' ? 'Trvalé' : `Hojí se ${entry.heal}`)].filter(Boolean).join(' · ') || 'Bez následků'}
                </span>
            )}
        </Tag>
    );
};

const CriticalSheet = ({ table: initialTable = 'slash', enemy = false, onClose }) => {
    const char = useChar();
    const [target, setTarget] = useState(enemy ? 'enemy' : 'me');
    const [table, setTable] = useState(initialTable);
    const [entries, setEntries] = useState([]);
    const [chosen, setChosen] = useState(0);
    const [luck, setLuck] = useState(false);
    const [whole, setWhole] = useState('table');
    const [helmet, setHelmet] = useState(null);
    const row = useDiceRow();

    const mine = target === 'me';
    const rank = mine ? getTalentRank(char, 'stastlivec') : getTalentRank(char, 'popravci');
    const talent = mine ? 'Šťastlivec' : 'Popravčí';
    const luckReady = rank > 0 && (!mine || luck || !char.quarter?.luckUsed);
    const entry = entries[chosen] || null;
    const reset = () => { setEntries([]); setChosen(0); setHelmet(null); setWhole('table'); row.clear(); };

    const spendLuck = () => {
        if (!luck && mine) useLuck();
        setLuck(true);
    };
    const roll = async (count = 1) => {
        setHelmet(null);
        setWhole(false);
        if (table === 'other') { setEntries([findCritical('other')]); return; }
        if (count > 1) spendLuck();
        const rolls = Array.from({ length: count }, () => rollD66());
        await row.roll(rolls.flatMap(digits));
        setEntries(rolls.map(value => findCritical(table, value)));
        setChosen(0);
        playHurt();
        buzz('warning');
    };
    const swap = () => {
        spendLuck();
        setEntries(list => list.map((item, index) => (index === chosen ? findCritical(table, swapDigits(item.roll)) : item)));
    };
    /* Výber z tabuľky: buď čo padlo pri stole, alebo voľba talentu III. */
    const pick = (range) => {
        if (whole === 'talent') spendLuck();
        setEntries([table === 'other' ? findCritical('other') : { ...range, table, roll: range.min }]);
        setChosen(0);
        setHelmet(null);
        setWhole(false);
        row.clear();
    };
    const save = (close) => {
        if (mine && entry && isWorthRecording(entry) && !isInstantDeath(entry)) {
            recordCritical(entry);
            toast(`${entry.effect} – zapsáno.`, 'info');
        }
        close();
    };
    const helmetDice = mine && entry ? helmetCanSave(char, table, entry.roll) : 0;
    const helmetRoll = async () => {
        const result = tryHelmet(table, entry.roll);
        await row.roll(result.dice, { kind: 'gear' });
        setHelmet(result);
        if (result.saved) { setEntries([{ ...result.entry }]); buzz('success'); }
    };
    const rows = useMemo(() => (table === 'other' ? [NON_TYPICAL_INJURY] : CRIT_TABLES[table].ranges), [table]);

    return (
        <Sheet
            title="Kritické zranění"
            onClose={onClose}
            tall
            footer={(close) => (entry ? (
                <div className="flex flex-wrap gap-2">
                    <Button kind="paper" size="lg" onClick={() => roll(1)} disabled={row.rolling} aria-label="Hodit znovu" icon={Icons.RotateCcw} className="!px-4" />
                    <Button kind={mine ? 'blood' : 'ember'} size="lg" className="flex-1" disabled={row.rolling} onClick={() => save(close)}>{!mine || !isWorthRecording(entry) || isInstantDeath(entry) ? 'Hotovo' : 'Zapsat do deníku'}</Button>
                </div>
            ) : (
                <div className="flex flex-wrap gap-2">
                    <Button kind="blood" size="lg" icon={Icons.Skull} className="flex-1" disabled={row.rolling} onClick={() => roll(1)} feel={null}>{table === 'other' ? 'Ukázat účinek' : 'Hodit k66'}</Button>
                    {luckReady && table !== 'other' && <Button kind="ink" size="lg" className="flex-1 !px-3" disabled={row.rolling} onClick={() => roll(2)} feel={null}>2× a vybrat ({talent})</Button>}
                </div>
            ))}
        >
            <Segmented label="Komu" value={target} onChange={(value) => { setTarget(value); setLuck(false); reset(); }} options={[{ id: 'me', label: 'Mně' }, { id: 'enemy', label: 'Soupeři' }]} />
            <div className="mt-2 grid grid-cols-5 gap-1.5" role="radiogroup" aria-label="Druh zranění">
                {CRIT_TYPES.map(type => {
                    const Icon = Icons[type.icon];
                    const on = type.id === table;
                    return (
                        <button key={type.id} type="button" role="radio" aria-checked={on} onClick={() => { tap(); setTable(type.id); reset(); }} className={cx('press flex min-h-[60px] flex-col items-center justify-center gap-1', on ? 'bg-[#8f2416] text-[#fbeee0] cut-block' : 'bg-fl-paper cut-block-alt')}>
                            <Icon size={23} /><b className="text-[14px] leading-none">{type.label}</b>
                        </button>
                    );
                })}
            </div>

            {row.dice.length > 0 && (
                <div className="flex min-h-[92px] items-center justify-center py-3"><DiceRow dice={row.dice} rolling={row.rolling} size={row.dice.length > 4 ? 46 : 58} highlight={false} /></div>
            )}
            {entry && row.dice.length === 0 && <div className="h-3" />}

            {entries.length > 0 && !row.rolling && (
                <div className="animate-stamp-in space-y-2">
                    {isInstantDeath(entry) && <p className="text-center"><Stamp className="!text-[34px]">Smrt</Stamp></p>}
                    {entries.length === 1 ? <EntryCard entry={entry} /> : entries.map((item, index) => <EntryCard key={`${item.roll}-${index}`} entry={item} chosen={index === chosen} onClick={() => setChosen(index)} />)}
                </div>
            )}
            {entry && !row.rolling && (
                <div className="mt-3 space-y-2">
                    {helmetDice > 0 && !helmet && <Button kind="ink" icon={Icons.Helmet} className="w-full" onClick={helmetRoll}>Helma může pomoct: {counted(helmetDice, DICE)}</Button>}
                    {helmet && <p className="text-center text-[16px] font-bold">{helmet.saved ? 'Helma se rozštípla místo lebky. Jsi jen omráčený.' : 'Helma nepomohla.'}</p>}
                    {luckReady && rank >= 2 && table !== 'other' && entry.roll && swapDigits(entry.roll) !== entry.roll && <Button kind="paper" className="w-full" onClick={swap}>{talent} II: otočit na {swapDigits(entry.roll)}</Button>}
                    {luckReady && rank >= 3 && table !== 'other' && <Button kind="paper" className="w-full" onClick={() => setWhole('talent')}>{talent} III: vybrat libovolné</Button>}
                    {!mine && <Hint className="text-center">Zranění soupeře se do deníku nezapisuje.</Hint>}
                </div>
            )}
            {!whole ? (
                <button type="button" onClick={() => { tap(); setWhole('table'); }} className="press mx-auto mt-3 block min-h-[44px] px-4 text-[15px] font-bold text-fl-primary">Celá tabulka</button>
            ) : (
                <div className="mt-3 animate-ink-in">
                    <p className="mb-1 text-[14px] font-bold text-fl-primary">{whole === 'talent' ? `${talent} III: vyber zranění` : 'Hodili jste u stolu? Ťukni na řádek, který padl.'}</p>
                    <div className="space-y-1.5">
                        {rows.map(range => (
                            <button key={range.min ?? 'other'} type="button" onClick={() => { tap(); pick(range); }} className="press flex w-full items-baseline gap-3 border-b border-fl-border/50 py-2 text-left">
                                <b className="w-[52px] shrink-0 font-display text-[18px] font-semibold leading-none text-fl-primary">{range.min ? (range.min === range.max ? range.min : `${range.min}–${range.max}`) : ''}</b>
                                <span className="min-w-0 flex-1"><b className="block text-[16px] leading-tight">{range.effect}{range.lethal !== 'Ne' && <Icons.Skull size={14} className="ml-1.5 inline text-fl-blood" />}</b><span className="block text-[14px] leading-snug text-fl-text-muted"><RuleText>{range.note}</RuleText></span></span>
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </Sheet>
    );
};

export default CriticalSheet;
