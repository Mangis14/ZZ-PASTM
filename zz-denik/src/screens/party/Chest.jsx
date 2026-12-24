/* Spoločná truhla: čo patrí všetkým. Vybrať a vložiť smie každý, presun robí
   server naraz na oboch stranách. */
import React from 'react';
import { useMyDoc } from '../../hooks/useCompanions.js';
import { isKeeper, myself, useParty } from '../../state/party.js';
import { openLayer } from '../../state/ui.js';
import { tap } from '../../native/haptics.js';
import { itemLine } from '../../parts/CatalogStats.js';
import { itemQty } from '../../utils/items.js';
import { moneyToCopper } from '../../utils/money.js';
import { COINS, Coin } from '../diary/Supplies.jsx';
import { Button, Hint, RowButton, Section } from '../../ui/kit.jsx';
import { ArrowUpRight, Gift, Package, Plus, Search } from '../../ui/icons.jsx';

const EMPTY = { inventory: [], money: {} };

const Chest = () => {
    const { inventory = [], money = {} } = useParty(({ shared }) => shared.stash || EMPTY);
    const keeper = useParty(state => isKeeper(myself(state)));
    const narrator = useParty(state => Boolean(myself(state)?.dm));
    const mine = useMyDoc();
    const coins = moneyToCopper(money);
    return (
        <Section title="Společná truhla" icon={Package}>
            <button type="button" disabled={!mine && !keeper} onClick={() => { tap(); openLayer('give', { from: coins > 0 ? 'stash' : mine, to: coins > 0 ? mine : 'stash', coins: true }); }} className="press grid w-full grid-cols-3 gap-2" aria-label="Mince v truhle">
                {COINS.map(coin => (
                    <span key={coin.id} className="flex min-h-[54px] items-center justify-center gap-2 bg-fl-paper cut-block-alt">
                        <Coin {...coin} size={26} /><b className="font-display text-[24px] font-semibold leading-none">{Number(money[coin.id]) || 0}</b>
                    </span>
                ))}
            </button>
            {inventory.length > 0 ? (
                <ul className="mt-1.5">
                    {inventory.map(item => (
                        <li key={item.id} className="border-t border-fl-border/45 first:border-0">
                            <button type="button" onClick={() => { tap(); openLayer('give', { from: 'stash', to: mine, itemId: item.id }); }} className="press flex min-h-[50px] w-full items-center gap-2.5 py-1.5 text-left">
                                <span className="min-w-0 flex-1">
                                    <b className="block truncate text-[16.5px] leading-tight">{item.name}{itemQty(item) > 1 && <span className="ml-1.5 font-display text-[17px] font-semibold text-fl-primary">{itemQty(item)}×</span>}</b>
                                    {itemLine(item) && <span className="block truncate text-[14px] leading-tight text-fl-text-muted">{itemLine(item)}</span>}
                                </span>
                                <span className="flex h-9 shrink-0 items-center gap-1 text-[14.5px] font-bold text-fl-primary"><ArrowUpRight size={17} />Vzít</span>
                            </button>
                        </li>
                    ))}
                </ul>
            ) : <Hint className="mt-1.5">{coins > 0 ? 'Věci tu zatím nejsou.' : 'Zatím prázdná.'} Co sem dáš, vidí a může si vzít každý.</Hint>}
            <div className="mt-2 flex gap-2">
                {mine && <Button kind="ink" icon={Plus} className="flex-1" onClick={() => openLayer('give', { from: mine, to: 'stash' })}>Vložit</Button>}
                <Button kind={mine ? 'paper' : 'ink'} icon={Gift} className="flex-1" onClick={() => openLayer('loot', { to: 'stash' })}>{narrator ? 'Přidat kořist' : 'Zapsat nález'}</Button>
            </div>
            <RowButton icon={Search} title="Kdo co nese" text="Hledej ve všech batozích i v truhle najednou" className="mt-1" onClick={() => openLayer('carried')} />
        </Section>
    );
};

export default Chest;
