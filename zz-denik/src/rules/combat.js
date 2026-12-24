/* Boj: akcie, vzdialenosti a okolnosti (Příručka str. 84–100, talenty a domáce
   pravidlá majú prednosť). Čisté dáta a funkcie. */
import { getTalentRank } from '../utils/talents.js';
import { artifactDie, isEmptyItem } from '../utils/gear.js';
import { parseGearValue } from '../utils/items.js';
import { SOURCE } from './sources.js';
import { weaponDice, weaponTraits } from './weapons.js';

export const RANGES = [
    { id: 'arm', label: 'Délka paže', short: 'Paže', shoot: -3, sneak: -2, flee: null },
    { id: 'near', label: 'Krátká', short: 'Krátká', shoot: 0, sneak: -1, flee: -1 },
    { id: 'short', label: 'Střední', short: 'Střední', shoot: -1, sneak: 0, flee: 0 },
    { id: 'long', label: 'Dlouhá', short: 'Dlouhá', shoot: -2, sneak: 1, flee: 1 },
    { id: 'distant', label: 'Na dohled', short: 'Dohled', shoot: -3, sneak: 1, flee: 1 }
];
export const RANGE_BY_ID = Object.fromEntries(RANGES.map(range => [range.id, range]));

/* „Střední“ z karty zbrane → id vzdialenosti. */
export const rangeIdFromLabel = (label) => {
    const text = String(label || '').toLocaleLowerCase('cs');
    if (text.includes('paž') || text.includes('blízk')) return 'arm';
    if (text.includes('krátk')) return 'near';
    if (text.includes('střed')) return 'short';
    if (text.includes('dlouh')) return 'long';
    if (text.includes('dohled') || text.includes('dálk')) return 'distant';
    return null;
};

/* speed: slow = dlouhá akce, fast = krátká akce, free = mimo akce.
   requires + rank = talent, bez ktorého akcia nie je; needs = zbraň, ktorú treba. */
export const COMBAT_ACTIONS = [
    { id: 'slash', name: 'Seknutí', speed: 'slow', skill: 'melee', group: 'attack', text: 'Sečná nebo tupá zbraň. Úhyb má proti němu +2.' },
    { id: 'stab', name: 'Bodnutí', speed: 'slow', skill: 'melee', group: 'attack', text: 'Bodná zbraň. Odražení zbraní −2, štítem +2.' },
    { id: 'punch', name: 'Úder pěstí', speed: 'slow', skill: 'melee', group: 'attack', text: 'Beze zbraně, 1 zranění Síly. Odražení má proti němu +2.' },
    { id: 'shoot', name: 'Výstřel', speed: 'slow', skill: 'marksmanship', group: 'attack', text: 'Zbraň musí být připravená, kuše nabitá. Odrazit jde jen štítem.' },
    { id: 'charge', name: 'Zteč', speed: 'slow', skill: 'melee', group: 'attack', requires: 'pesi_ztec', text: 'Z krátké vzdálenosti na délku paže a útok nebo povalení v jedné akci.' },
    { id: 'mountedCharge', name: 'Jízdní zteč', speed: 'slow', skill: 'melee', group: 'attack', requires: 'bojovnik_v_sedle', rank: 3, text: 'Ze sedla v otevřené zóně, aspoň ze střední vzdálenosti. Plný pohyb zvířete a útok zblízka.' },
    { id: 'grapple', name: 'Zápas', speed: 'slow', skill: 'melee', group: 'attack', text: 'Oba padáte na zem, soupeř pustí zbraň a může se jen vykroutit.' },
    { id: 'breakFree', name: 'Vykroucení', speed: 'slow', skill: 'melee', group: 'move', text: 'Vzdorovaný hod Bojem zblízka proti tomu, kdo tě drží.' },
    { id: 'persuade', name: 'Přesvědčování', speed: 'slow', skill: 'manipulation', group: 'social', text: 'Proti Empatii. Neuposlechne-li, musí hned zaútočit.' },
    { id: 'taunt', name: 'Provokace', speed: 'slow', skill: 'performance', group: 'social', text: 'Soupeř tě musí slyšet.' },
    { id: 'cast', name: 'Seslání kouzla', speed: 'slow', group: 'magic', text: 'Kouzlo s běžnou dobou sesílání.' },
    { id: 'reload', name: 'Nabití kuše', speed: 'slow', group: 'move', needs: 'crossbow', text: 'Kuše se nabíjí dlouhou akcí před každým výstřelem.' },
    { id: 'flee', name: 'Útěk z boje', speed: 'slow', skill: 'move', group: 'move', text: 'Bez nepřítele na délku paže. Úspěch = jsi pryč z boje.' },
    { id: 'crawl', name: 'Plazení', speed: 'slow', group: 'move', text: 'Vleže na krátkou vzdálenost.' },
    { id: 'dodge', name: 'Úhyb', speed: 'fast', skill: 'move', group: 'defense', reactive: true, text: 'Každý úspěch ruší jeden soupeřův. Skončíš na zemi, vestoje −2.' },
    { id: 'parry', name: 'Odražení', speed: 'fast', skill: 'melee', group: 'defense', reactive: true, text: 'Štít nebo zbraň. Bez vlastnosti „odrážecí“ −2.' },
    { id: 'draw', name: 'Tasení', speed: 'fast', group: 'move', text: 'Tasit zbraň nebo ji zvednout ze země.' },
    { id: 'swing', name: 'Nápřah', speed: 'fast', group: 'attack', needs: 'heavy', text: 'Těžká zbraň, těsně před útokem v témž kole: +1 zranění.' },
    { id: 'getUp', name: 'Vstávání', speed: 'fast', group: 'move', text: 'Ze země na nohy, nebo naopak.' },
    { id: 'shove', name: 'Povalení', speed: 'fast', skill: 'melee', group: 'attack', text: 'Zahnutá zbraň nebo štít pomáhá. Silnější soupeř: 2 úspěchy. Odrazit jde jen štítem.' },
    { id: 'disarm', name: 'Odzbrojení', speed: 'fast', skill: 'melee', group: 'attack', text: 'Jednoruční zbraň 1 úspěch, obouruční 2. Štít odzbrojit nejde.' },
    { id: 'feint', name: 'Finta', speed: 'fast', group: 'move', text: 'Od příštího kola si vyměníte karty iniciativy.' },
    { id: 'run', name: 'Běh', speed: 'fast', group: 'move', text: 'Do sousední zóny. Do členité zóny hoď na Mrštnost.' },
    { id: 'retreat', name: 'Ústup', speed: 'fast', skill: 'move', group: 'move', text: 'Od nepřítele na délku paže. Neúspěch = má útok zdarma.' },
    { id: 'grappleAttack', name: 'Úder v zápasu', speed: 'fast', skill: 'melee', group: 'attack', text: 'Jen když soupeře držíš. Nejde uhnout ani odrazit.' },
    { id: 'ready', name: 'Příprava zbraně', speed: 'fast', group: 'attack', needs: 'ammo', text: 'Založit šíp nebo kámen do praku.' },
    { id: 'aim', name: 'Míření', speed: 'fast', group: 'attack', needs: 'ranged', text: '+1 k výstřelu ve stejném kole.' },
    { id: 'powerWord', name: 'Kouzelné slůvko', speed: 'fast', group: 'magic', text: 'Kouzlo s označením kouzelné slůvko.' },
    { id: 'useItem', name: 'Použití předmětu', speed: 'fast', group: 'move', text: 'Vypít lektvar, otevřít dveře, podat věc.' }
];
export const ACTION_BY_ID = Object.fromEntries(COMBAT_ACTIONS.map(action => [action.id, action]));

/* Rýchlosť akcie po zohľadnení talentov skupiny. */
export const actionSpeed = (char, actionId, traits = {}) => {
    const action = ACTION_BY_ID[actionId];
    if (!action) return 'free';
    if (actionId === 'stab' && traits.knife && getTalentRank(char, 'dykar') >= 2) return 'fast';
    if (['slash', 'stab'].includes(actionId) && traits.staff && getTalentRank(char, 'bojovnik_s_holi') >= 4) return 'fast';
    if (actionId === 'punch' && getTalentRank(char, 'rvac') >= 2) return 'fast';
    if (actionId === 'shoot' && !traits.crossbow && getTalentRank(char, 'rychlostrelec') >= 3) return 'fast';
    if (actionId === 'mountedCharge' && getTalentRank(char, 'bojovnik_v_sedle') >= 4) return 'fast';
    if (actionId === 'getUp' && getTalentRank(char, 'pevny_postoj') >= 3) return 'free';
    if (actionId === 'draw') {
        const rank = getTalentRank(char, 'rychle_taseni');
        const needed = traits.heavy ? 3 : traits.light ? 1 : 2;
        if (rank >= needed) return 'free';
    }
    if (actionId === 'ready' && !traits.crossbow && getTalentRank(char, 'rychlostrelec') >= 1) return 'free';
    return action.speed;
};

/* --- Kolo boje: jedna dlouhá a jedna krátká akce, nebo dvě krátké --------- */

export const createRound = () => ({
    active: false,
    round: 1,
    slowUsed: 0,
    fastUsed: 0,
    bonusFast: 0,
    bonusActions: 0, // akcie navyše akejkoľvek rýchlosti (Zpomalení času)
    bonusUsed: 0,
    dodges: 0,
    parries: 0,
    prone: false,
    aimed: false,
    swinging: false,
    swingDamage: null,
    ambush: false,
    extras: {},
    initiative: null,
    initiativeBefore: null, // vlastná karta, ku ktorej sa postava po výmene vráti
    log: []
});

/* Koľko akcií ešte zostáva. Krátka akcia sa dá urobiť aj namiesto dlhej. */
export const remainingActions = (round) => {
    const slowUsed = Math.max(0, Number(round?.slowUsed) || 0);
    const fastUsed = Math.max(0, Number(round?.fastUsed) || 0);
    const bonus = Math.max(0, Number(round?.bonusFast) || 0);
    const total = Math.max(0, 2 + bonus - slowUsed - fastUsed);
    return { slow: slowUsed === 0 && total > 0 && fastUsed <= 1 + bonus ? 1 : 0, total };
};

const bonusLeft = (round) => Math.max(0, (Number(round?.bonusActions) || 0) - (Number(round?.bonusUsed) || 0));
const fitsRound = (round, speed) => {
    const left = remainingActions(round);
    return speed === 'slow' ? left.slow > 0 : left.total > 0;
};
export const canUseAction = (round, speed) => speed === 'free' || fitsRound(round, speed) || bonusLeft(round) > 0;

/* Úhyb a odražení zadarmo podľa talentov Hbité nohy a Obránce:
   I = prvý zadarmo, III = neobmedzene, spolu stoja jednu akciu. */
export const reactionCost = (char, round, kind) => {
    const rank = getTalentRank(char, kind === 'dodge' ? 'hbite_nohy' : 'obrance');
    const used = Number(kind === 'dodge' ? round?.dodges : round?.parries) || 0;
    if (rank >= 3) return used === 0 ? 0 : used === 1 ? 1 : 0;
    if (rank >= 1) return used === 0 ? 0 : 1;
    return 1;
};

/* extra = kľúč útoku z talentu, ktorý sa smie použiť raz za kolo. */
export const spendAction = (round, { id, speed, label, cost = 1, extra = null }) => {
    const base = { ...createRound(), ...round };
    const entry = { id, speed, label, round: base.round };
    const next = { ...base, log: [...(base.log || []), entry].slice(-12) };
    if (extra) next.extras = { ...base.extras, [extra]: true };
    if (id === 'dodge') next.dodges += 1;
    if (id === 'parry') next.parries += 1;
    if (id === 'aim') next.aimed = true;
    if (id === 'swing') next.swinging = true;
    if (id === 'getUp') next.prone = !base.prone;
    if (['slash', 'stab', 'shoot', 'charge', 'mountedCharge', 'punch'].includes(id)) {
        next.aimed = false;
        next.swinging = false;
        next.swingDamage = null;
    }
    if (cost > 0 && speed !== 'free' && !fitsRound(base, speed) && bonusLeft(base) > 0) {
        next.bonusUsed += 1;
        return next;
    }
    if (speed === 'slow' && cost > 0) next.slowUsed += 1;
    if (speed === 'fast' && cost > 0) next.fastUsed += cost;
    return next;
};

export const nextRound = (round) => ({
    ...createRound(),
    active: true,
    round: (Number(round?.round) || 1) + 1,
    prone: Boolean(round?.prone),
    initiative: round?.initiativeBefore ?? round?.initiative ?? null,
    log: (round?.log || []).slice(-6)
});

/* Počet kariet iniciatívy: Rychlost blesku I/II/III = 2/3/4, IV krátka akcia navyše. */
export const initiativeCards = (char, extra = 0) => {
    const rank = getTalentRank(char, 'rychlost_blesku');
    return Math.min(10, 1 + Math.min(3, rank) + Math.max(0, Number(extra) || 0));
};

export const drawInitiative = (count, random = Math.random) => {
    const deck = Array.from({ length: 10 }, (_, index) => index + 1);
    const drawn = [];
    for (let index = 0; index < Math.min(10, count); index += 1) {
        drawn.push(deck.splice(Math.floor(random() * deck.length), 1)[0]);
    }
    return { drawn, best: Math.min(...drawn) };
};

/* --- Okolnosti útoku a obrany --------------------------------------------- */

const handbook = (id, label, value, on, hint) => ({ id, label, value, die: 0, on, hint, source: SOURCE.handbook });

export const ARMOR_TWICE = 'Zbroj soupeře se počítá za dvojnásobek.';

export const attackModifiers = (char, { traits, action, range, round = {} }) => {
    const list = [];
    if (traits.ranged) {
        const info = RANGE_BY_ID[range] || RANGE_BY_ID.near;
        const marksman = getTalentRank(char, 'ostrostrelec') >= 2 && (traits.bow || traits.crossbow);
        if (info.shoot !== 0) {
            const waived = marksman && ['short', 'long'].includes(info.id);
            if (waived) {
                list.push({ id: 'range', label: `${info.label} vzdálenost`, value: 0, die: 0, on: true, locked: true, source: SOURCE.talent, hint: 'Ostrostřelec II: bez postihu' });
            } else {
                list.push({ ...handbook('range', `${info.label} vzdálenost`, info.shoot, true, info.id === 'distant' ? 'jen po Míření' : 'postih za dálku'), locked: true });
            }
        }
        list.push(handbook('aim', 'Míření', 1, Boolean(round.aimed), 'krátká akce ve stejném kole'));
        list.push(handbook('dark', 'Tma nebo mlha v zóně', -2, false, 'platí pro střelbu'));
        if (range === 'arm') list.push(handbook('defenseless', 'Bezbranný nebo nic netušící cíl', 6, false, '+3 místo −3'));
        if (traits.bow || traits.crossbow) list.push({ ...handbook('tip-wood', 'Dřevěný hrot', 0, false, 'zbroj soupeře platí dvakrát'), badge: '×2', exclusive: 'tip', note: ARMOR_TWICE });
        if (traits.bow) list.push({ id: 'tip-flint', label: 'Pazourkový hrot', value: 0, die: 0, damage: 1, on: false, exclusive: 'tip', hint: '+1 zranění', source: SOURCE.homebrew });
    } else {
        list.push(handbook('prone', 'Cíl leží na zemi', 2, false, 'útoky zblízka'));
        if (traits.heavy) list.push(handbook('cramped', 'Stísněný prostor', -2, false, 'těžká zbraň, bez Nápřahu'));
    }
    if (['slash', 'stab', 'charge'].includes(action) && traits.heavy) {
        // Bojovník s těžkou zbraní I: úspěchy na Svaly nahradia pevné +1.
        const rolled = round.swinging && round.swingDamage !== null && round.swingDamage !== undefined;
        list.push({
            id: 'swing', label: 'Nápřah', value: 0, die: 0, damage: rolled ? round.swingDamage : 1, on: Boolean(round.swinging),
            source: rolled ? SOURCE.talent : SOURCE.handbook, hint: rolled ? `+${round.swingDamage} zranění ze Svalů` : '+1 zranění, krátká akce před útokem'
        });
    }
    return list;
};

/* Čím sa dá soupeř odzbrojiť (zbraň na blízko) alebo povaliť (zahnutá zbraň, str. 93).
   Štít Příručka pri povalení dovolí tiež. Jeho bonus však u nás platí len pri
   odražení, preto sa nezapne sám a rozhodne hráč. */
export const hinderGear = (char, action) => {
    const weapons = (char?.weapons || []).flatMap((weapon, index) => {
        const traits = weaponTraits(weapon);
        if (isEmptyItem(weapon) || !traits.melee || weaponDice(weapon) < 1 || (action === 'shove' && !traits.hooked)) return [];
        return [{ id: `hinder-${index}`, label: weapon.name, hint: action === 'shove' ? 'zahnutá zbraň' : 'bonus zbraně', dice: weaponDice(weapon), die: artifactDie(weapon), traits, target: { slot: 'weapons', index } }];
    }).sort((a, b) => b.dice - a.dice).map((item, index) => ({ ...item, on: index === 0, exclusive: 'hinder' }));
    const guard = Math.max(0, parseGearValue(char?.shield?.rating) ?? 0);
    if (action !== 'shove' || isEmptyItem(char?.shield) || guard < 1) return weapons;
    return [...weapons, { id: 'shield', label: char.shield.name, hint: 'Příručka ho při povalení dovolí', dice: guard, die: artifactDie(char.shield), target: { slot: 'shield' }, on: false, exclusive: 'hinder' }];
};

/* Čím sa dá odraziť: štít a zbrane na blízko, odrážecie najprv. */
export const parryChoices = (char) => [
    ...(isEmptyItem(char?.shield) ? [] : [{ id: 'shield', source: 'shield', weaponIndex: null, label: char.shield.name }]),
    ...(char?.weapons || [])
        .map((weapon, weaponIndex) => ({ weapon, weaponIndex, traits: weaponTraits(weapon) }))
        .filter(({ weapon, traits }) => !isEmptyItem(weapon) && traits.melee)
        .sort((a, b) => Number(b.traits.parrying) - Number(a.traits.parrying))
        .map(({ weapon, weaponIndex }) => ({ id: `weapon-${weaponIndex}`, source: 'weapon', weaponIndex, label: weapon.name }))
];

export const parryModifiers = (char, { source, traits, attack }) => {
    const list = [];
    if (source === 'weapon' && !traits.parrying) {
        list.push({ ...handbook('no-parry', 'Zbraň není odrážecí', -2, true, 'vlastnost zbraně'), locked: true });
    }
    if (attack === 'stab') {
        list.push(source === 'shield'
            ? { ...handbook('vs-stab', 'Štít proti bodnutí', 2, true), locked: true }
            : { ...handbook('vs-stab', 'Zbraň proti bodnutí', -2, true), locked: true });
    }
    if (attack === 'punch') list.push({ ...handbook('vs-punch', 'Proti úderu beze zbraně', 2, true), locked: true });
    return list;
};

export const dodgeModifiers = (char, { attack }) => {
    const list = [];
    if (attack === 'slash') list.push({ ...handbook('vs-slash', 'Proti seknutí', 2, true), locked: true });
    list.push(handbook('stay-up', 'Zůstat na nohou', -2, false, 'jinak skončíš na zemi'));
    return list;
};

export const fleeModifiers = () => [
    handbook('flee-near', 'Nepřítel na krátkou vzdálenost', -1, false),
    handbook('flee-long', 'Nepřítel na dlouhou vzdálenost', 1, false),
    handbook('flee-open', 'Otevřená zóna', -1, false),
    handbook('flee-rough', 'Členitá zóna', 1, false)
];

/* S vybranou vzdialenosťou (prepadnutie) platí jedna úprava, inak si ju hráč zapne. */
export const sneakModifiers = (range = null) => [
    ...RANGES.filter(item => item.sneak && item.id !== 'distant' && (!range || item.id === range))
        .map(item => ({ ...handbook(`sneak-${item.id}`, `${item.label}${item.id === 'arm' ? '' : ' vzdálenost'}`, item.sneak, Boolean(range)), locked: Boolean(range) })),
    handbook('sneak-ambush', 'Čekáš v úkrytu', 2, false)
];
export const SNEAK_RANGES = ['arm', 'near', 'short', 'long'];

/* Vyjednávacia pozícia (str. 99–100). Reputácia: domáce pravidlo +1, dvojnásobná +2. */
export const manipulationModifiers = () => [
    { id: 'rep-higher', label: 'Máš vyšší reputaci', value: 1, die: 0, on: false, exclusive: 'reputation', source: SOURCE.homebrew },
    { id: 'rep-double', label: 'Reputace aspoň dvojnásobná', value: 2, die: 0, on: false, exclusive: 'reputation', source: SOURCE.homebrew },
    handbook('man-more', 'Je vás víc', 1, false),
    handbook('man-free', 'Nic ho to nestojí', 1, false),
    handbook('man-hurt', 'Je zraněný', 1, false),
    handbook('man-helped', 'Už jsi mu pomohl', 1, false),
    handbook('man-argument', 'Silný argument', 1, false, 'posoudí Vypravěč'),
    handbook('man-outnumbered', 'Je jich víc', -1, false),
    handbook('man-costly', 'Chceš něco cenného nebo nebezpečného', -1, false),
    handbook('man-nothing', 'Nic z toho nemá', -1, false),
    handbook('man-language', 'Nerozumíte si', -1, false),
    handbook('man-far', 'Střední a větší vzdálenost', -1, false)
];

/* Zranenie po zásahu: zbraň + úspechy navyše + pripravené bonusy (str. 92). */
export const attackDamage = ({ successes, weaponDamage = 0, bonus = 0 }) => {
    const hits = Math.max(0, Math.floor(Number(successes) || 0));
    if (hits < 1) return 0;
    return Math.max(0, (Number(weaponDamage) || 0) + (hits - 1) + (Number(bonus) || 0));
};

/* Kryt chrání len pred střelbou, hádže sa pred zbrojou (str. 105). */
export const COVER = [
    { rating: 3, label: 'Nábytek' },
    { rating: 4, label: 'Dřevěné dveře' },
    { rating: 5, label: 'Kmen stromu' },
    { rating: 6, label: 'Dřevěná zeď' },
    { rating: 8, label: 'Kamenná zeď' }
];

/* Talenty, ktoré sa platia Vôľou až po zásahu („Když zasáhneš…“).
   `ignoreArmor` = zbroj cieľa neplatí, inak každý účinný bod pridá zranenie. */
const AFTER_HIT = [
    { talent: 'path_of_the_blade', rank: 1, id: 'blade-armor', label: 'Cesta ostří: ignorovat zbroj', fits: traits => traits.melee, ignoreArmor: true },
    { talent: 'path_of_the_blade', rank: 3, id: 'blade-damage', label: 'Cesta ostří: víc zranění', fits: traits => traits.melee },
    { talent: 'path_of_the_arrow', rank: 1, id: 'arrow-armor', label: 'Cesta šípu: ignorovat zbroj', fits: traits => traits.ranged, ignoreArmor: true },
    { talent: 'path_of_the_arrow', rank: 3, id: 'arrow-damage', label: 'Cesta šípu: víc zranění', fits: traits => traits.ranged },
    { talent: 'path_of_the_knight', rank: 3, id: 'knight-damage', label: 'Cesta rytíře: víc zranění ze sedla', fits: traits => traits.melee },
    { talent: 'path_of_dexterity', rank: 2, id: 'dexterity-damage', label: 'Cesta šikovnosti: víc zranění', fits: (traits, offer) => offer?.path === 'path_of_dexterity' },
    { talent: 'path_of_shadows', rank: 1, id: 'shadows-damage', label: 'Cesta stínů: víc zranění ze zálohy', fits: () => true },
    { talent: 'path_of_the_killer', rank: 1, id: 'killer-damage', label: 'Cesta zabijáka: víc zranění ze zálohy', fits: () => true }
];
export const afterHitTalents = (char, traits, offer = null) => AFTER_HIT.filter(option => getTalentRank(char, option.talent) >= option.rank && option.fits(traits || {}, offer));
/* Z jednej cesty platí na jeden útok len jeden účinok (str. 61). */
export const afterHitTaken = (option, bought) => AFTER_HIT.some(other => other.talent === option.talent && other.id !== option.id && bought[other.id] > 0);
export const paysAfterHit = (talent) => AFTER_HIT.some(option => getTalentRank({ talents: [talent] }, option.talent) >= option.rank);
