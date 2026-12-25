/* Knihy: polica so zväzkami. Každý chrbát je iný – kožou, výškou aj zdobením. */
import React from 'react';
import { useChronicle } from '../state/chronicle.js';
import { useCart } from '../state/goods.js';
import { useCharacters } from '../state/characters.js';
import { useWeather } from '../state/weather.js';
import { navigate, openLayer } from '../state/ui.js';
import { weatherNow } from '../rules/weather.js';
import { tap } from '../native/haptics.js';
import { RowButton } from '../ui/kit.jsx';
import { Backpack, BookOpen, Calendar, Castle, Flame, PenLine, Search, Settings2, Star, Sun, UserRound, Users, Wand2 } from '../ui/icons.jsx';

/* Horná polica je o svete, dolná o nás. Výška v percentách police, šírka
   v pomere k ostatným. */
const BOOKS = [
    { id: 'zbozi', title: 'Zboží', icon: Backpack, skin: '#7a3d12', edge: '#4f2508', height: 88, grow: 1.15, bands: [16, 74] },
    { id: 'talents', title: 'Talenty', icon: Star, skin: '#7d2314', edge: '#4c120a', height: 97, grow: 1.05, bands: [22, 26, 80, 84] },
    { id: 'spells', title: 'Kouzla', icon: Flame, skin: '#47306f', edge: '#291a46', height: 82, grow: 1.1, bands: [24, 78] },
    { id: 'rules', title: 'Pravidla', icon: BookOpen, skin: '#20344f', edge: '#111f33', height: 100, grow: 1.25, bands: [15, 19, 85, 89] },
    { id: 'weather', title: 'Počasí', icon: Sun, skin: '#29515a', edge: '#153138', height: 80, grow: 0.95, bands: [22, 26, 78] },
    { id: 'party', title: 'Družina', icon: Users, skin: '#6b1f35', edge: '#3c0f1c', height: 96, grow: 1.15, bands: [16, 20, 83] },
    { id: 'stronghold', title: 'Tvrz', icon: Castle, skin: '#4a4038', edge: '#28211b', height: 92, grow: 0.95, bands: [18, 22, 84] },
    { id: 'chronicle', title: 'Kronika', icon: PenLine, skin: '#5a4522', edge: '#362810', height: 94, grow: 1.2, bands: [18, 82] },
    { id: 'characters', title: 'Postavy', icon: UserRound, skin: '#40571c', edge: '#25340d', height: 98, grow: 1.15, bands: [17, 81, 85] },
    { id: 'settings', title: 'Nastavení', icon: Settings2, skin: '#3b332a', edge: '#211b14', height: 86, grow: 1, bands: [20, 80] }
];

const SPINE = 'polygon(0 1.2%, 8% .3%, 34% .9%, 61% 0, 90% .7%, 100% 1.6%, 98.6% 28%, 100% 55%, 98.8% 79%, 100% 100%, 0 100%, 1.4% 71%, 0 44%, 1.6% 21%)';

const Spine = ({ book, onOpen }) => {
    const Icon = book.icon;
    return (
        <button
            type="button"
            onClick={() => onOpen(book)}
            aria-label={book.title}
            className="group relative min-w-0 origin-bottom transition-transform duration-200 ease-page active:-translate-y-3 md:hover:-translate-y-2"
            style={{ flexGrow: book.grow, flexBasis: 0, height: `${book.height}%` }}
        >
            <span className="absolute inset-0" style={{ background: book.edge, clipPath: SPINE }} />
            <span className="absolute inset-x-[5px] inset-y-[3px]" style={{ background: `linear-gradient(90deg, rgb(0 0 0 / 0.28), transparent 22% 70%, rgb(0 0 0 / 0.36)), ${book.skin}`, clipPath: SPINE }} />
            {book.bands.map(top => <span key={top} className="absolute inset-x-[3px] h-[5px]" style={{ top: `${top}%`, background: '#dcae5e', clipPath: 'polygon(0 18%, 30% 0, 68% 22%, 100% 4%, 100% 84%, 64% 100%, 31% 80%, 0 96%)' }} />)}
            <span className="absolute inset-x-0 top-[4.5%] flex justify-center text-[#e7c07a]"><Icon size={23} /></span>
            <span className="absolute inset-x-0 bottom-[21%] top-[27%] flex items-center justify-center">
                <span className="whitespace-nowrap font-display text-[clamp(25px,7.4vw,31px)] font-semibold low:text-[27px] leading-none text-[#f4e4c4] [writing-mode:vertical-rl] rotate-180">{book.title}</span>
            </span>
        </button>
    );
};

const Shelf = ({ books, onOpen }) => (
    <div className="px-2">
        <div className="flex h-[min(33vh,270px)] items-end gap-[3px] low:h-[238px]">{books.map(book => <Spine key={book.id} book={book} onOpen={onOpen} />)}</div>
        <div className="-mx-2 h-[17px]" style={{ background: 'linear-gradient(#6d4a28, #4a3019 30%, #2c1b0d)', clipPath: 'polygon(0 10%, 26% 0, 55% 9%, 83% 1%, 100% 8%, 100% 90%, 71% 100%, 40% 91%, 14% 100%, 0 92%)' }} />
    </div>
);

const Books = () => {
    const last = useChronicle(state => state.entries[0]?.text);
    const count = useCharacters(state => Object.keys(state.saved).length);
    const cart = useCart(lines => lines.reduce((sum, line) => sum + line.qty, 0));
    const weather = useWeather(state => state);
    const now = weatherNow(weather);
    const open = (book) => { tap('medium'); navigate(book.id); };
    return (
        <div className="mx-auto max-w-2xl lg:max-w-4xl">
            <div className="-mx-3.5 -mt-2.5 space-y-5 bg-[#1f140b] px-1.5 pb-2 pt-8 md:mx-0 md:mt-0 md:px-3 md:pt-5 md:cut-block low:grid low:grid-cols-2 low:space-y-0 low:pt-3" style={{ backgroundImage: 'radial-gradient(90% 60% at 50% 12%, rgb(255 184 98 / 0.2), transparent 70%)' }}>
                <Shelf books={BOOKS.slice(0, 5)} onOpen={open} />
                <Shelf books={BOOKS.slice(5)} onOpen={open} />
            </div>
            <div className="mt-3 divide-y divide-fl-border/45">
                <RowButton icon={Search} title="Najít cokoli" text="Pravidlo, věc, kouzlo, talent i to, co chceš udělat" onClick={() => openLayer('search')} />
                {cart > 0 && <RowButton icon={Backpack} title="Rozdělaný nákup" text={`${cart} ks v košíku`} onClick={() => openLayer('cart')} />}
                {last && <RowButton icon={PenLine} title="Poslední zápis" text={last} onClick={() => navigate('chronicle')} />}
                <RowButton icon={Calendar} title="Za oknem" text={now.known ? `${now.part.name}: ${now.sky.toLocaleLowerCase('cs')}, ${now.wind.toLocaleLowerCase('cs')}, ${now.temperature.c} °C` : `${now.part.name}, počasí ještě nepadlo`} onClick={() => navigate('weather')} />
                <RowButton icon={Wand2} title={count > 1 ? `${count} postavy v deníku`.replace(/^([5-9]|\d\d+) postavy/, '$1 postav') : 'Nová postava'} text="Založit, přepnout, zálohovat" onClick={() => openLayer('characters')} />
            </div>
        </div>
    );
};

export default Books;
