/* Predmet: čo vie, v akom je stave, nasadiť, opraviť, upraviť, zahodiť. */
import React, { useEffect, useState } from 'react';
import { SKILLS } from '../rules/attributes.js';
import { repairInfo } from '../rules/repair.js';
import { smallKinWeaponIssue } from '../rules/kinRules.js';
import { usableOf } from '../rules/usable.js';
import { sayMaterial } from '../utils/crafting.js';
import { useCatalog } from '../context/CatalogContext.jsx';
import { useMyDoc } from '../hooks/useCompanions.js';
import { partSeen, seenOf } from '../party/privacy.js';
import { setSeen } from '../state/actions/privacy.js';
import { useChar } from '../state/characters.js';
import { lightUp, useSupplies } from '../state/actions/effects.js';
import { openLayer } from '../state/ui.js';
import { discardItem, equipFromPack, itemAt, patchItem, repairGear, unequip } from '../state/actions/gear.js';
import { ATTACK_TYPES, isEmptyItem, isEquippable, ITEM_KINDS, kindForCatalogItem, linkItemToCatalog, maxStackFor, parseModifiers, parseProtection, usesRating } from '../utils/gear.js';
import { itemQty } from '../utils/items.js';
import { formatCoins, priceToCopper } from '../utils/money.js';
import ItemFields, { GearValue, sayWeight } from '../parts/ItemFields.jsx';
import { SeenPick } from '../parts/SeenPick.jsx';
import { WearPips } from '../parts/WeaponCard.jsx';
import Sheet from '../ui/Sheet.jsx';
import { Button, Hint, RowButton, Stepper, Switch, cx } from '../ui/kit.jsx';
import { AlertTriangle, Armor, ArrowUpRight, Backpack, BookOpen, Bow, Gift, Hammer, Helmet, Package, PenLine, Shield, Sword, Trash2 } from '../ui/icons.jsx';

const KIND_ICON = { weapon: Sword, armor: Armor, helmet: Helmet, shield: Shield, gear: Package };
const attackLabel = (id) => ATTACK_TYPES.find(type => type.id === id)?.label.toLocaleLowerCase('cs') || id;

const Fact = ({ label, children }) => <div className="min-w-0 text-center"><dt className="text-[13px] font-bold leading-none text-fl-text-muted">{label}</dt><dd className="mt-1 truncate font-display text-[25px] font-semibold leading-none">{children}</dd></div>;

const ItemSheet = ({ target, equip = false, edit = false, onClose }) => {
    const char = useChar();
    const { allItems } = useCatalog();
    const item = itemAt(char, target);
    const [editing, setEditing] = useState(edit);
    const missing = !item || (isEmptyItem(item) && !editing);
    const inPack = target.slot === 'inventory';
    const [material, setMaterial] = useState(null); // null = použiť, keď ju nesiem
    const withParty = Boolean(useMyDoc());
    const source = item ? allItems.find(entry => (item.catalogId && entry.id === item.catalogId) || entry.Předmět === item.name?.trim()) : null;
    const sourceKind = source ? kindForCatalogItem(source) : 'gear';
    const wearable = item && (isEquippable(item) || sourceKind !== 'gear');
    const slotsFull = (isEquippable(item) ? item.kind : sourceKind) === 'weapon' && (char.weapons || []).every(weapon => !isEmptyItem(weapon));
    const [choosing, setChoosing] = useState(equip && slotsFull);

    // Nasadenie na jedno ťuknutie zo zoznamu; keď sú sloty plné, list sa opýta.
    const quick = equip && !slotsFull;
    useEffect(() => {
        if (missing) { onClose(); return; }
        if (quick) { equipFromPack(target.itemId, { catalogItem: source }); onClose(); }
        // Spustí sa raz pri otvorení.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [missing]);
    if (missing || quick) return null;

    const patch = (changes) => patchItem(target, changes);
    const Icon = item.kind === 'weapon' && item.ranged ? Bow : KIND_ICON[item.kind] || Package;
    const modifiers = parseModifiers(item.properties);
    const protection = usesRating(item) ? parseProtection(item.properties) : [];
    const repair = repairInfo(char, item, source);
    const field = usesRating(item) ? 'rating' : 'bonus';
    const withMaterial = material ?? repair?.have > 0;
    const issue = item.kind === 'weapon' ? smallKinWeaponIssue(char, item) : null;
    const qty = itemQty(item);
    const effect = source?.Účinek;
    const kindLabel = ITEM_KINDS.find(kind => kind.id === item.kind)?.label;
    const price = priceToCopper(item.price || source?.price);
    const usable = inPack ? usableOf(item) : null;
    const use = () => {
        if (usable.kind === 'light') lightUp(target.itemId);
        else if (usable.kind === 'supply') useSupplies(target.itemId);
        else openLayer('use', { itemId: target.itemId });
    };

    const wear = (close, goal) => close(() => equipFromPack(target.itemId, { target: goal, catalogItem: source }));

    return (
        <Sheet
            onClose={onClose}
            tall={editing}
            label={item.name || 'Předmět'}
            header={
                <div className="flex items-center gap-3">
                    <span className="flex h-[54px] w-[54px] shrink-0 items-center justify-center bg-fl-paper text-fl-primary cut-block-alt"><Icon size={33} /></span>
                    <div className="min-w-0"><h2 className="font-display text-[28px] font-semibold leading-none">{item.name || 'Bez názvu'}</h2><p className="mt-1 text-[14.5px] leading-snug text-fl-text-muted">{[kindLabel, sayWeight(item.weight), price > 0 && `cena ${formatCoins(price)}`].filter(Boolean).join(', ')}</p></div>
                </div>
            }
            footer={(close) => (editing ? <Button kind="ember" size="lg" className="w-full" onClick={() => (edit ? close() : setEditing(false))}>Hotovo</Button> : (
                <div className="flex flex-wrap gap-2">
                    <Button kind="paper" size="lg" icon={Trash2} aria-label="Zahodit" className="!px-4" onClick={() => close(() => discardItem(target))} />
                    <Button kind="paper" size="lg" icon={PenLine} className="flex-1" onClick={() => setEditing(true)}>Upravit</Button>
                    {usable && <Button kind="ember" size="lg" className="flex-[1.2] !px-3" onClick={() => close(use)}>{usable.verb}</Button>}
                    {inPack && wearable && <Button kind="ember" size="lg" icon={ArrowUpRight} className="flex-1" onClick={() => (slotsFull ? setChoosing(true) : wear(close))}>Nasadit</Button>}
                    {!inPack && <Button kind="ink" size="lg" icon={Backpack} className="flex-1" onClick={() => close(() => unequip(target))}>Sundat</Button>}
                </div>
            ))}
        >
            {(close) => (editing ? (
                <>
                    {source && (
                        <Button kind="paper" icon={BookOpen} className="mb-3 w-full" onClick={() => patch({ ...linkItemToCatalog(item, source), id: item.id, weight: item.weight, ...(inPack ? {} : { kind: item.kind }) })}>Načíst hodnoty z katalogu</Button>
                    )}
                    <ItemFields item={item} onPatch={patch} lockKind={!inPack} autoFocus={edit} />
                </>
            ) : choosing ? (
                <div className="animate-ink-in">
                    <p className="text-[16px] leading-snug">Všechny sloty zbraní jsou plné. Co půjde do batohu?</p>
                    {(char.weapons || []).map((weapon, index) => (
                        <RowButton key={weapon.id || index} icon={weapon.ranged ? Bow : Sword} title={weapon.name} text={`bonus ${weapon.bonus || 0}, zranění ${weapon.damage || 1}`} onClick={() => wear(close, { slot: 'weapons', index })} className="border-t border-fl-border/45" />
                    ))}
                    <Button kind="paper" className="mt-2 w-full" onClick={() => setChoosing(false)}>Nechat, jak to je</Button>
                </div>
            ) : (
                <>
                    {item.kind === 'weapon' && (
                        <dl className="mt-1 grid grid-cols-4 gap-2 border-y border-fl-border/60 py-3">
                            <Fact label="Bonus">{item.bonus || '0'}{item.bonusMax && item.bonusMax !== item.bonus && <span className="text-[16px] opacity-75">/{item.bonusMax}</span>}</Fact>
                            <Fact label="Zranění">{item.damage || '1'}</Fact>
                            <Fact label="Dosah"><span className="text-[19px]">{(item.range || 'paže').toLocaleLowerCase('cs').replace(/^(?:na )?délk[ua] /, '')}</span></Fact>
                            <Fact label="Ruce"><span className="text-[19px]">{/^\s*2/.test(item.hands || '') ? 'obě' : 'jedna'}</span></Fact>
                        </dl>
                    )}
                    {issue && <p className="mt-2 flex items-start gap-1.5 text-[15px] font-bold leading-snug text-fl-blood"><AlertTriangle size={17} className="mt-0.5 shrink-0" />{issue.text}</p>}
                    {(item.properties || modifiers.length > 0) && <p className="mt-2.5 text-[16px] font-medium leading-snug">{item.properties}</p>}
                    {(modifiers.length > 0 || protection.length > 0) && (
                        <ul className="mt-1.5 space-y-0.5">
                            {modifiers.map(modifier => <li key={modifier.skill} className={cx('text-[15px] font-bold', modifier.value < 0 ? 'text-fl-blood' : 'text-fl-good')}>{SKILLS[modifier.skill].name} {modifier.value > 0 ? '+' : '−'}{Math.abs(modifier.value)} <span className="font-medium text-fl-text-muted">počítá se samo</span></li>)}
                            {protection.map((rule, index) => <li key={index} className="text-[15px] font-bold">{rule.factor ? 'Poloviční' : `Nejvýš ${rule.rating}`} proti: {rule.types.map(attackLabel).join(', ')}</li>)}
                        </ul>
                    )}
                    {effect && <p className="mt-2 text-[16px] leading-snug prose-book">{effect}</p>}
                    {item.notes && <p className="mt-2 whitespace-pre-line text-[16px] italic leading-snug">{item.notes}</p>}

                    {(usesRating(item) || item.kind === 'weapon') && (
                        <div className={cx('mt-2', (item.kind !== 'weapon' || item.properties || effect || item.notes) && 'border-t border-fl-border/60 pt-2')}>
                            <GearValue label={item.kind === 'weapon' ? 'Stav (bonus)' : item.kind === 'shield' ? 'Stav štítu' : 'Třída zbroje'} item={item} field={field} signed={item.kind === 'weapon'} onPatch={patch} />
                            <WearPips value={item[field]} max={item[`${field}Max`]} className="text-fl-primary" />
                        </div>
                    )}
                    {repair && (
                        <div className="mt-3 bg-fl-paper/70 p-3 cut-block-alt">
                            <p className="flex items-center gap-2 font-display text-[21px] font-semibold leading-tight"><Hammer size={21} className="text-fl-primary" />Poškozené, chybí {repair.missing}</p>
                            {repair.allowed ? (
                                <>
                                    <p className="mt-1 text-[15px] leading-snug">{[repair.whetstone && 'S brouskem to zvládneš i bez kováře.', repair.die && `${repair.talent} přidá k${repair.die}.`, 'Neúspěch natrvalo sníží maximum.'].filter(Boolean).join(' ')}</p>
                                    {repair.better > 0 && (
                                        <Switch checked={withMaterial} onChange={setMaterial} label={repair.have ? `Použít 1× ${sayMaterial(repair.material)}` : 'Mám surovinu na opravu'}
                                            hint={`${repair.have ? `Máš ${repair.have}.` : repair.material ? `${sayMaterial(repair.material, true)} v batohu není, nic ti neubude.` : ''} Bez suroviny je lepší předmět o ${repair.better} těžší.`.trim()} />
                                    )}
                                    <Button kind="ember" icon={Hammer} className="mt-2 w-full" onClick={() => close(() => repairGear(target, { withMaterial, source }))}>Opravit, trvá čtvrtden</Button>
                                </>
                            ) : <p className="mt-1 text-[15px] leading-snug">Sám to neopravíš, chce to talent {repair.talents.join(' nebo ')}. Když ti ho opraví někdo jiný, přidej body nahoře.</p>}
                        </div>
                    )}
                    {inPack && (
                        <div className="mt-2 flex items-center justify-between">
                            <span className="text-[16px] font-bold">Kusů</span>
                            <Stepper label="Kusů" value={qty} min={1} max={Math.max(qty, maxStackFor(item.weight))} onChange={value => patch({ qty: value })} />
                        </div>
                    )}
                    {inPack && maxStackFor(item.weight) > 1 && qty >= maxStackFor(item.weight) && <Hint>Víc se na jedno místo nevejde, další kusy přidej zvlášť.</Hint>}
                    {withParty && (
                        <div className="mt-3 border-t border-fl-border/60 pt-2.5">
                            <p className="mb-1.5 text-[13px] font-bold leading-none text-fl-primary">Kdo to vidí</p>
                            <SeenPick value={seenOf(item)} onChange={seen => setSeen(target, seen)} />
                            {inPack && partSeen(char, 'pack') !== 'all' && <Hint className="mt-1.5">Celý batoh máš skrytý, takže ho {partSeen(char, 'pack') === 'dm' ? 'vidí nanejvýš Vypravěč' : 'nevidí nikdo'}.</Hint>}
                            <RowButton icon={Gift} title="Podat někomu" text="Spoluhráči nebo do společné truhly" className="mt-1" onClick={() => close(() => openLayer('give', { itemId: item.id }))} />
                        </div>
                    )}
                </>
            ))}
        </Sheet>
    );
};

export default ItemSheet;
