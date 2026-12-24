/* Dielňa: suroviny, lepší materiál, kvalita, palivo a koľko kusov naraz.
   Kožušiny, vlna a ruda sa spracúvajú po dávkach. Pravidlá sú
   v utils/crafting.js, hod v spoločnom podnose na kocky. */
import React, { useMemo, useState } from 'react';
import { useCatalog } from '../context/CatalogContext.jsx';
import { ATTRIBUTE_BY_ID, SKILLS } from '../rules/attributes.js';
import { toRoman } from '../rules/talentBonuses.js';
import { craftItem } from '../state/actions/gear.js';
import { useChar } from '../state/characters.js';
import { craftedItem, DYES, findFuels, findSubstitutes, planCraft, QUALITY_BONUS_TALENTS, QUALITY_PRICE_TALENTS, sayMaterial } from '../utils/crafting.js';
import { DAYS, counted, formatQty } from '../utils/format.js';
import { parseWeight } from '../utils/items.js';
import { sayWeight } from '../parts/ItemFields.jsx';
import { tap } from '../native/haptics.js';
import Sheet from '../ui/Sheet.jsx';
import { DieChip } from '../ui/FlatDie.jsx';
import { Button, Hint, Segmented, Stepper, Switch, cx } from '../ui/kit.jsx';
import { Dices, Hammer } from '../ui/icons.jsx';
import { Mark } from './GoodSheet.jsx';

const signed = (value) => `${value >= 0 ? '+' : '−'}${Math.abs(value)}`;
const lower = (value) => (value ? value.charAt(0).toLocaleLowerCase('cs') + value.slice(1) : value);

const substituteText = ({ effect }) => [
    effect.penalty ? `−${effect.penalty} k hodu` : '',
    effect.rollBonus ? `+${effect.rollBonus} k hodu` : '',
    effect.itemBonus ? `předmět ${signed(effect.itemBonus)}` : '',
    effect.itemBonusDie ? `kostka k${effect.itemBonusDie}` : '',
    effect.damage ? `zranění +${effect.damage}` : '',
    effect.manipulation ? `Manipulace +${effect.manipulation}` : '',
    effect.easesMove ? `Mrštnost +${effect.easesMove}` : '',
    effect.heavier > 1 ? `váha ×${effect.heavier}` : '',
    effect.lighter ? `váha −${formatQty(effect.lighter)}` : '',
    effect.share < 1 ? 'nahradí jen půlku' : ''
].filter(Boolean).join(', ') || 'bez postihu';

/* Čo z dielne vyjde: presne ten kus, ktorý sa po hode zapíše do batohu. */
const resultText = (recipe, plan) => {
    const item = craftedItem(recipe, plan);
    const plus = plan.itemBonus ? ` (${signed(plan.itemBonus)})` : '';
    return [
        item.kind === 'weapon' && item.bonus ? `bonus ${item.bonus}${/^[+]?\d+$/.test(item.bonus) ? '' : plus}`
            : item.rating ? `${item.kind === 'shield' ? 'bonus' : 'zbroj'} ${item.rating}` : plan.itemBonus ? `bonus ${item.bonus ? `+${item.bonus}` : signed(plan.itemBonus)}` : '',
        item.damage ? `zranění ${item.damage}` : '',
        plan.itemBonusDie ? `kostka k${plan.itemBonusDie}` : '',
        plan.touch.manipulation ? `Manipulace +${plan.touch.manipulation}` : '',
        plan.touch.easesMove && item.properties !== String(recipe.Vlastnosti || '') ? `Mrštnost +${plan.touch.easesMove}` : '',
        item.weight !== parseWeight(recipe.Váha) ? sayWeight(item.weight) : '',
        plan.priceMultiplier > 1 ? `cena ×${plan.priceMultiplier}` : ''
    ].filter(Boolean).join(', ');
};

const Option = ({ active, title, text, onClick, disabled }) => (
    <button type="button" role="radio" aria-checked={active} disabled={disabled} onClick={() => { tap(); onClick(); }} className={cx('press min-h-[44px] px-3 py-1.5 text-left disabled:opacity-35', active ? 'bg-fl-primary text-white cut-block' : 'bg-fl-paper cut-block-alt')}>
        <b className="block text-[15px] leading-tight">{title}</b>
        {text && <span className="block text-[13px] leading-tight opacity-80">{text}</span>}
    </button>
);
const Title = ({ children }) => <h3 className="mb-1 text-[14px] font-bold text-fl-primary">{children}</h3>;

const CraftSheet = ({ recipe, onClose }) => {
    const char = useChar();
    const { allItems: catalog } = useCatalog();
    const [quantity, setQuantity] = useState(null); // null = jeden kus, pri lektvaroch a dávkach koľko sa dá
    const [choices, setChoices] = useState({});
    const [substitutes, setSubstitutes] = useState({});
    const [doubles, setDoubles] = useState({}); // z ktorej suroviny dvojnásobok
    const [quality, setQuality] = useState(0);
    const [finish, setFinish] = useState('price');
    const [dye, setDye] = useState('none');
    const [pace, setPace] = useState(1);
    const [workshop, setWorkshop] = useState(null); // null = podľa toho, čo stojí v tvrzi
    const [skill, setSkill] = useState(null); // null = to, v čom je postava lepšia
    const [extra, setExtra] = useState('potency');
    const [again, setAgain] = useState(false);
    const [fuel, setFuel] = useState(null);
    const [manualOk, setManualOk] = useState({});
    const [toolsOk, setToolsOk] = useState(false);
    const [byHired, setByHired] = useState(null); // null = najatý, len keď mi chýba talent

    const mine = { recipe, catalog, choices, substitutes, doubles, quality, finish, dye, fuel, manualOk, pace, workshop, skill, extra };
    const solo = planCraft({ ...mine, char, quantity: 99 });
    const noTalent = solo.reasons.some(reason => reason.startsWith('Chybí talent') || reason.startsWith('Talent '));
    const hired = Boolean(solo.craftsman) && (byHired ?? noTalent);
    const options = hired ? { recipe, catalog, choices, manualOk, workshop, hired } : mine;
    const { process } = solo;
    const single = hired && !process;
    const most = single ? 1 : Math.max(1, solo.maxCraftable);
    // Do dávky bez dielne sa bežne dáva toľko, koľko premení jeden úspech.
    const usual = process?.inside ? process.perQuarter : process ? 6 : recipe.Category === 'Lektvary' || solo.poison ? most : 1;
    const count = Math.min(Math.max(1, quantity ?? usual), most);
    const plan = planCraft({ ...options, char, quantity: count });
    const fuels = useMemo(() => findFuels(char, catalog), [char, catalog]);

    const required = plan.talent.required.map(talent => (talent.minRank > 1 ? `${talent.name} ${toRoman(talent.minRank)}` : talent.name)).join(' nebo ');
    const byPrice = QUALITY_PRICE_TALENTS.includes(plan.talent.name) && finish === 'price';
    const hasQuality = !hired && !process && !plan.poison && [...QUALITY_BONUS_TALENTS, ...QUALITY_PRICE_TALENTS].includes(plan.talent.name);
    const ready = plan.canCraft && (toolsOk || plan.tools.length === 0) && (again || plan.wait === 0);
    const missing = plan.reasons[0] || (plan.wait > 0 && !again ? 'Naposled se to nepovedlo.' : 'Potvrď, že máš po ruce nářadí.');
    const result = resultText(recipe, plan);
    const strain = quality * (plan.finish === 'armor' ? 2 : 1);
    const dice = [
        { kind: 'base', sides: 6, count: plan.dice.base },
        { kind: 'skill', sides: 6, count: plan.dice.skill },
        { kind: 'negative', sides: 6, count: plan.dice.negative },
        { kind: 'gear', sides: 6, count: plan.dice.gear },
        { kind: 'artifact', sides: 8, count: plan.dice.d8 },
        { kind: 'artifact', sides: 10, count: plan.dice.d10 },
        { kind: 'artifact', sides: 12, count: plan.dice.d12 }
    ].filter(die => die.count > 0);
    const modifiers = [
        ...plan.substitutes.map(sub => (sub.rollBonus - sub.penalty ? `${sayMaterial(sub.material)} ${signed(sub.rollBonus - sub.penalty)}` : '')),
        process?.hard ? `${sayMaterial(recipe.Předmět)} −${process.hard}` : '',
        plan.quality ? `kvalita −${strain}` : '',
        plan.dye ? 'barvení −2' : '',
        plan.pace > 1 ? `víc času +${plan.pace / 2}` : '',
        plan.fuel ? `${lower(plan.fuel.material)} ${signed(plan.fuel.bonus)}` : '',
        plan.dice.gear ? `krejčovská dílna +${plan.dice.gear}` : ''
    ].filter(Boolean);

    const setChoice = (index, value) => {
        setChoices(current => ({ ...current, [index]: value }));
        // Iná surovina: pôvodný lepší materiál už nemusí sedieť.
        setSubstitutes(({ [index]: _dropped, ...rest }) => rest);
    };
    const setSubstitute = (index, material) => {
        setSubstitutes(({ [index]: _dropped, ...rest }) => (material ? { ...rest, [index]: material } : rest));
        setDoubles(({ [index]: _dropped, ...rest }) => rest);
    };

    return (
        <Sheet title={recipe.Předmět} subtitle={[process ? 'Zpracování' : 'Výroba', result].filter(Boolean).join(': ')} onClose={onClose} footer={(close) => (
            <>
                {!ready && <p className="mb-2 text-center text-[14.5px] font-bold text-fl-blood">{missing}</p>}
                <Button kind="ember" size="lg" icon={plan.auto ? Hammer : Dices} className="w-full" disabled={!ready} feel="medium" onClick={() => close(() => craftItem(recipe, { ...options, quantity: count }))}>
                    {process ? `Zpracovat ${count}×` : hired ? 'Zadat práci' : plan.poison?.stronger ? 'Namíchat jed' : `Vyrobit ${count > 1 ? `až ${count} ks` : '1 kus'}`}
                </Button>
            </>
        )}>
            <div className="space-y-4">
                {solo.craftsman && <Switch checked={hired} onChange={setByHired} label={`${process ? 'Zpracuje' : 'Vyrobí'} to ${solo.craftsman.forms[0]} z tvrze`} hint={process ? 'Když má svou dílnu, tak bez hodu.' : 'Bez hodu, vždycky jeden kus.'} />}
                {process && (process.home
                    ? <p className="flex gap-2 text-[15.5px] leading-snug"><Mark ok />{process.workshop} v tvrzi{plan.auto && ', bez hodu'}</p>
                    : <Switch checked={process.inside} onChange={setWorkshop} label={`Dílna: ${lower(process.workshop)}`} hint={process.hard ? 'Bez ní to nejde a hod je i tak těžký.' : process.bare ? 'V dílně se nehází a jde to rychleji.' : 'Bez ní to nejde. V dílně se nehází.'} />)}
                <ul className="space-y-0.5 text-[15.5px] leading-snug">
                    {required && !hired && <li className="flex gap-2"><Mark ok={!noTalent} />{required}{plan.talent.name && ` (máš ${plan.talent.required.length > 1 ? `${plan.talent.name} ` : ''}${toRoman(plan.talent.rank)})`}</li>}
                    {plan.workshops.length > 0 && <li className="flex gap-2"><Mark ok />{plan.workshops.map(lower).join(', ')} v tvrzi</li>}
                    {plan.timeText && <li className="text-fl-text-muted">{process ? 'Zabere' : 'Kus trvá'}: {plan.timeText}</li>}
                </ul>
                <section>
                    <Title>Suroviny</Title>
                    {plan.components.length === 0 && <Hint>Recept žádné nepotřebuje.</Hint>}
                    <ul>
                        {plan.components.map(component => {
                            const better = component.manual || hired || process ? [] : findSubstitutes(char, component.material, catalog, recipe, plan.talent);
                            const { rest, substitute } = component;
                            return (
                                <li key={component.index} className="border-t border-fl-border/45 py-2 first:border-0">
                                    {component.manual ? (
                                        <Switch checked={Boolean(manualOk[component.index])} onChange={value => setManualOk(current => ({ ...current, [component.index]: value }))} label={component.label} hint={`Potřeba ${component.needTotal}. Tohle appka v batohu nepozná.`} />
                                    ) : (
                                        <div className="flex items-start gap-2">
                                            <Mark ok={component.ok} />
                                            <span className="min-w-0 flex-1"><b className="block text-[16.5px] leading-tight">{component.usedMaterial}</b><span className="block text-[14px] text-fl-text-muted">potřeba {component.needTotal}, máš {component.have}{count > 1 && component.needPerItem !== component.needTotal && ` (${formatQty(component.needPerItem)} na kus)`}{rest && `. K tomu ${sayMaterial(rest.material)}: potřeba ${rest.needTotal}, máš ${rest.have}`}</span></span>
                                        </div>
                                    )}
                                    {component.options.length > 1 && (
                                        <div role="radiogroup" aria-label="Z čeho" className="mt-1.5 flex flex-wrap gap-1.5">
                                            {component.options.map((option, index) => <Option key={index} active={component.optionIndex === index} title={option.label} text={formatQty(option.qty)} onClick={() => setChoice(component.index, index)} />)}
                                        </div>
                                    )}
                                    {better.length > 0 && (
                                        <div role="radiogroup" aria-label="Materiál" className="mt-1.5 flex flex-wrap gap-1.5">
                                            <Option active={!substitutes[component.index]} title={component.material} text="běžný materiál" onClick={() => setSubstitute(component.index, null)} />
                                            {better.map(option => <Option key={option.material} active={substitutes[component.index] === option.material} title={option.material} text={`${substituteText(option)}, máš ${option.available}`} onClick={() => setSubstitute(component.index, option.material)} />)}
                                        </div>
                                    )}
                                    {substitute?.twice && <Switch checked={Boolean(doubles[component.index])} onChange={value => setDoubles(current => ({ ...current, [component.index]: value }))} label="Dvakrát tolik materiálu" hint={substitute.twice.keeps ? 'Zbroj ani váha pak neklesnou.' : `Předmět dostane další +${substitute.twice.itemBonus}.`} />}
                                </li>
                            );
                        })}
                    </ul>
                </section>
                {hasQuality && (
                    <section>
                        <Title>Jak se s tím vyhraješ</Title>
                        {plan.clothArmor && <Segmented label="Co zlepšíš" value={finish} onChange={setFinish} options={[{ id: 'price', label: 'Dražší kus' }, { id: 'armor', label: 'Lepší zbroj' }]} className="mb-1.5" />}
                        <Segmented label="Kvalita" value={quality} onChange={setQuality} options={[
                            { id: 0, label: 'Běžně' },
                            { id: 1, label: byPrice ? 'Cena ×2' : 'Předmět +1', disabled: plan.talent.rank < 2 },
                            { id: 2, label: byPrice ? 'Cena ×4' : 'Předmět +2', disabled: plan.talent.rank < 3 }
                        ]} />
                        <Hint className="mt-1">{quality ? `Trvá ${quality === 1 ? 'dvakrát' : 'čtyřikrát'} déle a hod je o ${strain} těžší.` : 'Lepší kus od úrovně talentu II, nejlepší od III.'}</Hint>
                    </section>
                )}
                {!hired && plan.canDye && (
                    <section>
                        <Title>Barvení kůže</Title>
                        <Segmented label="Barvení kůže" value={dye} onChange={setDye} options={[{ id: 'none', label: 'Bez barvy' }, ...Object.entries(DYES).map(([id, name]) => ({ id, label: `${name} +1` }))]} />
                        <Hint className="mt-1">Umí to Koželuh III. Hod je o 2 těžší.</Hint>
                    </section>
                )}
                {!hired && plan.poison && (
                    <section>
                        <Title>Úspěchy navíc</Title>
                        <Segmented label="Úspěchy navíc" value={extra} onChange={setExtra} options={[{ id: 'potency', label: 'Silnější jed' }, { id: 'pieces', label: 'Víc dávek' }]} />
                        <Hint className="mt-1">{extra === 'potency' ? 'První úspěch udělá jed s účinností 3, každý další ji zvýší o 1.' : 'Každý úspěch je jedna dávka s účinností 3.'}</Hint>
                    </section>
                )}
                {!hired && plan.roll.skills.length > 1 && (
                    <section>
                        <Title>Čím házíš</Title>
                        <Segmented label="Dovednost" value={plan.roll.skill} onChange={setSkill} options={plan.roll.skills.map(id => ({ id, label: SKILLS[id].name }))} />
                    </section>
                )}
                {!hired && !process && (
                    <section>
                        <Title>Kolik času tomu dáš</Title>
                        <Segmented label="Čas" value={pace} onChange={setPace} options={[
                            { id: 1, label: 'Běžně' },
                            { id: 2, label: '2× déle: +1' },
                            { id: 4, label: '4× déle: +2' }
                        ]} />
                    </section>
                )}
                {plan.wait > 0 && <Switch checked={again} onChange={setAgain} label="Zkusit to znovu hned" hint={`Naposled se to nepovedlo. Příručka chce počkat ještě ${counted(plan.wait, DAYS)}, nebo mít vyšší Řemesla.`} />}
                {plan.fuelable && fuels.length > 0 && (
                    <section>
                        <Title>Palivo</Title>
                        <div role="radiogroup" aria-label="Palivo" className="flex flex-wrap gap-1.5">
                            <Option active={!fuel} title="Bez paliva" onClick={() => setFuel(null)} />
                            {fuels.map(option => <Option key={option.material} active={fuel === option.material} title={`${option.material} ${signed(option.bonus)}`} text={`máš ${option.available}`} onClick={() => setFuel(option.material)} />)}
                        </div>
                        {fuel && <Hint className="mt-1">Jedna jednotka shoří, i když se výroba nepovede.</Hint>}
                    </section>
                )}
                {plan.tools.length > 0 && <Switch checked={toolsOk} onChange={setToolsOk} label={`Mám: ${plan.tools.map(lower).join(', ')}`} hint={hired ? 'Nářadí má svoje, dílnu potřebuje.' : 'Bez správného nářadí a dílny to nejde.'} />}
                {!single && !plan.poison?.stronger && (
                    <section className="flex items-center gap-3">
                        <span className="min-w-0 flex-1">
                            <b className="block text-[16px] leading-tight">{process ? 'Kolik do toho dáš' : 'Kolik kusů'}</b>
                            <span className="block text-[14px] leading-snug text-fl-text-muted">
                                {solo.maxCraftable > 0 && `Suroviny stačí na ${most}. `}{!process ? 'Každý úspěch je jeden kus.' : plan.auto ? '' : process.bare === 'batch' ? 'Každý úspěch zpracuje k6 kusů, neúspěch zničí všechno.' : process.hard ? 'Za čtvrtden je hotový jen jeden kus.' : 'Bez dílny jde jen po jednom.'}
                            </span>
                        </span>
                        <Stepper label="Kusů" value={count} min={1} max={most} onChange={setQuantity} />
                    </section>
                )}
                {!plan.auto && (
                    <section className="bg-fl-paper px-3 py-2.5 cut-block-alt">
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                            {dice.map(die => <span key={`${die.kind}${die.sides}`} className="flex items-center gap-1.5"><DieChip kind={die.kind} sides={die.sides} size={26} /><b className="font-display text-[21px] font-semibold leading-none">{die.count}×</b></span>)}
                        </div>
                        <Hint className="mt-1.5">{ATTRIBUTE_BY_ID[plan.roll.attribute].name} a {SKILLS[plan.roll.skill].name}{plan.talent.die ? ` s kostkou k${plan.talent.die} za talent` : ''}{modifiers.length > 0 && `. Započítáno: ${modifiers.join(', ')}`}.</Hint>
                        {plan.notes.map(note => <Hint key={note}>{note}</Hint>)}
                    </section>
                )}
            </div>
        </Sheet>
    );
};

export default CraftSheet;
