/* Jedna stavba: čo dáva a čo sa v nej dá robiť, alebo plán, ako ju postaviť. */
import React, { useState } from 'react';
import { BUILDING_BY_ID, CONVERSIONS, GATHERING, HERDS, HIRELINGS, HIRELING_BY_ID, PERISHABLE } from '../data/stronghold.js';
import { SKILLS } from '../rules/attributes.js';
import { buildersFor, buildPlan, countOf, hiredOf, homeOf, PACE, practiceFor, SHIFTS, strongholdOf } from '../rules/stronghold.js';
import { isCaster } from '../rules/magic.js';
import { useChar } from '../state/characters.js';
import {
    addExisting, build, buyMaterials, demolish, drawWater, execute, practiceAt, scribe, setDamage, warmUp
} from '../state/actions/stronghold.js';
import { navigate, openLayer } from '../state/ui.js';
import { DAYS, counted } from '../utils/format.js';
import { formatCoins, moneyToCopper } from '../utils/money.js';
import { confirmAction } from '../shell/Confirm.jsx';
import { HerdRow, HirelingRow, WorkRow } from '../parts/HoldRows.jsx';
import { useMaterials } from '../parts/materials.js';
import BuildingSign from '../ui/BuildingSign.jsx';
import RuleText from '../ui/RuleText.jsx';
import Sheet from '../ui/Sheet.jsx';
import { Button, Hint, Segmented, SourceTag, Switch } from '../ui/kit.jsx';
import { Droplets, Flame, Hammer, PenLine, ShoppingBag, Skull, Target } from '../ui/icons.jsx';
import { Mark } from './GoodSheet.jsx';

const lower = (text) => text.toLocaleLowerCase('cs');
const Title = ({ children }) => <h3 className="mb-1 text-[14px] font-bold text-fl-primary">{children}</h3>;

/* Čo z dielne vyjde za týždeň, keď v nej niekto pracuje. */
const Output = ({ id, hold }) => {
    const { building, crew } = HIRELING_BY_ID[id];
    const conversion = CONVERSIONS.find(item => item.id === id);
    const gathering = GATHERING.find(item => item.id === id);
    const workers = Math.min(hiredOf(hold, id), countOf(hold, building) * (crew || 1));
    if (workers < 1) return null;
    if (gathering) return <Hint>Za týden přibude {Object.entries(gathering.gives).map(([material, amount]) => `${amount * workers * SHIFTS}× ${lower(material)}`).join(' a ')}.</Hint>;
    if (!conversion) return null;
    const stock = conversion.from.reduce((sum, material) => sum + (hold.stores[material] || 0), 0);
    const limit = workers * SHIFTS * 12;
    return <Hint>{stock ? `Tenhle týden zpracuje ${Math.min(stock, limit)} z ${stock}.` : `Ve skladu není co zpracovat: ${conversion.from.map(lower).join(', ')}.`} Zvládne {limit} týdně.</Hint>;
};

const DAMAGE = [{ id: 0, label: 'Celé' }, { id: 1, label: 'Poškozené' }, { id: 2, label: 'Prolomené' }];

/* Čo sa tu dá robiť práve teraz. */
const Use = ({ id, hold, char, close }) => {
    const home = Boolean(homeOf(char));
    const workers = HIRELINGS.filter(({ building }) => building === id);
    const practice = practiceFor(char, id);
    const herd = BUILDING_BY_ID[id].herd;
    return (
        <div className="space-y-2">
            {practice && (
                <>
                    <Button kind="ember" size="lg" icon={Target} className="w-full" disabled={practice.done || practice.full} onClick={() => practiceAt(id)}>{practice.full ? 'Lepší už nebudeš' : practice.done ? 'Procvičeno' : 'Cvičit čtvrtden'}</Button>
                    <Hint>{practice.done ? `${SKILLS[practice.skill].name} teď zlepšíš o 1 zkušenost levněji. Znovu cvičit půjde až po zlepšení.` : `Dá 1 zkušenost, kterou jde utratit jen za ${SKILLS[practice.skill].name}.`}</Hint>
                </>
            )}
            {id === 'well' && home && <Button kind="ember" size="lg" icon={Droplets} className="w-full" onClick={drawWater}>Naplnit měch na k12</Button>}
            {id === 'fireplace' && home && char.conditions?.cold && <Button kind="ember" size="lg" icon={Flame} className="w-full" onClick={warmUp}>Ohřát se</Button>}
            {id === 'scriptorium' && home && isCaster(char) && <Button kind="ember" size="lg" icon={PenLine} className="w-full" onClick={() => close(scribe)}>Zapsat kouzlo do grimoáru</Button>}
            {id === 'marketplace' && <Button kind="ember" size="lg" icon={ShoppingBag} className="w-full" onClick={() => close(() => navigate('zbozi'))}>Otevřít Zboží</Button>}
            {id === 'gallows' && <Button kind="blood" size="lg" icon={Skull} className="w-full" onClick={execute}>Veřejná poprava</Button>}
            {id === 'ramparts' && <Segmented label="Stav hradeb" value={hold.built.ramparts.damage || 0} onChange={value => setDamage('ramparts', value)} options={DAMAGE} />}
            {herd && <HerdRow herd={HERDS[herd].id} hold={hold} />}
            {workers.map(hireling => <div key={hireling.id}><HirelingRow hireling={hireling} hold={hold} text={false} /><Output id={hireling.id} hold={hold} /></div>)}
            {['field', 'garden', 'pasture', 'sheepfold'].includes(id) && <HirelingRow hireling={HIRELING_BY_ID.farmer} hold={hold} />}
            {id === 'rootCellar' && <Hint>Ušetří {PERISHABLE.map(lower).join(', ')} – bez Sklepa se na konci týdne zkazí.</Hint>}
            {(practice || ['well', 'fireplace', 'scriptorium'].includes(id)) && !home && <Hint>Jde to jen doma.</Hint>}
        </div>
    );
};

/* Plán stavby. */
const Plan = ({ id, hold, char, options, setOptions, plan, materials }) => {
    const building = BUILDING_BY_ID[id];
    const builders = buildersFor(hold, plan.option);
    const purse = moneyToCopper(char.money);
    const short = plan.materials.filter(item => item.missing > 0);
    const priced = short.every(item => item.cost > 0);
    return (
        <div className="space-y-4">
            {building.needs?.length > 1 && (
                <Segmented label="Z čeho" value={options.option} onChange={option => setOptions({ ...options, option, by: 'me' })} options={building.needs.map(({ of }, index) => ({ id: index, label: Object.entries(of).map(([material, amount]) => `${amount}× ${lower(material)}`).join(', ') }))} />
            )}
            {plan.materials.length > 0 && (
                <section>
                    <Title>Suroviny ze skladu</Title>
                    <ul>
                        {plan.materials.map(({ material, need, have, missing }) => (
                            <li key={material} className="flex items-center gap-2 border-t border-fl-border/45 py-1.5 text-[16px] first:border-0">
                                <Mark ok={missing === 0} /><span className="min-w-0 flex-1"><b>{material}</b> <span className="text-fl-text-muted">máš {have}</span></span><b className="font-display text-[21px] font-semibold leading-none tabular-nums">{need}</b>
                            </li>
                        ))}
                    </ul>
                    {short.length > 0 && (
                        <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                            <Button size="sm" kind="paper" disabled={!priced || purse < plan.cost} onClick={() => buyMaterials(short.map(({ material, missing, cost }) => ({ material, amount: missing, cost })))}>{priced ? `Dokoupit za ${formatCoins(plan.cost)}` : 'Nejde koupit'}</Button>
                            <Button size="sm" kind="paper" onClick={() => openLayer('stores', { wanted: Object.fromEntries(short.map(({ material, missing }) => [material, missing])) })}>Přidat do skladu</Button>
                        </div>
                    )}
                </section>
            )}
            {(plan.requirements.length > 0 || building.condition || plan.tools.length > 0) && (
                <section>
                    <Title>Co je potřeba</Title>
                    <ul className="space-y-1 text-[15.5px] leading-snug">
                        {plan.requirements.map(item => <li key={item.label} className="flex gap-2"><Mark ok={item.ok} />{item.kind === 'talent' ? `Talent ${item.label}, nebo najatý Mistr stavitel` : `Nejdřív ${item.label}`}</li>)}
                        {plan.tools.length > 0 && <li>Nářadí: {plan.tools.join(', ')}</li>}
                        {building.condition && <li>A k tomu: {building.condition}</li>}
                    </ul>
                </section>
            )}
            {builders.length > 0 && (
                <section>
                    <Title>Kdo staví</Title>
                    <Segmented label="Kdo staví" value={options.by} onChange={by => setOptions({ ...options, by })} options={[{ id: 'me', label: 'Já' }, ...builders.map(by => ({ id: by, label: HIRELING_BY_ID[by].name }))]} />
                    {plan.auto && <Hint className="mt-1">Vždy uspěje, hod není potřeba.</Hint>}
                </section>
            )}
            {!plan.auto && building.days > 0 && (
                <section>
                    <Title>Kolik času tomu dáš</Title>
                    <Segmented label="Čas" value={options.pace} onChange={pace => setOptions({ ...options, pace })} options={Object.entries(PACE).map(([pace, bonus]) => ({ id: Number(pace), label: bonus ? `${pace}× déle: +${bonus}` : 'Běžně' }))} />
                </section>
            )}
            {plan.failed && <Switch checked={options.again} onChange={again => setOptions({ ...options, again })} label="Zkusit to znovu" hint="Naposled to nevyšlo. Podle Příručky potřebuješ vyšší Řemesla, nebo ať to zkusí někdo jiný." />}
            <Hint>Pracuje se dva čtvrtdny denně. {plan.auto ? '' : 'Hod na Řemesla je na začátku, suroviny spotřebuje až úspěch.'}</Hint>
        </div>
    );
};

const BuildingSheet = ({ id, plan: planning = false, onClose }) => {
    const char = useChar();
    const { prices } = useMaterials();
    const hold = strongholdOf(char);
    const building = BUILDING_BY_ID[id];
    const [another, setAnother] = useState(planning);
    const [options, setOptions] = useState({ option: 0, pace: 1, by: 'me', again: false });
    if (!hold) return null;
    const count = countOf(hold, id);
    const works = hold.works.filter(work => work.building === id);
    const plan = buildPlan(char, hold, building, { ...options, prices });
    const single = !building.many && count > 0;
    const showPlan = !single && (another || (count === 0 && works.length === 0));
    const ready = plan.allowed && plan.enough && (!plan.failed || options.again);
    const problem = plan.requirements.find(item => !item.ok);
    const destroy = async (close) => {
        if (await confirmAction({ title: `${building.name} zmizí?`, message: 'Shořelo, zřítilo se nebo jste ji zbourali. Suroviny se nevrátí.', confirmLabel: 'Zničit', danger: true })) { demolish(id); if (count < 2) close(); }
    };
    return (
        <Sheet
            onClose={onClose}
            label={building.name}
            header={(
                <div className="flex items-end gap-3">
                    <BuildingSign id={id} size={96} className="shrink-0" cut="var(--fl-card)" />
                    <span className="min-w-0 pb-0.5">
                        <b className="block font-display text-[28px] font-semibold leading-[1.02]">{building.name}{count > 1 && ` ${count}×`}</b>
                        <span className="mt-1 flex flex-wrap items-center gap-1.5 text-[14px] leading-snug text-fl-text-muted">{count > 0 ? 'stojí' : works.length ? 'staví se' : building.days ? `${counted(plan.days, DAYS)} práce` : 'podle Vypravěče'}{building.reputation && ', Reputace +1'} <SourceTag source={building.ours ? 'homebrew' : 'handbook'} /></span>
                    </span>
                </div>
            )}
            footer={showPlan ? (close) => (
                <div className="flex gap-2">
                    <Button kind="paper" size="lg" onClick={() => close(() => addExisting(id))}>Už stojí</Button>
                    {building.needs && <Button kind="ember" size="lg" icon={Hammer} className="flex-1" feel="medium" disabled={!ready} onClick={() => close(() => build(id, { ...options, prices }))}>{problem ? `Chybí ${problem.label}` : !plan.enough ? 'Chybí suroviny' : plan.auto ? 'Začít stavět' : 'Hodit na Řemesla'}</Button>}
                </div>
            ) : undefined}
        >
            {(close) => (
                <div className="space-y-4">
                    <p className="text-[16.5px] leading-snug"><RuleText>{building.text}</RuleText></p>
                    {works.map(work => <WorkRow key={work.id} work={work} day={Number(char.day) || 1} />)}
                    {showPlan ? <Plan id={id} hold={hold} char={char} options={options} setOptions={setOptions} plan={plan} /> : count > 0 && <Use id={id} hold={hold} char={char} close={close} />}
                    {!showPlan && count > 0 && (
                        <div className="flex flex-wrap gap-1.5 border-t border-fl-border/45 pt-3">
                            {building.many && <Button size="sm" kind="paper" icon={Hammer} onClick={() => setAnother(true)}>Postavit další</Button>}
                            <Button size="sm" kind="ghost" className="!text-fl-blood" onClick={() => destroy(close)}>Zničeno</Button>
                        </div>
                    )}
                </div>
            )}
        </Sheet>
    );
};

export default BuildingSheet;
