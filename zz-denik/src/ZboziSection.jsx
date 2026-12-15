import React, { useEffect, useState, useMemo } from 'react';
import { Search, Filter, ArrowUpDown, ShoppingBag, ShoppingCart, Hammer, Clock, Star, Shield, Zap, Sword, Crosshair, Shirt, FlaskConical, HandCoins, Circle, X, Trash2, Check, ChevronDown, ChevronUp, Backpack } from 'lucide-react';
import Card from './components/common/Card';
import SectionHeader from './components/common/SectionHeader';
import MoneyInput from './components/common/MoneyInput';
import { CATEGORY_ORDER, useCatalog } from './context/CatalogContext';
import { registerBackHandler, hapticTick } from './native/platform';
import { calculateBargain, copperToMoney } from './utils/commerce';
import { itemFromCatalog } from './utils/gear';
import { formatCoins, moneyToCopper } from './utils/money';
import { scoreFields } from './utils/search';
import Highlight, { DidYouMean } from './components/common/Highlight';
import { parseWeight } from './utils/items';
import { getTalentRank, isHalfElf } from './utils/talents';
import { effectiveWillpower } from './utils/kin';
import { planCraft } from './utils/crafting';
import CraftingModal from './components/crafting/CraftingModal';

const ALL_CATEGORY = 'Vše';
const BROWSE_STATE_KEY = 'fl_goods_browse_state';

const DEFAULT_BROWSE_STATE = {
    search: '',
    selectedCategories: [ALL_CATEGORY],
    talentFilter: [],
    materialFilter: [],
    weightFilter: [],
    rarityFilter: [],
    zbrojFilter: [],
    damageFilter: [],
    timeFilter: [],
    handsFilter: [],
    manyThingsRank: 0,
    manyThingsWp: null,
    craftableOnly: false,
    showFilters: false,
    sortOrder: 'asc'
};

const loadBrowseState = () => {
    try {
        const saved = JSON.parse(localStorage.getItem(BROWSE_STATE_KEY) || '{}');
        return { ...DEFAULT_BROWSE_STATE, ...saved };
    } catch {
        return DEFAULT_BROWSE_STATE;
    }
};

const CATEGORY_ICONS = {
    [ALL_CATEGORY]: ShoppingBag,
    'Zboží': ShoppingBag,
    'Zbraně nablízko': Sword,
    'Střelné zbraně': Crosshair,
    'Zbroj': Shield,
    'Oblečení': Shirt,
    'Suroviny': Hammer,
    'Lektvary': FlaskConical,
    'Služby': HandCoins
};

const CATEGORY_FILTER_KEYS = {
    [ALL_CATEGORY]: ['weight', 'rarity', 'talent', 'material', 'time', 'zbroj', 'damage', 'hands'],
    'Zboží': ['weight', 'rarity', 'talent', 'material', 'time'],
    'Zbraně nablízko': ['damage', 'hands', 'weight', 'rarity', 'talent'],
    'Střelné zbraně': ['damage', 'hands', 'weight', 'rarity', 'talent'],
    'Zbroj': ['zbroj', 'weight', 'rarity', 'talent'],
    'Oblečení': ['weight', 'rarity', 'talent'],
    'Suroviny': ['material', 'talent', 'time', 'weight', 'rarity'],
    'Lektvary': ['rarity', 'talent', 'material', 'time', 'weight'],
    'Služby': ['rarity', 'time']
};

const QUICK_FILTER_KEYS = {
    [ALL_CATEGORY]: ['weight', 'rarity'],
    'Zboží': ['weight', 'rarity'],
    'Zbraně nablízko': ['damage', 'hands'],
    'Střelné zbraně': ['damage', 'hands'],
    'Zbroj': ['zbroj', 'weight'],
    'Oblečení': ['weight', 'rarity'],
    'Suroviny': ['material', 'talent'],
    'Lektvary': ['rarity', 'talent'],
    'Služby': ['rarity', 'time']
};

/* Talent Cesta mnoha věcí (Kupec): z tlumoku lze vytáhnout zboží (od II. stupně
   i zbraně), nikdy TĚŽKÝ předmět, za cenu max 1 stříbrný (III. stupeň 1 zlatý)
   za každý utracený bod vůle. */
const MANY_THINGS_RANKS = [1, 2, 3];
const MANY_THINGS_MAX_WP = 10;
const MANY_THINGS_RANK_LABELS = { 1: 'I.', 2: 'II.', 3: 'III.' };
const MANY_THINGS_CATEGORIES = {
    1: ['Zboží'],
    2: ['Zboží', 'Zbraně nablízko', 'Střelné zbraně'],
    3: ['Zboží', 'Zbraně nablízko', 'Střelné zbraně']
};
const MANY_THINGS_RANK_HINTS = {
    1: 'Zboží, ne těžké, max 1 stříbrný za bod vůle',
    2: 'Zboží a zbraně, ne těžké, max 1 stříbrný za bod vůle',
    3: 'Zboží a zbraně, ne těžké, max 1 zlatý za bod vůle'
};
const PSYCHIC_POWER_HINTS = {
    1: '1 VŮLE = až 2 stříbrné, 2 VŮLE = 3 stříbrné…',
    2: '1 VŮLE = až 2 stříbrné, 2 VŮLE = 3 stříbrné…',
    3: '1 VŮLE = až 2 zlaté, 2 VŮLE = 3 zlaté…'
};

/* Položka sa dá vyrobiť, ak má vyplnené suroviny (Suroviny alebo Zdroj). */
const BLANK_MATERIALS = ['', '-', '–', '—'];
const hasCraftMaterials = (item) => !BLANK_MATERIALS.includes(String(item?.Suroviny || item?.Zdroj || '').trim());

/* „Můžu vyrobit“: postava má talent a všetky suroviny na 1 kus v batohu
   (pri „X nebo Y“ stačí ktorákoľvek varianta). Recept so surovinou, ktorú appka
   nevie overiť (ručná), sem nepatrí – tlačidlo Vyrobit však ostáva. */
const canCraftNow = (char, item, catalog) => {
    if (!hasCraftMaterials(item)) return false;
    let choices = {};
    let plan = planCraft({ char, recipe: item, catalog, quantity: 1, choices });
    if (plan.reasons.some(reason => reason.startsWith('Chybí talent') || reason.startsWith('Talent '))) return false;
    for (const component of plan.components) {
        if ((!component.manual && component.ok) || component.options.length < 2) continue;
        for (let optionIndex = 0; optionIndex < component.options.length; optionIndex += 1) {
            if (optionIndex === component.optionIndex) continue;
            const candidate = planCraft({ char, recipe: item, catalog, quantity: 1, choices: { ...choices, [component.index]: optionIndex } });
            const tried = candidate.components[component.index];
            if (tried && !tried.manual && tried.ok) {
                choices = { ...choices, [component.index]: optionIndex };
                plan = candidate;
                break;
            }
        }
    }
    return plan.components.length > 0 && plan.components.every(component => !component.manual && component.ok);
};

const scoreGoods = (query, item) => scoreFields(query, [
    { text: item.Předmět, weight: 1 },
    { text: item.Vlastnosti, weight: 0.5 },
    { text: item.Účinek, weight: 0.4 },
    { text: item.Poznámky, weight: 0.3 },
    { text: item.Category, weight: 0.3 }
]);

const getCopperValue = (price) => {
    if (!price) return 0;
    let val = price.value;
    if (price.currency === 'gold') val *= 100;
    if (price.currency === 'silver') val *= 10;
    return val;
};

// Kolik bodů vůle stojí vytažení předmětu z tlumoku; null = pro daný stupeň nedostupné.
// Půlelfovi (Duševní síla) se první utracený bod počítá za dva.
const getManyThingsWpCost = (item, rank, psychicPower = false) => {
    if (!rank || !MANY_THINGS_CATEGORIES[rank].includes(item.Category)) return null;
    if (parseWeight(item.Váha) >= 2) return null;
    const copper = getCopperValue(item.price);
    if (!item.price || !(copper > 0)) return null;
    const copperPerWp = rank >= 3 ? 100 : 10;
    const neededWp = Math.ceil(copper / copperPerWp - 1e-9);
    let cost = 1;
    while (effectiveWillpower(cost, psychicPower) < neededWp) cost += 1;
    return cost <= MANY_THINGS_MAX_WP ? cost : null;
};

const formatPrice = (copperTotal) => {
    if (copperTotal === 0) return { value: 0, currency: 'copper' };
    if (copperTotal >= 100 && copperTotal % 100 === 0) return { value: copperTotal / 100, currency: 'gold' };
    if (copperTotal >= 10 && copperTotal % 10 === 0) return { value: copperTotal / 10, currency: 'silver' };
    return { value: copperTotal, currency: 'copper' };
};

const PriceDisplay = ({ price, cena, size = 'sm' }) => {
    const iconSize = size === 'lg' ? 14 : 10;
    return (
        <div className={`flex items-center gap-1 font-mono font-bold ${size === 'lg' ? 'text-base' : 'text-sm'}`}>
            {price ? (
                <>
                    <span>{price.value}</span>
                    <Circle
                        size={iconSize}
                        className={`fill-current ${price.currency === 'gold' ? 'text-[#FFD700]' : price.currency === 'copper' ? 'text-[#9E6649]' : 'text-gray-400'}`}
                    />
                    {price.per && <span className="font-sans text-[10px] font-normal text-fl-text-muted">{price.per}</span>}
                </>
            ) : (
                <span>{cena}</span>
            )}
        </div>
    );
};

// Cart Panel Component
const CartPanel = ({ cart, removeFromCart, incrementCart, completelyRemoveCart, clearCart, onBuyToInventory, char, onBargain }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [agreedPrice, setAgreedPrice] = useState({ gold: 0, silver: 0, copper: 0 });
    const [bargainSpent, setBargainSpent] = useState(1);
    const [bargain, setBargain] = useState(null);
    const treasureRank = getTalentRank(char, 'kupec-cesta-pokladu');
    const bargainTalentName = 'Cesta pokladu';
    const availableWillpower = Math.max(0, Number(char?.willpower) || 0);
    const halfElf = isHalfElf(char);

    // Systémové Späť zatvorí rozbalený košík namiesto opustenia sekcie
    useEffect(() => {
        if (!isOpen) return undefined;
        return registerBackHandler(() => setIsOpen(false));
    }, [isOpen]);

    const totalCopper = useMemo(() => {
        return cart.reduce((sum, item) => sum + getCopperValue(item.price) * item.qty, 0);
    }, [cart]);

    const totalPrice = formatPrice(totalCopper);
    const itemCount = cart.reduce((sum, item) => sum + item.qty, 0);
    // Sleva končí na 80 % (4 účinné body); půlelfovi k tomu stačí 3 utracené.
    const maxBargainSpent = Math.min(availableWillpower, halfElf ? 3 : 4);

    useEffect(() => {
        if (cart.length > 0) return;
        setAgreedPrice({ gold: 0, silver: 0, copper: 0 });
        setBargainSpent(1);
        setBargain(null);
        setIsOpen(false);
    }, [cart.length]);

    useEffect(() => {
        if (!bargain) return;
        const nextBargain = calculateBargain({
            totalCopper,
            spent: bargain.spent,
            halfElf
        });
        setBargain(nextBargain);
        setAgreedPrice(copperToMoney(nextBargain.discountedCopper));
    }, [totalCopper]);

    const applyBargain = () => {
        if (bargain || treasureRank < 1 || bargainSpent < 1 || bargainSpent > maxBargainSpent) return;
        const nextBargain = calculateBargain({ totalCopper, spent: bargainSpent, halfElf });
        if (!onBargain?.(nextBargain.spent, nextBargain.discountPercent, bargainTalentName)) return;
        setBargain(nextBargain);
        setAgreedPrice(copperToMoney(nextBargain.discountedCopper));
        hapticTick(20);
    };

    // Platí se dohodnutá cena; když není vyplněná, katalogová (po případné slevě).
    const agreedCopper = moneyToCopper(agreedPrice);
    const payCopper = agreedCopper > 0 ? agreedCopper : (bargain ? bargain.discountedCopper : totalCopper);

    const handleCheckout = () => {
        const purchased = cart.flatMap(item => Array.from({ length: item.qty }, () => item));
        if (!onBuyToInventory?.(purchased, payCopper)) return;
        clearCart();
        setAgreedPrice({ gold: 0, silver: 0, copper: 0 });
        setIsOpen(false);
        hapticTick(25);
    };

    if (cart.length === 0) return null;

    return (
        <div className="floating-cart-panel fixed left-0 right-0 z-40 px-4 max-w-3xl mx-auto">
            {!isOpen && (
                <button
                    onClick={() => setIsOpen(true)}
                    aria-expanded={false}
                    className="w-full min-h-14 bg-fl-nav text-white py-3 px-4 rounded-2xl shadow-xl border border-fl-primary flex items-center justify-between hover:bg-fl-nav-hover active:bg-fl-nav-hover transition-colors animate-in fade-in slide-in-from-bottom-2 duration-200"
                >
                    <div className="flex items-center gap-3">
                        <div className="relative" aria-hidden="true">
                            <ShoppingCart size={22} />
                            <span className="absolute -top-2 -right-2 bg-fl-primary text-white text-[10px] font-bold rounded-full w-5 h-5 flex items-center justify-center">
                                {itemCount}
                            </span>
                        </div>
                        <span className="font-bold uppercase text-sm tracking-wider">Košík ({itemCount})</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <PriceDisplay price={totalPrice} size="lg" />
                        <ChevronUp size={18} aria-hidden="true" />
                    </div>
                </button>
            )}

            {isOpen && (
                <div
                    className="bg-fl-card border border-fl-primary rounded-lg shadow-2xl overflow-hidden flex flex-col"
                    style={{ maxHeight: 'calc(100dvh - env(safe-area-inset-bottom) - 7.5rem)' }}
                >
                    <div className="bg-fl-nav p-2 pl-3 flex items-center justify-between">
                        <div className="flex items-center gap-2 text-white">
                            <ShoppingCart size={20} aria-hidden="true" />
                            <span className="font-bold uppercase text-sm tracking-wider">Košík ({itemCount})</span>
                        </div>
                        <div className="flex items-center gap-1">
                            <button onClick={clearCart} aria-label="Vysypat košík" className="flex h-11 w-11 items-center justify-center rounded-full text-red-400 hover:text-red-300 hover:bg-white/10 active:bg-white/10 transition-colors" title="Vysypat košík">
                                <Trash2 size={18} />
                            </button>
                            <button onClick={() => setIsOpen(false)} aria-label="Sbalit košík" className="flex h-11 w-11 items-center justify-center rounded-full text-white hover:text-fl-primary hover:bg-white/10 active:bg-white/10 transition-colors">
                                <ChevronDown size={20} />
                            </button>
                        </div>
                    </div>

                    <div className="min-h-0 flex-1 max-h-56 overflow-y-auto overscroll-contain p-3 space-y-2">
                        {cart.map((item, idx) => (
                            <div key={idx} className="flex items-center justify-between bg-fl-paper-bright p-2 rounded-lg border border-fl-paper text-sm">
                                <div className="flex-1 min-w-0">
                                    <span className="font-bold text-fl-surface truncate block">{item.Předmět}</span>
                                    <span className="text-[10px] text-fl-text-muted">
                                        {item.qty > 1 ? `${item.qty}× ` : ''}
                                        <PriceDisplay price={item.price} cena={item.Cena} />
                                    </span>
                                </div>
                                <div className="flex items-center gap-2 ml-2">
                                    <div className="flex items-center bg-fl-paper-light rounded-lg border border-fl-border overflow-hidden">
                                        <button onClick={() => removeFromCart(idx)} aria-label={`Ubrat ${item.Předmět}`} className="h-10 w-10 flex items-center justify-center text-fl-primary hover:bg-fl-primary hover:text-white active:bg-fl-primary active:text-white transition-colors">−</button>
                                        <span className="text-xs font-bold w-5 text-center tabular-nums">{item.qty}</span>
                                        <button onClick={() => incrementCart(idx)} aria-label={`Přidat ${item.Předmět}`} className="h-10 w-10 flex items-center justify-center text-fl-primary hover:bg-fl-primary hover:text-white active:bg-fl-primary active:text-white transition-colors">+</button>
                                    </div>
                                    <div className="text-right flex items-center gap-1">
                                        <PriceDisplay price={item.price ? { ...item.price, value: item.price.value * item.qty } : null} cena={item.Cena} />
                                        <button onClick={() => completelyRemoveCart(idx)} aria-label={`Odstranit ${item.Předmět} z košíku`} className="flex h-10 w-10 items-center justify-center rounded-lg text-red-500 hover:text-red-700 hover:bg-red-900/15 active:bg-red-900/15 transition-colors">
                                            <X size={14} />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="p-3 border-t border-fl-paper space-y-3">
                        <div className="flex items-center justify-between text-sm">
                            <span className="text-fl-text-muted font-bold uppercase text-xs">Katalogová cena:</span>
                            <div className="bg-fl-paper-light px-3 py-1 rounded border border-fl-paper">
                                <PriceDisplay price={totalPrice} size="lg" />
                            </div>
                        </div>

                        {treasureRank > 0 && (
                            <div className="rounded-lg border border-fl-primary/30 bg-fl-primary/10 p-3">
                                <div className="mb-2 flex items-center justify-between gap-3">
                                    <div>
                                        <p className="text-xs font-bold uppercase tracking-wider text-fl-primary">Smlouvat — {bargainTalentName}</p>
                                        <p className="text-xs text-fl-text-muted">
                                            1 vůle = sleva 20 %, maximálně 80 %.
                                            {halfElf ? ' Půlelf: první bod vůle se počítá za dva.' : ''}
                                        </p>
                                    </div>
                                    <span className="shrink-0 rounded-full bg-fl-paper px-3 py-1 text-xs font-bold text-fl-primary">
                                        Vůle {availableWillpower}
                                    </span>
                                </div>
                                {bargain ? (
                                    <div className="flex items-center justify-between gap-3 rounded-lg border border-green-700/30 bg-green-900/10 p-3 text-sm">
                                        <span className="font-bold text-green-800 dark:text-green-300">
                                            Sleva {bargain.discountPercent} % za {bargain.spent} {bargain.spent === 1 ? 'vůli' : 'vůle'}
                                        </span>
                                        <PriceDisplay price={formatPrice(bargain.discountedCopper)} size="lg" />
                                    </div>
                                ) : (
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="number"
                                            min="1"
                                            max={maxBargainSpent}
                                            value={Math.min(bargainSpent, Math.max(1, maxBargainSpent))}
                                            onChange={event => setBargainSpent(Math.max(1, Math.min(maxBargainSpent, Number(event.target.value) || 1)))}
                                            disabled={maxBargainSpent < 1}
                                            aria-label="Vůle utracená za smlouvání"
                                            className="min-h-12 w-20 rounded-lg border border-fl-border bg-fl-paper-bright px-3 text-center text-lg font-bold text-fl-surface outline-none focus:border-fl-primary disabled:opacity-40"
                                        />
                                        <button
                                            type="button"
                                            onClick={applyBargain}
                                            disabled={maxBargainSpent < 1}
                                            className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-fl-primary px-3 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-fl-primary-hover disabled:cursor-not-allowed disabled:opacity-40"
                                        >
                                            <HandCoins size={17} /> Použít slevu
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="flex flex-col gap-1">
                            <label className="text-xs text-fl-text-muted font-bold uppercase">Dohodnutá cena:</label>
                            <MoneyInput money={agreedPrice} onChange={setAgreedPrice} />
                        </div>

                        <button
                            onClick={handleCheckout}
                            className="w-full min-h-12 py-3 bg-green-700 dark:bg-green-800 text-white hover:bg-green-800 dark:hover:bg-green-700 rounded-xl font-bold uppercase text-sm tracking-wider flex items-center justify-center gap-2 transition-all active:scale-[0.98] shadow-md"
                        >
                            <Check size={18} aria-hidden="true" />
                            {payCopper > 0 ? `Zaplatit ${formatCoins(payCopper)} a přidat do batohu` : 'Přidat vše do batohu'}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

const toggleSelection = (selectedValues, value) => (
    selectedValues.includes(value)
        ? selectedValues.filter(item => item !== value)
        : [...selectedValues, value]
);

const materialMatchesCategory = (materialText, category) => {
    const s = (materialText || '').toLowerCase();
    if (category === 'Železo/Ocel') return s.includes('želez') || s.includes('ocel');
    if (category === 'Dřevo') return s.includes('dřev');
    if (category === 'Kůže/Useň') return s.includes('usn') || s.includes('kůž') || s.includes('kúž');
    if (category === 'Látka/Příze') return s.includes('látk') || s.includes('příz');
    if (category === 'Zlato') return s.includes('zlat');
    if (category === 'Stříbro') return s.includes('stříb');
    if (category === 'Byliny') return s.includes('bylin') || s.includes('rostlin');
    if (category === 'Kámen/Písek') return s.includes('kám') || s.includes('kamen') || s.includes('písek');
    if (category === 'Živočišná (maso/kosti)') return s.includes('maso') || s.includes('tuk') || s.includes('kost') || s.includes('roh');
    return false;
};

const FilterPillGroup = ({ label, icon: Icon, options, selectedValues, onToggle, onClear }) => {
    if (!options || options.length === 0) return null;

    const stopSwipePropagation = (e) => e.stopPropagation();

    return (
        <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-fl-primary">
                <Icon size={12} />
                <span>{label}</span>
            </div>
            <div
                className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide -mx-1 px-1"
                onTouchStart={stopSwipePropagation}
                onTouchMove={stopSwipePropagation}
            >
                <button
                    type="button"
                    onClick={onClear}
                    aria-pressed={selectedValues.length === 0}
                    className={`min-h-10 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-colors active:opacity-80 ${
                        selectedValues.length === 0
                            ? 'bg-fl-primary text-white border-fl-primary'
                            : 'bg-fl-paper text-fl-text-muted border-fl-border hover:bg-fl-border hover:text-fl-surface'
                    }`}
                >
                    Vše
                </button>
                {options.map(option => {
                    const isSelected = selectedValues.includes(option);
                    return (
                        <button
                            key={option}
                            type="button"
                            onClick={() => onToggle(option)}
                            aria-pressed={isSelected}
                            className={`min-h-10 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-colors active:opacity-80 ${
                                isSelected
                                    ? 'bg-fl-nav text-white border-fl-nav-hover'
                                    : 'bg-fl-paper-bright text-fl-surface border-fl-border hover:bg-fl-paper hover:border-fl-primary'
                            }`}
                        >
                            {option}
                        </button>
                    );
                })}
            </div>
        </div>
    );
};

const pillClass = (isSelected) => `min-h-10 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-colors active:opacity-80 ${
    isSelected
        ? 'bg-fl-primary text-white border-fl-primary'
        : 'bg-fl-paper-bright text-fl-surface border-fl-border hover:bg-fl-paper hover:border-fl-primary'
}`;

const ManyThingsFilter = ({ rank, wp, characterRank, willpower, psychicPower, wpOptions, onRankChange, onWpChange }) => {
    const stopSwipePropagation = (e) => e.stopPropagation();
    const swipeGuard = { onTouchStart: stopSwipePropagation, onTouchMove: stopSwipePropagation };

    return (
        <div className={`flex flex-col gap-2 rounded-lg border p-2.5 ${rank > 0 ? 'border-fl-primary bg-fl-primary/5' : 'border-fl-paper'}`}>
            <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-fl-primary">
                    <Backpack size={12} aria-hidden="true" />
                    <span>Cesta mnoha věcí</span>
                </div>
                {characterRank > 0 && (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-fl-text-muted">
                        Tvůj stupeň: {MANY_THINGS_RANK_LABELS[characterRank]}
                    </span>
                )}
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide -mx-1 px-1" role="group" aria-label="Stupeň talentu Cesta mnoha věcí" {...swipeGuard}>
                <button type="button" onClick={() => onRankChange(0)} aria-pressed={rank === 0} className={pillClass(rank === 0)}>
                    Vypnuto
                </button>
                {MANY_THINGS_RANKS.map(value => (
                    <button
                        key={value}
                        type="button"
                        onClick={() => onRankChange(value)}
                        aria-pressed={rank === value}
                        className={pillClass(rank === value)}
                    >
                        {MANY_THINGS_RANK_LABELS[value]} stupeň{value === characterRank ? ' ★' : ''}
                    </button>
                ))}
            </div>
            {rank > 0 && (
                <>
                    <p className="text-[11px] text-fl-text-muted">{MANY_THINGS_RANK_HINTS[rank]}.</p>
                    {psychicPower && (
                        <p className="text-[11px] text-fl-text-muted">
                            <span className="font-bold text-fl-primary">Půlelf – Duševní síla:</span> první bod vůle se počítá za dva ({PSYCHIC_POWER_HINTS[rank]}).
                        </p>
                    )}
                    <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-fl-primary">
                        <Zap size={12} aria-hidden="true" />
                        <span>Utratím vůle</span>
                        {Number.isFinite(willpower) && (
                            <span className="font-normal normal-case tracking-normal text-fl-text-muted">(máš {willpower})</span>
                        )}
                    </div>
                    <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide -mx-1 px-1" role="group" aria-label="Počet bodů vůle" {...swipeGuard}>
                        <button type="button" onClick={() => onWpChange(null)} aria-pressed={wp === null} className={pillClass(wp === null)}>
                            Libovolně
                        </button>
                        {wpOptions.map(value => (
                            <button
                                key={value}
                                type="button"
                                onClick={() => onWpChange(value)}
                                aria-pressed={wp === value}
                                className={`${pillClass(wp === value)} min-w-10 ${Number.isFinite(willpower) && value > willpower && wp !== value ? 'opacity-50' : ''}`}
                            >
                                {value}
                            </button>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
};

const ZboziSection = ({ addItemToInventory, equipItem, onBuyToInventory, char, onBargain, onCraft, manyThingsCharacterRank = 0, willpower = null, psychicPower = false }) => {
    const { itemsByCategory, allItems } = useCatalog();
    const [initialBrowseState] = useState(loadBrowseState);
    const [search, setSearch] = useState(initialBrowseState.search);
    const [selectedCategories, setSelectedCategories] = useState(initialBrowseState.selectedCategories);
    const [talentFilter, setTalentFilter] = useState(initialBrowseState.talentFilter);
    const [materialFilter, setMaterialFilter] = useState(initialBrowseState.materialFilter);
    const [weightFilter, setWeightFilter] = useState(initialBrowseState.weightFilter);
    const [rarityFilter, setRarityFilter] = useState(initialBrowseState.rarityFilter);
    const [zbrojFilter, setZbrojFilter] = useState(initialBrowseState.zbrojFilter);
    const [damageFilter, setDamageFilter] = useState(initialBrowseState.damageFilter);
    const [timeFilter, setTimeFilter] = useState(initialBrowseState.timeFilter);
    const [handsFilter, setHandsFilter] = useState(initialBrowseState.handsFilter);
    const [manyThingsRank, setManyThingsRank] = useState(initialBrowseState.manyThingsRank);
    const [manyThingsWp, setManyThingsWp] = useState(initialBrowseState.manyThingsWp);
    const [craftableOnly, setCraftableOnly] = useState(Boolean(initialBrowseState.craftableOnly));
    const [craftRecipe, setCraftRecipe] = useState(null);
    const canCraft = Boolean(onCraft && char);
    const craftFilterOn = canCraft && craftableOnly;
    const [expandedItems, setExpandedItems] = useState({});
    const [showCategories, setShowCategories] = useState(false);
    const [showFilters, setShowFilters] = useState(initialBrowseState.showFilters);
    const [sortOrder, setSortOrder] = useState(initialBrowseState.sortOrder);
    const [cart, setCart] = useState([]);

    useEffect(() => {
        localStorage.setItem(BROWSE_STATE_KEY, JSON.stringify({
            search,
            selectedCategories,
            talentFilter,
            materialFilter,
            weightFilter,
            rarityFilter,
            zbrojFilter,
            damageFilter,
            timeFilter,
            handsFilter,
            manyThingsRank,
            manyThingsWp,
            craftableOnly,
            showFilters,
            sortOrder
        }));
    }, [search, selectedCategories, talentFilter, materialFilter, weightFilter, rarityFilter, zbrojFilter, damageFilter, timeFilter, handsFilter, manyThingsRank, manyThingsWp, craftableOnly, showFilters, sortOrder]);

    const addToCart = (item) => {
        setCart(prev => {
            const existing = prev.findIndex(c => c.Předmět === item.Předmět);
            if (existing !== -1) {
                const updated = [...prev];
                updated[existing] = { ...updated[existing], qty: updated[existing].qty + 1 };
                return updated;
            }
            return [...prev, { ...item, qty: 1 }];
        });
    };

    const removeFromCart = (index) => {
        setCart(prev => {
            const updated = [...prev];
            if (updated[index].qty > 1) {
                updated[index] = { ...updated[index], qty: updated[index].qty - 1 };
            } else {
                updated.splice(index, 1);
            }
            return updated;
        });
    };

    const incrementCart = (index) => {
        setCart(prev => {
            const updated = [...prev];
            updated[index] = { ...updated[index], qty: updated[index].qty + 1 };
            return updated;
        });
    };

    const completelyRemoveCart = (index) => {
        setCart(prev => {
            const updated = [...prev];
            updated.splice(index, 1);
            return updated;
        });
    };

    const clearCart = () => setCart([]);

    const toggleExpand = (name) => {
        setExpandedItems(prev => ({
            ...prev,
            [name]: !prev[name]
        }));
    };

    const dataMap = useMemo(() => ({
        [ALL_CATEGORY]: allItems,
        ...itemsByCategory
    }), [allItems, itemsByCategory]);

    const categories = useMemo(() => {
        const importedCategories = Object.keys(itemsByCategory).filter(id => !CATEGORY_ORDER.includes(id)).sort();
        return [ALL_CATEGORY, ...CATEGORY_ORDER, ...importedCategories].map(id => ({
            id,
            icon: CATEGORY_ICONS[id] || ShoppingBag,
            count: (dataMap[id] || []).filter(item => item.Předmět !== 'Předmět').length
        }));
    }, [dataMap, itemsByCategory]);

    const currentData = useMemo(() => {
        if (selectedCategories.includes(ALL_CATEGORY)) return dataMap[ALL_CATEGORY] || [];
        return selectedCategories.flatMap(category => dataMap[category] || []);
    }, [dataMap, selectedCategories]);

    const talents = useMemo(() => {
        const values = new Set(currentData.map(item => item.Talent).filter(Boolean).filter(t => t !== '–'));
        return Array.from(values).sort();
    }, [currentData]);

    const materials = useMemo(() => {
        const mats = new Set();
        currentData.forEach(item => {
            if (item.Suroviny && item.Suroviny !== '–') {
                const s = item.Suroviny.toLowerCase();
                if (s.includes('želez') || s.includes('ocel')) mats.add('Železo/Ocel');
                if (s.includes('dřev')) mats.add('Dřevo');
                if (s.includes('usn') || s.includes('kúž') || s.includes('kůž')) mats.add('Kůže/Useň');
                if (s.includes('látk') || s.includes('příz')) mats.add('Látka/Příze');
                if (s.includes('zlat')) mats.add('Zlato');
                if (s.includes('stříb')) mats.add('Stříbro');
                if (s.includes('bylin') || s.includes('rostlin')) mats.add('Byliny');
                if (s.includes('kám') || s.includes('kamen') || s.includes('písek')) mats.add('Kámen/Písek');
                if (s.includes('maso') || s.includes('tuk') || s.includes('kost') || s.includes('roh')) mats.add('Živočišná (maso/kosti)');
            }
        });
        return Array.from(mats).sort();
    }, [currentData]);

    const weights = useMemo(() => {
        const values = new Set(currentData.map(item => item.Váha).filter(Boolean).filter(t => t !== '–' && t !== '-'));
        return Array.from(values).sort((a, b) => {
            const getRank = (s) => {
                const l = s.toLowerCase();
                if (l.includes('drobn')) return 1;
                if (l.includes('lehk')) return 2;
                if (l.includes('norm')) return 3;
                if (l.includes('těžk')) return 4;
                return 5;
            };
            return getRank(a) - getRank(b);
        });
    }, [currentData]);

    const rarities = useMemo(() => {
        const values = new Set(currentData.map(item => item.Dostupnost).filter(Boolean).filter(t => t !== '–' && t !== '-'));
        return Array.from(values).sort((a, b) => {
            const sA = a.toLowerCase();
            const sB = b.toLowerCase();
            const getRank = (s) => {
                if (s.includes('běžn')) return 1;
                if (s.includes('neobvyk')) return 2;
                if (s.includes('vzácn')) return 3;
                if (s.includes('epick')) return 4;
                return 5;
            };
            return getRank(sA) - getRank(sB);
        });
    }, [currentData]);

    const zbrojValues = useMemo(() => {
        const values = new Set(currentData.map(item => item.Zbroj).filter(Boolean).filter(t => t !== '–' && t !== '-'));
        return Array.from(values).sort((a, b) => parseInt(a) - parseInt(b));
    }, [currentData]);

    const damages = useMemo(() => {
        const values = new Set(currentData.map(item => item.Zranění).filter(Boolean).filter(t => t !== '–' && t !== '-'));
        return Array.from(values).sort((a, b) => parseInt(a) - parseInt(b));
    }, [currentData]);

    const hands = useMemo(() => {
        const values = new Set(currentData.map(item => item.Ruce).filter(Boolean).filter(t => t !== '–' && t !== '-'));
        return Array.from(values).sort();
    }, [currentData]);

    const times = useMemo(() => {
        const values = new Set(currentData.map(item => item.Čas).filter(Boolean).filter(t => t !== '–' && t !== '-'));
        return Array.from(values).sort((a, b) => {
            const getRank = (str) => {
                const s = String(str).toLowerCase();
                if (s.includes('čtvrt')) return 1;
                if (s.includes('den') || s.includes('dny')) return 2;
                if (s.includes('týden') || s.includes('týdny')) return 3;
                return 4;
            };
            return getRank(a) - getRank(b);
        });
    }, [currentData]);

    const activeFilterCount =
        talentFilter.length +
        materialFilter.length +
        weightFilter.length +
        rarityFilter.length +
        zbrojFilter.length +
        damageFilter.length +
        handsFilter.length +
        timeFilter.length +
        (manyThingsRank > 0 ? 1 : 0) +
        (craftFilterOn ? 1 : 0);

    const resetFilters = () => {
        setTalentFilter([]);
        setMaterialFilter([]);
        setWeightFilter([]);
        setRarityFilter([]);
        setZbrojFilter([]);
        setDamageFilter([]);
        setHandsFilter([]);
        setTimeFilter([]);
        setManyThingsRank(0);
        setManyThingsWp(null);
        setCraftableOnly(false);
    };

    // Položky, ktoré postava teraz dokáže vyrobiť (počíta sa len pri zapnutom filtri).
    const craftableSet = useMemo(() => {
        if (!craftFilterOn) return null;
        return new Set(allItems.filter(item => canCraftNow(char, item, allItems)));
    }, [craftFilterOn, char, allItems]);

    const filteredData = useMemo(() => {
        let data = [...currentData];
        const searchScores = new Map();

        data = data.filter(item => {
            if (item.Předmět === 'Předmět') return false;

            // Hľadanie bez diakritiky a s toleranciou preklepov; názov má prednosť pred popisom.
            const score = search.trim() ? scoreGoods(search, item) : 1;
            searchScores.set(item, score);
            const matchesSearch = score > 0;

            const matchesTalent = talentFilter.length === 0 || talentFilter.some(value => item.Talent && item.Talent.includes(value));
            const matchesWeight = weightFilter.length === 0 || weightFilter.includes(item.Váha);
            const matchesRarity = rarityFilter.length === 0 || rarityFilter.includes(item.Dostupnost);
            const matchesZbroj = zbrojFilter.length === 0 || zbrojFilter.includes(item.Zbroj);
            const matchesDamage = damageFilter.length === 0 || damageFilter.includes(item.Zranění);
            const matchesHands = handsFilter.length === 0 || handsFilter.includes(item.Ruce);
            const matchesTime = timeFilter.length === 0 || timeFilter.includes(item.Čas);
            const matchesMaterial = materialFilter.length === 0 || materialFilter.some(category => materialMatchesCategory(item.Suroviny, category));
            const manyThingsCost = getManyThingsWpCost(item, manyThingsRank, psychicPower);
            const matchesManyThings = manyThingsRank === 0 ||
                (manyThingsCost !== null && (manyThingsWp === null || manyThingsCost <= manyThingsWp));
            const matchesCraftable = !craftableSet || craftableSet.has(item);

            return matchesSearch && matchesTalent && matchesWeight && matchesRarity && matchesMaterial &&
                   matchesZbroj && matchesDamage && matchesHands && matchesTime && matchesManyThings && matchesCraftable;
        });

        // Pri hľadaní najprv silné zhody (hlavne v názve), v rámci nich podľa ceny.
        const bestScore = Math.max(0, ...searchScores.values());
        const tier = (item) => (search.trim() && searchScores.get(item) < bestScore * 0.9 ? 1 : 0);
        data.sort((a, b) => {
            const tierDiff = tier(a) - tier(b);
            if (tierDiff !== 0) return tierDiff;
            const valA = getCopperValue(a.price);
            const valB = getCopperValue(b.price);
            return sortOrder === 'asc' ? valA - valB : valB - valA;
        });

        return data;
    }, [search, currentData, talentFilter, sortOrder, materialFilter, weightFilter, rarityFilter, zbrojFilter, damageFilter, handsFilter, timeFilter, manyThingsRank, manyThingsWp, psychicPower, craftableSet]);

    // Keď v zvolených kategóriách nič nie je, koľko by sa našlo vo všetkých.
    const otherCategoryMatches = useMemo(() => {
        if (!search.trim() || filteredData.length > 0 || selectedCategories.includes(ALL_CATEGORY)) return 0;
        return (dataMap[ALL_CATEGORY] || []).filter(item => item.Předmět && scoreGoods(search, item) > 0).length;
    }, [search, filteredData.length, selectedCategories, dataMap]);

    const filterGroups = [
        { key: 'talent', label: 'Talent', icon: Star, selectedValues: talentFilter, setter: setTalentFilter, options: talents },
        { key: 'material', label: 'Suroviny', icon: Hammer, selectedValues: materialFilter, setter: setMaterialFilter, options: materials },
        { key: 'weight', label: 'Váha', icon: Shield, selectedValues: weightFilter, setter: setWeightFilter, options: weights },
        { key: 'rarity', label: 'Dostupnost', icon: Clock, selectedValues: rarityFilter, setter: setRarityFilter, options: rarities },
        { key: 'zbroj', label: 'Zbroj', icon: Shield, selectedValues: zbrojFilter, setter: setZbrojFilter, options: zbrojValues },
        { key: 'damage', label: 'Zranění', icon: Sword, selectedValues: damageFilter, setter: setDamageFilter, options: damages },
        { key: 'time', label: 'Výroba (Čas)', icon: Clock, selectedValues: timeFilter, setter: setTimeFilter, options: times },
        { key: 'hands', label: 'Ruce', icon: HandCoins, selectedValues: handsFilter, setter: setHandsFilter, options: hands }
    ].filter(group => {
        const allowedKeys = new Set(selectedCategories.flatMap(category => CATEGORY_FILTER_KEYS[category] || CATEGORY_FILTER_KEYS[ALL_CATEGORY]));
        return group.options.length > 0 && allowedKeys.has(group.key);
    });

    const quickKeys = new Set(selectedCategories.flatMap(category => QUICK_FILTER_KEYS[category] || QUICK_FILTER_KEYS[ALL_CATEGORY]));
    const quickFilterGroups = filterGroups.filter(group => quickKeys.has(group.key));
    const additionalFilterGroups = filterGroups.filter(group => !quickKeys.has(group.key));
    const activeFilterChips = [
        ...(craftFilterOn ? [{
            key: 'craftable',
            label: 'Můžu vyrobit',
            remove: () => setCraftableOnly(false)
        }] : []),
        ...(manyThingsRank > 0 ? [{
            key: 'many-things',
            label: `Cesta mnoha věcí ${MANY_THINGS_RANK_LABELS[manyThingsRank]}${manyThingsWp !== null ? ` · ${manyThingsWp} VŮLE` : ''}`,
            remove: () => { setManyThingsRank(0); setManyThingsWp(null); }
        }] : []),
        ...filterGroups.flatMap(group => group.selectedValues.map(value => ({
            key: `${group.key}-${value}`,
            label: value,
            remove: () => group.setter(prev => prev.filter(item => item !== value))
        })))
    ];
    const showManyThingsFilter = manyThingsRank > 0 || selectedCategories.some(category =>
        category === ALL_CATEGORY || MANY_THINGS_CATEGORIES[3].includes(category)
    );
    const manyThingsWpOptions = Array.from({ length: MANY_THINGS_MAX_WP }, (_, index) => index + 1);
    const categoryLabel = selectedCategories.includes(ALL_CATEGORY)
        ? ALL_CATEGORY
        : selectedCategories.join(', ');
    const selectedItemCount = currentData.filter(item => item.Předmět !== 'Předmět').length;
    const ActiveCategoryIcon = selectedCategories.length === 1
        ? CATEGORY_ICONS[selectedCategories[0]] || ShoppingBag
        : ShoppingBag;

    const toggleCategory = (category) => {
        setSelectedCategories(prev => {
            if (category === ALL_CATEGORY) return [ALL_CATEGORY];
            const withoutAll = prev.filter(item => item !== ALL_CATEGORY);
            const next = withoutAll.includes(category)
                ? withoutAll.filter(item => item !== category)
                : [...withoutAll, category];
            return next.length > 0 ? next : [ALL_CATEGORY];
        });
    };

    return (
        <section id="zbozi-section" className={`scroll-mt-20 animate-in fade-in slide-in-from-bottom-4 duration-500 ${cart.length > 0 ? 'pb-[34rem]' : ''}`}>
            <SectionHeader title="Zboží a Služby" icon={ShoppingBag} />

            <div className="mb-4">
                <button
                    type="button"
                    onClick={() => setShowCategories(prev => !prev)}
                    className="w-full flex items-center justify-between gap-3 rounded-lg border border-fl-primary bg-fl-card p-3 text-left shadow-md transition-colors hover:bg-fl-paper"
                >
                    <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-fl-primary/15 text-fl-primary">
                            <ActiveCategoryIcon size={21} />
                        </div>
                        <div className="min-w-0">
                            <div className="text-[10px] font-bold uppercase tracking-widest text-fl-text-muted">Kategorie</div>
                            <div className="truncate font-serif text-lg font-bold text-fl-surface">{categoryLabel}</div>
                        </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                        <span className="rounded-full border border-fl-border bg-fl-paper px-2 py-1 text-xs font-bold text-fl-primary">
                            {selectedItemCount} položek
                        </span>
                        {showCategories ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                    </div>
                </button>

                {showCategories && (
                    <div className="mt-2 grid grid-cols-2 gap-2 rounded-lg border border-fl-border bg-fl-card p-2 shadow-lg sm:grid-cols-3">
                        {categories.map(category => {
                            const CategoryIcon = category.icon;
                            const isActive = selectedCategories.includes(category.id);
                            return (
                                <button
                                    key={category.id}
                                    type="button"
                                    onClick={() => toggleCategory(category.id)}
                                    className={`flex min-h-[70px] items-center gap-2 rounded-md border p-2 text-left transition-colors ${
                                        isActive
                                            ? 'border-fl-primary bg-fl-primary text-white'
                                            : 'border-fl-border bg-fl-paper-bright text-fl-surface hover:border-fl-primary hover:bg-fl-paper'
                                    }`}
                                >
                                    <CategoryIcon size={18} className="shrink-0" />
                                    <div className="min-w-0">
                                        <div className="text-xs font-bold leading-tight">{category.id}</div>
                                        <div className={`mt-1 text-[10px] ${isActive ? 'text-white/75' : 'text-fl-text-muted'}`}>
                                            {category.count} položek
                                        </div>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>

            <Card className="mb-6">
                <div className="flex flex-col gap-3">
                    <div className="flex gap-2 h-12">
                        <div className="relative flex-1">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-fl-primary" size={16} aria-hidden="true" />
                            <input
                                type="search"
                                placeholder={`Hledat v kategoriích ${categoryLabel}...`}
                                aria-label="Hledat zboží"
                                className="w-full h-full pl-9 pr-3 bg-fl-paper-bright border border-fl-border rounded-lg focus:outline-none focus:border-fl-primary text-fl-surface text-sm placeholder:text-fl-text-muted"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>
                        <button
                            onClick={() => setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')}
                            className="px-3 border border-fl-border rounded-lg text-fl-surface-hover hover:bg-fl-border hover:text-fl-surface active:bg-fl-border transition-colors flex items-center justify-center gap-1 font-bold text-xs uppercase tracking-wider min-w-[70px]"
                            title="Řadit podle ceny"
                            aria-label={`Řadit podle ceny ${sortOrder === 'asc' ? 'vzestupně' : 'sestupně'}`}
                        >
                            <ArrowUpDown size={14} aria-hidden="true" />
                            <span className="hidden sm:inline">Cena</span> {sortOrder === 'asc' ? '▲' : '▼'}
                        </button>
                        {additionalFilterGroups.length > 0 && (
                            <button
                                onClick={() => setShowFilters(prev => !prev)}
                                aria-label="Další filtry"
                                className={`relative px-3 border rounded-sm flex items-center justify-center transition-colors shadow-sm ${
                                    showFilters || activeFilterCount > 0
                                        ? 'bg-fl-primary text-white border-fl-primary'
                                        : 'bg-fl-paper text-fl-surface hover:bg-fl-border border-fl-border'
                                }`}
                                title="Podrobné filtrování"
                            >
                                <Filter size={16} />
                                <span className="ml-1 hidden text-[10px] font-bold uppercase sm:inline">Další</span>
                                {activeFilterCount > 0 && (
                                    <span className="absolute -top-1.5 -right-1.5 bg-red-600 border border-white text-white text-[10px] font-bold min-w-4 h-4 px-1 flex items-center justify-center rounded-full leading-none">
                                        {activeFilterCount}
                                    </span>
                                )}
                            </button>
                        )}
                    </div>

                    {canCraft && (
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setCraftableOnly(prev => !prev)}
                                aria-pressed={craftableOnly}
                                className={`${pillClass(craftableOnly)} flex items-center gap-1.5`}
                            >
                                <Hammer size={14} aria-hidden="true" /> Můžu vyrobit
                            </button>
                            {craftableOnly && (
                                <span className="min-w-0 text-[11px] text-fl-text-muted">Talent a suroviny v batohu</span>
                            )}
                        </div>
                    )}

                    {showManyThingsFilter && (
                        <ManyThingsFilter
                            rank={manyThingsRank}
                            wp={manyThingsWp}
                            characterRank={manyThingsCharacterRank}
                            willpower={willpower}
                            psychicPower={psychicPower}
                            wpOptions={manyThingsWpOptions}
                            onRankChange={(rank) => {
                                setManyThingsRank(rank);
                                if (rank === 0) setManyThingsWp(null);
                            }}
                            onWpChange={setManyThingsWp}
                        />
                    )}

                    {quickFilterGroups.length > 0 && (
                        <div className="space-y-4 border-t border-fl-paper pt-3">
                            {quickFilterGroups.map(group => (
                                <FilterPillGroup
                                    key={group.label}
                                    label={group.label}
                                    icon={group.icon}
                                    options={group.options}
                                    selectedValues={group.selectedValues}
                                    onToggle={(option) => group.setter(prev => toggleSelection(prev, option))}
                                    onClear={() => group.setter([])}
                                />
                            ))}
                        </div>
                    )}

                    {showFilters && additionalFilterGroups.length > 0 && (
                        <div className="pt-3 mt-1 border-t border-fl-paper animate-in fade-in slide-in-from-top-2 duration-200 space-y-4">
                            <div className="flex items-center justify-between gap-3">
                                <div className="text-[11px] uppercase tracking-wider text-fl-text-muted">
                                    Další filtry pro vybrané kategorie
                                </div>
                                {activeFilterCount > 0 && (
                                    <button
                                        type="button"
                                        onClick={resetFilters}
                                        className="text-[11px] font-bold uppercase tracking-wider text-fl-primary hover:text-fl-primary-hover transition-colors"
                                    >
                                        Vyčistit
                                    </button>
                                )}
                            </div>

                            {additionalFilterGroups.map(group => (
                                <FilterPillGroup
                                    key={group.label}
                                    label={group.label}
                                    icon={group.icon}
                                    options={group.options}
                                    selectedValues={group.selectedValues}
                                    onToggle={(option) => group.setter(prev => toggleSelection(prev, option))}
                                    onClear={() => group.setter([])}
                                />
                            ))}
                        </div>
                    )}

                    {activeFilterChips.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 border-t border-fl-paper pt-3">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-fl-text-muted">Aktivní:</span>
                            {activeFilterChips.map(chip => (
                                <button
                                    key={chip.key}
                                    type="button"
                                    onClick={chip.remove}
                                    className="flex items-center gap-1 rounded-full border border-fl-primary/40 bg-fl-primary/10 px-2 py-1 text-[10px] font-bold text-fl-primary hover:bg-fl-primary hover:text-white"
                                >
                                    {chip.label} <X size={10} />
                                </button>
                            ))}
                            <button
                                type="button"
                                onClick={resetFilters}
                                className="ml-auto text-[10px] font-bold uppercase text-red-600 hover:text-red-500"
                            >
                                Vyčistit vše
                            </button>
                        </div>
                    )}
                </div>
            </Card>

            <div className="mb-3 flex items-center justify-between gap-3">
                <div className="text-sm font-bold text-fl-surface">
                    {filteredData.length} {filteredData.length === 1 ? 'výsledek' : 'výsledků'}
                </div>
                {search && (
                    <button
                        type="button"
                        onClick={() => setSearch('')}
                        className="text-[10px] font-bold uppercase tracking-wider text-fl-primary hover:text-fl-primary-hover"
                    >
                        Zrušit hledání
                    </button>
                )}
            </div>

            <div className="space-y-2">
                {filteredData.map((item, index) => {
                    const isExpanded = !!expandedItems[item.Předmět];
                    const isEquippable = ['Zbroj', 'Zbraně nablízko', 'Střelné zbraně'].includes(item.Category);
                    const isCraftable = canCraft && hasCraftMaterials(item);

                    return (
                        <div
                            key={index}
                            className="bg-fl-card border border-fl-paper rounded-lg shadow-sm hover:border-fl-primary transition-colors overflow-hidden"
                        >
                            {/* CARD HEADER (Always Visible) */}
                            <button
                                type="button"
                                onClick={() => toggleExpand(item.Předmět)}
                                aria-expanded={isExpanded}
                                className="w-full min-h-14 p-3 flex justify-between items-center text-left active:bg-fl-paper/40 transition-colors"
                            >
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-baseline gap-2">
                                        <h3 className="font-bold text-fl-surface text-base truncate"><Highlight text={item.Předmět} query={search} /></h3>
                                        <span className="text-[10px] uppercase text-fl-primary/90 font-bold shrink-0">{item.Category}</span>
                                        {item.homebrew && (
                                            <span className="rounded border border-fl-primary/40 px-1 text-[10px] font-bold uppercase text-fl-primary/90 shrink-0" title="Domácí pravidla (v tabulce označeno *)">Homebrew</span>
                                        )}
                                    </div>
                                    <div className="text-[11px] text-fl-text-muted mt-0.5 flex gap-2">
                                        {item.Váha && item.Váha !== '–' && <span>Váha: {item.Váha}</span>}
                                        {item.Dostupnost && <span>• {item.Dostupnost}</span>}
                                        {manyThingsRank > 0 && getManyThingsWpCost(item, manyThingsRank, psychicPower) !== null && (
                                            <span className="font-bold text-fl-primary">• {getManyThingsWpCost(item, manyThingsRank, psychicPower)} VŮLE</span>
                                        )}
                                    </div>
                                </div>
                                <div className="flex items-center gap-4 ml-2">
                                    <div className="bg-fl-paper-light px-2 py-1 rounded text-xs border border-fl-paper font-bold shrink-0">
                                        <PriceDisplay price={item.price} cena={item.Cena} />
                                    </div>
                                    <div className="text-fl-primary" aria-hidden="true">
                                        <ChevronDown size={16} className={`transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
                                    </div>
                                </div>
                            </button>

                            {/* CARD BODY (Collapsible Details) */}
                            <div 
                                className={`transition-all duration-300 ease-in-out overflow-hidden border-fl-paper-light ${
                                    isExpanded ? 'max-h-[700px] border-t p-3' : 'max-h-0'
                                }`}
                                onClick={(e) => e.stopPropagation()}
                            >
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-xs text-fl-text-muted mb-2">
                                    {item.Suroviny && (
                                        <div className="flex items-center gap-1">
                                            <Hammer size={12} className="text-fl-primary" />
                                            <span><span className="font-bold">Suroviny:</span> {item.Suroviny}</span>
                                        </div>
                                    )}
                                    {item.Čas && (
                                        <div className="flex items-center gap-1">
                                            <Clock size={12} className="text-fl-primary" />
                                            <span><span className="font-bold">Čas:</span> {item.Čas}</span>
                                        </div>
                                    )}
                                    {item.Talent && item.Talent !== '–' && (
                                        <div className="flex items-center gap-1">
                                            <Star size={12} className="text-fl-primary" />
                                            <span><span className="font-bold">Talent:</span> {item.Talent}</span>
                                        </div>
                                    )}
                                    {item.Zbroj && (
                                        <div className="flex items-center gap-1">
                                            <Shield size={12} className="text-fl-primary" />
                                            <span><span className="font-bold">Zbroj:</span> {item.Zbroj}</span>
                                        </div>
                                    )}
                                    {item.Zranění && (
                                        <div className="flex items-center gap-1">
                                            <Zap size={12} className="text-fl-primary" />
                                            <span><span className="font-bold">Zranění:</span> {item.Zranění}</span>
                                        </div>
                                    )}
                                    {item.Bonus && (
                                        <div className="flex items-center gap-1">
                                            <Star size={12} className="text-fl-primary" />
                                            <span><span className="font-bold">Bonus:</span> {item.Bonus}</span>
                                        </div>
                                    )}
                                    {item.Ruce && (
                                        <div className="flex items-center gap-1">
                                            <HandCoins size={12} className="text-fl-primary" />
                                            <span><span className="font-bold">Ruce:</span> {item.Ruce}</span>
                                        </div>
                                    )}
                                </div>

                                {(item.Účinek || item.Vlastnosti || item.Poznámky || item.Efekt) && (
                                    <div className="mt-2 pt-2 border-t border-fl-paper-light text-xs text-fl-surface-hover italic bg-fl-paper-bright p-2 rounded">
                                        {item.Účinek && item.Účinek !== item.Efekt && <div className="mb-1"><span className="font-bold not-italic text-fl-primary">Účinek:</span> {item.Účinek}</div>}
                                        {item.Vlastnosti && <div className="mb-1"><span className="font-bold not-italic text-fl-primary">Vlastnosti:</span> {item.Vlastnosti}</div>}
                                        {item.Poznámky && <div className="mb-1"><span className="font-bold not-italic text-fl-primary">Poznámky:</span> {item.Poznámky}</div>}
                                        {item.Efekt && <div><span className="font-bold not-italic text-fl-primary">Efekt:</span> {item.Efekt}</div>}
                                    </div>
                                )}

                                <div className="flex flex-col gap-2 mt-3">
                                    <div className="flex gap-2">
                                        <button
                                            onClick={() => {
                                                // Zdarma do batohu (kořist, dar) – s úplnými hodnotami z katalogu.
                                                if (addItemToInventory) addItemToInventory(itemFromCatalog(item));
                                            }}
                                            className="flex-1 min-h-11 bg-fl-paper border border-fl-border text-fl-primary hover:text-white hover:border-fl-primary hover:bg-fl-primary rounded-lg text-xs font-bold uppercase transition-all active:scale-[0.98] flex items-center justify-center gap-1.5 shadow-sm"
                                        >
                                            <ShoppingBag size={14} aria-hidden="true" /> Do batohu
                                        </button>
                                        <button
                                            onClick={() => addToCart(item)}
                                            className="flex-1 min-h-11 bg-fl-nav text-white hover:bg-fl-nav-hover border border-fl-nav-hover rounded-lg text-xs font-bold uppercase transition-all active:scale-[0.98] flex items-center justify-center gap-1.5 shadow-sm"
                                        >
                                            <ShoppingCart size={14} aria-hidden="true" /> Do košíku
                                        </button>
                                    </div>

                                    {isEquippable && equipItem && (
                                        <button
                                            onClick={() => equipItem(item)}
                                            className="w-full min-h-11 bg-fl-primary text-fl-bg hover:bg-fl-primary-hover rounded-lg text-xs font-bold uppercase transition-all active:scale-[0.98] flex items-center justify-center gap-1.5 shadow-sm"
                                        >
                                            <Shield size={14} aria-hidden="true" /> Koupit & Vybavit
                                        </button>
                                    )}

                                    {isCraftable && (
                                        <button
                                            type="button"
                                            onClick={() => setCraftRecipe(item)}
                                            className="w-full min-h-11 bg-fl-paper-bright border border-fl-primary/60 text-fl-primary hover:bg-fl-primary hover:text-white rounded-lg text-xs font-bold uppercase transition-all active:scale-[0.98] flex items-center justify-center gap-1.5 shadow-sm"
                                        >
                                            <Hammer size={14} aria-hidden="true" /> Vyrobit
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                })}

                {filteredData.length === 0 && (
                    <div className="text-center py-12 px-4 text-fl-text-muted bg-fl-paper-bright rounded-lg border border-fl-paper">
                        <ShoppingBag size={48} className="mx-auto mb-4 opacity-20" aria-hidden="true" />
                        <p className="font-bold text-fl-surface">Žádné předměty nenalezeny</p>
                        <p className="mt-1 text-sm">Zkuste upravit hledaný výraz nebo filtry.</p>
                        {search.trim() && (
                            <DidYouMean
                                className="mt-3"
                                names={(dataMap[ALL_CATEGORY] || []).map(item => item.Předmět).filter(Boolean)}
                                query={search}
                                onPick={setSearch}
                            />
                        )}
                        {search.trim() && otherCategoryMatches > 0 && (
                            <button
                                type="button"
                                onClick={() => setSelectedCategories([ALL_CATEGORY])}
                                className="mt-3 block w-full text-sm font-bold text-fl-primary underline underline-offset-2"
                            >
                                Ve všech kategoriích: {otherCategoryMatches} {otherCategoryMatches === 1 ? 'výsledek' : otherCategoryMatches < 5 ? 'výsledky' : 'výsledků'}
                            </button>
                        )}
                        {(search || activeFilterCount > 0) && (
                            <button
                                type="button"
                                onClick={() => { setSearch(''); resetFilters(); }}
                                className="mt-4 min-h-11 rounded-full border border-fl-primary/40 px-5 text-xs font-bold uppercase tracking-wider text-fl-primary transition-colors hover:bg-fl-primary hover:text-white active:bg-fl-primary/80"
                            >
                                Vymazat hledání a filtry
                            </button>
                        )}
                    </div>
                )}
            </div>

            <CartPanel
                cart={cart}
                removeFromCart={removeFromCart}
                incrementCart={incrementCart}
                completelyRemoveCart={completelyRemoveCart}
                clearCart={clearCart}
                onBuyToInventory={onBuyToInventory}
                char={char}
                onBargain={onBargain}
            />

            {craftRecipe && canCraft && (
                <CraftingModal
                    char={char}
                    recipe={craftRecipe}
                    onClose={() => setCraftRecipe(null)}
                    onCraft={onCraft}
                />
            )}
        </section>
    );
};

export default ZboziSection;
