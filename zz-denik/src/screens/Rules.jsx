/* Pravidlá: kapitoly zoradené tak, ako sa pri stole hľadajú. Štítok hovorí,
   odkiaľ pravidlo je – domáce má prednosť, potom vaše talenty, potom Příručka. */
import React, { useDeferredValue, useState } from 'react';
import { CHAPTERS, RULES, ruleText } from '../data/rulebook.js';
import useCentered from '../hooks/useCentered.js';
import { SOURCE, SOURCE_META } from '../rules/sources.js';
import { searchItems } from '../utils/search.js';
import { DidYouMean } from '../ui/Highlight.jsx';
import BookHead from '../parts/BookHead.jsx';
import RuleEntry from '../parts/RuleEntry.jsx';
import { Chip, Empty, Hint, SearchField, SourceTag } from '../ui/kit.jsx';
import { BookOpen } from '../ui/icons.jsx';

const Rules = () => {
    const [text, setText] = useState('');
    const [chapter, setChapter] = useState(null);
    const [source, setSource] = useState(null);
    const [open, setOpen] = useState(null);
    const chapters = useCentered(chapter);
    const query = useDeferredValue(text.trim());
    const toggle = (id) => setOpen(current => (current === id ? null : id));
    const groups = CHAPTERS.filter(entry => !chapter || entry.id === chapter).map(entry => ({
        ...entry,
        rules: searchItems(RULES.filter(rule => rule.chapter === entry.id && (!source || rule.source === source)), query, rule => [{ text: rule.title, weight: 1 }, { text: ruleText(rule), weight: 0.3 }])
    })).filter(entry => entry.rules.length > 0);
    return (
        <div className="mx-auto max-w-2xl">
            <BookHead title="Pravidla" />
            <div className="sticky top-[calc(var(--app-header-height)-2px)] z-20 -mx-3.5 space-y-2 bg-fl-paper-bright px-3.5 pb-2 pt-1">
                <SearchField value={text} onChange={setText} placeholder="Úhyb, spánek, pád, jed…" />
                <div ref={chapters} className="scrollbar-hide -mx-3.5 flex gap-1.5 overflow-x-auto px-3.5" data-no-drag>
                    {CHAPTERS.map(entry => <Chip key={entry.id} active={chapter === entry.id} onClick={() => setChapter(chapter === entry.id ? null : entry.id)}>{entry.name}</Chip>)}
                </div>
            </div>
            {!query && (
                <div className="mb-3 mt-1">
                    <Hint>Když si dvě pravidla odporují, platí to víc vlevo:</Hint>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        {[SOURCE.homebrew, SOURCE.talent, SOURCE.handbook].map(id => (
                            <button key={id} type="button" aria-pressed={source === id} aria-label={SOURCE_META[id].label} onClick={() => setSource(source === id ? null : id)} className={`press min-h-[36px] px-1 ${source && source !== id ? 'opacity-40' : ''}`}><SourceTag source={id} className="!px-2 !py-1.5 !text-[12px]" /></button>
                        ))}
                    </div>
                </div>
            )}
            {groups.map(entry => (
                <section key={entry.id} className="mt-4 first:mt-0">
                    <h2 className="font-display text-[25px] font-semibold leading-tight">{entry.name}</h2>
                    <div className="hair-line" aria-hidden="true" />
                    <ul>{entry.rules.map(rule => <RuleEntry key={rule.id} rule={rule} query={query} open={open === rule.id} onToggle={() => toggle(rule.id)} />)}</ul>
                </section>
            ))}
            {groups.length === 0 && <Empty icon={BookOpen} title="Tohle v pravidlech není"><DidYouMean names={RULES.map(rule => rule.title)} query={query} onPick={setText} className="!text-[16px]" /></Empty>}
        </div>
    );
};

export default Rules;
