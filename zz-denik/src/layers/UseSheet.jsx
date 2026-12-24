/* Použiť vec z batohu: lektvar vypiť, jed natrieť, lampu rozsvietiť. */
import React, { useEffect, useRef, useState } from 'react';
import { effectsOf, LIGHTS } from '../rules/effects.js';
import { afflictionsOf } from '../rules/hazards.js';
import { potionWaste } from '../rules/potions.js';
import { dieSides } from '../rules/rest.js';
import { usableOf } from '../rules/usable.js';
import { weaponTraits } from '../rules/weapons.js';
import { useCatalog } from '../context/CatalogContext.jsx';
import { effectLabel } from '../goods/effects.js';
import { getChar, useChar } from '../state/characters.js';
import { coatWeapon, drink, drinkAntidote, lightUp, useSupplies } from '../state/actions/effects.js';
import { useFightAction } from '../state/actions/combat.js';
import { openLayer } from '../state/ui.js';
import { isEmptyItem } from '../utils/gear.js';
import { itemQty } from '../utils/items.js';
import { buzz, tap } from '../native/haptics.js';
import { playDrink, playStamp } from '../ui/sound.js';
import Flask from '../ui/Flask.jsx';
import Sheet from '../ui/Sheet.jsx';
import RuleText from '../ui/RuleText.jsx';
import { Button, Empty, RowButton, cx } from '../ui/kit.jsx';
import { Backpack, Bow, FlaskConical, HeartPulse, Package, Plus, Sword, Torch } from '../ui/icons.jsx';

const ICON = { venom: FlaskConical, light: Torch, supply: Plus };
export const UseIcon = ({ usable, size = 26 }) => {
    if (usable.kind === 'potion') return <Flask mini tone={usable.potion.tone} style={{ height: size + 6, width: size }} />;
    if (usable.kind === 'venom') return <Flask mini tone="venom" style={{ height: size + 6, width: size }} />;
    const Icon = ICON[usable.kind];
    return <Icon size={size} />;
};

/* Čo sa dá natrieť jedom: čepeľ, hrot alebo strela. */
const poisonable = (weapon) => {
    const traits = weaponTraits(weapon);
    return !traits.blunt || traits.edged || traits.pointed;
};

const Venom = ({ item, venom, close }) => {
    const char = useChar();
    const weapons = (char.weapons || []).map((weapon, index) => ({ weapon, index })).filter(({ weapon }) => !isEmptyItem(weapon) && poisonable(weapon));
    const ills = venom.antidote ? afflictionsOf(char, 'poison').filter(ill => ill.type === venom.type) : [];
    return (
        <>
            <p className="text-[16px] leading-snug"><RuleText>{`Účinnost ${venom.potency}. Vydrží do prvního zásahu, nejdéle čtvrtden. Šíp je otrávený na jeden výstřel.${venom.quick ? ' Natření nestojí akci.' : ' V boji je to dlouhá akce.'}`}</RuleText></p>
            <div className="mt-2 divide-y divide-fl-border/45">
                {ills.map(ill => <RowButton key={ill.id} icon={HeartPulse} title="Vypít jako protijed" text="Jed v těle přestane působit" onClick={() => close(() => drinkAntidote(item.id, ill.id))} arrow={false} />)}
                {weapons.map(({ weapon, index }) => <RowButton key={weapon.id || index} icon={weaponTraits(weapon).ranged ? Bow : Sword} title={weapon.name} text={effectsOf(char, 'venom').some(effect => effect.weapon === weapon.id) ? 'jed už na ní je, natřeš ji znovu' : `bonus ${weapon.bonus || 0}, zranění ${weapon.damage || 1}`} onClick={() => close(() => coatWeapon(item.id, index))} arrow={false} />)}
            </div>
            {weapons.length === 0 && ills.length === 0 && <Empty icon={Sword} title="Není co natřít">Nasaď si sečnou, bodnou nebo střelnou zbraň.</Empty>}
        </>
    );
};

const Potion = ({ potion, text, phase, result }) => {
    const waste = potionWaste(useChar(), potion);
    return (
        <div className="flex flex-col items-center text-center">
            <Flask tone={potion.tone} phase={phase} className="h-[262px] w-[316px] max-w-full" />
            {phase === 'done' ? (
                <div className="mt-1 space-y-2">
                    {result.die && <p className="text-[15px] font-bold text-fl-text-muted">k3 hodila {result.die}</p>}
                    {result.lines.map((line, index) => <p key={line} style={{ animationDelay: `${index * 130}ms` }} className={cx('animate-stamp-in font-display font-semibold leading-tight', index === 0 ? 'text-[30px] text-[#e7b25c]' : 'text-[21px]')}>{line}</p>)}
                </div>
            ) : (
                <>
                    <p className="mt-2 max-w-[330px] text-[18px] leading-snug"><RuleText>{text}</RuleText></p>
                    {waste && <p className="mt-2 text-[15px] font-bold text-[#f0a48e]">{waste}</p>}
                </>
            )}
        </div>
    );
};

const Row = ({ icon, name, count = 1, text, verb, onClick }) => (
    <button type="button" onClick={() => { tap(); onClick(); }} className="press flex min-h-[60px] w-full items-center gap-3 py-2 text-left">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center text-fl-primary">{icon}</span>
        <span className="min-w-0 flex-1"><b className="block text-[17px] leading-tight">{name}{count > 1 && <span className="ml-1.5 font-display text-fl-primary">{count}×</span>}</b>{text && <span className="block text-[14px] leading-snug text-fl-text-muted">{text}</span>}</span>
        <b className="shrink-0 text-[14.5px] text-fl-primary">{verb}</b>
    </button>
);

const Choose = ({ close, onPick }) => {
    const char = useChar();
    const { allItems } = useCatalog();
    const list = (char.inventory || []).map(item => ({ item, usable: usableOf(item) })).filter(({ usable }) => usable);
    const torches = dieSides(char.consumables?.torches);
    const about = (item, usable) => allItems.find(entry => entry.Předmět === item.name.trim())?.Účinek
        || (usable.kind === 'venom' ? 'Na čepel, hrot nebo šíp.' : usable.kind === 'supply' ? `${effectLabel(usable.effect)}.` : '');
    return (
        <>
            {list.length === 0 && !torches && <Empty icon={Backpack} title="Nic takového nemáš">Lektvary, jedy, lampy a jídlo koupíš ve Zboží.</Empty>}
            <ul className="divide-y divide-fl-border/45">
                {list.map(({ item, usable }) => (
                    <li key={item.id}>
                        <Row icon={<UseIcon usable={usable} size={28} />} name={item.name} count={itemQty(item)} text={about(item, usable)} verb={usable.verb} onClick={() => onPick(item, usable)} />
                    </li>
                ))}
                {torches > 0 && <li><Row icon={<Torch size={28} />} name="Pochodeň" text={`Svítí ${LIGHTS.torch.range}, každou směnu hod k${torches}.`} verb="Rozsvítit" onClick={() => close(() => lightUp())} /></li>}
            </ul>
            {char.combat?.active && <Button kind="paper" icon={Package} className="mt-3 w-full" onClick={() => close(() => useFightAction('useItem'))}>Něco jiného, jen zapsat akci</Button>}
        </>
    );
};

const find = (itemId) => (getChar().inventory || []).find(item => item.id === itemId) || null;

const UseSheet = ({ itemId = null, onClose }) => {
    const { allItems } = useCatalog();
    const [item, setItem] = useState(() => find(itemId));
    const [phase, setPhase] = useState('full');
    const [result, setResult] = useState(null);
    const timer = useRef(null);
    useEffect(() => () => clearTimeout(timer.current), []);

    const usable = item && usableOf(item);
    // Svetlo a zásoby sa použijú rovno, bez ďalšej otázky.
    const run = (target, use, close) => {
        if (use.kind === 'light') close(() => lightUp(target.id));
        else if (use.kind === 'supply') close(() => useSupplies(target.id));
        else setItem(target);
    };
    const swallow = () => {
        playDrink();
        tap('medium');
        setResult(drink(item.id));
        setPhase('pour');
        timer.current = setTimeout(() => { setPhase('done'); playStamp(); buzz('success'); }, 1280);
    };
    const leave = () => {
        onClose();
        if (result?.broken) openLayer('broken', { attribute: result.broken, damageType: 'none' });
    };

    if (!item) return <Sheet title="Použít z batohu" onClose={onClose}>{(close) => <Choose close={close} onPick={(target, use) => run(target, use, close)} />}</Sheet>;
    if (usable?.kind === 'venom') return <Sheet title={item.name} subtitle="Na co ho natřeš?" onClose={onClose}>{(close) => <Venom item={item} venom={usable.venom} close={close} />}</Sheet>;
    const potion = usable?.potion;
    if (!potion) return null;
    const left = itemQty(item) - (phase === 'full' ? 0 : 1);
    return (
        <Sheet
            dark
            title={item.name}
            subtitle={left > 0 ? `${phase === 'full' ? 'máš' : 'zbývá'} ${left}` : 'poslední'}
            onClose={leave}
            footer={(close) => (phase === 'full'
                ? <Button kind="ember" size="lg" icon={FlaskConical} className="w-full !min-h-[60px] !text-[20px]" feel={null} onClick={swallow}>{potion.verb}</Button>
                : <Button kind="onDark" size="lg" className="w-full" disabled={phase === 'pour'} onClick={() => close()}>Hotovo</Button>)}
        >
            <Potion potion={potion} text={allItems.find(entry => entry.Předmět === potion.name)?.Účinek || potion.text || ''} phase={phase} result={result} />
        </Sheet>
    );
};

export default UseSheet;
