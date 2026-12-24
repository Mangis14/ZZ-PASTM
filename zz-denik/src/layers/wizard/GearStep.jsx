/* Strana 6: s čím vyrážaš. */
import React, { useDeferredValue, useRef, useState } from 'react';
import { useCatalog } from '../../context/CatalogContext.jsx';
import { BEGINNINGS } from '../../data/beginnings.js';
import { rollDie } from '../../rules/dice.js';
import { startingMount } from '../../rules/mounts.js';
import { dieLabel } from '../../rules/rest.js';
import { searchItems } from '../../utils/search.js';
import { scoreGoods } from '../../goods/browse.js';
import { isBlank } from '../../goods/goodsFormat.js';
import { catalogStats } from '../../parts/CatalogStats.js';
import { buzz, tap } from '../../native/haptics.js';
import { playCoins } from '../../ui/sound.js';
import FlatDie from '../../ui/FlatDie.jsx';
import { DidYouMean } from '../../ui/Highlight.jsx';
import RuleText from '../../ui/RuleText.jsx';
import { CatalogLoading } from '../../parts/CatalogLoading.jsx';
import { SearchField, Stepper, cx } from '../../ui/kit.jsx';
import { Arrow, Check, Droplets, Horse, Meat, Torch, X } from '../../ui/icons.jsx';
import { Label, Tile } from './parts.jsx';

const SUPPLY = { food: [Meat, 'Jídlo'], water: [Droplets, 'Voda'], arrows: [Arrow, 'Šípy'], torches: [Torch, 'Pochodně'] };

/* 4. pád: šampiona, řemeslníka, šviháka, ale lupiče. */
const whom = (name) => `${name.toLocaleLowerCase('cs')}${name.endsWith('č') ? 'e' : 'a'}`;

const GearStep = ({ draft, change }) => {
    const { allItems, itemsByCategory, isReady } = useCatalog();
    const [text, setText] = useState('');
    const [spin, setSpin] = useState(0);
    const timer = useRef(null);
    const query = useDeferredValue(text.trim());
    const beginning = BEGINNINGS[draft.profession];
    if (!isReady) return <CatalogLoading className="py-10" />;
    const item = (name) => allItems.find(entry => entry.Předmět === name);
    const goods = [...(itemsByCategory.Zboží || []), ...(itemsByCategory.Oblečení || [])].filter(entry => !/vzácn/i.test(entry.Dostupnost || ''));
    const list = query ? goods.map(entry => ({ entry, score: scoreGoods(query, entry) })).filter(({ score }) => score > 0).sort((a, b) => b.score - a.score).map(({ entry }) => entry) : searchItems(goods, '', () => []);
    const full = draft.free.length >= beginning.free;
    const toggle = (name) => {
        const on = draft.free.includes(name);
        if (!on && full) return;
        tap(on ? 'light' : 'medium');
        change(state => ({ ...state, free: on ? state.free.filter(entry => entry !== name) : [...state.free, name] }));
    };
    const rollSilver = () => {
        const value = rollDie(beginning.silver);
        tap('heavy');
        setSpin(count => count + 1);
        change({ silver: value });
        clearTimeout(timer.current);
        timer.current = setTimeout(() => { playCoins(); buzz('success'); }, 420);
    };
    return (
        <>
            {beginning.suggested && <p className="mb-3 text-[14.5px] leading-snug text-fl-text-muted">Příručka {whom(draft.profession)} nezná, výbava je podle {beginning.suggested.toLocaleLowerCase('cs')}. Vypravěč ji může změnit.</p>}
            {beginning.choices.map((choice, index) => (
                <section key={choice.label} className="mt-5 first:mt-0">
                    <Label>{choice.label}</Label>
                    <div role="radiogroup" aria-label={choice.label} className={cx('grid gap-1.5', choice.options.length > 1 ? 'grid-cols-2' : 'grid-cols-1')}>
                        {choice.options.map(name => {
                            const entry = item(name);
                            const stats = entry ? catalogStats(entry) : '';
                            return (
                                <Tile key={name} active={draft.gear[index] === name} onClick={() => change(state => ({ ...state, gear: beginning.choices.map((_, position) => (position === index ? name : state.gear[position])) }))} className="px-3 py-2">
                                    <b className="block text-[16px] leading-tight">{name}</b>
                                    {stats && <span className="mt-0.5 line-clamp-2 text-[13.5px] leading-tight opacity-80">{stats}</span>}
                                </Tile>
                            );
                        })}
                    </div>
                </section>
            ))}

            <Label>Zásoby a kapsa</Label>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                {Object.entries(beginning.supplies).map(([id, sides]) => {
                    const [Icon, label] = SUPPLY[id];
                    return <span key={id} className="flex items-center gap-1.5 text-[16px] font-bold"><Icon size={21} className="text-fl-primary" />{label} {dieLabel(sides).toLowerCase()}</span>;
                })}
                {beginning.mount && <span className="flex items-center gap-1.5 text-[16px] font-bold"><Horse size={22} className="text-fl-primary" />{startingMount(draft.kin, beginning.mount)}</span>}
            </div>
            <div className="mt-3 flex items-center gap-3">
                <button type="button" onClick={rollSilver} aria-label={`Hodit na stříbro k${beginning.silver}`} className="press shrink-0"><FlatDie key={spin} die={{ kind: 'number', sides: beginning.silver, value: draft.silver ?? '?' }} size={62} rolling={spin > 0} /></button>
                <span className="min-w-0 flex-1 text-[15.5px] leading-snug">{draft.silver === null ? <><b>Hoď na stříbro.</b> Padne ti k{beginning.silver} mincí do začátku.</> : <><b>{draft.silver} stříbrných</b> do začátku.</>}</span>
                {draft.silver !== null && <Stepper compact label="Stříbro" value={draft.silver} max={99} onChange={value => change({ silver: value })} />}
            </div>

            <Label aside={`${draft.free.length} z ${beginning.free}`}>{beginning.free === 1 ? 'Jedna věc navíc' : `${beginning.free} věci navíc`}</Label>
            {draft.free.length > 0 && <ul className="mb-2 flex flex-wrap gap-1.5">{draft.free.map(name => <li key={name}><button type="button" onClick={() => toggle(name)} className="press flex min-h-[42px] animate-press-in items-center gap-1.5 bg-fl-primary px-3 text-[15px] font-bold text-white cut-block">{name}<X size={15} /></button></li>)}</ul>}
            <div className="sticky top-0 z-10 -mx-4 bg-fl-card px-4 pb-2 pt-1"><SearchField value={text} onChange={setText} placeholder="Lano, pochodně, deka…" /></div>
            <ul>
                {list.map(entry => {
                    const on = draft.free.includes(entry.Předmět);
                    const note = [entry.Účinek, entry.Efekt, entry.Bonus].find(value => !isBlank(value));
                    return (
                        <li key={entry.Předmět} className="border-t border-fl-border/45 first:border-0">
                            <button type="button" aria-pressed={on} disabled={!on && full} onClick={() => toggle(entry.Předmět)} className={cx('press flex w-full gap-3 py-2 text-left disabled:opacity-45', note ? 'items-start' : 'items-center')}>
                                <span className={cx('mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center', on ? 'bg-fl-primary text-white cut-block' : 'hair-frame')}>{on && <Check size={17} />}</span>
                                <span className="min-w-0 flex-1"><b className="block text-[16.5px] leading-tight">{entry.Předmět}</b>{note && <span className="line-clamp-2 text-[14px] leading-snug text-fl-text-muted"><RuleText>{note}</RuleText></span>}</span>
                            </button>
                        </li>
                    );
                })}
            </ul>
            {list.length === 0 && <DidYouMean names={goods.map(entry => entry.Předmět)} query={query} onPick={setText} className="py-4 !text-[16px]" />}
        </>
    );
};

export default GearStep;
