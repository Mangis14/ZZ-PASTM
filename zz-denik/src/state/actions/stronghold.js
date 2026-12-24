/* Tvrz: založenie, stavanie, ľudia, sklad, týždeň a cesta z domu a domov.
   Čísla a tabuľky sú v rules/stronghold.js; tu sú hody, zápis a správy. */
import { BUILDING_BY_ID, FOOD, HERDS, HIRELING_BY_ID } from '../../data/stronghold.js';
import {
    addStores, arrive, breed, buildPlan, buildingName, closeWeek, createStronghold, depart, homeOf, homeThatWeek, loseAttacker, loseDefender, practiceFor,
    putUp, rememberFailure, rollFlaw, setHerd, shear, shiftDays, slaughter, startWork, strongholdOf, tearDown, weeklyWages
} from '../../rules/stronghold.js';
import { yearPart } from '../../rules/weather.js';
import { dieLabel } from '../../rules/rest.js';
import { rollDie } from '../../rules/dice.js';
import { SOURCE } from '../../rules/sources.js';
import { canonicalMaterial, consumeMaterial } from '../../utils/crafting.js';
import { DAYS, counted, plural } from '../../utils/format.js';
import { createItem, itemFromCatalog, putInInventory } from '../../utils/gear.js';
import { formatCoins, moneyToCopper, settlePurse } from '../../utils/money.js';
import { adjustSupply, supplyRoom } from '../../utils/resources.js';
import { buzz } from '../../native/haptics.js';
import { playCoins, playFail, playStamp } from '../../ui/sound.js';
import { ownHold } from '../../party/hold.js';
import { getChar, getSaved, rememberStep, updateChar } from '../characters.js';
import { logEvent } from '../chronicle.js';
import { endHold, sharesParty } from '../party.js';
import { openLayer, toast } from '../ui.js';
import { readWeather } from '../weather.js';
import { openRoll } from './rolls.js';

const lower = (text) => text.toLocaleLowerCase('cs');
const today = () => Number(getChar().day) || 1;

/* Každá zmena ide cez jedno miesto; hotové stavby sa pritom rovno zapíšu. */
export const updateHold = (change, options) => updateChar(char => {
    const hold = strongholdOf(char);
    const next = hold && change(hold, char);
    return next && next !== hold ? { ...char, stronghold: next } : char;
}, options);

/* --- Založenie ------------------------------------------------------------ */

/* Kto hrá v družine, zakladá tvrz pre všetkých. */
const ofParty = (hold) => (sharesParty() ? { ...hold, shared: true } : hold);

export const foundStronghold = ({ name = '', site = 'ruin', flaw = 0, days = 0, price = 0 }) => {
    const char = getChar();
    const paid = settlePurse(char.money, -price);
    if (!paid.ok) {
        toast(`Nedostatek peněz – chybí ${formatCoins(paid.missing)}.`, 'error');
        return false;
    }
    const title = name.trim() || 'Naše tvrz';
    updateChar({ ...char, money: paid.money, stronghold: ofParty(createStronghold({ name: title, site, flaw, days, day: today() })) }, { label: 'Tvrz' });
    logEvent('hold', days ? `${title}: začíná se stavět, hotovo za ${counted(days, DAYS)}` : `Nový domov: ${title}${price ? ` za ${formatCoins(price)}` : ''}`);
    if (price) playCoins();
    playStamp();
    buzz('success');
    return true;
};

/* Vyčistiť miesto: neúspech neznamená nič, len nejakú vadu (str. 158). */
export const clearSite = (name) => openRoll({
    kind: 'skill', skill: 'crafting', activity: 'stronghold', title: 'Zabydlet se',
    description: 'Úklid zabere aspoň dva čtvrtdny. Házíš ty, ostatní pomáhají. Neúspěch: místo má nějakou vadu.', resolveLabel: 'Rozhlédnout se'
}, {
    onResolve: (successes) => {
        if (successes > 0) {
            if (foundStronghold({ name })) toast('Uklizeno. Máte domov.');
            return;
        }
        playFail();
        openLayer('found', { name, flaw: rollFlaw().roll });
    }
});

/* Od základov: talent Stavitel, suroviny, nářadí a hod na Řemesla (str. 194). */
export const raiseSite = (name, site) => openRoll({
    kind: 'skill', skill: 'crafting', activity: 'stronghold', title: `Stavba: ${lower(site.name)}`,
    description: `Práce na ${counted(site.days, DAYS)}, denně dva čtvrtdny. Suroviny a nářadí už máte na místě.`, resolveLabel: 'Dát se do práce'
}, {
    onResolve: (successes) => {
        if (successes > 0) {
            if (foundStronghold({ name, site: site.id, days: site.days })) toast(`Základy stojí. Hotovo bude za ${counted(site.days, DAYS)}.`);
            return;
        }
        playFail();
        logEvent('hold', `${site.name}: stavba se nepovedla`);
        toast('Tohle se ti nedaří. Ať to zkusí jiný stavitel, nebo počkej na vyšší Řemesla.', 'error');
    }
});

export const adoptStronghold = (charId) => {
    const source = getSaved()[charId];
    if (!strongholdOf(source)) return;
    const hold = shiftDays(strongholdOf(source), today() - (Number(source.day) || 1));
    updateChar(char => ({ ...char, stronghold: ofParty({ ...ownHold(hold), failed: {}, arrivedOn: null }) }), { label: 'Tvrz' });
    logEvent('hold', `${hold.name}: převzato z deníku, který vede ${source.name}`);
    toast(`${hold.name} je i v tomhle deníku.`);
};

export const abandonStronghold = () => {
    const { name, shared } = strongholdOf(getChar());
    if (shared && sharesParty(getChar().id)) rememberStep('Tvrz', endHold());
    else updateChar(char => ({ ...char, stronghold: null }), { label: 'Tvrz' });
    logEvent('hold', `${name}: opuštěno`);
};

/* --- Stavanie ------------------------------------------------------------- */

const begin = (id, plan) => {
    updateHold((hold) => startWork(hold, id, { of: plan.option.of, days: plan.days, day: today() }), { label: BUILDING_BY_ID[id].name });
    logEvent('hold', `${BUILDING_BY_ID[id].name}: práce začala, hotovo za ${counted(plan.days, DAYS)}`);
    playStamp();
    buzz('success');
    toast(`${BUILDING_BY_ID[id].name} bude za ${counted(plan.days, DAYS)}.`);
};

/* Materiál sa minie, až keď sa stavba podarí. Kto neuspel, skúsi to znova
   s vyššími Řemesly, alebo nech to skúsi niekto iný (str. 161). */
export const build = (id, options) => {
    const plan = buildPlan(getChar(), strongholdOf(getChar()), BUILDING_BY_ID[id], options);
    if (plan.auto) { begin(id, plan); return; }
    const { name } = BUILDING_BY_ID[id];
    openRoll({
        kind: 'skill', skill: 'crafting', activity: 'stronghold', title: `Stavba: ${name}`,
        description: `Práce na ${counted(plan.days, DAYS)}, denně dva čtvrtdny. Suroviny spotřebuje jen úspěch.`,
        modifiers: plan.bonus ? [{ id: 'pace', label: 'Víc času', value: plan.bonus, die: 0, on: true, source: SOURCE.handbook }] : [],
        resolveLabel: 'Dát se do práce'
    }, {
        onResolve: (successes) => {
            if (successes > 0) { begin(id, plan); return; }
            updateHold((hold, char) => rememberFailure(hold, id, char.skills?.crafting), { label: name });
            logEvent('hold', `${name}: tohle zatím neumíš`);
            playFail();
            toast(`${name} se ti nedaří. Ať to zkusí někdo jiný, nebo počkej na vyšší Řemesla.`, 'error');
        }
    });
};

export const finishWork = (workId) => updateHold(hold => ({ ...hold, works: hold.works.map(work => (work.id === workId ? { ...work, doneOn: today() } : work)) }), { label: 'Stavba hotová' });
export const cancelWork = (work) => {
    updateHold(hold => ({ ...hold, works: hold.works.filter(item => item.id !== work.id) }), { label: 'Stavba zrušená' });
    toast(`${buildingName(null, work.building)}: práce zastavena.`, 'info');
};
/* Funkcie, ktoré na mieste už boli, určí Vypravěč (str. 160). */
export const addExisting = (id) => {
    updateHold(hold => putUp(hold, id, today()), { label: BUILDING_BY_ID[id].name });
    logEvent('hold', `${BUILDING_BY_ID[id].name} v tvrzi stojí`);
    playStamp();
};
export const demolish = (id) => {
    const { name } = BUILDING_BY_ID[id];
    updateHold(hold => tearDown(hold, id), { label: name });
    logEvent('hold', `${name}: zničeno`);
    toast(`${name} už nestojí.`, 'info');
};
export const setDamage = (id, damage) => updateHold(hold => ({ ...hold, built: { ...hold.built, [id]: { ...hold.built[id], damage } } }), { label: BUILDING_BY_ID[id].name });

export const saveCustom = (item) => updateHold(hold => ({
    ...hold, custom: hold.custom.some(entry => entry.id === item.id) ? hold.custom.map(entry => (entry.id === item.id ? item : entry)) : [...hold.custom, item]
}), { label: item.name, merge: `custom:${item.id}` });
export const removeCustom = (id) => updateHold(hold => ({ ...hold, custom: hold.custom.filter(entry => entry.id !== id) }), { label: 'Vlastní stavba' });

/* --- Čas ------------------------------------------------------------------ */

export const comeHome = () => {
    const { session, stronghold } = getChar();
    updateHold(hold => arrive(hold, today()), { label: 'Doma' });
    logEvent('hold', `Návrat domů: ${stronghold.name}`);
    playStamp();
    toast(session?.homecoming ? 'Vítej doma.' : 'Vítej doma. Až tu strávíš den, přibude Vůle.');
};

/* Na cestu: mzdy na pár týždňov dopredu idú z mešca do pokladne (str. 170). */
export const leaveHome = (advance = 0) => {
    const { money, stronghold } = getChar();
    const paid = settlePurse(money, -advance);
    if (!paid.ok) {
        toast(`Nedostatek peněz – chybí ${formatCoins(paid.missing)}.`, 'error');
        return false;
    }
    updateChar(char => ({ ...char, money: paid.money, stronghold: { ...depart(strongholdOf(char), today()), treasury: strongholdOf(char).treasury + advance } }), { label: 'Na cestu' });
    logEvent('hold', `Odchod na cesty${advance ? `, lidem zůstalo ${formatCoins(advance)}` : ''}: ${stronghold.name}`);
    if (advance) playCoins();
    return true;
};

/* Kto vyrazí na pochod, doma už nie je. */
export const setOut = () => {
    const hold = homeOf(getChar());
    if (!hold) return;
    leaveHome();
    const short = weeklyWages(hold) - hold.treasury;
    if (short > 0) toast('Vyrážíš z tvrze. Nechal jsi lidem na mzdy?', 'info', { label: 'Zaplatit předem', onAction: () => openLayer('leave') });
};

/* --- Ľudia a pokladňa ----------------------------------------------------- */

export const setHired = (id, count) => {
    updateHold(hold => {
        const { [id]: _before, ...rest } = hold.hired;
        return { ...hold, hired: count > 0 ? { ...rest, [id]: count } : rest };
    }, { label: HIRELING_BY_ID[id].name, merge: `hired:${id}` });
};
export const moveTreasury = (copper) => {
    const char = getChar();
    const hold = strongholdOf(char);
    const paid = settlePurse(char.money, -copper);
    if (!paid.ok || hold.treasury + copper < 0) {
        toast(paid.ok ? 'Tolik v pokladně není.' : `Nedostatek peněz – chybí ${formatCoins(paid.missing)}.`, 'error');
        return false;
    }
    updateChar({ ...char, money: paid.money, stronghold: { ...hold, treasury: hold.treasury + copper } }, { label: 'Pokladna' });
    logEvent('money', `${copper > 0 ? 'Do pokladny tvrze' : 'Z pokladny tvrze'}: ${formatCoins(Math.abs(copper))}`);
    playCoins();
    return true;
};

/* Poprava drží nezvaných hostí ďalej: ďalšia udalosť na Reputácii o 2 nižšej. */
export const execute = () => {
    const { fee } = HIRELING_BY_ID.executioner;
    const char = getChar();
    const hired = strongholdOf(char).hired.executioner > 0;
    const paid = settlePurse(char.money, hired ? -fee : 0);
    if (!paid.ok) { toast(`Kat chce ${formatCoins(fee)}.`, 'error'); return; }
    updateChar({ ...char, money: paid.money }, { label: 'Poprava' });
    updateHold(hold => ({ ...hold, rumor: { ...hold.rumor, reputation: hold.rumor.reputation - 2 } }), { label: 'Poprava' });
    logEvent('hold', `Veřejná poprava${hired ? `, kat dostal ${formatCoins(fee)}` : ''}`);
    toast('Příští událost v tvrzi se hází na Reputaci o 2 nižší.');
};
export const eventHappened = () => {
    updateHold(hold => ({ ...hold, rumor: { dice: 0, reputation: 0 } }), { label: 'Událost' });
    toast('Pomluvy i strach z popravy jsou vyčerpané.', 'info');
};

/* --- Sklad ---------------------------------------------------------------- */

export const setStore = (material, amount) => updateHold(hold => addStores(hold, { [material]: amount - (hold.stores[material] || 0) }), { label: material, merge: `store:${material}` });

export const buyMaterials = (lines) => {
    const char = getChar();
    const cost = lines.reduce((sum, line) => sum + line.cost, 0);
    const paid = settlePurse(char.money, -cost);
    if (!paid.ok) {
        toast(`Nedostatek peněz – chybí ${formatCoins(paid.missing)}.`, 'error');
        return false;
    }
    updateChar({ ...char, money: paid.money, stronghold: addStores(strongholdOf(char), Object.fromEntries(lines.map(({ material, amount }) => [material, amount]))) }, { label: 'Nákup surovin' });
    logEvent('money', `Do skladu: ${lines.map(({ material, amount }) => `${amount}× ${material.toLocaleLowerCase('cs')}`).join(', ')}${cost ? ` za ${formatCoins(cost)}` : ''}`);
    if (cost) playCoins();
    return true;
};

/* Z batohu do skladu ide všetko, čo sklad pozná ako surovinu. */
export const carriedMaterials = (char) => {
    const found = new Map();
    (char.inventory || []).forEach(item => {
        const material = canonicalMaterial(item?.name);
        if (material) found.set(material, (found.get(material) || 0) + Math.max(1, Number(item.qty) || 1));
    });
    return [...found.entries()].map(([material, amount]) => ({ material, amount }));
};
export const unload = () => {
    const carried = carriedMaterials(getChar());
    if (carried.length === 0) return;
    updateChar(char => ({
        ...char,
        inventory: carried.reduce((inventory, { material, amount }) => consumeMaterial(inventory, material, amount).inventory, char.inventory.filter(item => item?.name?.trim())),
        stronghold: addStores(strongholdOf(char), Object.fromEntries(carried.map(({ material, amount }) => [material, amount])))
    }), { label: 'Vyložit do skladu' });
    logEvent('gear', `Do skladu tvrze: ${carried.map(({ material, amount }) => `${amount}× ${material.toLocaleLowerCase('cs')}`).join(', ')}`);
    toast('Suroviny jsou ve skladu.');
};

const RAW = ['Maso', 'Plodiny', 'Ryby'];
/* Na cestu: jídlo zdvihne kocku, čerstvé veci sú na varenie, zvyšok do batohu. */
export const takeOut = (material, wanted, catalogItem) => {
    const amount = material === FOOD ? Math.min(wanted, supplyRoom(getChar().consumables?.food)) : wanted;
    if (amount < 1) return;
    updateChar(char => {
        const next = { ...char, stronghold: addStores(strongholdOf(char), { [material]: -amount }) };
        if (material === FOOD) return { ...next, consumables: { ...next.consumables, food: adjustSupply(next.consumables?.food, amount) } };
        if (RAW.includes(material)) return { ...next, consumables: { ...next.consumables, rawFood: (Number(next.consumables?.rawFood) || 0) + amount } };
        return putInInventory(next, catalogItem ? itemFromCatalog(catalogItem, { qty: amount }) : createItem({ name: material, qty: amount })).char;
    }, { label: material });
    logEvent(material === FOOD ? 'supply' : 'gear', `Ze skladu: ${amount}× ${material.toLocaleLowerCase('cs')}`);
    toast(material === FOOD ? 'Jídlo na cestu je sbalené.' : RAW.includes(material) ? 'Suroviny máš u sebe, stačí je uvařit.' : `${material} v batohu.`);
};

/* Drevo z lesa: čtvrtden, úspěch = 2 dřeva (naše Zboží). */
export const cutWood = () => openRoll({
    kind: 'skill', skill: 'crafting', title: 'Kácet dřevo', description: 'Čtvrtden v lese se sekerou. Každý úspěch jsou 2 dřeva.', resolveLabel: 'Odvézt domů'
}, {
    onResolve: (successes) => {
        if (successes < 1) { toast('Dnes to nešlo od ruky.', 'error'); return; }
        updateHold(hold => addStores(hold, { 'Dřevo': successes * 2 }), { label: 'Dřevo' });
        const wood = counted(successes * 2, ['dřevo', 'dřeva', 'dřev']);
        logEvent('gear', `Kácení: ${wood} do skladu tvrze`);
        toast(`Do skladu: ${wood}.`);
    }
});

/* --- Zvieratá ------------------------------------------------------------- */

export const keepHerd = (id, count) => updateHold(hold => setHerd(hold, id, count), { label: HERDS[id].name, merge: `herd:${id}` });
const herdStep = (label, change, describe) => {
    const result = change(strongholdOf(getChar()));
    updateHold(() => result.hold, { label });
    const text = describe(result);
    logEvent('hold', text);
    toast(text);
};
export const slaughterOne = (id) => herdStep('Porážka', hold => slaughter(hold, id), ({ meat, tallow }) => `Porážka: ${meat}× maso, ${tallow}× lůj`);
export const newborn = (id) => herdStep('Mláďata', hold => breed(hold, id), ({ born }) => `${plural(born, ['Přibylo', 'Přibyla', 'Přibylo'])} ${counted(born, HERDS[id].youngForms)}`);
export const shearSheep = () => herdStep('Stříhání', shear, ({ wool }) => `Vlna +${wool}`);

/* --- Čo sa dá doma robiť -------------------------------------------------- */

export const practiceAt = (building) => {
    const { skill } = practiceFor(getChar(), building);
    updateChar(char => ({ ...char, practice: { ...char.practice, [skill]: true } }), { label: BUILDING_BY_ID[building].name });
    logEvent('learn', `${BUILDING_BY_ID[building].name}: 1 zkušenost jen na ${skill === 'melee' ? 'Boj zblízka' : 'Střelbu'}`);
    playStamp();
    toast('Zlepšení té dovednosti teď stojí o 1 zkušenost míň.');
};
export const drawWater = () => {
    updateChar(char => ({
        ...char, consumables: { ...char.consumables, water: dieLabel(12) }, conditions: { ...char.conditions, thirsty: false }, quarter: { ...char.quarter, drankToday: true }
    }), { label: 'Studna' });
    logEvent('supply', 'Voda ze studny – měch na k12');
    toast('Měch je plný: voda k12, žízeň je pryč.');
};
export const warmUp = () => {
    updateChar(char => ({ ...char, conditions: { ...char.conditions, cold: false } }), { label: 'Krb' });
    logEvent('condition', 'U krbu – zima je pryč');
    toast('U krbu je teplo. Prochladnutí je pryč.');
};
export const scribe = () => openRoll({
    kind: 'skill', skill: 'lore', activity: 'scribe', title: 'Zapsat kouzlo',
    description: 'Kouzlo, které jsi už aspoň jednou seslal. Čtvrtden práce, brk a inkoust. Neúspěch: stránka je zkažená.', resolveLabel: 'Zavřít grimoár'
}, {
    onResolve: (successes) => {
        logEvent('magic', successes > 0 ? 'Kouzlo zapsané v grimoáru' : 'Zápis kouzla se nepovedl');
        toast(successes > 0 ? 'Kouzlo je v grimoáru.' : 'Zápis se nepovedl.', successes > 0 ? 'success' : 'error');
    }
});
export const repairLeak = () => openRoll({
    kind: 'skill', skill: 'crafting', activity: 'stronghold', title: 'Oprava střechy', description: 'Čtvrtden práce.', resolveLabel: 'Slézt dolů'
}, {
    onResolve: (successes) => {
        if (successes < 1) { toast('Pořád kape.', 'error'); return; }
        updateHold(hold => ({ ...hold, leak: false, flaw: hold.flaw === 1 ? 0 : hold.flaw }), { label: 'Střecha' });
        logEvent('hold', 'Střecha opravená');
        toast('Střecha drží.');
    }
});
export const clearFlaw = () => updateHold(hold => ({ ...hold, flaw: 0, leak: hold.flaw === 1 ? false : hold.leak }), { label: 'Vada' });
export const endTrouble = () => {
    updateHold(hold => ({ ...arrive(hold, today()), trouble: null }), { label: 'Tvrz je zpátky' });
    logEvent('hold', `${strongholdOf(getChar()).name}: zase naše`);
    playStamp();
    toast('Tvrz je zase vaše.');
};

/* --- Bitka ---------------------------------------------------------------- */

/* Stav bitky je v tvrzi, takže prežije zavretie listu aj celej appky.
   `owe` a `reap` = koľko strát si má ešte vybrať naša a cudzia strana. */
export const setBattle = (battle) => updateHold(hold => ({ ...hold, battle }), { label: 'Bitva', merge: 'battle' });
export const loseOwn = (id) => updateHold(hold => ({ ...loseDefender(hold, id), battle: { ...hold.battle, owe: hold.battle.owe - 1 } }), { label: 'Ztráty' });
export const loseEnemy = (id) => updateHold(hold => ({
    ...hold, battle: { ...hold.battle, force: loseAttacker(hold.battle.force, id), reap: hold.battle.reap - 1 }
}), { label: 'Ztráty' });
export const throwLadders = () => openRoll({
    kind: 'skill', skill: 'might', title: 'Shodit žebříky', description: 'Úspěch vyřadí k3 útočníky.', resolveLabel: 'Zpět do bitvy'
}, {
    onResolve: (successes) => {
        if (successes < 1) { toast('Žebříky drží.', 'error'); return; }
        const fallen = Math.ceil(rollDie(6) / 2);
        updateHold(hold => (hold.battle ? { ...hold, battle: { ...hold.battle, force: { ...hold.battle.force, soldiers: Math.max(0, hold.battle.force.soldiers - fallen) } } } : hold), { label: 'Žebříky' });
        toast(`Dolů letí ${counted(fallen, ['útočník', 'útočníci', 'útočníků'])}.`);
    }
});
export const endBattle = () => {
    const { name, battle } = strongholdOf(getChar());
    const result = battle.defense < 1 ? 'tvrz padla' : battle.attack < 1 ? 'útok odražen' : 'bez vítěze';
    updateHold(hold => ({ ...hold, battle: null }), { label: 'Konec bitvy' });
    logEvent('hold', `Bitva, ${name}: ${result}, ${counted(battle.round, ['kolo', 'kola', 'kol'])}`);
};

/* --- Týždeň --------------------------------------------------------------- */

export const seasonNow = () => yearPart(readWeather()).season;

const listOf = (map) => Object.entries(map).map(([name, amount]) => `${amount}× ${name.toLocaleLowerCase('cs')}`).join(', ');

/* Z mešca sa dopláca, keď pri výplate niekto z družiny je. */
export const wageFunds = (char, hold, present) => hold.treasury + (hold.home || present ? moneyToCopper(char.money) : 0);
export const endWeek = ({ upkeep = 'none', skip = {}, pay = {}, present = homeThatWeek(strongholdOf(getChar())) } = {}) => {
    const char = getChar();
    const hold = strongholdOf(char);
    const { hold: next, report } = closeWeek(char, { funds: wageFunds(char, hold, present), pay, present, upkeep, skip, season: seasonNow() });
    updateChar({ ...char, money: settlePurse(char.money, -report.fromPurse).money, stronghold: next }, { label: 'Týden v tvrzi' });
    logEvent('hold', ['Týden v tvrzi', report.wages ? `mzdy ${formatCoins(report.wages)}` : '', ...report.events.map(event => event.title.toLocaleLowerCase('cs')), listOf(report.made)].filter(Boolean).join(', '));
    if (report.wages) playCoins();
    return report;
};
/* Údržba vlastnými rukami: hod na Řemesla, čtvrtden denne. */
export const maintain = (options) => openRoll({
    kind: 'skill', skill: 'crafting', activity: 'stronghold', title: 'Údržba tvrze',
    description: 'Čtvrtden denně po celý týden. Úspěch: nic se nepokazí. Neúspěch: hodí se do tabulky.', resolveLabel: 'Uzavřít týden'
}, {
    onResolve: (successes) => openLayer('week', { report: endWeek({ ...options, upkeep: successes > 0 ? 'done' : 'none' }), upkept: successes > 0 })
});
