import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, ChevronDown, ChevronUp, HandCoins, ShoppingCart, Trash2, X } from 'lucide-react';
import MoneyInput from '../common/MoneyInput';
import { registerBackHandler, hapticTick } from '../../native/platform';
import { calculateBargain, copperToMoney } from '../../utils/commerce';
import { formatCoins, moneyToCopper, priceToCopper } from '../../utils/money';
import { getTalentRank, isHalfElf } from '../../utils/talents';
import { purseAfter } from './goodsFormat';
import { PriceDisplay } from './Price';

const coinsToPrice = (copperTotal) => {
    if (copperTotal === 0) return { value: 0, currency: 'copper' };
    if (copperTotal >= 100 && copperTotal % 100 === 0) return { value: copperTotal / 100, currency: 'gold' };
    if (copperTotal >= 10 && copperTotal % 10 === 0) return { value: copperTotal / 10, currency: 'silver' };
    return { value: copperTotal, currency: 'copper' };
};

/* Plávajúci košík: položky, smlouvání (Cesta pokladu), dohodnutá cena
   a platba z mešca. Ukáže, koľko po nákupe ostane, a pri nedostatku
   peňazí platbu zablokuje ešte pred ťuknutím. */
const CartPanel = ({ cart, removeFromCart, incrementCart, completelyRemoveCart, clearCart, onBuyToInventory, char, onBargain }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [agreedPrice, setAgreedPrice] = useState({ gold: 0, silver: 0, copper: 0 });
    const [bargainSpent, setBargainSpent] = useState(1);
    const [bargain, setBargain] = useState(null);
    const treasureRank = getTalentRank(char, 'kupec-cesta-pokladu');
    const bargainTalentName = 'Cesta pokladu';
    const availableWillpower = Math.max(0, Number(char?.willpower) || 0);
    const halfElf = isHalfElf(char);
    const purse = moneyToCopper(char?.money);

    // Systémové Späť zatvorí rozbalený košík namiesto opustenia sekcie
    useEffect(() => {
        if (!isOpen) return undefined;
        return registerBackHandler(() => setIsOpen(false));
    }, [isOpen]);

    const totalCopper = useMemo(
        () => cart.reduce((sum, item) => sum + priceToCopper(item.price) * item.qty, 0),
        [cart]
    );

    const totalPrice = coinsToPrice(totalCopper);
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
        const nextBargain = calculateBargain({ totalCopper, spent: bargain.spent, halfElf });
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
    const after = purseAfter(purse, payCopper);

    const handleCheckout = () => {
        if (!after.enough) return;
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
                            <span className="absolute -top-2 -right-2 bg-fl-primary text-white text-[11px] font-bold rounded-full w-5 h-5 flex items-center justify-center">
                                {itemCount}
                            </span>
                        </div>
                        <span className="font-bold uppercase text-sm tracking-wider">Košík ({itemCount})</span>
                    </div>
                    <div className="flex items-center gap-2">
                        {!after.enough && <AlertTriangle size={16} className="text-red-400" aria-label="Nedostatek peněz" />}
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

                    <div className="min-h-[5rem] flex-1 max-h-56 overflow-y-auto overscroll-contain p-3 space-y-2">
                        {cart.map((item, idx) => (
                            <div key={`${item.Category}-${item.Předmět}`} className="flex items-center justify-between bg-fl-paper-bright p-2 rounded-lg border border-fl-paper text-sm">
                                <div className="flex-1 min-w-0">
                                    <span className="font-bold text-fl-surface line-clamp-2 break-words">{item.Předmět}</span>
                                    <span className="text-[11px] text-fl-text-muted">
                                        {item.qty > 1 ? `${item.qty}× ` : ''}
                                        <PriceDisplay price={item.price} cena={item.Cena} />
                                    </span>
                                </div>
                                <div className="flex items-center gap-1 ml-2">
                                    <div className="flex items-center bg-fl-paper-light rounded-lg border border-fl-border overflow-hidden">
                                        <button onClick={() => removeFromCart(idx)} aria-label={`Ubrat ${item.Předmět}`} className="h-10 w-10 flex items-center justify-center text-fl-primary hover:bg-fl-primary hover:text-white active:bg-fl-primary active:text-white transition-colors">−</button>
                                        <span className="text-xs font-bold w-5 text-center tabular-nums">{item.qty}</span>
                                        <button onClick={() => incrementCart(idx)} aria-label={`Přidat ${item.Předmět}`} className="h-10 w-10 flex items-center justify-center text-fl-primary hover:bg-fl-primary hover:text-white active:bg-fl-primary active:text-white transition-colors">+</button>
                                    </div>
                                    <button onClick={() => completelyRemoveCart(idx)} aria-label={`Odstranit ${item.Předmět} z košíku`} className="flex h-10 w-10 items-center justify-center rounded-lg text-red-500 hover:text-red-700 hover:bg-red-900/15 active:bg-red-900/15 transition-colors">
                                        <X size={14} />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="min-h-0 p-3 border-t border-fl-paper space-y-3 overflow-y-auto overscroll-contain">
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
                                        <PriceDisplay price={coinsToPrice(bargain.discountedCopper)} size="lg" />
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

                        <div
                            className={`rounded-lg border p-2.5 text-xs ${
                                after.enough
                                    ? 'border-fl-paper bg-fl-paper-bright text-fl-text-muted'
                                    : 'border-red-600/50 bg-red-600/10 text-red-700 dark:text-red-400'
                            }`}
                            role={after.enough ? undefined : 'alert'}
                        >
                            <div className="flex items-center justify-between gap-2">
                                <span>V měšci</span>
                                <span className="font-mono font-bold">{formatCoins(purse)}</span>
                            </div>
                            {after.enough ? (
                                <div className="mt-1 flex items-center justify-between gap-2 text-fl-surface">
                                    <span className="font-bold">Po nákupu zůstane</span>
                                    <span className="font-mono font-bold">{formatCoins(after.remaining)}</span>
                                </div>
                            ) : (
                                <div className="mt-1 flex items-center gap-1.5 font-bold">
                                    <AlertTriangle size={14} className="shrink-0" aria-hidden="true" />
                                    <span>Nedostatek peněz – chybí {formatCoins(after.missing)}.</span>
                                </div>
                            )}
                        </div>

                        <button
                            onClick={handleCheckout}
                            disabled={!after.enough}
                            className="w-full min-h-12 py-3 bg-green-700 dark:bg-green-800 text-white hover:bg-green-800 dark:hover:bg-green-700 rounded-xl font-bold uppercase text-sm tracking-wider flex items-center justify-center gap-2 transition-all active:scale-[0.98] shadow-md disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100"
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

export default CartPanel;
