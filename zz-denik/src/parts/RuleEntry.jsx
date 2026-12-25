/* Lístok s pravidlom: ťuknutie ho rozbalí, tlačidlo ho rovno odohrá. */
import React from 'react';
import { useHasChar } from '../state/characters.js';
import { navigate, openLayer } from '../state/ui.js';
import { tap } from '../native/haptics.js';
import Highlight from '../ui/Highlight.jsx';
import { Button, SourceTag, cx } from '../ui/kit.jsx';
import { ArrowRight, ChevronDown } from '../ui/icons.jsx';

const ACTION = {
    quick: 'Hodit', critical: 'Hodit kritické zranění', rest: 'Odpočívat', hunt: 'Vyrazit na lov', hazard: 'Vyřešit hodem', cast: 'Seslat kouzlo',
    mishap: 'Hodit nehodu', load: 'Moje nosnost', session: 'Ukončit sezení', wizard: 'Vytvořit postavu', stronghold: 'Moje tvrz'
};

/* Čo sa dá spraviť aj bez postavy. */
const FREE = ['quick', 'wizard'];

export const RuleBody = ({ rule, query = '', onOpen }) => {
    const played = useHasChar();
    const doable = rule.view || (rule.open && (played || FREE.includes(rule.open[0])));
    return (
    <div className="animate-ink-in pb-3">
        {(rule.text || []).map((paragraph, index) => <p key={index} className="mt-1 text-[16px] leading-snug"><Highlight text={paragraph} query={query} /></p>)}
        {rule.table && (
            <div className="scrollbar-hide -mx-1 mt-2 overflow-x-auto" data-no-drag>
                <table className="w-full border-collapse text-left text-[14.5px] leading-snug">
                    <thead><tr>{rule.table.head.map(cell => <th key={cell} scope="col" className="border-b-2 border-fl-surface/70 px-1 py-1 text-[13px] font-bold text-fl-primary">{cell}</th>)}</tr></thead>
                    <tbody>{rule.table.rows.map((row, index) => <tr key={index} className="align-top">{row.map((cell, column) => <td key={column} className={cx('border-b border-fl-border/50 px-1 py-1.5', column === 0 && 'font-bold')}>{cell}</td>)}</tr>)}</tbody>
                </table>
            </div>
        )}
        {doable && (
            <Button size="sm" kind="paper" className="mt-2.5" onClick={() => { const run = () => (rule.view ? navigate(rule.view) : openLayer(rule.open[0], rule.open[1] || {})); if (onOpen) onOpen(run); else run(); }}>
                {ACTION[rule.view || rule.open[0]] || 'Otevřít'}<ArrowRight size={16} />
            </Button>
        )}
    </div>
    );
};

const RuleEntry = ({ rule, open, onToggle, query = '', onOpen }) => (
    <li className="border-t border-fl-border/45 first:border-0">
        <button type="button" aria-expanded={open} onClick={() => { tap(); onToggle(); }} className="press flex min-h-[50px] w-full items-center gap-2.5 py-2 text-left">
            <b className="min-w-0 flex-1 text-[17px] leading-tight"><Highlight text={rule.title} query={query} /></b>
            <SourceTag source={rule.source} />
            <ChevronDown size={18} className={cx('shrink-0 text-fl-text-muted transition-transform duration-200', open && 'rotate-180')} />
        </button>
        {open && <RuleBody rule={rule} query={query} onOpen={onOpen} />}
    </li>
);

export default RuleEntry;
