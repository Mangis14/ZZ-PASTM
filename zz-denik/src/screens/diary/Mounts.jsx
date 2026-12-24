/* Zvieratá a sluhovia: nosnosť, zranenia a náklad, ktorý sa dá presúvať z batohu. */
import React, { useState } from 'react';
import { isSmallKin } from '../../rules/kinRules.js';
import { cargoLimit, createMount, hurtMount, isRiding, MOUNT_KINDS, mountName, ridingMount, statMax } from '../../rules/mounts.js';
import { useChar, updateChar } from '../../state/characters.js';
import { patchMount, saveMount, setMounts, treatLame } from '../../state/actions/mounts.js';
import { openRoll } from '../../state/actions/rolls.js';
import { toast } from '../../state/ui.js';
import { createItem, putInInventory, isEmptyItem, takeOneFromInventory } from '../../utils/gear.js';
import { stackWeight, itemQty } from '../../utils/items.js';
import { formatQty } from '../../utils/format.js';
import { confirmAction } from '../../shell/Confirm.jsx';
import { tap } from '../../native/haptics.js';
import { Button, Empty, Field, Hint, IconButton, Meter, Stepper, cx } from '../../ui/kit.jsx';
import Sheet from '../../ui/Sheet.jsx';
import { SeenSign } from '../../parts/SeenPick.jsx';
import { ArrowRightLeft, Backpack, HeartPulse, Horse, PawPrint, Plus, User, X } from '../../ui/icons.jsx';

const ICON = { 'Kůň': Horse, 'Poník': Horse, 'Osel': Horse, 'Sluha': User };
const iconFor = (type) => ICON[type] || PawPrint;
const cargoOf = (mount) => (mount.inventory || []).filter(item => !isEmptyItem(item));

const CargoPicker = ({ index, onClose }) => {
    const inventory = useChar(char => char.inventory || []);
    const mount = useChar(char => char.mounts?.[index]);
    const move = (item) => {
        tap('medium');
        updateChar(char => {
            const position = char.inventory.findIndex(entry => entry.id === item.id);
            const taken = takeOneFromInventory(char, position);
            const moved = taken.item || item;
            return {
                ...taken.char,
                inventory: taken.char.inventory.filter(entry => !isEmptyItem(entry)),
                mounts: taken.char.mounts.map((entry, at) => (at === index ? { ...entry, inventory: [...cargoOf(entry), { ...moved }] } : entry))
            };
        }, { label: item.name });
    };
    const items = inventory.filter(item => !isEmptyItem(item));
    return (
        <Sheet title="Naložit z batohu" subtitle={mountName(mount)} onClose={onClose}>
            {items.length === 0 ? <Empty icon={Backpack} title="Batoh je prázdný" /> : (
                <ul>
                    {items.map(item => (
                        <li key={item.id} className="border-t border-fl-border/45 first:border-0">
                            <button type="button" onClick={() => move(item)} className="press flex min-h-[50px] w-full items-center gap-3 text-left">
                                <span className="min-w-0 flex-1 truncate text-[16px] font-bold">{item.name}{itemQty(item) > 1 && <span className="ml-1.5 text-fl-primary">{itemQty(item)}×</span>}</span>
                                <span className="text-[14px] text-fl-text-muted">{formatQty(item.weight)}</span>
                                <ArrowRightLeft size={18} className="text-fl-primary" />
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </Sheet>
    );
};

const Mount = ({ mount, index }) => {
    const [loading, setLoading] = useState(false);
    const [custom, setCustom] = useState('');
    const cargo = cargoOf(mount);
    const weight = cargo.reduce((sum, item) => sum + stackWeight(item), 0);
    const limit = useChar(char => cargoLimit(char, index));
    const saddle = useChar(char => (ridingMount(char) === index ? (isRiding(char) ? 'riding' : 'ready') : null));
    const Icon = iconFor(mount.type);
    const dying = Number(mount.strength ?? 1) <= 0;
    const trouble = mount.lost ? { text: 'Už mu není pomoci. Náklad si můžeš složit do batohu.' }
        : dying ? { text: 'Umírá. Do hodiny ho zachrání úspěšný hod na Zvířata.', label: 'Zachránit', run: saveMount }
            : mount.lame === 'healing' ? { text: 'Ošetřené. Dnes ještě kulhá, zítra zase půjde.', calm: true }
                : mount.lame ? { text: 'Kulhá a dnes už nikam nejde.', label: 'Postavit na nohy', run: treatLame } : null;

    /* Ubrať Silu alebo Obratnosť = zranenie: maximum ostáva a odpočinok ho vráti. */
    const change = (key, value) => {
        if (key === 'encumbranceLimit') { patchMount(index, { [key]: value }); return; }
        setMounts(mounts => mounts.map((entry, at) => (at !== index ? entry : value < Number(entry[key]) ? hurtMount(entry, key, Number(entry[key]) - value) : { ...entry, [key]: value })));
    };
    const unload = (position) => {
        const item = cargo[position];
        updateChar(char => {
            const added = putInInventory(char, item).char;
            return { ...added, mounts: added.mounts.map((entry, at) => (at === index ? { ...entry, inventory: cargoOf(entry).filter((_, where) => where !== position) } : entry)) };
        }, { label: item.name });
        toast(`${item.name} je zpátky v batohu.`, 'info');
    };
    const dismiss = async () => {
        const sure = await confirmAction({ title: `Rozloučit se: ${mountName(mount)}?`, message: cargo.length ? 'I s nákladem. Nejdřív ho můžeš složit do batohu.' : 'Záznam zmizí z deníku.', confirmLabel: 'Rozloučit se', danger: true });
        if (sure) setMounts(mounts => mounts.filter((_, position) => position !== index), mount.name || 'Zvíře');
    };
    const addCustom = (event) => {
        event.preventDefault();
        if (!custom.trim()) return;
        patchMount(index, { inventory: [...cargo, createItem({ name: custom.trim(), weight: 1 })] });
        setCustom('');
    };

    return (
        <div className="relative border-t border-fl-border/60 py-3 first:border-0 first:pt-0">
            <div className="flex items-center gap-3">
                <Icon size={34} className={cx('shrink-0', trouble && !trouble.calm ? 'text-fl-blood' : 'text-fl-primary')} />
                <div className="min-w-0 flex-1">
                    <Field value={mount.name} onChange={name => patchMount(index, { name })} placeholder={mount.type || 'Jméno'} aria-label="Jméno zvířete" inputClass="!font-display !text-[21px] !font-semibold" />
                </div>
                <IconButton icon={X} size={18} label="Rozloučit se" onClick={dismiss} className="opacity-60" />
            </div>
            <div className="mt-1.5 grid grid-cols-3 gap-1 text-center">
                {[['strength', 'Síla'], ['agility', 'Obratnost'], ['encumbranceLimit', 'Nosnost']].map(([key, label]) => (
                    <div key={key}>
                        <span className="block text-[13px] font-bold leading-none text-fl-text-muted">{label}</span>
                        <Stepper compact label={label} value={Number(mount[key]) || 0} max={40} onChange={value => change(key, value)} tone={key === 'strength' && dying ? 'text-fl-blood' : ''} />
                        {key !== 'encumbranceLimit' && statMax(mount, key) > Number(mount[key]) && (
                            <button type="button" aria-label={`${label}: ${mount[key]} je nové maximum`} onClick={() => { tap(); patchMount(index, { [`${key}Max`]: Number(mount[key]) || 0 }); toast(`${label}: maximum je teď ${mount[key]}.`, 'info'); }} className="press -mt-1 block min-h-[30px] w-full text-[13px] font-bold leading-none text-fl-blood">z {statMax(mount, key)}</button>
                        )}
                    </div>
                ))}
            </div>
            {trouble && (
                <div className="mt-1 flex items-center gap-3">
                    <p className={cx('min-w-0 flex-1 text-[14.5px] font-bold leading-snug', trouble.calm ? 'text-fl-good' : 'text-fl-blood')}>{trouble.text}</p>
                    {trouble.run && <Button size="sm" kind="blood" icon={HeartPulse} onClick={() => trouble.run(index)}>{trouble.label}</Button>}
                </div>
            )}
            {saddle && <Button size="sm" kind="paper" icon={Horse} className="mt-1.5 w-full" onClick={() => openRoll({ kind: 'skill', skill: 'animalHandling', activity: 'ride', title: 'Jízda v sedle', description: 'Skok, prudká zatáčka, úzká lávka. Hází se Obratnost zvířete a tvoje Zvířata.' })}>Hod v sedle</Button>}
            <div className="mt-2 flex items-baseline justify-between text-[14px]"><b>Náklad{saddle === 'riding' ? ' s jezdcem' : limit > Number(mount.encumbranceLimit) ? ' na uzdě' : ''}</b><span className={weight > limit ? 'font-bold text-fl-blood' : 'text-fl-text-muted'}>{formatQty(weight)}/{limit}</span></div>
            <Meter value={weight} max={limit} label="Náklad" tone={weight > limit ? 'bg-fl-blood' : 'bg-fl-good'} className="mt-1" />
            {cargo.length > 0 && (
                <ul className="mt-1">
                    {cargo.map((item, position) => (
                        <li key={item.id || position} className="flex items-center border-t border-fl-border/35 first:border-0">
                            <span className="min-w-0 flex-1 truncate text-[15.5px] font-medium">{item.name}{itemQty(item) > 1 && ` ${itemQty(item)}×`}<SeenSign item={item} className="ml-1.5" /></span>
                            <span className="text-[13.5px] text-fl-text-muted">{formatQty(item.weight)}</span>
                            <button type="button" onClick={() => { tap(); unload(position); }} aria-label={`${item.name} do batohu`} className="press flex h-10 w-10 items-center justify-center text-fl-primary"><Backpack size={18} /></button>
                        </li>
                    ))}
                </ul>
            )}
            <form onSubmit={addCustom} className="mt-1 flex items-center gap-2">
                <Field className="flex-1" value={custom} onChange={setCustom} placeholder="Připsat náklad" aria-label="Připsat náklad" enterKeyHint="done" />
                <Button size="sm" kind="paper" icon={Backpack} onClick={() => setLoading(true)}>Z batohu</Button>
            </form>
            {loading && <CargoPicker index={index} onClose={() => setLoading(false)} />}
        </div>
    );
};

const Mounts = () => {
    const mounts = useChar(char => char.mounts || []);
    const small = useChar(isSmallKin);
    const add = (type) => setMounts(list => [...list, createMount(type)], type);
    return (
        <div>
            {mounts.length === 0 && <Hint className="mb-2">{small ? 'V sedle udržíš poníka nebo vlka.' : 'V sedle ujedeš po pláních 3 hexy místo dvou.'} Na uzdě unese zvíře dvakrát tolik co s jezdcem.</Hint>}
            {mounts.map((mount, index) => <Mount key={index} mount={mount} index={index} />)}
            <div className="mt-2 grid grid-cols-3 gap-1.5">
                {MOUNT_KINDS.map(({ type }) => {
                    const Icon = iconFor(type);
                    return <button key={type} type="button" onClick={() => { tap(); add(type); }} className="press flex min-h-[58px] flex-col items-center justify-center gap-1 bg-fl-paper cut-block-alt"><Icon size={21} className="text-fl-primary" /><b className="flex items-center gap-0.5 text-[14.5px] leading-none"><Plus size={12} />{type}</b></button>;
                })}
            </div>
        </div>
    );
};

export default Mounts;
