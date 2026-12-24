/* Podať: veci alebo mince z môjho batohu inej postave či do truhly, a z truhly
   ku mne. Vybrať sa dá viac vecí naraz. */
import React, { useState } from 'react';
import { useCompanions, useMyDoc } from '../../hooks/useCompanions.js';
import { editStash, giveCoins, giveItem } from '../../state/actions/party.js';
import { useParty } from '../../state/party.js';
import { confirmAction } from '../../shell/Confirm.jsx';
import { isEmptyItem } from '../../utils/gear.js';
import { counted } from '../../utils/format.js';
import { itemQty } from '../../utils/items.js';
import { formatCoins, moneyToCopper } from '../../utils/money.js';
import { searchItems } from '../../utils/search.js';
import { mountName } from '../../rules/mounts.js';
import { itemStats } from '../../parts/CatalogStats.js';
import CoinPad, { NO_COINS } from '../../parts/CoinPad.jsx';
import { SeenSign } from '../../parts/SeenPick.jsx';
import { tap } from '../../native/haptics.js';
import Sheet from '../../ui/Sheet.jsx';
import { Button, Empty, SearchField, Segmented, Stepper, cx } from '../../ui/kit.jsx';
import { Backpack, Check, Gift, Trash2 } from '../../ui/icons.jsx';
import PlacePick, { ShareNote, usePlaces } from './PlacePick.jsx';

const EMPTY = { inventory: [], money: {} };
const THINGS = ['věc', 'věci', 'věcí'];
const filled = (list) => (Array.isArray(list) ? list : []).filter(item => item && !isEmptyItem(item));

/* Všetko, čo sa dá podať: batoh, čo mám na sebe a čo nesú zvieratá. */
const goodsOf = (source, stash) => [
    ...filled(source.inventory).map(item => ({ item })),
    ...(stash ? [] : [
        ...filled([...(source.weapons || []), source.armor, source.helmet, source.shield]).map(item => ({ item, where: 'na sobě' })),
        ...(source.mounts || []).flatMap(mount => filled(mount.inventory).map(item => ({ item, where: `veze ${mountName(mount)}` })))
    ])
];

const Row = ({ item, where, qty, onToggle, onQty }) => {
    const have = itemQty(item);
    const on = qty > 0;
    return (
        <li className="flex items-center gap-2 border-t border-fl-border/45 first:border-0">
            <button type="button" aria-pressed={on} onClick={() => { tap(); onToggle(); }} className="press flex min-h-[52px] min-w-0 flex-1 items-center gap-3 py-1.5 text-left">
                <span className={cx('flex h-8 w-8 shrink-0 items-center justify-center', on ? 'bg-fl-primary text-white cut-block' : 'hair-frame')}>{on && <Check size={19} />}</span>
                <span className="min-w-0 flex-1">
                    <b className="flex items-center gap-1.5 text-[16.5px] leading-tight"><span className="truncate">{item.name}</span>{have > 1 && <span className="shrink-0 font-display text-[17px] font-semibold text-fl-primary">{have}×</span>}<SeenSign item={item} /></b>
                    <span className="block truncate text-[14px] leading-tight text-fl-text-muted">{[where, itemStats(item)].filter(Boolean).join(' · ')}</span>
                </span>
            </button>
            {on && have > 1 && <Stepper compact label={`Kusů ${item.name}`} value={qty} min={1} max={have} onChange={onQty} />}
        </li>
    );
};

const GiveSheet = ({ from: given = null, to: wanted = null, itemId = null, coins = false, onClose }) => {
    const mine = useMyDoc();
    const from = given || mine;
    const companions = useCompanions();
    const stash = useParty(({ shared }) => shared.stash || EMPTY);
    const online = useParty(state => state.link === 'online');
    const [mode, setMode] = useState(coins ? 'coins' : 'things');
    const places = usePlaces(from, mode === 'coins');
    const source = from === 'stash' ? stash : companions.find(({ doc }) => doc === from)?.char || EMPTY;
    const goods = goodsOf(source, from === 'stash');
    const first = goods.find(({ item }) => item.id === itemId)?.item;
    const [to, setTo] = useState(wanted);
    const [chosen, setChosen] = useState(first ? { [first.id]: itemQty(first) } : {});
    const [amount, setAmount] = useState(NO_COINS);
    const [query, setQuery] = useState('');
    const [busy, setBusy] = useState(false);

    // Kým sa list vyberá, mohol vec niekto z truhly vziať.
    const picked = goods.filter(({ item }) => chosen[item.id]).map(({ item }) => ({ item, qty: Math.min(chosen[item.id], itemQty(item)) }));
    const target = places.find(({ doc }) => doc === to) || (places.length === 1 ? places[0] : null);
    const purse = moneyToCopper(source.money);
    const copper = moneyToCopper(amount);
    const shown = searchItems(goods, query, ({ item }) => [{ text: item.name, weight: 1 }, { text: item.notes, weight: 0.4 }]);
    const taking = from === 'stash';
    const pieces = picked.reduce((sum, { qty }) => sum + qty, 0);

    const send = async (close) => {
        setBusy(true);
        let done = true;
        if (mode === 'coins') done = await giveCoins({ from, to: target.doc, copper });
        else {
            // Jedna po druhej: server každú presunie celú, alebo vôbec.
            for (const { item, qty } of picked) {
                // eslint-disable-next-line no-await-in-loop
                done = await giveItem({ from, to: target.doc, item, qty });
                if (!done) break;
            }
        }
        setBusy(false);
        if (done) close();
    };
    const discard = async () => {
        const names = picked.map(({ item }) => item.name).join(', ');
        if (!(await confirmAction({ title: 'Vyřadit z truhly?', message: `${names}. Zmizí všem.`, confirmLabel: 'Vyřadit', danger: true }))) return;
        const gone = new Map(picked.map(({ item, qty }) => [item.id, qty]));
        editStash(list => list.map(item => (gone.has(item.id) ? { ...item, qty: itemQty(item) - gone.get(item.id) } : item)).filter(item => item.qty !== 0));
        setChosen({});
    };

    const everyone = target?.doc === 'all';
    const verb = everyone ? 'Rozdělit' : taking ? 'Vzít' : target?.doc === 'stash' ? 'Vložit' : 'Podat';
    const what = mode === 'coins' ? formatCoins(copper) : picked.length === 1 ? `${picked[0].qty > 1 ? `${picked[0].qty}× ` : ''}${picked[0].item.name}` : counted(pieces, THINGS);
    const ready = target && online && (mode === 'coins' ? copper >= (target.count || 1) && copper <= purse : picked.length > 0);
    const label = !online ? 'Bez spojení to nejde'
        : mode === 'coins' && copper > purse ? `Chybí ${formatCoins(copper - purse)}`
            : mode === 'coins' ? (copper < 1 ? 'Zadej částku' : !target ? 'Vyber, komu' : `${verb} ${what}`)
                : picked.length === 0 ? 'Vyber, co' : !target ? 'Vyber, komu' : `${verb}: ${what}`;

    return (
        <Sheet tall title={taking ? 'Vzít z truhly' : wanted === 'stash' ? 'Vložit do truhly' : 'Podat'} subtitle={mode === 'coins' ? `${taking ? 'V truhle' : 'V měšci'} ${purse > 0 ? formatCoins(purse) : 'nic není'}` : undefined} onClose={onClose} footer={(close) => (
            <div className="flex gap-2">
                {taking && mode === 'things' && picked.length > 0 && <Button kind="paper" size="lg" icon={Trash2} aria-label="Vyřadit z truhly" className="!px-4" onClick={discard} />}
                <Button kind="ember" size="lg" icon={Gift} className="min-w-0 flex-1" disabled={!ready || busy} feel="medium" onClick={() => send(close)}><span className="truncate">{busy ? 'Podává se…' : label}</span></Button>
            </div>
        )}>
            {places.length > 1 && <div className="mb-3"><p className="mb-1.5 text-[13px] font-bold leading-none text-fl-primary">Komu</p><PlacePick places={places} value={target?.doc} onChange={setTo} /></div>}
            {places.length === 0 && <p className="mb-3 text-[15px] font-bold leading-snug text-fl-text-muted">V družině zatím není postava, která by si to mohla vzít.</p>}
            <Segmented label="Co" value={mode} onChange={setMode} options={[{ id: 'things', label: 'Věci' }, { id: 'coins', label: 'Mince' }]} />
            {mode === 'coins' ? <CoinPad value={amount} onChange={setAmount}>{everyone && <ShareNote copper={copper} count={target.count} className="mt-2" />}</CoinPad> : (
                <div className="mt-2">
                    {goods.length > 9 && <SearchField value={query} onChange={setQuery} placeholder={taking ? 'Hledat v truhle' : 'Hledat ve svých věcech'} className="mb-1" />}
                    {goods.length === 0 ? <Empty icon={Backpack} title={taking ? 'Truhla je prázdná' : 'Nemáš co podat'} /> : (
                        <ul>{shown.map(({ item, where }) => (
                            <Row key={item.id} item={item} where={where} qty={chosen[item.id] || 0}
                                onToggle={() => setChosen(({ [item.id]: on, ...rest }) => (on ? rest : { ...rest, [item.id]: itemQty(item) }))}
                                onQty={qty => setChosen(rest => ({ ...rest, [item.id]: qty }))} />
                        ))}</ul>
                    )}
                </div>
            )}
        </Sheet>
    );
};

export default GiveSheet;
