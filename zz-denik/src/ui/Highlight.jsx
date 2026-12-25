import React, { useMemo } from 'react';
import { highlightRanges, suggestClosest } from '../utils/search.js';
import { signs } from './RuleText.jsx';

/* Text so zvýraznenou časťou, ktorá zodpovedá hľadaniu. */
export const Highlight = ({ text, query }) => {
    const parts = useMemo(() => {
        const source = String(text ?? '');
        const ranges = query ? highlightRanges(source, query) : [];
        if (ranges.length === 0) return signs(source);
        const result = [];
        let cursor = 0;
        ranges.forEach(([start, end]) => {
            if (start > cursor) result.push(source.slice(cursor, start));
            result.push(<mark key={start} className="rounded-sm bg-fl-primary/20 px-px font-bold text-inherit">{source.slice(start, end)}</mark>);
            cursor = end;
        });
        if (cursor < source.length) result.push(source.slice(cursor));
        return result;
    }, [text, query]);
    return <>{parts}</>;
};

/* Pri prázdnom výsledku: „Myslel si X?“ – ťuknutie nastaví hľadanie na X. */
export const DidYouMean = ({ names, query, onPick, className = '' }) => {
    const suggestion = useMemo(() => suggestClosest(names, query), [names, query]);
    if (!suggestion) return null;
    return (
        <p className={`text-sm text-fl-text-muted ${className}`}>
            Myslel jsi{' '}
            <button type="button" onClick={() => onPick(suggestion)} className="font-bold text-fl-primary underline underline-offset-2">
                {suggestion}
            </button>
            ?
        </p>
    );
};

export default Highlight;
