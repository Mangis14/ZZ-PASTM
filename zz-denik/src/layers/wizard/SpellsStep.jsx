/* Strana 5: prvé kúzla druida a kouzelníka. */
import React, { useState } from 'react';
import { useCatalog } from '../../context/CatalogContext.jsx';
import { isPowerWord, isRitual } from '../../rules/magic.js';
import { spellSlots } from '../../rules/newCharacter.js';
import { tap } from '../../native/haptics.js';
import { CatalogLoading } from '../../parts/CatalogLoading.jsx';
import RuleText from '../../ui/RuleText.jsx';
import { SourceTag, cx } from '../../ui/kit.jsx';
import { Check, ChevronDown } from '../../ui/icons.jsx';
import { Label } from './parts.jsx';

const Spell = ({ spell, on, taken, onPick }) => {
    const [open, setOpen] = useState(false);
    return (
        <li className="border-t border-fl-border/45 first:border-0">
            <div className="flex items-start">
                <button type="button" aria-pressed={on} disabled={taken} onClick={() => { tap(on ? 'light' : 'medium'); onPick(); }} className="press flex min-w-0 flex-1 items-start gap-3 py-2.5 text-left disabled:opacity-40">
                    <span className={cx('mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center', on ? 'bg-[#54397f] text-[#f1eafc] cut-block' : 'hair-frame')}>{on && <Check size={17} />}</span>
                    <span className="min-w-0 flex-1"><b className="block text-[17px] leading-tight">{spell.name}</b><span className="block text-[14px] leading-snug text-fl-text-muted">{[isPowerWord(spell) && 'kouzelné slůvko', isRitual(spell) && 'rituál', spell.range, spell.duration].filter(Boolean).join(', ')}</span></span>
                </button>
                <button type="button" aria-expanded={open} aria-label={`${spell.name}: co dělá`} onClick={() => { tap(); setOpen(value => !value); }} className="press flex h-12 w-11 items-center justify-center text-fl-text-muted"><ChevronDown size={18} className={cx('transition-transform duration-200', open && 'rotate-180')} /></button>
            </div>
            {(open || on) && <p className="prose-book mb-3 ml-10 animate-ink-in whitespace-pre-line text-[16.5px] leading-snug"><RuleText>{spell.description}</RuleText></p>}
        </li>
    );
};

const SpellsStep = ({ draft, change }) => {
    const { spells, isReady } = useCatalog();
    if (!isReady) return <CatalogLoading className="py-10" />;
    return spellSlots(draft).map(slot => {
        const list = (spells[slot.school] || []).filter(spell => Number(spell.rank) === slot.rank);
        return (
            <section key={slot.id} className="mb-5">
                <Label aside={draft.spells[slot.id] ? 'vybráno' : slot.optional ? 'nepovinné' : 'vyber jedno'}>{slot.title}</Label>
                {slot.optional && <p className="mb-1 text-[14.5px] leading-snug text-fl-text-muted">Z každé školy umíš jedno kouzlo nad své síly. Sesílat ho je riskantní. <SourceTag source="homebrew" /></p>}
                <ul>{list.map(spell => <Spell key={spell.id} spell={spell} on={draft.spells[slot.id] === spell.id} onPick={() => change(state => ({ ...state, spells: { ...state.spells, [slot.id]: state.spells[slot.id] === spell.id ? undefined : spell.id } }))} />)}</ul>
            </section>
        );
    });
};

export default SpellsStep;
