/* Navigácia: atramentový pás dole, na širokej obrazovke zvislý panel.
   V strede je vosková pečať – kocky sú vždy na jeden dotyk. */
import React, { useLayoutEffect, useRef } from 'react';
import { navigate, openLayer, rootOf } from '../state/ui.js';
import { useChar } from '../state/characters.js';
import { useView } from '../state/home.js';
import { tap } from '../native/haptics.js';
import { cx } from '../ui/kit.jsx';
import { Backpack, BookOpen, Compass, Scroll, Swords, Users } from '../ui/icons.jsx';

const ITEMS = [
    { id: 'sheet', label: 'Deník', icon: Scroll },
    { id: 'fight', label: 'Boj', icon: Swords },
    { id: 'dice', label: 'Kostky' },
    { id: 'journey', label: 'Výprava', icon: Compass },
    { id: 'books', label: 'Knihy', icon: BookOpen }
];
/* Bez postavy (Vypravěč, nováčik): družina, obchod, knihy a na konci pravidlá. */
const WITHOUT_CHAR = [
    { id: 'party', label: 'Družina', icon: Users },
    { id: 'zbozi', label: 'Zboží', icon: Backpack },
    ITEMS[2],
    ITEMS[4],
    { id: 'rules', label: 'Pravidla', icon: Scroll }
];

const Seal = ({ size }) => (
    <svg viewBox="0 0 72 72" width={size} height={size} aria-hidden="true">
        <path d="M36 1.5 47 4 55.5 4.8 61.5 13 69 21.5 68.6 31 71 40.5 65 49.5 62.5 60 52 64.2 44.5 70.8 34 69 23.5 70.5 15.5 63.4 6.5 58 5.2 47.5 .8 39 4 29 3.6 18.5 12.5 12.2 19 3.8 29 4.4Z" fill="#8f2416" />
        <path d="M36 9.5 46.5 11.6 55 17.4 60.8 26.4 62.4 36.6 59.8 46.6 53.8 55 45 60.8 34.6 62.4 24.4 60 16.2 53.8 10.8 45 9.6 34.8 12 24.8 18 16.6 26.4 11.2Z" fill="#741a0f" />
        <path d="M36 11.8 46 13.8 54 19.4 53 20.6 45.4 15.4 35.9 13.4 26.8 15 27 13.4Z" fill="#d4604a" opacity="0.6" />
        <g transform="translate(18.6 18.6) scale(1.45)" fill="#f4dcc0">
            <path d="M7 3.5 17 3.2 20.8 7 21 17 17.2 20.8 7.2 21 3.4 17.2 3.2 7.2ZM8 5.6 5.4 8 5.5 16.4 8 18.9 16.4 18.8 18.8 16.4 18.7 7.8 16.2 5.4Z" fillRule="evenodd" />
            <path d="M8.1 8.4 10.2 7.6 11 9.6 9 10.5ZM13.6 8 15.6 7.6 16.2 9.8 14.2 10.4ZM11 11.2 13 10.9 13.4 13 11.2 13.3ZM8 14.4 10 13.8 10.7 15.9 8.6 16.6ZM13.9 14.2 15.9 13.9 16.4 16 14.4 16.3Z" />
        </g>
    </svg>
);

const Nav = () => {
    const view = useView();
    const empty = useChar(char => !char.id);
    const items = empty ? WITHOUT_CHAR : ITEMS;
    const here = items.some(({ id }) => id === view) ? view : rootOf(view);
    const fighting = useChar(char => Boolean(char.combat?.active));
    const bar = useRef(null);

    useLayoutEffect(() => {
        const node = bar.current;
        if (!node) return undefined;
        const measure = () => {
            if (node.offsetHeight) document.documentElement.style.setProperty('--app-bottom-nav-height', `${node.offsetHeight}px`);
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(node);
        return () => observer.disconnect();
    }, []);

    const select = (id) => {
        tap('medium');
        if (id === 'dice') openLayer('quick');
        else navigate(id);
    };

    return (
        <nav aria-label="Hlavní" className="fl-bottom-nav fixed inset-x-0 bottom-0 z-40 md:inset-y-0 md:right-auto md:w-[calc(var(--app-rail-width)+var(--safe-left))]">
            <div ref={bar} className="nav-cut relative bg-fl-nav text-fl-nav-ink md:h-full md:pl-[var(--safe-left)]">
                <div className="mx-auto flex h-[62px] max-w-lg items-stretch px-1 md:h-full md:flex-col md:justify-center md:gap-3 md:px-0 low:md:gap-0">
                    {items.map(({ id, label, icon: Icon }) => {
                        const active = id === here;
                        if (id === 'dice') {
                            return (
                                <button key={id} type="button" onClick={() => select(id)} aria-label="Hodit kostkami" className="press relative flex w-[84px] shrink-0 items-start justify-center md:my-2 md:w-full md:items-center low:md:my-1">
                                    <span className="seal absolute -top-[21px] md:static low:md:[&>svg]:h-[62px] low:md:[&>svg]:w-[62px]"><Seal size={74} /></span>
                                </button>
                            );
                        }
                        return (
                            <button
                                key={id}
                                type="button"
                                aria-current={active ? 'page' : undefined}
                                onClick={() => select(id)}
                                className={cx('press relative flex min-w-0 flex-1 flex-col items-center justify-center gap-[3px] md:min-h-[72px] md:flex-none low:md:min-h-[58px]', active ? 'text-[#f6cf8b]' : 'text-fl-nav-ink/65')}
                            >
                                <Icon size={24} />
                                <span className="text-[12.5px] font-bold leading-none tracking-[0.01em]">{label}</span>
                                <span className={cx('absolute top-0 h-[4px] w-9 bg-[#c98a2e] transition-transform duration-300 ease-page cut-block md:left-0 md:top-1/2 md:h-10 md:w-[4px] md:-translate-y-1/2', active ? 'scale-100' : 'scale-0')} aria-hidden="true" />
                                {id === 'fight' && fighting && <span className="absolute right-[24%] top-2 h-2.5 w-2.5 animate-ember rounded-circle bg-[#e2543a]" aria-label="Boj probíhá" />}
                            </button>
                        );
                    })}
                </div>
                <div style={{ height: 'var(--safe-bottom)' }} className="md:hidden" />
            </div>
        </nav>
    );
};

export default Nav;
