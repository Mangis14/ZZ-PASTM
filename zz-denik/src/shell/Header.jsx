/* Hlavička: čierny blok s erbom, menom a pásom hodnôt, ktorý sa vysunie,
   keď tabuľa vlastností nie je na obrazovke. */
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ATTRIBUTES, CONDITIONS } from '../rules/attributes.js';
import { useChar, useCharacters, undo } from '../state/characters.js';
import { myself, useParty } from '../state/party.js';
import { navigate, openLayer, toast, useUi } from '../state/ui.js';
import { tap } from '../native/haptics.js';
import { cx } from '../ui/kit.jsx';
import Sigil from '../ui/Sigil.jsx';
import PartyButton from './PartyButton.jsx';
import { Brain, Crown, Droplets, Fist, Meat, Moon, Scroll, Search, Smile, Snowflake, Sparkles, Undo, Wing } from '../ui/icons.jsx';

export const ATTRIBUTE_ICON = { strength: Fist, agility: Wing, wits: Brain, empathy: Smile };
export const ATTRIBUTE_TONE = { strength: 'text-fl-strength', agility: 'text-fl-agility', wits: 'text-fl-wits', empathy: 'text-fl-empathy' };
export const CONDITION_ICON = { hungry: Meat, thirsty: Droplets, sleepy: Moon, cold: Snowflake };

const undoLast = () => {
    const step = undo();
    tap('medium');
    toast(step ? `Vráceno${step.label ? `: ${step.label}` : ''}.` : 'Není co vracet.', 'info');
};

const Vitals = ({ char, shown, beside }) => (
    <div className={cx('dark header-line absolute inset-x-0 top-full overflow-hidden bg-[#1a150f] text-fl-surface transition-[transform,opacity] duration-300 ease-page', shown ? 'translate-y-0 opacity-100' : 'pointer-events-none -translate-y-full opacity-0', beside && 'lg:hidden')} style={{ zIndex: -1 }} aria-hidden={!shown}>
        <div className="mx-auto flex h-[46px] max-w-3xl items-center pl-[max(0.5rem,var(--safe-left))] pr-[max(0.5rem,var(--safe-right))]">
            {ATTRIBUTES.map(({ id, name }) => {
                const Icon = ATTRIBUTE_ICON[id];
                const { current, max } = char.attributes[id];
                return (
                    <button key={id} type="button" tabIndex={shown ? 0 : -1} onClick={() => { tap(); openLayer('attribute', { id }); }} aria-label={`${name} ${current} z ${max}`} className="press flex h-full flex-1 items-center justify-center gap-1.5">
                        <Icon size={18} className={ATTRIBUTE_TONE[id]} />
                        <span className={cx('font-display text-[21px] font-semibold leading-none tabular-nums', max > 0 && current <= 0 && 'text-fl-blood')}>{current}<span className="text-[14px] opacity-75">/{max}</span></span>
                    </button>
                );
            })}
            <button type="button" tabIndex={shown ? 0 : -1} onClick={() => { tap(); openLayer('attribute', { id: 'willpower' }); }} aria-label={`Vůle ${char.willpower}`} className="press flex h-full flex-1 items-center justify-center gap-1.5">
                <Sparkles size={17} className="text-fl-will" />
                <span className="font-display text-[21px] font-semibold leading-none tabular-nums">{char.willpower}</span>
            </button>
            {CONDITIONS.some(({ id }) => char.conditions?.[id]) && (
                <button type="button" tabIndex={shown ? 0 : -1} onClick={() => { tap(); openLayer('rest'); }} aria-label={`Stavy: ${CONDITIONS.filter(({ id }) => char.conditions?.[id]).map(({ name }) => name).join(', ')}`} className="press flex h-full items-center gap-1 px-2 text-fl-blood">
                    {CONDITIONS.filter(({ id }) => char.conditions?.[id]).map(({ id }) => {
                        const Icon = CONDITION_ICON[id];
                        return <Icon key={id} size={17} />;
                    })}
                </button>
            )}
        </div>
    </div>
);

/* Bez postavy (Vypravěč, nováčik) je na jej mieste meno družiny. */
const Nobody = ({ party: { on, name, dm } }) => (
    <>
        <span className="block truncate font-display text-[24px] font-semibold leading-[1.05]">{on ? name || 'Družina' : 'Zapovězené země'}</span>
        <span className="block truncate text-[13.5px] leading-tight opacity-70">{dm ? 'Vypravěč' : 'Zatím bez postavy'}</span>
    </>
);

const Header = () => {
    const char = useChar();
    const view = useUi(state => state.view);
    const empty = !char.id;
    const party = useParty(state => ({ on: state.on, name: state.shared.card?.name, dm: Boolean(myself(state)?.dm) }));
    const Badge = party.dm ? Crown : Scroll;
    const { canUndo, saving } = useCharacters(state => ({ canUndo: state.past.length > 0, saving: state.saving }));
    const [boardVisible, setBoardVisible] = useState(true);
    const bar = useRef(null);

    useLayoutEffect(() => {
        const node = bar.current;
        if (!node) return undefined;
        const measure = () => document.documentElement.style.setProperty('--app-header-height', `${node.offsetHeight}px`);
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(node);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        if (view !== 'sheet') return undefined;
        setBoardVisible(true);
        let observer = null;
        const attach = () => {
            const board = document.getElementById('attributes');
            if (!board) return false;
            observer = new IntersectionObserver(([entry]) => setBoardVisible(entry.isIntersecting), { rootMargin: '-90px 0px 0px 0px' });
            observer.observe(board);
            return true;
        };
        const timer = attach() ? null : setTimeout(attach, 400);
        return () => { clearTimeout(timer); observer?.disconnect(); };
    }, [view, char.id]);

    const stripShown = !empty && ['sheet', 'fight', 'journey'].includes(view) && (view !== 'sheet' || !boardVisible);

    return (
        <header className="app-header fixed inset-x-0 top-0 z-40">
            <div ref={bar} data-mobile-header className="relative z-10 bg-fl-nav text-fl-nav-ink" style={{ paddingTop: 'var(--safe-top)' }}>
                <div className="mx-auto flex h-[60px] max-w-3xl items-center gap-1 lg:max-w-6xl pl-[max(0.5rem,var(--safe-left))] pr-[max(0.25rem,var(--safe-right))]">
                    <button type="button" onClick={() => { tap(); openLayer('characters'); }} aria-label="Postavy" className="press flex h-[52px] w-[50px] shrink-0 items-center justify-center">
                        {empty ? <Badge size={31} className="text-[#e7b25c]" /> : <Sigil char={char} size={38} />}
                    </button>
                    <button type="button" onClick={() => { tap(); navigate('sheet'); }} className="press min-w-0 flex-1 py-1 pl-1 text-left">
                        {empty ? <Nobody party={party} /> : (
                            <>
                                <span className="block truncate font-display text-[24px] font-semibold leading-[1.05]">{char.name || 'Bezejmenný'}</span>
                                <span className="flex items-center gap-1.5 truncate text-[13.5px] leading-tight opacity-70">
                                    {[char.kin, char.profession].filter(Boolean).join(' · ') || 'Nepopsaný list'}
                                    <span className={cx('h-1.5 w-1.5 shrink-0 rounded-circle bg-fl-primary transition-opacity duration-500', saving ? 'opacity-100' : 'opacity-0')} aria-hidden="true" />
                                </span>
                            </>
                        )}
                    </button>
                    <PartyButton />
                    {!empty && <button type="button" disabled={!canUndo} onClick={undoLast} aria-label="Vrátit poslední změnu" className="press flex h-12 w-11 items-center justify-center disabled:opacity-25"><Undo size={22} /></button>}
                    <button type="button" onClick={() => { tap(); openLayer('search'); }} aria-label="Hledat" className="press flex h-12 w-12 items-center justify-center"><Search size={22} /></button>
                </div>
            </div>
            {/* Na širokej obrazovke stojí tabuľa vlastností vedľa záložiek, pás netreba. */}
            <Vitals char={char} shown={stripShown} beside={view === 'sheet'} />
        </header>
    );
};

export default Header;
