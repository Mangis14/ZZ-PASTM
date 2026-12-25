/* Výprava: činnosť na čtvrtden, hody na ceste a čo z nich vyplynie. */
import {
    fishYield, forageYield, hikeDistance, isDark, JOURNEY_ACTIVITY_BY_ID, journeyModifiers, marchCheck, quarterRests, TERRAIN_BY_ID
} from '../../rules/journey.js';
import { isRiding, ridingMount } from '../../rules/mounts.js';
import { yearPart, weatherModifiers, weatherNow } from '../../rules/weather.js';
import { createQuarter, dieLabel, dieSides } from '../../rules/rest.js';
import { SOURCE } from '../../rules/sources.js';
import { counted, RAW_FOOD } from '../../utils/format.js';
import { createItem, putInInventory } from '../../utils/gear.js';
import { getTalentRank } from '../../utils/talents.js';
import { once } from '../../utils/once.js';
import { adjustSupply } from '../../utils/resources.js';
import { buzz } from '../../native/haptics.js';
import { getChar, updateChar } from '../characters.js';
import { logEvent } from '../chronicle.js';
import { sharesParty } from '../party.js';
import { openLayer, toast } from '../ui.js';
import { readWeather } from '../weather.js';
import { resistCold } from './hazards.js';
import { carryOn, isOverloaded } from './load.js';
import { lameMount } from './mounts.js';
import { openRoll } from './rolls.js';
import { adjustAttribute, adjustRawFood, toggleCondition } from './vitals.js';
import { setOut } from './stronghold.js';
import { changeWorld } from './party.js';
import { nextQuarter, restForQuarter } from './time.js';

const HEXES = ['hex', 'hexy', 'hexů'];

/* Terén má družina spoločný, v sedle sedí každý sám. */
export const setJourney = (patch) => {
    if (patch.terrain && sharesParty() && !changeWorld({ terrain: patch.terrain })) return;
    updateChar(char => ({ ...char, journey: { ...char.journey, ...patch } }), { merge: 'journey' });
};

const setQuarter = (patch, label) => updateChar(char => ({ ...char, quarter: { ...createQuarter(), ...char.quarter, ...patch } }), { label });

export const travelContext = (char = getChar()) => {
    const weather = readWeather();
    return {
        terrain: char.journey?.terrain || 'plains',
        mounted: isRiding(char),
        season: yearPart(weather).season,
        quarter: Number(char.timeOfDay) || 0,
        weather: weatherNow(weather, char.timeOfDay),
        nightVision: getTalentRank(char, 'nocni_tvor') > 0
    };
};

const mishap = (table, reason) => openLayer('mishap', { table, reason });
const cookNow = { label: 'Vařit', onAction: () => openLayer('cook') };

/* --- Potrava -------------------------------------------------------------- */

/* Čo hráč nájde, ide rovno do zásob. Bylinky hľadá len Alchymista. */
const GOALS = {
    food: { title: 'Hledat plodiny', description: 'Každý úspěch je jedna jednotka surovin.' },
    water: { title: 'Hledat vodu', description: 'Úspěch: celá družina si doplní měchy až na k12.' },
    herbs: { title: 'Hledat bylinky', description: 'Každý úspěch je jedna dávka bylinek na lektvary a jedy.' }
};
export const forageRoll = (goal, context) => openRoll({
    kind: 'skill', skill: 'survival', activity: 'forage', ...GOALS[goal], modifiers: journeyModifiers('forage', context), resolveLabel: 'Vyhodnotit'
}, {
    onResolve: (successes) => {
        if (successes < 1) { mishap('forage', 'Nic jsi nenašel a ještě se něco pokazilo.'); return; }
        buzz('success');
        if (goal === 'water') {
            updateChar(char => ({ ...char, consumables: { ...char.consumables, water: dieLabel(12) }, conditions: { ...char.conditions, thirsty: false }, quarter: { ...char.quarter, drankToday: true } }), { label: 'Voda' });
            logEvent('supply', 'Nalezená voda – měch na k12');
            toast('Měch je plný: voda k12, žízeň je pryč.');
            return;
        }
        if (goal === 'herbs') {
            updateChar(char => putInInventory(char, createItem({ name: 'Bylinky', qty: successes, weight: 0, notes: 'Vydrží týden.' })).char, { label: 'Bylinky' });
            logEvent('supply', `Bylinky +${successes}`);
            toast(`Bylinky: +${successes} do batohu. Vydrží týden.`);
            return;
        }
        const units = forageYield(getChar(), successes);
        adjustRawFood(units);
        logEvent('supply', `Plodiny +${units}`);
        toast(`Plodiny: +${counted(units, RAW_FOOD)}.`, 'success', cookNow);
    }
});

/* Rybář IV: kostka jídla ako návnada. Hodnoty 1 a 2 ju zmenšia ako každý hod
   na zásobu. */
const baitFor = (char) => {
    const die = getTalentRank(char, 'rybar') >= 4 ? dieSides(char.consumables?.food) : 0;
    return die ? [{ id: 'bait', label: 'Návnada z jídla', value: 0, die, on: false, source: SOURCE.talent, hint: 'Rybář IV: při 1 a 2 jídlo ubude' }] : [];
};
const spendBait = ({ draft, roll }) => {
    const place = draft.modifiers.filter(item => item.on && item.die).findIndex(item => item.id === 'bait');
    if (place < 0) return;
    const { value } = roll.dice.filter(die => die.kind === 'artifact')[draft.artifacts.length + place];
    if (value > 2) return;
    updateChar(char => ({ ...char, consumables: { ...char.consumables, food: adjustSupply(char.consumables.food, -1) } }), { label: 'Návnada' });
    logEvent('supply', `Návnada: jídlo → ${String(getChar().consumables.food || 'došlo').toLowerCase()}`);
};

/* --- Pochod --------------------------------------------------------------- */

const lead = (context) => openRoll({
    kind: 'skill', skill: 'survival', activity: 'lead', title: 'Udávat směr', modifiers: journeyModifiers('lead', context),
    description: 'Házíš pro každý nový hex. Při neúspěchu dojdete taky, ale čeká vás nehoda.', resolveLabel: 'Vyhodnotit'
}, {
    onResolve: (successes) => {
        if (successes < 1) mishap('lead', 'Dojdete, ale cesta si vybere svou daň.');
        else toast('Cesta je bezpečná.');
    }
});

/* Tma: kto v nej nevidí, môže spadnúť (str. 147). */
const stumble = () => openRoll({
    kind: 'skill', skill: 'scouting', title: 'Pochod potmě', resolveLabel: 'Vyhodnotit',
    description: 'Hází každý, kdo nevidí ve tmě. Neúspěch: pád a 1 zranění Síly.'
}, {
    onResolve: (successes) => {
        if (successes > 0) toast('Cestu jsi ve tmě našel.');
        else adjustAttribute('strength', -1, { reason: 'pád ve tmě', damageType: 'blunt', merge: null });
    }
});

const arrive = (context, marched, sleepy) => {
    const terrain = TERRAIN_BY_ID[context.terrain];
    const distance = counted(hikeDistance(terrain, context.mounted), HEXES);
    setQuarter({ activity: 'hike', restful: quarterRests(getChar(), 'hike'), marchedToday: marched + 1, marchedNow: true }, 'Pochod');
    logEvent('time', `Pochod: ${terrain.name.toLocaleLowerCase('cs')}, až ${distance}`);
    const tired = sleepy && !getChar().conditions?.sleepy;
    if (tired) toggleCondition('sleepy');
    toast(`Ujdete ${distance}.${tired ? ' Nucený pochod: Ospalý.' : ''}`, tired ? 'info' : 'success');
    setOut();
    if (isDark(context.season, context.quarter) && !context.nightVision) stumble();
};

/* Nepodarený nútený pochod: 1 zranenie a tento čtvrtden už len odpočinok (str. 146). */
const forcedMarch = (context, { difficulty }, next) => openRoll({
    kind: 'skill', skill: 'endurance', activity: 'march', title: 'Nucený pochod', difficulty, modifiers: weatherModifiers(context.weather, 'march'),
    description: 'Neúspěch: 1 zranění Obratnosti a tenhle čtvrtden už jen odpočinek nebo spánek.', resolveLabel: 'Vyrazit'
}, {
    onResolve: (successes) => {
        if (successes > 0) { next(); return; }
        setQuarter({ activity: null, marchedNow: true, mustRest: true }, 'Nucený pochod');
        logEvent('time', 'Nucený pochod nevyšel');
        if (adjustAttribute('agility', -1, { reason: 'nucený pochod', merge: null }).broken) return;
        toast('Dál to nejde: Obratnost −1. Tenhle čtvrtden už jen odpočívej.', 'error', { label: 'Odpočívat', onAction: () => restForQuarter() });
    }
});
/* V sedle hádže Zvířata so Silou zvieraťa, neúspech ho ochromí. */
const forcedRide = (context, { difficulty }, next) => {
    const index = ridingMount(getChar());
    openRoll({
        kind: 'skill', skill: 'animalHandling', activity: 'rideMarch', title: 'Nucený pochod v sedle', difficulty, modifiers: weatherModifiers(context.weather, 'march'),
        description: 'Síla zvířete a tvoje Zvířata. Neúspěch: zvíře ochromne a dál nemůže.', resolveLabel: 'Pobídnout'
    }, {
        onResolve: (successes) => {
            if (successes > 0) { next(); return; }
            const name = lameMount(index);
            toast(`${name} kulhá a dnes už nikam nejde.`, 'error', { label: 'Jít pěšky', onAction: () => startActivity('hike') });
        }
    });
};
const headwind = (context, next) => openRoll({
    kind: 'skill', skill: 'endurance', activity: 'march', title: 'Pochod v nečase', modifiers: weatherModifiers(context.weather, 'march'),
    description: 'Vítr je proti vám. Neúspěch: zůstanete, kde jste.', resolveLabel: 'Vyrazit'
}, {
    onResolve: (successes) => {
        if (successes > 0) { next(); return; }
        setQuarter({ activity: 'hike', marchedNow: true }, 'Pochod');
        toast('Vítr vás nepustil. Tenhle čtvrtden zůstáváte na místě.', 'error');
    }
});

/* Hody pred pochodom idú za sebou: náklad, potom nútený pochod alebo nečas. */
const hike = (context) => {
    const marched = Number(getChar().quarter?.marchedToday) || 0;
    const check = marchCheck(getChar(), marched);
    const steps = [];
    if (!context.mounted && isOverloaded()) steps.push(next => carryOn('Pochod s přetížením', next));
    if (check.required) steps.push(next => (context.mounted ? forcedRide : forcedMarch)(context, check, next));
    else if (context.weather.travel !== null) steps.push(next => headwind(context, next));
    const next = () => (steps.length ? steps.shift()(next) : arrive(context, marched, check.sleepy));
    next();
};

/* --- Tábor a noc ---------------------------------------------------------- */

const camp = (context) => openRoll({
    kind: 'skill', skill: 'survival', activity: 'camp', title: 'Utábořit se', modifiers: weatherModifiers(context.weather, 'camp'),
    description: 'Jeden hod za celou družinu. Neúspěch se ukáže, až bude pozdě: nehodu hází tajně Vypravěč.', resolveLabel: 'Postavit tábor'
}, {
    onResolve: (successes) => {
        if (successes < 1) {
            toast('Něco tu nehraje… Vypravěč hází na nehodu.', 'error', { label: 'Hodit', onAction: () => mishap('camp', 'Nehoda v táboře') });
        } else if (getTalentRank(getChar(), 'zalesak') >= 4) {
            toast('Tábor stojí hned, ještě tenhle čtvrtden můžete spát.', 'success', { label: 'Spát', onAction: () => restForQuarter({ sleep: true }) });
        } else toast('Tábor stojí. Dobře se vyspíte.');
    }
});

/* Bez tábora si miesto hľadá každý sám a bez ohňa prichádza zima (str. 156). */
const sleepRough = () => openRoll({
    kind: 'skill', skill: 'survival', title: 'Spát pod širákem', resolveLabel: 'Ulehnout',
    description: 'Každý hází sám za sebe. Neúspěch: nevyspíš se. Oheň nemáš, takže tak jako tak přijde hod na zimu.'
}, {
    onResolve: (successes) => resistCold({
        title: 'Noc bez ohně',
        then: () => {
            if (successes > 0) restForQuarter({ sleep: true });
            else if (sharesParty()) toast('Tuhle noc se nevyspíš.', 'info');
            else nextQuarter();
        }
    })
});

const RUN = {
    lead,
    hike,
    watch: () => openRoll({
        kind: 'skill', skill: 'scouting', activity: 'watch', title: 'Hlídka',
        description: 'Úspěch: hrozbu vidíš včas a rozhodneš, co s ní. Neúspěch: je u vás dřív, než si jí všimneš.'
    }),
    forage: (context) => openLayer('forage', { context }),
    hunt: () => openLayer('hunt'),
    fish: () => openRoll({
        kind: 'skill', skill: 'survival', activity: 'fish', title: 'Rybařit', description: 'Každý úspěch je jedna ryba.', resolveLabel: 'Vytáhnout', modifiers: baitFor(getChar())
    }, {
        onResolve: (successes, info) => {
            spendBait(info);
            if (successes < 1) { mishap('fish', 'Ryby nikde, zato potíže.'); return; }
            const units = fishYield(getChar(), successes);
            adjustRawFood(units);
            logEvent('supply', `Ryby +${units}`);
            toast(`Ryby: +${counted(units, RAW_FOOD)}.`, 'success', cookNow);
        }
    }),
    camp,
    rough: sleepRough,
    sail: (context) => openRoll({
        kind: 'skill', skill: 'survival', activity: 'sail', title: 'Plavit se', modifiers: journeyModifiers('sail', context),
        description: 'Kormidelník hází pro každý nový hex.', resolveLabel: 'Vyhodnotit'
    }, {
        onResolve: (successes) => {
            if (successes < 1) mishap('sail', 'Voda si s vámi pohrála.');
            else toast('Plavba bez potíží.');
        }
    }),
    explore: () => toast('Průzkum zabere celý čtvrtden. Přeju ostré oči.', 'info')
};

/* Prečo sa teraz pochodovať nedá. Vráti true, keď to hráčovi povedal. */
const cannotHike = (context) => {
    const terrain = TERRAIN_BY_ID[context.terrain];
    if (terrain.boat) {
        toast(`${terrain.name}: pěšky to nejde, jen na lodi nebo voru.`, 'info', { label: 'Plavit se', onAction: () => startActivity('sail') });
    } else if (terrain.blocked) {
        toast('Velehorami se projít nedá. Hledejte průsmyk.', 'error');
    } else if (getChar().quarter?.marchedNow) {
        toast('Tenhle čtvrtden už máte pochod za sebou.', 'info', { label: 'Další čtvrtden', onAction: () => finishQuarter() });
    } else return false;
    return true;
};

export const startActivity = once((id) => {
    const activity = JOURNEY_ACTIVITY_BY_ID[id];
    if (!activity) return;
    if (id === 'rest' || id === 'sleep') { restForQuarter({ sleep: id === 'sleep' }); return; }
    if (getChar().quarter?.mustRest) {
        toast('Po nezdařeném pochodu zbývá jen odpočinek nebo spánek.', 'error', { label: 'Odpočívat', onAction: () => restForQuarter() });
        return;
    }
    const context = travelContext();
    if (['forage', 'hunt'].includes(id) && TERRAIN_BY_ID[context.terrain][id] === null) {
        toast(`${TERRAIN_BY_ID[context.terrain].name}: ${id === 'forage' ? 'tady nic jedlého neroste' : 'tady se lovit nedá'}.`, 'info');
        return;
    }
    if (id === 'hike') {
        if (cannotHike(context)) return;
    } else {
        // Pochod sa zapíše, až keď naozaj vyrazíte.
        setQuarter({ activity: id, restful: quarterRests(getChar(), id) }, activity.name);
        logEvent('time', activity.name);
    }
    RUN[id]?.(context);
    if (id === 'lead' || id === 'sail') setOut();
});

/* Koniec čtvrtdňa. Činnosti, ktoré sú vďaka talentu odpočinkom, rovno uzdravia. */
const turnQuarter = once(() => {
    // V družine sa odpočinok odohrá sám, keď sa čas posunie.
    if (getChar().quarter?.restful && !sharesParty()) restForQuarter({ sleep: false });
    else nextQuarter();
});
export const finishQuarter = () => turnQuarter();
