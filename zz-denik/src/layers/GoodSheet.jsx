/* Detail zboží: hodnoty, kam s tým po kúpe a recept na výrobu. */
import React, { useMemo, useState } from 'react';
import { useCatalog } from '../context/CatalogContext.jsx';
import { effectLabel, goodsEffect } from '../goods/effects.js';
import { backpackCounts, canAfford, countInBackpack, detailTexts, hasCraftMaterials, isBlank, isEquippableCatalogItem, priceInfo, purseAfter, valueTiles } from '../goods/goodsFormat.js';
import { getManyThingsWpCost } from '../goods/manyThings.js';
import { addItem, buyAndEquip, buyGoods } from '../state/actions/gear.js';
import { spendWillpower } from '../state/actions/vitals.js';
import { useChar, useHasChar } from '../state/characters.js';
import { addToCart, useCart } from '../state/goods.js';
import { isActive, myself, useParty } from '../state/party.js';
import { openLayer } from '../state/ui.js';
import { planCraft } from '../utils/crafting.js';
import { craftTime, willPrice } from '../utils/format.js';
import { itemFromCatalog } from '../utils/gear.js';
import { hasPsychicPower } from '../utils/kinModel.js';
import { formatCoins, moneyToCopper } from '../utils/money.js';
import { capital } from '../utils/prose.js';
import { getTalentRank } from '../utils/talents.js';
import { toRoman } from '../rules/talentBonuses.js';
import { Price } from '../parts/Price.jsx';
import Sheet from '../ui/Sheet.jsx';
import RuleText from '../ui/RuleText.jsx';
import { Button, Hint, Segmented, SourceTag, cx } from '../ui/kit.jsx';
import { Backpack, Check, Gift, Hammer, ShoppingCart, Sparkles, X } from '../ui/icons.jsx';

export const Mark = ({ ok }) => (ok
    ? <Check size={18} className="mt-0.5 shrink-0 text-fl-good" aria-label="máš" />
    : <X size={18} className="mt-0.5 shrink-0 text-fl-blood" aria-label="chybí" />);

const Recipe = ({ item, onCraft }) => {
    const char = useChar();
    const played = useHasChar();
    const { allItems } = useCatalog();
    const plan = useMemo(() => planCraft({ char, recipe: item, catalog: allItems, quantity: 1 }), [char, item, allItems]);
    const noTalent = plan.reasons.some(reason => reason.startsWith('Chybí talent') || reason.startsWith('Talent '));
    const tools = [plan.process && !plan.process.home && plan.process.workshop, ...plan.tools].filter(Boolean);
    const talents = plan.talent.required.map(talent => (talent.minRank > 1 ? `${talent.name} ${toRoman(talent.minRank)}` : talent.name)).join(' nebo ');
    return (
        <section>
            <div className="flex items-center gap-2">
                <h3 className="min-w-0 flex-1 font-display text-[23px] font-semibold leading-none">Recept</h3>
                {played && <Button kind="paper" size="sm" icon={Hammer} onClick={onCraft}>Vyrobit</Button>}
            </div>
            {!played ? <p className="mt-1 text-[15.5px] leading-snug">{[talents, ...plan.components.map(component => component.raw)].filter(Boolean).join(', ')}</p> : <ul className="mt-1.5 space-y-1 text-[15.5px] leading-snug">
                {talents && <li className="flex gap-2"><Mark ok={!noTalent || Boolean(plan.craftsman)} />{talents}{!noTalent ? plan.talent.name && ` (máš ${toRoman(plan.talent.rank)})` : plan.craftsman && ` (vyrobí ${plan.craftsman.forms[0]} z tvrze)`}</li>}
                {plan.components.map(component => (
                    <li key={component.index} className="flex gap-2">
                        {component.manual ? <span className="w-[18px] shrink-0 text-center font-bold text-fl-text-muted">?</span> : <Mark ok={component.ok} />}
                        <span>{component.raw}{!component.manual && component.have > 0 && <span className="text-fl-text-muted">, máš {component.have}</span>}</span>
                    </li>
                ))}
            </ul>}
            <Hint className="mt-1.5"><RuleText>{[!isBlank(item.Čas) && (item.Čas.includes('/') ? capital(craftTime(item.Čas)) : `Trvá: ${item.Čas}`), tools.length > 0 && `Potřebuješ: ${tools.join(', ')}`].filter(Boolean).join('. ')}</RuleText></Hint>
        </section>
    );
};

const PLACE_LABEL = { equip: 'Hned nasadit', use: 'Do zásob', pack: 'Do batohu' };

const GoodSheet = ({ item, onClose }) => {
    const char = useChar();
    const played = useHasChar();
    const { party, lead } = useParty(state => ({ party: isActive(state), lead: Boolean(myself(state)?.dm) }));
    const inCart = useCart(lines => lines.find(line => line.item === item)?.qty || 0);
    const service = item.Category === 'Služby';
    const effect = goodsEffect(item);
    const places = service || !played ? [] : isEquippableCatalogItem(item) ? ['equip', 'pack'] : effect ? (effect.raw ? ['pack', 'use'] : ['use', 'pack']) : [];
    const [place, setPlace] = useState(places[0] || 'pack');
    const purse = moneyToCopper(char.money);
    const info = priceInfo(item);
    const affordable = canAfford(item, purse);
    const owned = countInBackpack(useMemo(() => backpackCounts(char.inventory), [char.inventory]), item);
    const manyRank = getTalentRank(char, 'path_of_many_things');
    const manyCost = manyRank ? getManyThingsWpCost(item, manyRank, hasPsychicPower(char)) : null;
    const tiles = valueTiles(item);
    const texts = detailTexts(item);

    const take = (paid, close) => {
        const done = place === 'equip' ? buyAndEquip(item, { free: !paid }) : buyGoods([{ item, qty: 1, use: place === 'use' }], paid ? info.copper : 0);
        if (done) close();
    };
    const pull = (close) => {
        if (!spendWillpower(manyCost, `Cesta mnoha věcí: ${item.Předmět}`)) return;
        addItem(itemFromCatalog(item));
        close();
    };
    // Korisť vzniká rovno z cenníka: Vypravěč ju dá postave alebo do truhly.
    const hand = (close) => close(() => openLayer('loot', { item }));
    const verb = service ? 'Zaplatit' : place === 'equip' ? 'Koupit a nasadit' : 'Koupit';

    return (
        <Sheet
            label={item.Předmět}
            onClose={onClose}
            header={(
                <>
                    <p className="flex items-center gap-1.5 text-[14px] font-bold leading-tight text-fl-primary">{item.Category}{item.homebrew && <SourceTag source="homebrew" />}</p>
                    <h2 className="font-display text-[29px] font-semibold leading-[1.02]">{item.Předmět}</h2>
                </>
            )}
            footer={!played ? party && !service && ((close) => <Button kind="ember" size="lg" icon={Gift} className="w-full" onClick={() => hand(close)}>Dát družině</Button>) : (close) => (
                <div className="space-y-2">
                    {info ? (
                        <Button kind="ember" size="lg" className="w-full" disabled={!affordable} feel="medium" onClick={() => take(true, close)}>
                            {affordable ? <>{verb}<Price price={item.price} className="ml-1" /></> : `Chybí ${formatCoins(purseAfter(purse, info.copper).missing)}`}
                        </Button>
                    ) : (
                        <Button kind="ember" size="lg" icon={Backpack} className="w-full" feel="medium" onClick={() => take(false, close)}>{place === 'equip' ? 'Nasadit' : 'Do batohu'}</Button>
                    )}
                    <div className="flex flex-wrap gap-2">
                        {info && <Button kind="paper" icon={ShoppingCart} className="flex-1" onClick={() => addToCart(item)}>Do košíku{inCart > 0 && ` (${inCart})`}</Button>}
                        {info && !service && <Button kind="paper" icon={Backpack} className="flex-1" onClick={() => take(false, close)}>Už ho mám</Button>}
                        {party && lead && !service && <Button kind="paper" icon={Gift} className="flex-1" onClick={() => hand(close)}>Dát družině</Button>}
                    </div>
                </div>
            )}
        >
            {(close) => (
                <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                        <Price price={item.price} size="lg" />
                        {played && <span className="text-[14.5px] font-bold text-fl-text-muted">v měšci {formatCoins(purse)}</span>}
                    </div>
                    {tiles.length > 0 && (
                        <dl className="grid grid-cols-3 gap-1.5">
                            {tiles.map((tile, index) => (
                                <div key={tile.label} className={cx('min-w-0 bg-fl-paper px-2.5 py-2', index % 2 ? 'cut-block' : 'cut-block-alt')}>
                                    <dt className="text-[13px] font-bold leading-none text-fl-text-muted">{tile.label}</dt>
                                    <dd className={cx('mt-1 break-words font-display font-semibold leading-none', tile.value.length > 9 ? 'text-[16px]' : 'text-[22px]')}>{tile.value}</dd>
                                </div>
                            ))}
                        </dl>
                    )}
                    {owned > 0 && <p className="flex items-center gap-1.5 text-[15px] font-bold text-fl-good"><Backpack size={18} />V batohu už máš {owned}×</p>}
                    {texts.length > 0 && <div className="prose-book space-y-2 text-[16px]">{texts.map(entry => <p key={entry.label}>{texts.length > 1 && <b className="font-sans text-[14px] text-fl-primary">{entry.label}: </b>}<RuleText>{entry.text}</RuleText></p>)}</div>}
                    {places.length > 1 && (
                        <div>
                            <Segmented label="Kam s tím" value={place} onChange={setPlace} options={places.map(id => ({ id, label: PLACE_LABEL[id] }))} />
                            {effect && <Hint className="mt-1.5">{place === 'use' ? `${effectLabel(effect)}.` : 'Zůstane v batohu jako předmět, třeba na výrobu.'}</Hint>}
                        </div>
                    )}
                    {service && effect && <p className="text-[15px] font-bold text-fl-good">{effectLabel(effect)}.</p>}
                    {manyCost !== null && (
                        <Button icon={Sparkles} className="w-full !bg-[#54397f] !text-[#f1eafc]" disabled={(Number(char.willpower) || 0) < manyCost} onClick={() => pull(close)}>
                            Cesta mnoha věcí {toRoman(manyRank)}: vytáhnout za {willPrice(manyCost)}
                        </Button>
                    )}
                    {hasCraftMaterials(item) && <Recipe item={item} onCraft={() => close(() => openLayer('craft', { recipe: item }))} />}
                </div>
            )}
        </Sheet>
    );
};

export default GoodSheet;
