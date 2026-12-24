/* Tvrz: obraz, ktorý rastie s každou stavbou, a pod ním stavby, ľudia, sklad
   a obrana. Bez tvrze je tu miesto na jej založenie. */
import React, { useState } from 'react';
import { BUILDING_BY_ID, FLAWS, GROUPS, HERDS, HIRELINGS, SITES } from '../data/stronghold.js';
import {
    countOf, defenseRating, eventNews, flawOf, hiredOf, isReady, peopleOf, reputationOf, reputationParts, siegeSupplies, siteOf, stands, strongholdOf, weeklyWages, weeksDue
} from '../rules/stronghold.js';
import { weatherNow } from '../rules/weather.js';
import { useChar, useCharacters } from '../state/characters.js';
import { useParty } from '../state/party.js';
import {
    adoptStronghold, carriedMaterials, clearFlaw, clearSite, comeHome, cutWood, endTrouble, eventHappened, execute, foundStronghold, leaveHome, moveTreasury, raiseSite, repairLeak, unload
} from '../state/actions/stronghold.js';
import { openLayer, useUi } from '../state/ui.js';
import { useWeather } from '../state/weather.js';
import { tap } from '../native/haptics.js';
import { confirmAction } from '../shell/Confirm.jsx';
import { DAYS, WEEKS, counted, plural } from '../utils/format.js';
import { formatCoins, moneyToCopper, shortCoins } from '../utils/money.js';
import { getTalentRank } from '../utils/talents.js';
import BookHead from '../parts/BookHead.jsx';
import { HerdRow, HirelingRow, WorkRow } from '../parts/HoldRows.jsx';
import Keep from './party/Keep.jsx';
import BuildingSign from '../ui/BuildingSign.jsx';
import CastleScene from '../ui/CastleScene.jsx';
import RuleText from '../ui/RuleText.jsx';
import { Button, Empty, Field, Hint, RowButton, Section, Segmented, cx } from '../ui/kit.jsx';
import { AlertTriangle, Boot, Castle, Coins, Crown, Flag, Hammer, Hourglass, Package, PenLine, Plus, Shield, ShoppingCart, Skull, Swords, Upload, Users } from '../ui/icons.jsx';

const MEN = ['člověk', 'lidé', 'lidí'];
const lower = (text) => text.toLocaleLowerCase('cs');

/* --- Založenie ------------------------------------------------------------ */

const needText = ({ of, tools }) => [
    Object.entries(of).map(([material, amount]) => `${amount}× ${lower(material)}`).join(' a '),
    tools?.length ? tools.join(', ') : ''
].filter(Boolean).join('; ');

const SiteRow = ({ site, name }) => {
    const [open, setOpen] = useState(false);
    const { purse, builder } = useChar(char => ({ purse: moneyToCopper(char.money), builder: getTalentRank(char, 'stavitel') > 0 }));
    const start = (options) => foundStronghold({ name, site: site.id, ...options });
    const buy = async () => {
        if (await confirmAction({ title: `Koupit: ${site.name}?`, message: `Z měšce odejde ${formatCoins(site.price)}.`, confirmLabel: 'Koupit' })) start({ price: site.price });
    };
    return (
        <li className="border-b border-fl-border/45 last:border-0">
            <button type="button" aria-expanded={open} onClick={() => { tap(); setOpen(value => !value); }} className="press flex w-full items-center gap-3 py-2 text-left">
                <BuildingSign id={site.id} site size={82} className="shrink-0" cut="var(--fl-paper-bright)" />
                <span className="min-w-0 flex-1">
                    <b className="block font-display text-[22px] font-semibold leading-tight">{site.name}</b>
                    <span className="block text-[14px] leading-snug text-fl-text-muted">{counted(site.days, DAYS)} stavby, nebo hotová za {formatCoins(site.price)}</span>
                </span>
            </button>
            {open && (
                <div className="animate-ink-in pb-3">
                    {site.needs.map((need, index) => <p key={index} className="text-[15px] leading-snug">{index > 0 && 'nebo '}{needText(need)}</p>)}
                    <Hint className="mt-0.5">{builder ? 'Hodíš na Řemesla jako Stavitel.' : 'Postavit ji umí jen Stavitel, třeba někdo z družiny.'}{purse < site.price && ` Na koupi ti chybí ${formatCoins(site.price - purse)}.`}</Hint>
                    <div className="mt-2 grid grid-cols-2 gap-1.5">
                        {builder && <Button size="sm" kind="ember" icon={Hammer} onClick={() => raiseSite(name, site)}>Stavět</Button>}
                        <Button size="sm" kind={builder ? 'paper' : 'ember'} onClick={() => start({ days: site.days })}>{builder ? 'Staví jiný' : 'Stavitele máme'}</Button>
                        <Button size="sm" kind="paper" icon={Coins} disabled={purse < site.price} onClick={buy}>Koupit</Button>
                        <Button size="sm" kind="paper" onClick={() => start({})}>Už stojí</Button>
                    </div>
                </div>
            )}
        </li>
    );
};

const Founding = ({ scene }) => {
    const [name, setName] = useState('');
    const id = useChar(char => char.id);
    const saved = useCharacters(state => state.saved);
    const others = Object.values(saved).filter(other => other.id !== id && other.stronghold);
    return (
        <div className="mx-auto max-w-2xl">
            <BookHead title="Tvrz" />
            <CastleScene {...scene} hold={null} onOpen={() => {}} className="aspect-[400/262] w-full cut-block" />
            <p className="mt-3 text-[16.5px] leading-snug">Místo, kam se vracíte. Hlídají ho vaši lidé, dílny v něm pracují, i když jste na cestách, a kdo se vrátí domů, dostane Vůli.</p>
            <Field className="mt-3" label="Jak se bude jmenovat?" value={name} onChange={setName} placeholder="Havraní skála" inputClass="!font-display !text-[25px] !font-semibold" />
            {others.length > 0 && (
                <Section title="Družina už ji má" icon={Users} className="mt-5">
                    {others.map(other => <RowButton key={other.id} icon={Castle} title={other.stronghold.name} text={`Vede ji ${other.name || 'jiná postava'}. Tady vznikne vlastní kopie.`} onClick={() => adoptStronghold(other.id)} />)}
                </Section>
            )}
            <Section title="Zabydlet se" icon={Flag} className="mt-5">
                <p className="text-[15.5px] leading-snug">Hrad, sklepení nebo jeskyně, kterou jste vyčistili. Úklid zabere dva čtvrtdny a jeden hod na Řemesla. Když nevyjde, má místo nějakou vadu.</p>
                <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    <Button kind="ember" size="lg" onClick={() => clearSite(name)}>Uklidit a nastěhovat se</Button>
                    <Button kind="paper" size="lg" onClick={() => foundStronghold({ name })}>Už tu bydlíme</Button>
                </div>
            </Section>
            <Section title="Postavit na zelené louce" icon={Hammer} className="mt-6">
                <ul>{SITES.filter(site => !site.ruin).map(site => <SiteRow key={site.id} site={site} name={name} />)}</ul>
            </Section>
        </div>
    );
};

/* --- Stavby --------------------------------------------------------------- */

const Tile = ({ id, name, count, note, onClick }) => (
    <button type="button" onClick={() => { tap(); onClick(); }} className="press relative flex min-h-[116px] flex-col items-center justify-end gap-1 bg-fl-paper px-1 pb-2 pt-2.5 cut-block-alt">
        <BuildingSign id={id} size={66} cut="var(--fl-paper)" />
        <span className="text-center text-[14px] font-bold leading-[1.1]">{name}{count > 1 && ` ${count}×`}</span>
        {note && <span className="text-[12.5px] font-bold leading-none text-fl-blood">{note}</span>}
    </button>
);

const Buildings = ({ hold, day }) => (
    <div className="space-y-5">
        {hold.works.length > 0 && (
            <Section title="Staví se" icon={Hammer}>
                {hold.works.map(work => <WorkRow key={work.id} work={work} day={day} />)}
            </Section>
        )}
        <Button kind="ember" size="lg" icon={Plus} className="w-full" onClick={() => openLayer('build')}>Postavit něco</Button>
        {GROUPS.map(group => {
            const own = group.id === 'home' ? hold.custom : [];
            const list = Object.keys(hold.built).map(id => BUILDING_BY_ID[id]).filter(building => building?.group === group.id);
            if (list.length + own.length === 0) return null;
            return (
                <Section key={group.id} title={group.name}>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                        {list.map(({ id, name }) => <Tile key={id} id={id} name={name} count={countOf(hold, id)} note={hold.built[id].damage ? 'poškozené' : ''} onClick={() => openLayer('building', { id })} />)}
                        {own.map(item => <Tile key={item.id} id="own" name={item.name} onClick={() => openLayer('custom', { id: item.id })} />)}
                    </div>
                </Section>
            );
        })}
        {Object.keys(hold.built).length + hold.custom.length + hold.works.length === 0 && <Empty title="Zatím holé zdi">Začni krbem: 20 kamenů, jeden den a zima ani tma vás doma netrápí.</Empty>}
    </div>
);

/* --- Ľudia ---------------------------------------------------------------- */

const People = ({ hold, char }) => {
    const wages = weeklyWages(hold);
    const list = HIRELINGS.filter(({ id }) => hiredOf(hold, id) > 0);
    const purse = moneyToCopper(char.money);
    const weeks = wages ? Math.floor(hold.treasury / wages) : 0;
    return (
        <div className="space-y-5">
            <Section title="Pokladna" icon={Coins} action={<b className="pb-1 font-display text-[22px] font-semibold leading-none">{formatCoins(hold.treasury)}</b>}>
                <p className="text-[15.5px] leading-snug">{wages ? <>Mzdy stojí <b>{formatCoins(wages)}</b> týdně. {weeks > 0 ? `V pokladně je na ${counted(weeks, ['týden', 'týdny', 'týdnů'])}.` : hold.home ? 'Co chybí, doplatíš z měšce.' : 'V pokladně to není ani na jeden týden.'}</> : 'Peníze, ze kterých se platí lidé, když jste pryč.'}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                    {wages > 0 && <Button size="sm" kind="paper" disabled={purse < wages} onClick={() => moveTreasury(wages)}>Vložit týden mezd</Button>}
                    <Button size="sm" kind="paper" onClick={() => openLayer('money', { mode: 'deposit' })}>Vložit nebo vybrat</Button>
                </div>
            </Section>
            <Section title="Najatí lidé" icon={Users}>
                {list.map(hireling => <HirelingRow key={hireling.id} hireling={hireling} hold={hold} />)}
                {list.length === 0 && <Hint className="pb-1">Ve vesnici se dá najmout strážný, mlynář i kovář. Pracují dva čtvrtdny denně.</Hint>}
                <Button kind="ember" icon={Plus} className="mt-2 w-full" onClick={() => openLayer('hire')}>Najmout</Button>
            </Section>
            <Section title="Týden" icon={Hourglass}>
                <p className="text-[15.5px] leading-snug">Jednou týdně se platí mzdy, dílny zpracují suroviny a tvrz potřebuje údržbu a stráž.</p>
                <Button kind="paper" className="mt-2 w-full" onClick={() => openLayer('week')}>Uzavřít týden</Button>
            </Section>
        </div>
    );
};

/* --- Sklad ---------------------------------------------------------------- */

const Stores = ({ hold, char }) => {
    const carried = carriedMaterials(char);
    const stores = Object.entries(hold.stores).sort(([a], [b]) => a.localeCompare(b, 'cs'));
    const herds = Object.values(HERDS).filter(({ id, building }) => stands(hold, building) || hold.herds[id] > 0);
    return (
        <div className="space-y-5">
            <Section title="Ve skladu" icon={Package}>
                {stores.length > 0 ? (
                    <ul className="grid grid-cols-2 gap-x-6">
                        {stores.map(([material, amount]) => (
                            <li key={material} className="border-b border-fl-border/45">
                                <button type="button" onClick={() => { tap(); openLayer('store', { material }); }} className="press flex min-h-[48px] w-full items-center justify-between gap-2 text-left">
                                    <span className="min-w-0 truncate text-[16px] font-bold">{material}</span>
                                    <b className="shrink-0 font-display text-[23px] font-semibold leading-none tabular-nums">{amount}</b>
                                </button>
                            </li>
                        ))}
                    </ul>
                ) : <Hint>Prázdno. Dřevo a kámen jdou koupit, nakácet nebo přivézt.</Hint>}
                {!stands(hold, 'rootCellar') && ['Maso', 'Plodiny', 'Ryby', 'Mléko'].some(material => hold.stores[material]) && <p className="mt-2 text-[14.5px] font-bold leading-snug text-fl-blood">Bez Sklepa se čerstvé jídlo na konci týdne zkazí.</p>}
                <div className="mt-3 grid grid-cols-2 gap-1.5">
                    <Button kind="ember" icon={ShoppingCart} onClick={() => openLayer('stores')}>Přidat</Button>
                    <Button kind="paper" icon={Hammer} onClick={cutWood}>Kácet dřevo</Button>
                </div>
                {hold.home && carried.length > 0 && <RowButton icon={Upload} title="Vyložit z batohu" text={carried.map(({ material, amount }) => `${amount}× ${lower(material)}`).join(', ')} arrow={false} onClick={unload} className="mt-1" />}
            </Section>
            {herds.length > 0 && <Section title="Zvířata">{herds.map(({ id }) => <HerdRow key={id} herd={id} hold={hold} />)}</Section>}
        </div>
    );
};

/* --- Obrana --------------------------------------------------------------- */

const Defense = ({ hold, char }) => {
    const defense = defenseRating(hold);
    const siege = siegeSupplies(hold);
    const news = eventNews(char);
    const parts = reputationParts(hold);
    return (
        <div className="space-y-5">
            <Section title="Obrana" icon={Shield} action={<b className="pb-0.5 font-display text-[31px] font-semibold leading-none">{defense.total}</b>}>
                {defense.manned ? (
                    <ul>{defense.parts.map(part => <li key={part.id} className="flex items-baseline justify-between gap-3 border-b border-fl-border/45 py-1.5 text-[16px]"><span>{part.label}</span><b className="font-display text-[20px] font-semibold leading-none">{part.value > 0 ? `+${part.value}` : part.value < 0 ? `−${-part.value}` : '0'}</b></li>)}</ul>
                ) : <p className="text-[15.5px] font-bold leading-snug text-fl-blood">Není kdo by bránil. Bez vás a bez stráží nepomůžou ani hradby.</p>}
                <p className="mt-2 text-[15px] leading-snug">{siege.perDay ? <>V obležení padne {counted(siege.perDay, ['jídlo', 'jídla', 'jídel'])} denně, zásoby vydrží <b>{counted(siege.days, DAYS)}</b>. </> : 'V obležení tu nemá kdo hladovět. '}{siege.water ? 'Vodu máte ze studny.' : 'Bez Studny dojde i voda.'}</p>
                <Button kind="blood" size="lg" icon={Swords} className="mt-3 w-full" onClick={() => openLayer('battle')}>{hold.battle?.round ? 'Zpět do bitvy' : 'Útočí na nás'}</Button>
            </Section>
            <Section title="Pověst tvrze" icon={Crown} action={<b className="pb-0.5 font-display text-[31px] font-semibold leading-none">{news.reputation}</b>}>
                <p className="text-[15.5px] leading-snug">Na události v tvrzi hází Vypravěč podle tvojí Reputace{news.dice ? <b>, a teď o {counted(news.dice, ['kostku', 'kostky', 'kostek'])} víc</b> : ''}{news.shift ? <b>. Započítáno {news.shift > 0 ? `+${news.shift}` : `−${-news.shift}`} za pomluvy a strach</b> : ''}.</p>
                {parts.length > 0 && <p className="mt-1.5 text-[14.5px] leading-snug text-fl-text-muted">Z ní za stavby: {parts.map(part => `${lower(part.label)} +${part.value}`).join(', ')}.</p>}
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {(news.dice > 0 || news.shift !== 0) && <Button size="sm" kind="ink" onClick={eventHappened}>Událost proběhla</Button>}
                    {stands(hold, 'gallows') && <Button size="sm" kind="paper" icon={Skull} onClick={execute}>Veřejná poprava</Button>}
                </div>
            </Section>
        </div>
    );
};

/* --- Stránka -------------------------------------------------------------- */

const TABS = [{ id: 'buildings', label: 'Stavby' }, { id: 'people', label: 'Lidé' }, { id: 'stores', label: 'Sklad' }, { id: 'defense', label: 'Obrana' }];
const VIEW = { buildings: Buildings, people: People, stores: Stores, defense: Defense };
let lastTab = 'buildings';

const Banner = ({ icon: Icon = AlertTriangle, title, children, action, tone = 'bg-[#8f2416] text-[#fbeee0]' }) => (
    <div className={cx('flex animate-ink-in items-start gap-3 px-3.5 py-3 cut-block', tone)} role="status">
        <Icon size={24} className="mt-px shrink-0" />
        <div className="min-w-0 flex-1"><b className="block text-[16.5px] leading-tight">{title}</b>{children && <p className="mt-0.5 text-[14.5px] leading-snug opacity-90"><RuleText>{children}</RuleText></p>}</div>
        {action}
    </div>
);

const Figure = ({ icon: Icon, value, label, exact = value, onClick }) => (
    <button type="button" onClick={() => { tap(); onClick(); }} aria-label={`${label}: ${exact}`} className="press flex min-h-[58px] min-w-0 flex-1 flex-col items-center justify-center px-1">
        <span className="flex max-w-full items-center gap-1 whitespace-nowrap font-display text-[calc(clamp(18px,5.9vw,23px)/var(--text-zoom,1))] font-semibold leading-none"><Icon size={16} className="shrink-0 text-[#e7b25c]" />{value}</span>
        <span className="mt-1 text-[13px] font-bold leading-none opacity-70">{label}</span>
    </button>
);

const Home = ({ hold, char, scene }) => {
    const [tab, setTab] = useState(lastTab);
    const day = Number(char.day) || 1;
    const ready = isReady(char, hold);
    const due = weeksDue(char);
    const flaw = flawOf(hold);
    const wages = weeklyWages(hold);
    const View = VIEW[tab];
    const choose = (id) => { lastTab = id; setTab(id); };
    const open = (id) => {
        tap();
        if (id === 'site') openLayer('hold');
        else openLayer(BUILDING_BY_ID[id] ? 'building' : 'custom', { id });
    };
    return (
        <div className="mx-auto max-w-2xl lg:grid lg:max-w-6xl lg:grid-cols-2 lg:items-start lg:gap-x-10">
            <div className="lg:sticky lg:top-[calc(var(--app-header-height)+8px)]">
                <BookHead title={hold.name}><button type="button" aria-label="Upravit tvrz" onClick={() => open('site')} className="press -mr-2 flex h-12 w-11 shrink-0 items-center justify-center text-fl-text-muted"><PenLine size={21} /></button></BookHead>
                <div className="dark overflow-hidden bg-[#1a150f] text-[#f1e6cd] cut-block low:flex">
                    <CastleScene {...scene} hold={hold} ready={ready} onOpen={open} className="aspect-[400/262] w-full low:w-[58%] low:shrink-0" />
                    <div className="flex py-1.5 low:grid low:flex-1 low:grid-cols-2 low:content-evenly">
                        <Figure icon={Crown} value={reputationOf(char)} label="Reputace" onClick={() => choose('defense')} />
                        <Figure icon={Shield} value={defenseRating(hold).total} label="Obrana" onClick={() => choose('defense')} />
                        <Figure icon={Users} value={peopleOf(hold)} label={peopleOf(hold) === 1 ? 'Člověk' : 'Lidí'} onClick={() => choose('people')} />
                        <Figure icon={Coins} value={shortCoins(hold.treasury)} exact={formatCoins(hold.treasury)} label="Pokladna" onClick={() => choose('people')} />
                    </div>
                </div>
                <div className="mt-2 space-y-2">
                    {hold.trouble && <Banner title={hold.trouble.title} action={<Button size="sm" kind="onDark" onClick={endTrouble}>Vyřešeno</Button>}>{hold.trouble.text}</Banner>}
                    {hold.leak && <Banner title="Teče střecha" action={<Button size="sm" kind="onDark" onClick={repairLeak}>Opravit</Button>}>V zimě a na podzim všichni uvnitř prochladnou.</Banner>}
                    {flaw && flaw.id !== 'leak' && <Banner title={flaw.name} tone="bg-fl-paper text-fl-surface" action={<Button size="sm" kind="ink" onClick={clearFlaw}>Vyřešeno</Button>}>{FLAWS.find(item => item.id === flaw.id).text}</Banner>}
                    {!ready && <Banner icon={Hammer} title={`${siteOf(hold).name} se staví`} tone="bg-fl-paper text-fl-surface">{`Hotovo za ${counted(hold.readyOn - day, DAYS)}. Pak se můžete nastěhovat.`}</Banner>}
                    {ready && due > 0 && <Banner icon={Hourglass} title={due > 1 ? `${plural(due, ['Uplynul', 'Uplynuly', 'Uplynulo'])} ${counted(due, WEEKS)}` : 'Uplynul týden'} tone="bg-fl-primary text-white" action={<Button size="sm" kind="onDark" onClick={() => openLayer('week')}>Uzavřít</Button>}>{wages ? `Mzdy ${formatCoins(wages)}, údržba a práce v dílnách.` : 'Údržba a co se mezitím stalo.'}</Banner>}
                </div>
                {ready && !hold.trouble && (hold.home ? (
                    <RowButton icon={Boot} title="Jsme doma" text="Až vyrazíte, nechte lidem na mzdy." value={<span className="font-sans text-[15px] font-bold text-fl-primary">Odejít</span>} arrow={false} onClick={() => (wages > 0 ? openLayer('leave') : leaveHome())} />
                ) : (
                    <Button kind="ember" size="lg" icon={Castle} className="mt-2 w-full" onClick={comeHome}>Vrátili jsme se domů</Button>
                ))}
            </div>
            <div className="mt-3 lg:mt-[54px]">
                <Segmented label="Část tvrze" value={tab} onChange={choose} options={TABS} />
                <div key={tab} className="mt-4 animate-ink-in"><View hold={hold} char={char} day={day} /></div>
                <span className="sr-only">{counted(peopleOf(hold), MEN)}</span>
            </div>
        </div>
    );
};

/* Bez postavy: spoločná tvrz tak, ako ju vidí Vypravěč na karte družiny. */
const Guest = ({ scene: { season, weather, still } }) => {
    const common = useParty(({ on, shared }) => on && shared.hold?.name !== undefined);
    return (
        <div className="mx-auto max-w-2xl">
            <BookHead title="Tvrz" />
            {common ? <Keep season={season} weather={weather} still={still} /> : <Empty icon={Castle} title="Tvrz zakládá postava">Až ji někdo z hráčů založí a nasdílí družině, uvidíš ji tady.</Empty>}
        </div>
    );
};

const Stronghold = () => {
    const char = useChar();
    const covered = useUi(state => state.layers.length > 0);
    const weather = useWeather(state => state);
    const quarter = Number(char.timeOfDay) || 0;
    const now = weatherNow(weather, quarter);
    const hold = strongholdOf(char);
    const scene = { day: Number(char.day) || 1, quarter, season: now.part.season, weather: now, still: covered };
    if (!char.id) return <Guest scene={scene} />;
    return hold ? <Home hold={hold} char={char} scene={scene} /> : <Founding scene={scene} />;
};

export default Stronghold;
