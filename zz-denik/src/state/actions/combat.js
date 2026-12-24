/* Boj: útoky, obrana, zásahy, iniciatíva a bojové talenty. */
import {
    ACTION_BY_ID, actionSpeed, canUseAction, createRound, drawInitiative, initiativeCards, nextRound, parryChoices, reactionCost, spendAction
} from '../../rules/combat.js';
import { careForInjury, coupDeGraceRules, createInjury, performCoupDeGrace, rollHelmetSave, saveLife } from '../../rules/criticals.js';
import { attackTypesFor, weaponTraits, UNARMED } from '../../rules/weapons.js';
import { SOURCE } from '../../rules/sources.js';
import { getSlotItem, isEmptyItem, wearGear } from '../../utils/gear.js';
import { clearPreparedCombatEffects } from '../../utils/combat.js';
import { getTalentRank } from '../../utils/talents.js';
import { once } from '../../utils/once.js';
import { gainWillpower } from '../../utils/resources.js';
import { playPage } from '../../ui/sound.js';
import { getChar, updateChar } from '../characters.js';
import { logEvent } from '../chronicle.js';
import { openLayer, toast } from '../ui.js';
import { carryOn, isOverloaded } from './load.js';
import { openRoll } from './rolls.js';
import { adjustAttribute, riseBerserker, rollSupply, spendWillpower } from './vitals.js';
import { tickPoison } from './hazards.js';
import { tickEffects } from '../../rules/effects.js';
import { dieSides } from '../../rules/rest.js';

const roundOf = (char) => ({ ...createRound(), ...(char.combat || {}) });
const setRound = (updater, label) => updateChar(char => ({ ...char, combat: updater(roundOf(char)) }), { label });

/* --- Priebeh boja --------------------------------------------------------- */

export const startFight = () => {
    updateChar(char => ({
        ...char,
        combat: { ...createRound(), active: true },
        talentState: {
            ...clearPreparedCombatEffects(char.talentState),
            isBerserking: false,
            berserkerUsedThisFight: false,
            painResistUsesThisFight: 0,
            fearWillpowerUsedThisFight: false,
            fearIgnoredThisFight: false
        }
    }), { label: 'Boj' });
    logEvent('fight', 'Boj začal');
};

export const endAmbush = () => {
    setRound(round => ({ ...round, ambush: false }), 'Přepadení');
    openLayer('initiative');
};

/* Přepadení ze zálohy: Plížení proti Ostražitosti. Kto uspeje, má jednu akciu
   ešte pred iniciatívou a cieľ sa jej nemôže brániť (str. 90). */
export const openAmbush = () => openRoll({
    kind: 'skill', skill: 'stealth', title: 'Přepadení', resolveLabel: 'Vyhodnotit',
    range: (getChar().weapons || []).some(weapon => !isEmptyItem(weapon) && weaponTraits(weapon).melee) ? 'arm' : 'short',
    description: 'Vyber vzdálenost, ze které chceš udeřit. Soupeř hází Ostražitostí proti tobě.'
}, {
    onResolve: (successes) => {
        startFight();
        if (successes < 1) {
            toast('Všimli si tě. Táhni iniciativu.', 'info');
            openLayer('initiative');
            return;
        }
        setRound(round => ({ ...round, ambush: true }), 'Přepadení');
        toast(`${successes} ⚔ proti Ostražitosti: jedna akce zdarma, nejde se jí bránit.`, 'success', { label: 'Všimli si mě', onAction: endAmbush });
    }
});

/* Účinky merané na kolá (kúzla, jedy) dobehnú samy. */
const passRound = (unit) => {
    const { char, ended } = tickEffects(getChar(), unit);
    if (char === getChar()) return;
    updateChar(char, { merge: 'round' });
    if (ended.length > 0) toast(`Skončilo: ${ended.map(effect => effect.name).join(', ')}.`, 'info');
};

export const endFight = () => {
    const { round } = roundOf(getChar());
    updateChar(char => ({
        ...char,
        combat: createRound(),
        talentState: { ...clearPreparedCombatEffects(char.talentState), isBerserking: false, boost: null }
    }), { label: 'Konec boje' });
    riseBerserker();
    logEvent('fight', `Boj skončil po ${round}. kole`);
    passRound('fight');
};

export const advanceRound = once(() => {
    playPage();
    setRound(round => nextRound(round), 'Další kolo');
    updateChar(char => ({
        ...char,
        talentState: { ...char.talentState, extraAttackReady: false, boost: char.talentState?.boost?.until === 'round' ? null : char.talentState?.boost }
    }), { merge: 'round' });
    riseBerserker();
    passRound('round');
    tickPoison();
}, 450);

/* Zapíše akciu do kola; keď už nezostáva, upozorní, ale nezablokuje. */
export const spendFightAction = (id, { speed, label, cost, extra } = {}) => {
    const char = getChar();
    const round = roundOf(char);
    if (!round.active) return;
    const action = ACTION_BY_ID[id];
    const pace = speed || action?.speed || 'fast';
    // Akcia zo zálohy prebehne ešte pred ťahaním iniciatívy.
    if (round.ambush && !['parry', 'dodge'].includes(id)) {
        setRound(current => ({ ...spendAction(current, { id, speed: 'free', label: `${label || action?.name} ze zálohy`, cost: 0, extra }), ambush: false }), label || action?.name);
        return;
    }
    if (pace !== 'free' && cost !== 0 && !canUseAction(round, pace)) toast(`${label || action?.name}: v tomhle kole už nemáš ${pace === 'slow' ? 'dlouhou' : 'krátkou'} akci.`, 'info');
    setRound(current => spendAction(current, { id, speed: pace, label: label || action?.name, cost: cost ?? (pace === 'free' ? 0 : 1), extra }), label || action?.name);
};

export const rollInitiative = (extra = 0) => {
    const count = initiativeCards(getChar(), extra);
    const { drawn } = drawInitiative(count);
    const cards = [...drawn].sort((a, b) => a - b);
    setRound(round => ({ ...round, active: true, initiative: cards[0], cards }), 'Iniciativa');
    logEvent('fight', `Iniciativa ${cards[0]}${cards.length > 1 ? ` (z ${cards.join(', ')})` : ''}`);
    return cards;
};
/* Prekvapenie: ešte jedna karta z toho istého balíčka, platí najnižšia. */
export const drawInitiativeCard = () => setRound(round => {
    const taken = round.cards || [];
    const deck = Array.from({ length: 10 }, (_, index) => index + 1).filter(card => !taken.includes(card));
    if (deck.length === 0) return round;
    const cards = [...taken, deck[Math.floor(Math.random() * deck.length)]].sort((a, b) => a - b);
    return { ...round, cards, initiative: cards[0] };
}, 'Iniciativa');
/* `borrowed` = karta len na toto kolo (Cesta nepřítele I). */
export const chooseInitiative = (card, { borrowed = false } = {}) => setRound(round => ({
    ...round, active: true, initiative: card, initiativeBefore: borrowed ? round.initiativeBefore ?? round.initiative : null
}), 'Iniciativa');
/* Rychlost blesku IV: prvý v poradí má v prvom kole krátku akciu navyše. */
export const bonusFastAction = () => setRound(round => ({ ...round, bonusFast: 1 }), 'Rychlost blesku');
/* Žetón akcie sa dá prevrátiť aj ručne – keď sa niečo stalo mimo appky. */
const TOKEN = { slow: 'slowUsed', fast: 'fastUsed', bonus: 'bonusUsed' };
export const flipToken = (pace, used) => setRound(round => {
    const key = TOKEN[pace];
    return { ...round, [key]: Math.max(0, (Number(round[key]) || 0) + (used ? -1 : 1)) };
}, 'Akce kola');
export const toggleProne = () => setRound(round => ({ ...round, prone: !round.prone }), 'Na zemi');

/* --- Útok ----------------------------------------------------------------- */

const attackExtras = (char, traits) => {
    const list = [];
    if (traits.melee && char.talentState?.isBerserking) list.push({ id: 'berserk', label: 'Běsnění', damage: 1, value: 0, on: true, locked: true, source: SOURCE.talent, hint: '+1 zranění zblízka' });
    if (getTalentRank(char, 'drakobijec') >= 2) list.push({ id: 'dragon-damage', label: 'Drakobijec II', damage: 1, value: 0, on: false, source: SOURCE.talent, hint: '+1 zranění nestvůře' });
    return list;
};

/* `offer` = útok navyše z talentu (rules/extraAttacks.js). */
export const openAttack = ({ weaponIndex = null, attack, range, action, offer = null }) => {
    const char = getChar();
    const weapon = offer?.weapon || (weaponIndex === null ? UNARMED : char.weapons?.[weaponIndex]);
    if (weaponIndex !== null && isEmptyItem(weapon)) {
        toast('V tomhle slotu nemáš zbraň.', 'error');
        return;
    }
    const traits = weaponTraits(weapon);
    openRoll({
        kind: 'attack',
        weaponIndex,
        weapon: weaponIndex === null ? weapon : undefined,
        gearTarget: offer?.gearTarget,
        skill: offer?.skill,
        attack,
        action,
        range,
        offer,
        title: offer?.name || (weapon.unarmed ? 'Úder pěstí' : `${ACTION_BY_ID[action || attack]?.name || 'Útok'} – ${weapon.name}`),
        modifiers: [...(offer?.modifiers || []), ...attackExtras(char, traits)],
        notes: offer?.notes
    }, {
        onThrow: (draft) => {
            if (offer?.will && !spendWillpower(offer.will, offer.name)) return false;
            const round = roundOf(getChar());
            const used = (id) => draft.modifiers.some(modifier => modifier.id === id && modifier.on);
            if (used('swing') && !round.swinging) spendFightAction('swing');
            if (used('aim') && !round.aimed) spendFightAction('aim');
            const extra = getChar().talentState?.extraAttackReady;
            // V hárku sa dá prepnúť druh útoku (seknutie/bodnutie), platí ten posledný.
            const done = draft.action || attack;
            spendFightAction(done, { speed: offer?.speed || actionSpeed(getChar(), done, traits), cost: extra ? 0 : undefined, label: offer?.name, extra: offer?.once || offer?.extra });
            if (extra) updateChar(current => ({ ...current, talentState: { ...current.talentState, extraAttackReady: false } }), { merge: 'attack' });
            return true;
        }
    });
};

/* Po výstrele sa hádže toulec (str. 104: šípy sú zásoba). */
export const needsAmmoRoll = (draft) => Boolean(draft?.weapon?.traits?.needsAmmo) && dieSides(getChar().consumables?.arrows) > 0;
export const rollAmmo = () => rollSupply('arrows', { reason: 'výstřel' });

/* --- Obrana --------------------------------------------------------------- */

/* Bez určenej zbrane sa berie to najlepšie, v hárku sa dá prehodiť. */
export const openParry = ({ source: wanted, weaponIndex: slot = 0, attack = null, free = false } = {}) => {
    const char = getChar();
    const best = parryChoices(char)[0];
    if (!wanted && !best) {
        toast('Nemáš čím odrazit.', 'error');
        return;
    }
    const { source, weaponIndex } = wanted ? { source: wanted, weaponIndex: slot } : best;
    const item = source === 'shield' ? char.shield : char.weapons?.[weaponIndex];
    if (isEmptyItem(item)) {
        toast(source === 'shield' ? 'Nemáš nasazený štít.' : 'V tomhle slotu nemáš zbraň.', 'error');
        return;
    }
    openRoll({ kind: 'parry', source, weaponIndex: source === 'shield' ? null : weaponIndex, attack, title: `Odražení – ${item.name}` }, {
        onThrow: () => spendFightAction('parry', { cost: free ? 0 : reactionCost(getChar(), roundOf(getChar()), 'parry') })
    });
};

export const openDodge = ({ attack = null } = {}) => openRoll({ kind: 'dodge', attack, title: 'Úhyb' }, {
    onThrow: (draft) => {
        spendFightAction('dodge', { cost: reactionCost(getChar(), roundOf(getChar()), 'dodge') });
        const stayed = draft.modifiers.some(modifier => modifier.id === 'stay-up' && modifier.on);
        if (!stayed && roundOf(getChar()).active) setRound(round => ({ ...round, prone: true }), 'Úhyb');
    }
});

/* Bojová akcia s hodom na dovednosť, alebo len zápis akcie do kola. */
export const useFightAction = (id) => {
    const char = getChar();
    const action = ACTION_BY_ID[id];
    if (!action) return;
    if (id === 'dodge') { openDodge(); return; }
    if (id === 'run' && isOverloaded()) {
        carryOn('Běh s přetížením', () => { spendFightAction('run'); toast('Běžíš i s nákladem.'); });
        return;
    }
    // Napriahnuť sa dá len ťažkou zbraňou, ostatné akcie berú prvú na blízko.
    const fits = (weapon) => { const traits = weaponTraits(weapon); return traits.melee && (id !== 'swing' || traits.heavy); };
    const index = (char.weapons || []).findIndex(weapon => !isEmptyItem(weapon) && fits(weapon));
    const traits = weaponTraits(index < 0 ? UNARMED : char.weapons[index]);
    const speed = actionSpeed(char, id, traits);
    // Zteč je útok zbraňou, ktorú máš v ruke.
    if (id === 'charge' || id === 'mountedCharge') {
        openAttack({ weaponIndex: index < 0 ? null : index, attack: index < 0 ? 'punch' : attackTypesFor(char.weapons[index])[0], action: id });
        return;
    }
    if (id === 'swing' && traits.heavy && getTalentRank(char, 'bojovnik_s_tezkou_zbrani') >= 1) {
        openRoll({
            kind: 'skill', skill: 'might', title: 'Nápřah', noTools: true, resolveLabel: 'Napřáhnout',
            description: 'Kolik ⚔ hodíš, tolik zranění přidá příští útok místo pevné +1.',
            modifiers: traits.twoHanded ? [{ id: 'both-hands', label: 'Držím ji oběma rukama', value: 2, on: true, source: SOURCE.talent, hint: 'Těžká zbraň I' }] : []
        }, {
            onThrow: () => spendFightAction('swing', { speed }),
            onResolve: (successes) => { if (roundOf(getChar()).active) setRound(round => ({ ...round, swinging: true, swingDamage: successes }), 'Nápřah'); }
        });
        return;
    }
    if (!action.skill) {
        spendFightAction(id, { speed });
        toast(`${action.name}. ${action.text}`, 'info');
        return;
    }
    openRoll({ kind: 'skill', skill: action.skill, action: id, title: action.name, description: action.text }, {
        onThrow: () => spendFightAction(id, { speed })
    });
};

/* --- Zásah ---------------------------------------------------------------- */

/* Výsledok hodu zbrojou: opotrebenie si hráč rozdelí, zvyšok ide do vlastnosti. */
export const takeHit = ({ damage, attribute = 'strength', damageType = 'slash', wear = {}, absorbed = 0 }) => {
    const pieces = Object.entries(wear).filter(([, amount]) => amount > 0);
    if (pieces.length > 0) {
        const names = pieces.map(([slot, amount]) => `${getSlotItem(getChar(), { slot })?.name || slot} −${amount}`);
        updateChar(char => pieces.reduce((next, [slot, amount]) => wearGear(next, { slot }, amount), char), { label: 'Zásah' });
        logEvent('gear', `Zbroj – ${names.join(', ')}`);
    }
    if (damage < 1) {
        logEvent('fight', absorbed ? `Zbroj zachytila celý zásah (${absorbed})` : 'Zásah bez zranění');
        return;
    }
    adjustAttribute(attribute, -damage, { damageType, merge: null, reason: absorbed ? `zásah, zbroj zachytila ${absorbed}` : 'zásah' });
};

/* --- Kritické zranenia ---------------------------------------------------- */

export const recordCritical = (entry) => {
    const injury = createInjury(entry);
    updateChar(char => ({ ...char, criticalInjuries: [...(char.criticalInjuries || []), injury] }), { label: 'Kritické zranění' });
    logEvent('injury', `${injury.injury}${injury.lethal ? ` – smrtelné, zbývá ${injury.healingTime}` : injury.healingTime ? ` – ${injury.healingTime}` : ''}`);
    return injury;
};
export const tryHelmet = (table, roll) => {
    const result = rollHelmetSave(getChar(), table, roll);
    if (result.saved) {
        updateChar(result.char, { label: 'Helma' });
        logEvent('gear', 'Helma zachránila lebku a je zničená');
    }
    return result;
};
const patchInjury = (id, patch, label) => updateChar(char => ({
    ...char, criticalInjuries: (char.criticalInjuries || []).map((injury, index) => ((injury.id ?? index) === id ? patch(injury) : injury))
}), { label });
export const treatInjury = (id) => { patchInjury(id, saveLife, 'Ošetření'); logEvent('heal', 'Smrtelné zranění ošetřeno'); };
export const nurseInjury = (id) => { patchInjury(id, careForInjury, 'Péče'); logEvent('heal', 'Péče: doba hojení poloviční'); };
export const removeInjury = (id) => updateChar(char => ({ ...char, criticalInjuries: (char.criticalInjuries || []).filter((injury, index) => (injury.id ?? index) !== id) }), { label: 'Zranění' });

/* Šťastlivec: jedno použitie za čtvrtden. */
export const useLuck = () => updateChar(char => ({ ...char, quarter: { ...char.quarter, luckUsed: true } }), { label: 'Šťastlivec' });

/* --- Talenty v boji ------------------------------------------------------- */

/* Útok navyše (Cesta ostří II, Cesta šípu II) ide z každej cesty raz za kolo. */
export const extraAttackUsed = (char, id) => Boolean(char.talentState?.extraAttackReady || roundOf(char).extras?.[id]);
export const readyExtraAttack = (id) => updateChar(char => ({
    ...char,
    combat: { ...roundOf(char), extras: { ...roundOf(char).extras, [id]: true } },
    talentState: { ...char.talentState, extraAttackReady: true }
}), { merge: 'talent' });

export const endBerserk = () => {
    updateChar(char => ({ ...char, talentState: { ...char.talentState, isBerserking: false } }), { label: 'Konec běsnění' });
    logEvent('talent', 'Běsnění skončilo');
};

/* Útok strachom: obranu hádže Nebojácný, inak ide zranenie rovno do Bystrosti. */
export const receiveFear = () => {
    const char = getChar();
    const rank = getTalentRank(char, 'nebojacny');
    if (rank >= 4 && !char.talentState?.fearWillpowerUsedThisFight) {
        const gain = gainWillpower(char.willpower, 1);
        updateChar(current => ({ ...current, willpower: gain.value, talentState: { ...current.talentState, fearWillpowerUsedThisFight: true } }), { label: 'Nebojácný' });
        logEvent('talent', `Nebojácný – ${gain.gained ? 'Vůle +1' : 'Vůle je plná'}`);
    }
    openLayer('hit', { attribute: 'wits', damageType: 'fear', fearless: rank });
};

/* Nebojácný III: po hode sa rozhodne, že ho tenhle útok nechá chladným. */
export const ignoreFear = () => {
    updateChar(char => ({ ...char, talentState: { ...char.talentState, fearIgnoredThisFight: true } }), { label: 'Nebojácný' });
    logEvent('talent', 'Nebojácný – útok strachem bez účinku');
    toast('Ani jsi nemrkl. Další strach v tomhle boji už platí.');
};

/* Chladnokrevný IV: rana z milosti vydesí nepriateľov do krátkej vzdialenosti. */
const spreadFear = () => {
    const { performance = 0, manipulation = 0 } = getChar().skills || {};
    openRoll({
        kind: 'skill', skill: manipulation > performance ? 'manipulation' : 'performance', noTools: true, title: 'Útok strachem',
        description: 'Zasáhne nepřátele do krátké vzdálenosti. Každý ⚔ je 1 zranění Bystrosti, zbroj proti němu nepomáhá.'
    });
};

export const openCoupDeGrace = () => {
    const rules = coupDeGraceRules(getChar());
    if (!rules.affordable) {
        toast('Rána z milosti stojí 1 Vůli.', 'error');
        return;
    }
    const finish = (values) => {
        const result = performCoupDeGrace(getChar(), values);
        if (!result.done) {
            logEvent('fight', 'Rána z milosti – soucit zadržel ruku');
            toast('Soucit zadržel tvou ruku. Příště.', 'info');
            return;
        }
        updateChar(result.char, { label: 'Rána z milosti' });
        logEvent('fight', 'Rána z milosti');
        toast(`Hotovo.${rules.willpowerCost ? ' Vůle −1.' : ''}${rules.empathyDamage ? ' Osobnost −1.' : ''}${rules.empathyGain ? ' Osobnost +1.' : ''}`, 'info',
            rules.fearAttack ? { label: 'Vyděsit ostatní', onAction: spreadFear } : undefined);
    };
    if (!rules.needsRoll) { finish(null); return; }
    openRoll({
        kind: 'skill', attribute: 'empathy', title: 'Rána z milosti', canPush: false, noTools: true,
        description: 'Hoď na Osobnost. Zabít bezbranného můžeš, jen když hod NEVYJDE – jediný úspěch znamená soucit.',
        resolveLabel: 'Vyhodnotit', meta: { inverted: true }
    }, { onResolve: (successes, { roll }) => finish(roll.dice.map(die => die.value)) });
};
