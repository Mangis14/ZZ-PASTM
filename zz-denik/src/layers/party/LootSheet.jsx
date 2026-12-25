/* Korisť: vec z katalógu alebo vlastná, rovno do truhly či do batohu. Vypravěč ju
   dá komukoľvek, aj tajne; hráč do truhly alebo k sebe. */
import React, { useMemo, useState } from 'react';
import { useCatalog } from '../../context/CatalogContext.jsx';
import { useMyDoc } from '../../hooks/useCompanions.js';
import { addLoot, giveCoins } from '../../state/actions/party.js';
import { myself, useParty } from '../../state/party.js';
import { createItem, itemFromCatalog } from '../../utils/gear.js';
import { formatCoins, moneyToCopper } from '../../utils/money.js';
import { searchItems } from '../../utils/search.js';
import { tap } from '../../native/haptics.js';
import { CatalogLoading } from '../../parts/CatalogLoading.jsx';
import { catalogStats, itemStats } from '../../parts/CatalogStats.js';
import CoinPad, { NO_COINS } from '../../parts/CoinPad.jsx';
import Highlight, { DidYouMean } from '../../ui/Highlight.jsx';
import Sheet from '../../ui/Sheet.jsx';
import { Button, Field, Hint, SearchField, Segmented, Stepper, Switch } from '../../ui/kit.jsx';
import { ArrowLeft, Gift, PencilLine } from '../../ui/icons.jsx';
import PlacePick, { ShareNote, usePlaces } from './PlacePick.jsx';

const PAGE = 30;

const LootSheet = ({ to: wanted = 'stash', item = null, onClose }) => {
    const { allItems, isReady } = useCatalog();
    const mine = useMyDoc();
    const { online, narrator } = useParty(state => ({ online: state.link === 'online', narrator: Boolean(myself(state)?.dm) }));
    const [to, setTo] = useState(wanted);
    const [mode, setMode] = useState('things');
    const places = usePlaces(null, mode === 'coins');
    const [query, setQuery] = useState('');
    const [thing, setThing] = useState(() => (item ? itemFromCatalog(item) : null));
    const [qty, setQty] = useState(1);
    const [secret, setSecret] = useState(false);
    const [amount, setAmount] = useState(NO_COINS);
    const [busy, setBusy] = useState(false);

    const goods = useMemo(() => allItems.filter(item => item.Předmět && item.Category !== 'Služby'), [allItems]);
    const results = useMemo(() => searchItems(goods, query, item => [{ text: item.Předmět, weight: 1 }, { text: item.Vlastnosti, weight: 0.5 }, { text: item.Category, weight: 0.3 }]).slice(0, PAGE), [goods, query]);
    const target = places.find(({ doc }) => doc === to);
    const copper = moneyToCopper(amount);
    const choose = (item) => { tap(); setThing(item); setQty(1); };
    const turn = (next) => { setMode(next); if (to === 'all') setTo('stash'); };
    const change = (patch) => setThing(current => ({ ...current, ...patch }));

    const give = async (close) => {
        setBusy(true);
        const done = mode === 'coins'
            ? await giveCoins({ from: null, to, copper })
            : await addLoot({ to, qty, thing: { ...thing, name: thing.name.trim(), ...(secret && to !== 'stash' ? { seen: 'dm' } : {}) } });
        setBusy(false);
        if (!done) return;
        // Vec z cenníka: späť do cenníka. Inak list ostáva, korisť máva viac kusov.
        if (item) { close(); return; }
        setThing(null);
        setAmount(NO_COINS);
        setSecret(false);
    };
    const ready = online && target && (mode === 'coins' ? copper >= (target.count || 1) : thing?.name.trim());
    const label = !online ? 'Bez spojení to nejde'
        : mode === 'coins' ? (copper ? `${to === 'all' ? 'Rozdělit' : 'Dát'} ${formatCoins(copper)}` : 'Zadej částku')
            : thing ? `Dát: ${qty > 1 ? `${qty}× ` : ''}${thing.name}` : 'Vyber, co';

    return (
        <Sheet tall title={narrator ? 'Kořist' : 'Nález'} subtitle={narrator ? 'Vznikne nová věc, nikomu ji nebereš' : undefined} onClose={onClose} footer={(close) => (
            <div className="flex gap-2">
                {thing && mode === 'things' && <Button kind="paper" size="lg" icon={ArrowLeft} aria-label="Vybrat jinou věc" className="!px-4" onClick={() => setThing(null)} />}
                <Button kind="ember" size="lg" icon={Gift} className="min-w-0 flex-1" disabled={!ready || busy} feel="medium" onClick={() => give(close)}><span className="truncate">{busy ? 'Předává se…' : label}</span></Button>
            </div>
        )}>
            {places.length > 1 && <div className="mb-3"><p className="mb-1.5 text-[13px] font-bold leading-none text-fl-primary">Kam</p><PlacePick label="Kam" places={places} value={to} onChange={setTo} /></div>}
            <Segmented label="Co" value={mode} onChange={turn} options={[{ id: 'things', label: 'Věc' }, { id: 'coins', label: 'Mince' }]} />
            {mode === 'coins' ? <CoinPad value={amount} onChange={setAmount}>{target?.count && <ShareNote copper={copper} count={target.count} className="mt-2" />}</CoinPad> : thing ? (
                <div className="mt-4 animate-ink-in space-y-4">
                    <Field label="Název" value={thing.name} maxLength={80} onChange={name => change({ name })} autoFocus={!thing.name} inputClass="!font-display !text-[23px] !font-semibold" />
                    {itemStats(thing) && <p className="text-[15.5px] font-bold leading-snug">{itemStats(thing)}</p>}
                    <Field label="Co je na ní zvláštního" multiline value={thing.notes} onChange={notes => change({ notes })} placeholder="Runa na čepeli, dluh starého majitele…" />
                    <div className="flex items-center justify-between gap-3"><b className="text-[16px]">Kusů</b><Stepper label="Kusů" value={qty} min={1} max={99} onChange={setQty} /></div>
                    {narrator && to !== 'stash' && to !== mine && <Switch checked={secret} onChange={setSecret} label="Předat tajně" hint="Uvidíš to jen ty a ten, kdo to dostane." />}
                </div>
            ) : (
                <>
                    <div className="sticky top-0 z-10 -mx-4 bg-fl-card px-4 py-2"><SearchField value={query} onChange={setQuery} placeholder="Hledat v celém zboží" /></div>
                    {query.trim() && <Button kind="paper" icon={PencilLine} className="mb-1 w-full" onClick={() => choose(createItem({ name: query.trim() }))}>Vlastní „{query.trim()}“</Button>}
                    {!isReady && <CatalogLoading className="py-8" />}
                    <ul>
                        {results.map(item => (
                            <li key={item.id || `${item.Category}-${item.Předmět}`} className="border-t border-fl-border/45 first:border-0">
                                <button type="button" onClick={() => choose(itemFromCatalog(item))} className="press flex min-h-[52px] w-full items-center py-1.5 text-left">
                                    <span className="min-w-0"><b className="block text-[16.5px] leading-tight"><Highlight text={item.Předmět} query={query} /></b><span className="line-clamp-1 text-[14px] leading-snug text-fl-text-muted">{catalogStats(item) || item.Category}</span></span>
                                </button>
                            </li>
                        ))}
                    </ul>
                    {isReady && results.length === 0 && <DidYouMean names={goods.map(item => item.Předmět)} query={query} onPick={setQuery} className="py-4 text-center" />}
                    {!query.trim() && <Hint className="mt-1">Není to v katalogu? Napiš název a zapiš vlastní věc.</Hint>}
                </>
            )}
        </Sheet>
    );
};

export default LootSheet;
