/* Príbeh družiny po mesiacoch: hore znaky mesiacov, pod nimi jeden mesiac od
   prvého dňa. Čo si družina zapíše dnes, pribudne na jeho konci. */
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { MONTHS, dateOf } from '../../rules/calendar.js';
import { YEAR } from '../../rules/weather.js';
import { chaptersOf, dateOfTale } from '../../party/tale.js';
import { dropTale, editTale } from '../../state/actions/party.js';
import { isKeeper, markLogRead, myself, useParty } from '../../state/party.js';
import useCentered from '../../hooks/useCentered.js';
import { useCompanions } from '../../hooks/useCompanions.js';
import { tap } from '../../native/haptics.js';
import { reducedMotion } from '../../utils/motion.js';
import MonthSign from '../../ui/MonthSign.jsx';
import { Button, Empty, Hint, cx } from '../../ui/kit.jsx';
import { ArrowLeft, ArrowRight, ChevronDown, Flag, Lock, PenLine, Trash2 } from '../../ui/icons.jsx';
import { strike, tell } from './Story.jsx';
import Write from './Write.jsx';

const NONE = [];
const LONG = 8; // od koľkých zápisov sa oplatí skočiť rovno na posledný
const NOTCH = 'polygon(50% 0, 100% 46%, 54% 100%, 0 52%)';
const low = (name) => String(name || '').trim().toLocaleLowerCase('cs');
const titleOf = ({ month, turn }) => `${month.name}${turn >= MONTHS.length ? `, ${Math.floor(turn / MONTHS.length) + 1}. rok` : ''}`;

const Edit = ({ entry, onDone }) => {
    const [text, setText] = useState(entry.text);
    const box = useRef(null);
    const save = () => { editTale(entry.id, text.trim()); onDone(); };
    // Pole je také vysoké ako text a píše sa od jeho konca.
    useLayoutEffect(() => { const { style } = box.current; style.height = 'auto'; style.height = `${box.current.scrollHeight}px`; }, [text]);
    useEffect(() => { const node = box.current; node.focus(); node.setSelectionRange(node.value.length, node.value.length); }, []);
    return (
        <>
            <textarea ref={box} value={text} onChange={event => setText(event.target.value)} rows={1} maxLength={2000} aria-label="Text zápisu" className="field-line prose-book w-full resize-none bg-transparent px-0.5 py-1 text-[17px] leading-snug outline-none" />
            <div className="mt-1.5 flex flex-wrap gap-2">
                <Button size="sm" disabled={!text.trim()} onClick={save}>Uložit</Button>
                <Button size="sm" kind="paper" onClick={onDone}>Nechat, jak bylo</Button>
                <Button size="sm" kind="ghost" icon={Trash2} className="ml-auto text-fl-blood" onClick={() => strike(entry.id, dropTale)}>Vyškrtnout</Button>
            </div>
        </>
    );
};

/* `knows(meno)` = smiem čítať, čo zažila len táto postava: hrám ju, alebo vyprávím. */
const Entry = ({ entry, knows, mine, closed }) => {
    const [open, setOpen] = useState(false);
    const [shown, setShown] = useState(false);
    const { only, told, kind, who } = entry;
    const covered = only && !shown && !knows(only);
    const text = tell(entry);
    const body = <span className={cx('prose-book block whitespace-pre-line break-words text-[17px] leading-snug', kind === 'goal' && 'font-bold')}>{text}</span>;
    return (
        <li className="relative py-1.5 pl-[22px]">
            {kind === 'goal' ? <Flag size={17} className="absolute -left-[3px] top-[9px] bg-fl-paper-bright text-fl-good" /> : <span aria-hidden="true" className="absolute left-0 top-[13px] h-[11px] w-[11px] bg-fl-primary" style={{ clipPath: NOTCH }} />}
            {covered ? (
                <button type="button" onClick={() => { tap(); setShown(true); }} className="press flex w-full items-center gap-3 bg-fl-paper px-3 py-2.5 text-left cut-block-alt">
                    <Lock size={22} className="shrink-0 text-fl-primary" />
                    <span className="min-w-0"><b className="block text-[16px] leading-tight">Tohle zažil jen {only}</b><span className="block text-[14px] leading-snug text-fl-text-muted">Ťuknutím si to přečteš.</span></span>
                </button>
            ) : open ? <Edit entry={entry} onDone={() => setOpen(false)} /> : told && !closed ? (
                <button type="button" aria-label={`Upravit zápis: ${text}`} onClick={() => { tap(); setOpen(true); }} className="block w-full text-left">{body}</button>
            ) : body}
            {!covered && !open && only && <span className="mt-0.5 flex items-center gap-1.5 text-[13.5px] font-bold text-fl-text-muted"><Lock size={14} />Zažil jen {only}</span>}
            {who && !open && (
                <span className="flex min-h-[26px] items-center gap-2 text-[13.5px] leading-tight text-fl-text-muted">
                    <span className="min-w-0 flex-1 truncate">{who}</span>
                    {!told && mine && !closed && <button type="button" aria-label="Vyškrtnout zápis" onClick={() => strike(entry.id)} className="press -my-2 flex h-10 w-9 shrink-0 items-center justify-center"><Trash2 size={16} /></button>}
                </span>
            )}
        </li>
    );
};

const byDate = (entries) => entries.reduce((groups, entry) => {
    const date = entry.when === '' ? '' : dateOfTale(entry);
    const last = groups[groups.length - 1];
    if (last?.date === date) last.entries.push(entry);
    else groups.push({ date, key: entry.id, entries: [entry] });
    return groups;
}, []);

const Tale = () => {
    const { tale, log, me, day, keeper, narrating, closed } = useParty(state => ({
        tale: state.shared.tale?.list || NONE, log: state.log, me: state.me, day: Number(state.shared.world?.day) || 1,
        keeper: isKeeper(myself(state)), narrating: Boolean(myself(state)?.dm), closed: Boolean(state.end)
    }));
    const own = useCompanions().filter(entry => entry.mine).map(({ char }) => low(char.name));
    const knows = (name) => narrating || own.some(mine => mine.startsWith(low(name)));
    const chapters = useMemo(() => chaptersOf(tale, log), [tale, log]);
    const [turn, setTurn] = useState(null);
    const current = chapters.find(chapter => chapter.turn === turn) || chapters[chapters.length - 1];
    const strip = useCentered(current?.turn);
    const top = useRef(null);
    const end = useRef(null);
    const [wrote, setWrote] = useState(0);
    const last = log[0]?.id;
    const toEnd = () => end.current?.scrollIntoView({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' });
    // Čo je na obrazovke, to je prečítané.
    useEffect(() => { markLogRead(); }, [last]);
    // Server pošle zápis skôr než potvrdenie, takže tu už je: ukáž ho na jeho mieste.
    useEffect(() => { if (wrote) toEnd(); }, [wrote]);
    const written = () => { setTurn(dateOf(day).turn); setWrote(count => count + 1); };
    const turnTo = (chapter) => { setTurn(chapter.turn); top.current?.scrollIntoView({ block: 'start', behavior: 'auto' }); };

    const at = chapters.indexOf(current);
    const [before, after] = [chapters[at - 1], chapters[at + 1]];
    return (
        <>
            {!closed && <Write onWritten={written} />}
            {!current ? <Empty icon={PenLine} title="Prázdné stránky">Co si zapíšete, bude tady po měsících.</Empty> : (
                <section ref={top} className="mt-4 scroll-mt-[calc(var(--app-header-height)+8px)]">
                    <div ref={strip} role="radiogroup" aria-label="Měsíc" className="scrollbar-hide flex gap-[2px] overflow-x-auto" data-no-drag>
                        {chapters.map(chapter => {
                            const on = chapter === current;
                            return (
                                <button key={chapter.turn} type="button" role="radio" aria-checked={on} aria-label={titleOf(chapter)} title={titleOf(chapter)} onClick={() => { tap(); setTurn(chapter.turn); }} className={cx('press flex h-[50px] min-w-[42px] flex-1 items-center justify-center', on ? 'bg-fl-nav text-[#e7b25c] cut-block dark:bg-fl-primary dark:text-[#17120a]' : 'text-fl-text-muted')}>
                                    <MonthSign id={chapter.month.id} size={30} />
                                </button>
                            );
                        })}
                    </div>
                    <div className="mt-3 flex items-end gap-3">
                        <h2 className="min-w-0 truncate font-display text-[31px] font-semibold leading-none">{titleOf(current)}</h2>
                        <span className="flex-1 whitespace-nowrap pb-[3px] text-[14.5px] font-bold leading-none text-fl-text-muted">{YEAR.find(({ id }) => id === current.month.year).name}</span>
                        {!after && current.entries.length > LONG && <button type="button" onClick={() => { tap(); toEnd(); }} className="press -my-2.5 flex min-h-[44px] shrink-0 items-center gap-1 text-[15px] font-bold text-fl-primary">Na konec<ChevronDown size={17} /></button>}
                    </div>
                    <div className="hair-line mt-1" aria-hidden="true" />
                    <div key={current.turn} className="relative mt-2 animate-ink-in">
                        <span aria-hidden="true" className="absolute bottom-3 left-[4.5px] top-3 w-[2px] bg-fl-border" />
                        {byDate(current.entries).map(group => (
                            <div key={group.key}>
                                {group.date && <h3 className="relative pl-[22px] pt-2 font-display text-[20px] font-semibold leading-tight text-fl-primary">{group.date}</h3>}
                                <ol>{group.entries.map(entry => <Entry key={entry.id} entry={entry} knows={knows} mine={keeper || entry.by === me} closed={closed} />)}</ol>
                            </div>
                        ))}
                        <span ref={end} />
                    </div>
                    {!closed && current.entries.some(({ told }) => told) && <Hint className="mt-2">Ťuknutím na zápis ho opravíš nebo vyškrtneš.</Hint>}
                    {(before || after) && (
                        <div className="mt-4 grid grid-cols-2 gap-2">
                            {before ? <Button kind="paper" icon={ArrowLeft} onClick={() => turnTo(before)}>{titleOf(before)}</Button> : <span />}
                            {after && <Button kind="paper" onClick={() => turnTo(after)}>{titleOf(after)}<ArrowRight size={19} /></Button>}
                        </div>
                    )}
                </section>
            )}
        </>
    );
};

export default Tale;
