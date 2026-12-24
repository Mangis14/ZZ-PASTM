/* Kronika družiny: čo sa stalo spolu. Píše sa sama (truhla, úkoly, príchody),
   poznámky pridáva ktokoľvek. */
import React, { useEffect, useState } from 'react';
import { dayTitle } from '../../rules/calendar.js';
import { unsay } from '../../state/actions/party.js';
import { isKeeper, markLogRead, myself, useParty } from '../../state/party.js';
import { setSetting } from '../../state/settings.js';
import { navigate } from '../../state/ui.js';
import { confirmAction } from '../../shell/Confirm.jsx';
import { formatCoins } from '../../utils/money.js';
import { Hint, RowButton, Section, cx } from '../../ui/kit.jsx';
import { Blood, BookOpen, Boot, Castle, Coins, Crown, Flag, Hourglass, Package, PenLine, RefreshCw, Trash2, Users } from '../../ui/icons.jsx';
import Write from './Write.jsx';

const KIND = {
    note: { icon: PenLine }, goal: { icon: Flag, tone: 'text-fl-good' }, hold: { icon: Castle }, wound: { icon: Blood, tone: 'text-fl-blood' }, time: { icon: Hourglass },
    join: { icon: Users }, leave: { icon: Boot }, role: { icon: Crown }, back: { icon: RefreshCw }, move: { icon: Package }, share: { icon: Coins }
};
const thing = ({ name, qty, copper }) => (copper ? formatCoins(copper) : `${qty > 1 ? `${qty}× ` : ''}${name}`);
/* Riadok slovami. Pri truhle je `null` na strane, kde stojí truhla. */
export const tell = (entry) => {
    const { kind, who, text, from, to } = entry;
    if (kind === 'join') return `${who} přichází k družině`;
    if (kind === 'leave') return `${who} odchází`;
    if (kind === 'role') return entry.dm ? `${who} teď vypráví` : `${who} už nevypráví`;
    if (kind === 'back') return `${who} vydává kód k návratu: ${entry.name}`;
    if (kind === 'goal') return `Splněno: ${text}`;
    if (kind === 'share') return `${who} dělí kořist, každý dostává ${thing(entry)}`;
    if (kind === 'move') return from === null ? `${to} bere z truhly ${thing(entry)}` : `${from} dává do truhly ${thing(entry)}`;
    return text;
};

const FIRST = 8;
const MORE = 40;
const byDay = (log) => log.reduce((groups, entry) => {
    const last = groups[groups.length - 1];
    if (last && last.day === entry.day) last.entries.push(entry);
    else groups.push({ day: entry.day, key: entry.id, entries: [entry] });
    return groups;
}, []);

const Entry = ({ entry, mine, onRemove }) => {
    const { icon: Icon, tone } = KIND[entry.kind] || KIND.note;
    const note = entry.kind === 'note';
    return (
        <li className="flex items-start gap-2.5 border-t border-fl-border/40 py-1.5 first:border-0">
            <Icon size={19} className={cx('mt-0.5 shrink-0', tone || 'text-fl-primary')} />
            <span className="min-w-0 flex-1">
                <span className={cx('block break-words leading-snug', note ? 'prose-book whitespace-pre-line text-[17px]' : 'text-[15.5px] font-bold')}>{tell(entry)}</span>
                {note && <span className="block text-[13.5px] leading-tight text-fl-text-muted">{entry.who}</span>}
            </span>
            {note && mine && <button type="button" aria-label="Vyškrtnout zápis" onClick={() => onRemove(entry.id)} className="press -my-1 flex h-10 w-9 shrink-0 items-center justify-center text-fl-text-muted"><Trash2 size={16} /></button>}
        </li>
    );
};

export const strike = async (id, remove = unsay) => {
    if (await confirmAction({ title: 'Vyškrtnout zápis?', message: 'Zmizí všem.', confirmLabel: 'Vyškrtnout', danger: true })) remove(id);
};
const openTale = () => { setSetting('chronicle', 'party'); navigate('chronicle'); };

const Story = () => {
    const { log, me, keeper, calendar } = useParty(state => ({ log: state.log, me: state.me, keeper: isKeeper(myself(state)), calendar: Boolean(state.shared.world?.calendar) }));
    const [limit, setLimit] = useState(FIRST);
    const last = log[0]?.id;
    // Čo je na obrazovke, to je prečítané.
    useEffect(() => { markLogRead(); }, [last]);
    return (
        <Section title="Co jsme zažili" icon={PenLine}>
            <Write />
            {byDay(log.slice(0, limit)).map(group => (
                <div key={group.key} className="mt-2.5">
                    <h3 className="font-display text-[19px] font-semibold leading-none text-fl-primary">{dayTitle(group.day, calendar)}</h3>
                    <ul>{group.entries.map(entry => <Entry key={entry.id} entry={entry} mine={keeper || entry.by === me} onRemove={strike} />)}</ul>
                </div>
            ))}
            {log.length === 0 && <Hint className="mt-2">Zatím nic. Kdo přišel, co jde do truhly a co se splnilo, se sem píše samo.</Hint>}
            {log.length > limit && <button type="button" onClick={() => setLimit(value => value + MORE)} className="press min-h-[44px] text-[15px] font-bold text-fl-primary">Starší zápisy ({log.length - limit})</button>}
            {calendar && <RowButton icon={BookOpen} title="Celý příběh" text="Od začátku, měsíc po měsíci" className="mt-1.5 border-t border-fl-border/45" onClick={openTale} />}
        </Section>
    );
};

export default Story;
