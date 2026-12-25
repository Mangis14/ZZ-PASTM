/* Kronika: čo sa stalo, deň po dni, a ako padali kocky. */
import React, { useMemo, useState } from 'react';
import { dayTitle } from '../rules/calendar.js';
import { diceStats } from '../rules/diceStats.js';
import { QUARTERS } from '../rules/rest.js';
import { useChar, useHasChar } from '../state/characters.js';
import { clearChronicle, logEvent, removeEvent, useChronicle } from '../state/chronicle.js';
import { useParty } from '../state/party.js';
import { setSetting, useSettings } from '../state/settings.js';
import { tap } from '../native/haptics.js';
import { confirmAction } from '../shell/Confirm.jsx';
import BookHead from '../parts/BookHead.jsx';
import Story from './party/Story.jsx';
import Tale from './party/Tale.jsx';
import { DieChip, toneOf } from '../ui/FlatDie.jsx';
import RuleText from '../ui/RuleText.jsx';
import { Button, Chip, Empty, Segmented, cx } from '../ui/kit.jsx';
import { Backpack, BedDouble, Blood, BookOpen, Castle, Coins, Dices, Flag, HeartPulse, Hourglass, Meat, PenLine, Skull, Snowflake, Sparkles, Star, Swords, Trash2, UserRound, Users, Wand2 } from '../ui/icons.jsx';

const KIND = {
    roll: { icon: Dices }, damage: { icon: Blood, tone: 'text-fl-blood' }, critical: { icon: Skull, tone: 'text-fl-blood' }, injury: { icon: Skull, tone: 'text-fl-blood' },
    heal: { icon: HeartPulse, tone: 'text-fl-good' }, condition: { icon: Snowflake, tone: 'text-fl-blood' }, supply: { icon: Meat }, time: { icon: Hourglass }, rest: { icon: BedDouble, tone: 'text-fl-good' },
    magic: { icon: Wand2, tone: 'text-fl-will' }, gear: { icon: Backpack }, money: { icon: Coins }, learn: { icon: BookOpen }, session: { icon: Flag }, talent: { icon: Star }, willpower: { icon: Sparkles, tone: 'text-fl-will' }, experience: { icon: Star }, fight: { icon: Swords }, hold: { icon: Castle }, note: { icon: PenLine }
};
const FILTERS = [
    { id: 'all', label: 'Všechno' },
    { id: 'roll', label: 'Hody', kinds: ['roll'] },
    { id: 'wounds', label: 'Rány', kinds: ['damage', 'critical', 'injury', 'heal', 'condition', 'fight'] },
    { id: 'road', label: 'Cesta', kinds: ['time', 'rest', 'supply'] },
    { id: 'gear', label: 'Věci a peníze', kinds: ['gear', 'money'] },
    { id: 'growth', label: 'Růst', kinds: ['learn', 'session', 'talent', 'experience', 'magic', 'willpower'] },
    { id: 'hold', label: 'Tvrz', kinds: ['hold'] },
    { id: 'note', label: 'Zápisky', kinds: ['note'] }
];
const PAGE = 60;
const hour = (at) => new Date(at).toLocaleTimeString('cs', { hour: '2-digit', minute: '2-digit' });

const Entry = ({ entry }) => {
    const [open, setOpen] = useState(false);
    const { icon: Icon, tone } = KIND[entry.kind] || KIND.note;
    const note = entry.kind === 'note';
    return (
        <li className="border-t border-fl-border/40 first:border-0">
            <button type="button" aria-expanded={open} onClick={() => { tap(); setOpen(value => !value); }} className="flex w-full items-start gap-3 py-2 text-left">
                <Icon size={20} className={cx('mt-px shrink-0', tone || 'text-fl-primary')} />
                <span className="min-w-0 flex-1">
                    <span className={cx('block leading-snug', note ? 'prose-book whitespace-pre-line text-[17px]' : 'text-[16px] font-bold')}>{entry.text}</span>
                    {entry.kind === 'roll' && entry.detail && <span className="block text-[14px] leading-snug text-fl-text-muted">{entry.detail}</span>}
                    {open && entry.dice && <span className="mt-1.5 flex flex-wrap gap-1">{entry.dice.map(([kind, sides, value], index) => <span key={index} className="relative inline-flex h-7 w-7 items-center justify-center"><DieChip kind={kind} sides={sides} size={28} className="absolute inset-0" /><b className="relative text-[14px] leading-none" style={{ color: toneOf(kind, sides).ink }}>{value}</b></span>)}</span>}
                    {open && <span className="mt-1 flex items-center gap-3 text-[13.5px] text-fl-text-muted">{QUARTERS[entry.quarter]?.name || 'Ráno'}, napsáno {hour(entry.at)}</span>}
                </span>
                {entry.kind === 'roll' && <b className={cx('shrink-0 font-display text-[21px] font-semibold leading-none', entry.successes > 0 ? 'text-fl-good' : 'text-fl-text-muted')}>{entry.successes > 0 ? <RuleText>{`${entry.successes} ⚔`}</RuleText> : '–'}</b>}
            </button>
            {open && <button type="button" onClick={() => removeEvent(entry.id)} className="press -mt-1 mb-1 ml-8 flex min-h-[40px] items-center gap-1.5 text-[14px] font-bold text-fl-blood"><Trash2 size={16} />Vyškrtnout</button>}
        </li>
    );
};

const Dice = ({ entries }) => {
    const stats = useMemo(() => diceStats(entries), [entries]);
    if (stats.rolls < 3) return null;
    const top = Math.max(...stats.faces, 1);
    const verdict = stats.luck === null ? null : stats.luck > 1.15 ? 'Bohové ti přejí' : stats.luck < 0.85 ? 'Kostky tě nemají rády' : 'Kostky jsou spravedlivé';
    return (
        <div className="dark mb-4 bg-[#1a150f] px-4 py-3 text-[#f1e6cd] cut-block">
            <div className="flex items-stretch gap-4">
                <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <p className="font-display text-[42px] font-semibold leading-[0.85]">{stats.rate} %</p>
                    <p className="mt-1.5 text-[15px] leading-snug opacity-85">z {stats.rolls} hodů vyšlo, štěstí jsi {stats.pushes ? `zkoušel ${stats.pushes}×` : 'ještě nezkoušel'}.</p>
                </div>
                <div className="flex h-[78px] items-end gap-[4px]" role="img" aria-label={`Padlo: ${stats.faces.map((count, index) => `${index + 1} ${count}×`).join(', ')}`}>
                    {stats.faces.map((count, index) => (
                        <span key={index} className="flex w-[19px] flex-col items-center justify-end gap-1">
                            <span className="w-full cut-block" style={{ height: `${Math.max(4, (count / top) * 54)}px`, background: index === 5 ? '#e7b25c' : index === 0 ? '#c2503a' : '#756a53' }} />
                            <b className="text-[13px] leading-none">{index + 1}</b>
                        </span>
                    ))}
                </div>
            </div>
            {(verdict || stats.best) && <p className="mt-2 text-[14.5px] font-bold leading-snug text-[#e7c07a]"><RuleText>{[verdict, stats.best && `nejlepší hod: ${stats.best.text}, ${stats.best.successes} ⚔`].filter(Boolean).join(', ')}</RuleText></p>}
        </div>
    );
};

/* Kronika celej družiny. S kalendárom má mesiace, bez neho len posledné dni. */
const Common = () => (useParty(({ shared }) => Boolean(shared.world?.calendar)) ? <Tale /> : <Story />);

/* V družine má Kronika dve strany: čo zažila moja postava a čo sme zažili spolu. */
const Chronicle = () => {
    const played = useHasChar();
    const name = useChar(char => (char.name || '').trim().split(/\s+/)[0]);
    const { on, told } = useParty(({ on, shared }) => ({ on, told: Boolean(shared.tale) }));
    const chosen = useSettings(state => state.chronicle);
    const side = on && (!played || (chosen || (told ? 'party' : 'own')) === 'party') ? 'party' : 'own';
    return (
        <div className="mx-auto max-w-2xl">
            <BookHead title="Kronika" />
            {on && played && <Segmented label="Čí kronika" value={side} onChange={value => setSetting('chronicle', value)} className="mb-3" options={[{ id: 'own', label: name || 'Postava', icon: UserRound }, { id: 'party', label: 'Družina', icon: Users }]} />}
            {side === 'party' ? <Common /> : played ? <Own /> : <Empty icon={PenLine} title="Prázdné stránky">Kroniku si píše každá postava sama.</Empty>}
        </div>
    );
};

const Own = () => {
    const entries = useChronicle();
    const [filter, setFilter] = useState('all');
    const [note, setNote] = useState('');
    const [limit, setLimit] = useState(PAGE);
    const kinds = FILTERS.find(item => item.id === filter).kinds;
    const list = kinds ? entries.filter(entry => kinds.includes(entry.kind)) : entries;
    const days = useMemo(() => list.slice(0, limit).reduce((groups, entry) => {
        const last = groups[groups.length - 1];
        if (last && last.day === entry.day) last.entries.push(entry);
        else groups.push({ day: entry.day, calendar: entry.calendar, key: entry.id, entries: [entry] });
        return groups;
    }, []), [list, limit]);
    const write = () => {
        if (!note.trim()) return;
        logEvent('note', note.trim());
        setNote('');
    };
    const wipe = async () => {
        if (await confirmAction({ title: 'Vypálit celou kroniku?', message: 'Zápisy zmizí nadobro. Postava zůstane, jak je.', confirmLabel: 'Vypálit', danger: true })) clearChronicle();
    };
    return (
        <>
            <Dice entries={entries} />
            <div className="mb-3 flex items-end gap-2">
                <textarea value={note} onChange={event => setNote(event.target.value)} rows={note.length > 60 ? 3 : 1} placeholder="Co se právě stalo?" aria-label="Nový zápis" className="field-line prose-book min-h-[46px] min-w-0 flex-1 resize-none bg-transparent px-0.5 py-2 text-[17px] leading-snug outline-none placeholder:text-fl-text-muted" />
                <Button icon={PenLine} disabled={!note.trim()} onClick={write}>Zapsat</Button>
            </div>
            <div className="scrollbar-hide -mx-3.5 flex gap-1.5 overflow-x-auto px-3.5" data-no-drag>
                {FILTERS.map(item => <Chip key={item.id} active={filter === item.id} onClick={() => { setFilter(item.id); setLimit(PAGE); }}>{item.label}</Chip>)}
            </div>
            {days.map(group => (
                <section key={group.key} className="mt-4">
                    <h2 className="font-display text-[24px] font-semibold leading-tight">{dayTitle(group.day, group.calendar)}</h2>
                    <div className="hair-line" aria-hidden="true" />
                    <ul>{group.entries.map(entry => <Entry key={entry.id} entry={entry} />)}</ul>
                </section>
            ))}
            {list.length === 0 && <Empty icon={PenLine} title={entries.length ? 'Tady nic není' : 'Prázdné stránky'}>{entries.length ? 'Zkus jiný druh zápisů.' : 'Hody, rány, nákupy i odpočinek se sem píšou samy.'}</Empty>}
            {list.length > limit && <Button kind="paper" className="mt-3 w-full" onClick={() => setLimit(value => value + PAGE)}>Starší zápisy ({list.length - limit})</Button>}
            {entries.length > 0 && <Button kind="ghost" size="sm" icon={Trash2} className="mx-auto mt-6 flex text-fl-blood" onClick={wipe}>Vypálit kroniku</Button>}
        </>
    );
};

export default Chronicle;
