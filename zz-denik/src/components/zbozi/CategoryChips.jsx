import React from 'react';
import { ALL_CATEGORY } from './goodsFormat';

const stopSwipe = (event) => event.stopPropagation();

/* Vodorovne posúvateľný rad čipov; dotyk nepustí ďalej, aby posun
   čipov neprepol sekciu gestom. */
export const ChipRow = ({ label, children, className = '' }) => (
    <div
        role="group"
        aria-label={label}
        className={`-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-hide ${className}`}
        onTouchStart={stopSwipe}
        onTouchMove={stopSwipe}
    >
        {children}
    </div>
);

export const Chip = ({ active, onClick, children, icon: Icon, count, title }) => (
    <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        title={title}
        className={`flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-xs font-bold transition-colors active:opacity-80 ${
            active
                ? 'border-fl-primary bg-fl-primary text-white'
                : 'border-fl-border bg-fl-paper-bright text-fl-surface hover:border-fl-primary hover:bg-fl-paper'
        }`}
    >
        {Icon && <Icon size={14} aria-hidden="true" />}
        {children}
        {count !== undefined && (
            <span className={`text-[11px] font-normal ${active ? 'text-white/80' : 'text-fl-text-muted'}`}>{count}</span>
        )}
    </button>
);

/* Kategórie ako čipy (viac naraz); „Vše“ výber zruší. */
const CategoryChips = ({ categories, selected, onToggle }) => (
    <ChipRow label="Kategorie">
        {categories.map(category => (
            <Chip
                key={category.id}
                active={category.id === ALL_CATEGORY ? selected.includes(ALL_CATEGORY) : selected.includes(category.id)}
                onClick={() => onToggle(category.id)}
                icon={category.icon}
                count={category.count}
            >
                {category.label || category.id}
            </Chip>
        ))}
    </ChipRow>
);

export default CategoryChips;
