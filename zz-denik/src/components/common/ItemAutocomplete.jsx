import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useCatalog } from '../../context/CatalogContext';
import { searchItems } from '../../utils/search';
import { formatCoins, priceToCopper } from '../../utils/money';
import Highlight from './Highlight';

const MAX_SUGGESTIONS = 8;

/* Našepkávač predmetov z katalógu: od prvého písmena, bez ohľadu na diakritiku
   a drobné preklepy, s kategóriou a cenou; šípky + Enter na klávesnici. */
const ItemAutocomplete = ({ value, onChange, onSelect, placeholder, className }) => {
    const { allItems } = useCatalog();
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(-1);
    const wrapperRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (wrapperRef.current && !wrapperRef.current.contains(event.target)) setOpen(false);
        };
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('touchstart', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('touchstart', handleClickOutside);
        };
    }, []);

    const suggestions = useMemo(() => {
        if (!String(value || '').trim()) return [];
        const candidates = allItems.filter(item => item.Category !== 'Služby' && item.Předmět);
        return searchItems(candidates, value, item => [
            { text: item.Předmět, weight: 1 },
            { text: item.Category, weight: 0.3 }
        ]).slice(0, MAX_SUGGESTIONS);
    }, [allItems, value]);

    const select = (item) => {
        onSelect(item);
        setOpen(false);
        setActive(-1);
    };

    const handleKeyDown = (event) => {
        if (!open || suggestions.length === 0) return;
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            setActive(index => (index + 1) % suggestions.length);
        } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            setActive(index => (index <= 0 ? suggestions.length - 1 : index - 1));
        } else if (event.key === 'Enter' && active >= 0) {
            event.preventDefault();
            select(suggestions[active]);
        } else if (event.key === 'Escape') {
            setOpen(false);
        }
    };

    return (
        <div ref={wrapperRef} className="relative w-full">
            <input
                type="text"
                className={className}
                placeholder={placeholder}
                value={value}
                role="combobox"
                aria-expanded={open && suggestions.length > 0}
                aria-autocomplete="list"
                onChange={(event) => {
                    onChange(event.target.value);
                    setOpen(true);
                    setActive(-1);
                }}
                onFocus={() => setOpen(true)}
                onKeyDown={handleKeyDown}
            />
            {open && suggestions.length > 0 && (
                <ul role="listbox" className="absolute left-0 right-0 top-full z-[9999] mt-1 max-h-64 w-full min-w-[220px] overflow-y-auto rounded border border-fl-primary/50 bg-fl-card shadow-lg">
                    {suggestions.map((item, index) => {
                        const copper = priceToCopper(item.price);
                        return (
                            <li
                                key={`${item.Category}-${item.Předmět}-${index}`}
                                role="option"
                                aria-selected={index === active}
                                className={`flex cursor-pointer items-center justify-between gap-2 border-b border-fl-border p-2 text-xs last:border-0 ${index === active ? 'bg-fl-primary/20' : 'hover:bg-fl-primary/10'}`}
                                onMouseDown={(event) => event.preventDefault()}
                                onClick={() => select(item)}
                            >
                                <span className="min-w-0">
                                    <span className="block truncate font-bold text-fl-surface"><Highlight text={item.Předmět} query={value} /></span>
                                    <span className="block truncate text-[10px] text-fl-text-muted">{item.Category}</span>
                                </span>
                                {copper > 0 && <span className="shrink-0 text-[10px] font-bold text-fl-text-muted">{formatCoins(copper)}</span>}
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
};

export default ItemAutocomplete;
