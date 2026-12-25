/* Karta družiny, keď žiadnu družinu nemáme: čo to je a ako začať. */
import React from 'react';
import { openLayer } from '../../state/ui.js';
import { tap } from '../../native/haptics.js';
import CampScene from '../../ui/CampScene.jsx';
import BookHead from '../../parts/BookHead.jsx';
import WitnessSign from '../../ui/WitnessSign.jsx';
import { Button } from '../../ui/kit.jsx';
import { ChevronRight, Compass, Crown, Lock, Package, Users } from '../../ui/icons.jsx';

const GIVES = [
    { icon: Compass, title: 'Jeden den a jedno počasí', text: 'Kdo posune čtvrtden, posune ho všem. Každý si svůj hlad, spánek a hojení odehraje sám.' },
    { icon: Package, title: 'Společná truhla, úkoly i tvrz', text: 'Věci a mince si podáváte přímo z batohu do batohu.' },
    { icon: Crown, title: 'Vypravěč vidí postavy', text: 'Inventáře, rány, dovednosti. A může rovnou rozdávat kořist.' },
    { icon: Lock, title: 'Co skryješ, vidíš jen ty', text: 'Jednotlivou věc, mince nebo celý batoh. Skrytá věc z tvého deníku ostatním vůbec nedorazí.' }
];
const NOBODY = [];
const FAIR = { known: true, sky: 'Jasno', wind: 'Bezvětří', camp: 0 };

const Alone = () => (
    <div className="mx-auto max-w-2xl">
        <BookHead title="Družina" />
        <div className="dark overflow-hidden bg-[#1a150f] cut-block"><CampScene companions={NOBODY} terrain="forest" quarter={2} season="autumn" weather={FAIR} className="aspect-[400/210] w-full" /></div>
        <p className="mt-3 text-[17px] leading-snug">Propojte svoje deníky. Každý hraje na svém telefonu nebo počítači, ale výprava je jedna.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <Button kind="ember" size="lg" icon={Users} onClick={() => openLayer('join')}>Mám pozvánku</Button>
            <Button kind="ink" size="lg" icon={Crown} onClick={() => openLayer('foundParty')}>Založit novou družinu</Button>
        </div>
        <button type="button" onClick={() => { tap(); openLayer('foundParty', { started: true }); }} className="press mt-2.5 flex w-full items-center gap-3.5 bg-fl-paper px-3.5 py-3 text-left cut-block-alt">
            <WitnessSign size={74} cut="var(--fl-paper)" className="shrink-0" />
            <span className="min-w-0 flex-1">
                <b className="block font-display text-[26px] font-semibold leading-none">Korunní svědci</b>
                <span className="mt-1 block text-[14.5px] leading-snug text-fl-text-muted">Rozehraná družina: datum, roční doba a osm měsíců v kronice. Postavy si přidá každý sám.</span>
            </span>
            <ChevronRight size={18} className="shrink-0 text-fl-text-muted" />
        </button>
        <ul className="mt-4">
            {GIVES.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex items-start gap-3 border-t border-fl-border/45 py-2.5 first:border-0">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center bg-fl-nav text-[#e7b25c] cut-block dark:bg-fl-paper"><Icon size={23} /></span>
                    <span className="min-w-0"><b className="block text-[16.5px] leading-tight">{title}</b><span className="block text-[14.5px] leading-snug text-fl-text-muted">{text}</span></span>
                </li>
            ))}
        </ul>
    </div>
);

export default Alone;
