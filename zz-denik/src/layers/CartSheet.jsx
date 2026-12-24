/* Košík: počty, smlouvání Cestou pokladu a dohodnutá cena. */
import React, { useState } from 'react';
import { effectLabel, goodsEffect } from '../goods/effects.js';
import { priceInfo, purseAfter } from '../goods/goodsFormat.js';
import { bargain, buyGoods } from '../state/actions/gear.js';
import { useChar } from '../state/characters.js';
import { cartTotal, clearCart, setCartLine, setDeal, useCart, useDeal } from '../state/goods.js';
import { calculateBargain, copperToMoney } from '../utils/commerce.js';
import { willPrice } from '../utils/format.js';
import { formatCoins, moneyToCopper } from '../utils/money.js';
import { getTalentRank, isHalfElf } from '../utils/talents.js';
import { tap } from '../native/haptics.js';
import { Price } from '../parts/Price.jsx';
import { Coin, COINS } from '../screens/diary/Supplies.jsx';
import Sheet from '../ui/Sheet.jsx';
import { Button, Empty, Hint, Stepper, cx } from '../ui/kit.jsx';
import { HandCoins, ShoppingCart, Trash2 } from '../ui/icons.jsx';

const Line = ({ line }) => {
    const { item, qty, use } = line;
    const effect = goodsEffect(item);
    const service = item.Category === 'Služby';
    return (
        <li className="flex items-center gap-2 border-t border-fl-border/45 py-1.5 first:border-0">
            <span className="min-w-0 flex-1">
                <b className="block text-[16.5px] leading-tight">{item.Předmět}</b>
                <span className="flex flex-wrap items-center gap-x-2 text-[14px] leading-snug text-fl-text-muted">
                    {priceInfo(item) ? <Price price={item.price} className="!text-[17px]" /> : 'bez ceny'}
                    {effect && (service
                        ? <span>{effectLabel(effect)}</span>
                        : <button type="button" onClick={() => { tap(); setCartLine(item, { use: !use }); }} className="press min-h-[30px] font-bold text-fl-primary underline underline-offset-2">{use ? 'do zásob' : 'do batohu'}</button>)}
                </span>
            </span>
            <Stepper compact label={item.Předmět} value={qty} min={0} max={99} onChange={value => setCartLine(item, { qty: value })} />
        </li>
    );
};

const CartSheet = ({ onClose }) => {
    const lines = useCart();
    const char = useChar();
    const deal = useDeal(char.id);
    const [spend, setSpend] = useState(1);
    const [agreed, setAgreed] = useState(null);
    const rank = getTalentRank(char, 'kupec-cesta-pokladu');
    const halfElf = isHalfElf(char);
    const willpower = Math.max(0, Number(char.willpower) || 0);
    // Zľava končí na 80 %; polelfovi na to stačia tri body.
    const most = Math.min(willpower, halfElf ? 3 : 4);
    const purse = moneyToCopper(char.money);
    const total = cartTotal(lines);
    const discounted = deal ? calculateBargain({ totalCopper: total, spent: deal, halfElf }) : null;
    const cost = agreed ? moneyToCopper(agreed) : discounted ? discounted.discountedCopper : total;
    const after = purseAfter(purse, cost);
    const count = lines.reduce((sum, line) => sum + line.qty, 0);

    const haggle = () => {
        const next = calculateBargain({ totalCopper: total, spent: spend, halfElf });
        if (bargain(next.spent, next.discountPercent)) setDeal(char.id, next.spent);
    };
    const pay = (close) => {
        if (!buyGoods(lines, cost)) return;
        clearCart();
        close();
    };

    return (
        <Sheet
            title="Košík"
            subtitle={count ? `${count} ks, v měšci ${formatCoins(purse)}` : undefined}
            onClose={onClose}
            footer={lines.length > 0 ? (close) => (
                <>
                    <Button kind="ember" size="lg" className="w-full" disabled={!after.enough} feel="medium" onClick={() => pay(close)}>
                        {!after.enough ? `Chybí ${formatCoins(after.missing)}` : cost > 0 ? `Zaplatit ${formatCoins(cost)}` : 'Vzít zadarmo'}
                    </Button>
                    {after.enough && <p className="mt-1.5 text-center text-[14px] font-bold text-fl-text-muted">Zůstane ti {formatCoins(after.remaining)}</p>}
                </>
            ) : undefined}
        >
            {lines.length === 0 ? <Empty icon={ShoppingCart} title="Košík je prázdný">Ťukni ve Zboží na cenu a věc sem přibude.</Empty> : (
                <div className="space-y-4">
                    <ul>{lines.map(line => <Line key={`${line.item.Category}-${line.item.Předmět}`} line={line} />)}</ul>
                    <div className="flex items-center justify-between gap-3">
                        <Button kind="paper" size="sm" icon={Trash2} onClick={clearCart}>Vysypat</Button>
                        <span className="text-right text-[15px] font-bold leading-tight">Podle ceníku <span className={cx('font-display text-[21px]', (deal || agreed) && 'line-through opacity-60')}>{formatCoins(total)}</span></span>
                    </div>
                    {rank > 0 && (
                        <section className="bg-[#54397f] px-3 py-2.5 text-[#f1eafc] cut-block">
                            <div className="flex items-center gap-3">
                                <span className="min-w-0 flex-1">
                                    <b className="block text-[16px] leading-tight">Cesta pokladu</b>
                                    <span className="block text-[14px] leading-snug opacity-85">{discounted ? `Sleva ${discounted.discountPercent} %, místo ${formatCoins(total)} dáš ${formatCoins(discounted.discountedCopper)}` : `Bod Vůle srazí cenu o pětinu${halfElf ? ', první se počítá dvakrát' : ''}`}</span>
                                </span>
                                {!deal && <Stepper compact label="Vůle" value={Math.min(spend, Math.max(1, most))} min={1} max={Math.max(1, most)} onChange={setSpend} />}
                            </div>
                            {!deal && <Button kind="onDark" size="sm" icon={HandCoins} className="mt-2 w-full" disabled={most < 1} onClick={haggle}>Smlouvat za {willPrice(Math.min(spend, Math.max(1, most)))}</Button>}
                        </section>
                    )}
                    <section>
                        {agreed ? (
                            <>
                                <div className="flex items-center justify-between"><h3 className="text-[14px] font-bold text-fl-primary">Dohodnutá cena</h3><Button kind="ghost" size="sm" onClick={() => setAgreed(null)}>Podle ceníku</Button></div>
                                <div className="grid grid-cols-3 gap-1.5">
                                    {COINS.map(coin => (
                                        <div key={coin.id} className="flex flex-col items-center bg-fl-paper py-1.5 cut-block-alt">
                                            <Coin {...coin} size={22} />
                                            <Stepper compact label={coin.label} value={agreed[coin.id]} min={0} max={999} onChange={value => setAgreed(current => ({ ...current, [coin.id]: value }))} />
                                        </div>
                                    ))}
                                </div>
                                <Hint className="mt-1">Třeba když smlouváš Manipulací nebo ti obchodník něco dluží.</Hint>
                            </>
                        ) : <Button kind="ghost" size="sm" className="-ml-3 text-fl-primary" onClick={() => setAgreed(copperToMoney(cost))}>Dohodli jste se na jiné ceně?</Button>}
                    </section>
                </div>
            )}
        </Sheet>
    );
};

export default CartSheet;
