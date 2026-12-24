/* Ťahanie iniciatívy: karta sa preklopí hneď po otvorení. Talent alebo
   prekvapenie pridá ďalšie, vyberáš si jednu. Karta sa dá aj zadať ručne. */
import React, { useEffect, useRef, useState } from 'react';
import { initiativeCards } from '../rules/combat.js';
import { useChar } from '../state/characters.js';
import { bonusFastAction, chooseInitiative, drawInitiativeCard, rollInitiative } from '../state/actions/combat.js';
import { getTalentRank } from '../utils/talents.js';
import { playPage } from '../ui/sound.js';
import { tap } from '../native/haptics.js';
import InitiativeCard from '../parts/InitiativeCard.jsx';
import Sheet from '../ui/Sheet.jsx';
import { Button, cx } from '../ui/kit.jsx';
import { ArrowRightLeft, Eye, Zap } from '../ui/icons.jsx';

/* mode: 'draw' = nový ťah, 'choose' = karty už mám, vyberám, 'swap' = výmena;
   `borrowed` = výmena platí len toto kolo. */
const InitiativeSheet = ({ mode = 'draw', borrowed = false, onClose }) => {
    const swap = mode === 'swap';
    const { combat, count, lightning } = useChar(char => ({ combat: char.combat, count: initiativeCards(char), lightning: getTalentRank(char, 'rychlost_blesku') }));
    const [open, setOpen] = useState(mode === 'choose');
    const [manual, setManual] = useState(swap);
    const [surprised, setSurprised] = useState(false);
    const started = useRef(false);
    const cards = combat?.cards || [];
    const chosen = combat?.initiative;

    useEffect(() => {
        if (mode !== 'draw') return undefined;
        if (!started.current) {
            started.current = true;
            rollInitiative();
        }
        const timer = setTimeout(() => { setOpen(true); playPage(); tap('medium'); }, 260);
        return () => clearTimeout(timer);
    }, [mode]);
    const surprise = () => { setSurprised(true); drawInitiativeCard(); playPage(); tap('medium'); };
    const pick = (value) => { tap('medium'); chooseInitiative(value, { borrowed }); };

    return (
        <Sheet
            dark
            title={swap ? 'Vyměnit kartu' : 'Iniciativa'}
            subtitle={borrowed ? 'Vyber kartu, kterou v tomhle kole nikdo nemá. V příštím kole se vrátíš ke své.' : swap ? 'Se spolubojovníkem na začátku kola, s nepřítelem po fintě od příštího kola.' : count > 1 ? `Rychlost blesku: ${count} karty, platí ta, kterou si vybereš.` : 'Jednička hraje první. Karta platí celý boj.'}
            onClose={onClose}
            footer={(close) => <Button kind="ember" size="lg" className="w-full" onClick={() => close()}>{chosen && (open || swap) ? `Hraju ${chosen}.` : 'Hotovo'}</Button>}
        >
            {!swap && (
                <>
                    <div className="flex min-h-[196px] flex-wrap items-center justify-center gap-3 py-4">
                        {cards.map((card, index) => (
                            <button key={card} type="button" disabled={cards.length < 2} onClick={() => pick(card)} aria-pressed={card === chosen} aria-label={`Karta ${card}`} className={cx('press transition-transform duration-300 ease-page disabled:opacity-100', cards.length > 1 && card === chosen && '-translate-y-2')}>
                                <InitiativeCard value={card} open={open} delay={index * 110} width={cards.length > 3 ? 74 : cards.length > 1 ? 96 : 122} dim={open && cards.length > 1 && card !== chosen} />
                            </button>
                        ))}
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Button kind="onDark" icon={Eye} className="flex-1 !px-3" disabled={surprised || !open} onClick={surprise}>Zaskočili jsme je: karta navíc</Button>
                        {lightning >= 4 && <Button kind="onDark" icon={Zap} className="flex-1 !px-3" disabled={Boolean(combat?.bonusFast)} onClick={bonusFastAction}>Jdu první: krátká akce navíc</Button>}
                    </div>
                    {!manual && <button type="button" onClick={() => { tap(); setManual(true); }} className="press mx-auto mt-2 flex min-h-[44px] items-center gap-2 px-4 text-[15px] font-bold text-[#e7b25c]"><ArrowRightLeft size={17} />Mám jinou kartu</button>}
                </>
            )}
            {manual && (
                <div className="mt-2 grid animate-ink-in grid-cols-5 gap-2 pb-1">
                    {Array.from({ length: 10 }, (_, index) => index + 1).map(value => (
                        <button key={value} type="button" aria-pressed={value === chosen} onClick={() => pick(value)} className={cx('press flex min-h-[54px] items-center justify-center font-display text-[27px] font-bold leading-none cut-block-alt', value === chosen ? 'bg-fl-primary text-[#17120a]' : 'bg-white/[0.08]')}>{value}</button>
                    ))}
                </div>
            )}
        </Sheet>
    );
};

export default InitiativeSheet;
