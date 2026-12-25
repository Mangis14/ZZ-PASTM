/* Týždeň v tvrzi: najprv čo zaplatiť a kto sa postará, potom správa, čo sa
   stalo – udalosť po udalosti aj s kockou, ktorá ju priniesla. */
import React, { useEffect, useRef, useState } from 'react';
import { HIRELING_BY_ID } from '../data/stronghold.js';
import { daySpan } from '../rules/calendar.js';
import { WEEK, countOf, hiredOf, homeThatWeek, payroll, stands, strongholdOf, weeksDue } from '../rules/stronghold.js';
import { useChar } from '../state/characters.js';
import { endWeek, maintain, seasonNow, wageFunds } from '../state/actions/stronghold.js';
import { useCalendar } from '../state/home.js';
import { openLayer } from '../state/ui.js';
import { WEEKS, counted, plural } from '../utils/format.js';
import { formatCoins } from '../utils/money.js';
import DiceRow, { useDiceRow } from '../parts/DiceRow.jsx';
import RuleText from '../ui/RuleText.jsx';
import Sheet from '../ui/Sheet.jsx';
import { Button, Chip, Hint, Segmented, Stamp, Switch, cx } from '../ui/kit.jsx';
import { AlertTriangle, Users } from '../ui/icons.jsx';

const lower = (text) => text.toLocaleLowerCase('cs');
const Title = ({ children }) => <h3 className="mb-1 text-[14px] font-bold text-fl-primary">{children}</h3>;

/* Práca, ktorá sa dá na týždeň vynechať (napríklad šetriť obilie na zimu). */
const jobsOf = (hold, season) => {
    const works = (id) => hiredOf(hold, id) > 0 && (!HIRELING_BY_ID[id].building || stands(hold, HIRELING_BY_ID[id].building));
    const farmer = hiredOf(hold, 'farmer') > 0;
    return [
        { id: 'smith', label: 'Tavit rudu', on: works('smith') },
        { id: 'miller', label: 'Mlít obilí', on: works('miller') },
        { id: 'baker', label: 'Péct z mouky', on: works('baker') },
        { id: 'innkeeper', label: 'Vařit z masa a plodin', on: works('innkeeper') },
        { id: 'tanner', label: 'Vydělávat kožešiny', on: works('tanner') },
        { id: 'tailor', label: 'Tkát z vlny', on: works('tailor') },
        { id: 'miner', label: 'Těžit rudu', on: works('miner') },
        { id: 'quarryWorker', label: 'Lámat kámen', on: works('quarryWorker') },
        { id: 'lumberjack', label: 'Kácet dřevo', on: works('lumberjack') },
        { id: 'hunter', label: 'Lovit', on: works('hunter') },
        { id: 'harvest', label: 'Sklidit Pole', on: farmer && season === 'autumn' && countOf(hold, 'field') > hold.harvested },
        { id: 'milk', label: 'Dojit krávy', on: farmer && stands(hold, 'pasture') && hold.herds.cow > 0 },
        { id: 'garden', label: 'Starat se o Zahradu', on: farmer && stands(hold, 'garden') && ['spring', 'summer'].includes(season) }
    ].filter(job => job.on);
};

const Setup = ({ hold, char, options, setOptions }) => {
    const { present, upkeep } = options;
    const list = payroll(hold, wageFunds(char, hold, present), options.pay);
    const wages = list.reduce((sum, item) => sum + item.cost, 0);
    const jobs = jobsOf(hold, seasonNow());
    const handyman = hiredOf(hold, 'handyman') > 0;
    const guarded = hiredOf(hold, 'guard') > 0;
    // Kto bol preč, údržbu nerobil; kto sa vrátil, ju ponúkne ako prvú.
    const setPresent = (home) => setOptions({ ...options, present: home, upkeep: home && upkeep === 'none' ? 'mine' : !home && upkeep === 'mine' ? 'none' : upkeep });
    return (
        <div className="space-y-5">
            {(!guarded || !handyman) && (
                <section>
                    <Title>Kde jste ten týden byli</Title>
                    <Segmented label="Kde jste ten týden byli" value={present ? 'home' : 'away'} onChange={value => setPresent(value === 'home')} options={[{ id: 'home', label: 'Doma' }, { id: 'away', label: 'Na cestách' }]} />
                </section>
            )}
            {!present && !guarded && (
                <div className="flex gap-3 bg-[#8f2416] px-3.5 py-3 text-[#fbeee0] cut-block"><AlertTriangle size={23} className="shrink-0" /><p className="text-[15.5px] font-bold leading-snug">Nikdo tu nehlídal. Kostka rozhodne, kdo se mezitím nastěhoval.</p></div>
            )}
            <section>
                <Title>Mzdy</Title>
                {list.length === 0 && <Hint>Nikdo tu za peníze nepracuje.</Hint>}
                {list.map(({ id, count, each, paid }) => (
                    <Switch
                        key={id} checked={options.pay[id] !== false} onChange={on => setOptions({ ...options, pay: { ...options.pay, [id]: on } })}
                        label={<>{counted(count, HIRELING_BY_ID[id].forms)} <span className="font-display text-[18px] font-semibold text-fl-text-muted">{formatCoins(each * count)}</span></>}
                        hint={paid < count ? <b className="text-fl-blood">{options.pay[id] === false ? 'Bez výplaty' : `Peníze stačí jen na ${paid}`}: za každého se hodí, co udělá.</b> : undefined}
                    />
                ))}
                {list.length > 0 && <p className="mt-1 text-[15px] leading-snug">Celkem <b>{formatCoins(wages)}</b>{wages > hold.treasury ? `: z pokladny ${formatCoins(hold.treasury)}, z měšce ${formatCoins(wages - hold.treasury)}` : ' z pokladny'}.</p>}
            </section>
            <section>
                <Title>Údržba</Title>
                {handyman ? <p className="text-[15.5px] leading-snug">Postará se Údržbář, hod není potřeba.</p> : (
                    <>
                        <Segmented label="Údržba" wrap value={upkeep} onChange={value => setOptions({ ...options, upkeep: value })} options={[
                            ...(present ? [{ id: 'mine', label: 'Já' }] : []), { id: 'done', label: 'Jiný z družiny' }, { id: 'none', label: 'Nikdo' }
                        ]} />
                        <Hint className="mt-1">{{ mine: 'Čtvrtden denně a hod na Řemesla.', done: 'Hodil si sám a uspěl.', none: 'Kostka rozhodne, co se pokazí.' }[upkeep]}</Hint>
                    </>
                )}
            </section>
            {jobs.length > 0 && (
                <section>
                    <Title>Co budou lidé dělat</Title>
                    <div className="flex flex-wrap gap-1.5">{jobs.map(({ id, label }) => <Chip key={id} active={!options.skip[id]} onClick={() => setOptions({ ...options, skip: { ...options.skip, [id]: !options.skip[id] } })}>{label}</Chip>)}</div>
                </section>
            )}
        </div>
    );
};

const TONE = { good: 'text-fl-good', bad: 'text-fl-blood', plain: 'text-fl-surface' };
const Event = ({ event, onShown }) => {
    const row = useDiceRow();
    const [open, setOpen] = useState(false);
    const latest = useRef(onShown);
    latest.current = onShown;
    const { roll } = row;
    useEffect(() => {
        let alive = true;
        roll(event.dice.map(value => ({ value, kind: 'number', sides: 6 }))).then(() => {
            if (!alive) return;
            setOpen(true);
            latest.current();
        });
        return () => { alive = false; };
    }, [event, roll]);
    return (
        <li className="flex items-start gap-3 border-b border-fl-border/45 py-3 last:border-0">
            <DiceRow dice={row.dice} rolling={row.rolling} size={40} highlight={false} className="w-[42px] shrink-0" />
            {open && <span className="min-w-0 flex-1 animate-ink-in"><b className={cx('block font-display text-[21px] font-semibold leading-tight', TONE[event.tone])}>{event.title}</b><span className="mt-0.5 block text-[15.5px] leading-snug"><RuleText>{event.text}</RuleText></span></span>}
        </li>
    );
};

const Goods = ({ title, list, sign, tone, note }) => (Object.keys(list).length > 0 ? (
    <section>
        <Title>{title}</Title>
        <ul className="flex flex-wrap gap-x-5 gap-y-1">{Object.entries(list).map(([material, amount]) => <li key={material} className="text-[16px]"><b className={cx('font-display text-[22px] font-semibold leading-none', tone)}>{sign}{amount}</b> {lower(material)}</li>)}</ul>
        {note && <Hint className="mt-1">{note}</Hint>}
    </section>
) : null);

const Report = ({ report, upkept }) => {
    const { events, made, used, spoiled, wages, fromPurse } = report;
    const [shown, setShown] = useState(1);
    const settled = events.length === 0 || shown > events.length;
    const quiet = !events.some(event => event.tone === 'bad');
    return (
        <div className="space-y-5">
            {events.length > 0 && <ul>{events.slice(0, shown).map((event, index) => <Event key={index} event={event} onShown={() => setShown(value => Math.max(value, index + 2))} />)}</ul>}
            {settled && (
                <div className="animate-ink-in space-y-5">
                    {quiet && <p className="pt-1 text-center"><Stamp tone="text-fl-good">Klidný týden</Stamp></p>}
                    {upkept && <p className="text-[15.5px] leading-snug">O údržbu ses postaral. Nic se nepokazilo.</p>}
                    <Goods title="Přibylo do skladu" list={made} sign="+" tone="text-fl-good" />
                    <Goods title="Zpracovalo se" list={used} sign="−" tone="text-fl-text-muted" />
                    <Goods title="Zkazilo se" list={spoiled} sign="−" tone="text-fl-blood" note="Čerstvé jídlo vydrží týden jen ve Sklepě." />
                    <p className="text-[15.5px] leading-snug">{wages ? <>Na mzdách odešlo <b>{formatCoins(wages)}</b>{fromPurse ? `, z toho ${formatCoins(fromPurse)} z měšce` : ''}.</> : 'Na mzdách nic.'}</p>
                </div>
            )}
        </div>
    );
};

const WeekSheet = ({ report: known = null, upkept = false, onClose }) => {
    const char = useChar();
    const hold = strongholdOf(char);
    const [report, setReport] = useState(known);
    const [options, setOptions] = useState(() => {
        const present = Boolean(hold) && homeThatWeek(hold);
        return { present, upkeep: present ? 'mine' : 'none', pay: {}, skip: {} };
    });
    const calendar = useCalendar();
    if (!hold) return null;
    const due = weeksDue(char);
    const waiting = report ? due : due - 1;
    const mine = options.upkeep === 'mine' && hiredOf(hold, 'handyman') < 1;
    const closeIt = (close) => {
        if (mine) { close(() => maintain(options)); return; }
        setReport(endWeek({ ...options, upkeep: options.upkeep === 'done' ? 'done' : 'none' }));
    };
    return (
        <Sheet title={report ? 'Týden je za vámi' : 'Týden v tvrzi'} subtitle={[!report && daySpan(Math.max(1, hold.weekDay), hold.weekDay + WEEK - 1, calendar), waiting > 0 && `${plural(waiting, ['zbývá', 'zbývají', 'zbývá'])} ještě ${counted(waiting, WEEKS)}`].filter(Boolean).join(', ') || hold.name} onClose={onClose} footer={(close) => (report ? (
            <div className="flex gap-2">
                <Button kind={due > 0 ? 'paper' : 'ink'} size="lg" className="flex-1" onClick={() => close()}>Hotovo</Button>
                {due > 0 && <Button kind="ember" size="lg" className="flex-1" onClick={() => close(() => openLayer('week'))}>Další týden</Button>}
            </div>
        ) : <Button kind="ember" size="lg" icon={Users} className="w-full" feel="heavy" onClick={() => closeIt(close)}>{mine ? 'Hodit na údržbu' : 'Uzavřít týden'}</Button>)}>
            {report ? <Report report={report} upkept={upkept} /> : <Setup hold={hold} char={char} options={options} setOptions={setOptions} />}
        </Sheet>
    );
};

export default WeekSheet;
