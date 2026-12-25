/* Čas: odpočinok, spánok, krátky odpočinok a ďalší čtvrtden. */
import { ATTRIBUTE_BY_ID, CONDITION_BY_ID, brokenAttributes } from '../../rules/attributes.js';
import { dayWords, seasonAfter } from '../../rules/calendar.js';
import { healInjuriesOneDay } from '../../rules/criticals.js';
import { poisonRunsOut } from '../../rules/hazards.js';
import { restMounts, wakeMounts } from '../../rules/mounts.js';
import { passTime } from '../../rules/stronghold.js';
import { QUARTERS, advanceQuarter, createQuarter, recoverAlone, restQuarter, shortRest } from '../../rules/rest.js';
import { moveCalendar } from '../../party/hold.js';
import { merge, same } from '../../party/merge.js';
import { clearPreparedCombatEffects } from '../../utils/combat.js';
import { counted } from '../../utils/format.js';
import { buzz } from '../../native/haptics.js';
import { playPage } from '../../ui/sound.js';
import { getChar, rememberStep, rewriteCharacter, updateChar } from '../characters.js';
import { logEvent } from '../chronicle.js';
import { changeShared, getParty, mayMoveTime, onCalendar, sharesParty } from '../party.js';
import { getSettings } from '../settings.js';
import { openLayer, toast } from '../ui.js';
import { adoptWeather, tickWeather } from '../weather.js';
import { breakOutDisease } from './hazards.js';
import { owePain } from './vitals.js';

const list = (items) => items.join(', ');

const describeRest = ({ changes, skipped }) => {
    const gained = changes.filter(change => change.gained).map(change => `${ATTRIBUTE_BY_ID[change.attribute].name} +${change.gained}`);
    const cured = changes.filter(change => change.condition).map(change => `${CONDITION_BY_ID[change.condition].name} – pryč`);
    const blocked = skipped.map(item => `${ATTRIBUTE_BY_ID[item.attribute].name} ne (${item.reason === 'broken' ? 'vyřazen' : item.conditions.map(condition => condition.name.toLocaleLowerCase('cs')).join(', ')})`);
    return { gained, cured, blocked };
};

export const takeShortRest = (attribute) => {
    const result = shortRest(getChar(), attribute);
    if (!result.ok) {
        toast(result.reason === 'used' ? 'Krátký odpočinek už tenhle čtvrtden byl.'
            : result.reason === 'broken' ? `${ATTRIBUTE_BY_ID[attribute].name} je na nule. Nejdřív tě musí někdo postavit na nohy.`
                : `${result.link?.label || 'Zásoba'} došla.`, 'error');
        return null;
    }
    updateChar(result.char, { label: 'Krátký odpočinek' });
    const { supply, link, recovered } = result;
    logEvent('rest', `Krátký odpočinek – ${link.label} k${supply.sides}: ${supply.value}${supply.dropped ? (supply.nextSides ? ` → k${supply.nextSides}` : ' → došlo') : ''}, ${ATTRIBUTE_BY_ID[attribute].name} +${recovered}`);
    return result;
};

/* Čo jeden čtvrtden spraví s postavou: jed, účinky, na prelome dňa hlad, smäd,
   spánok, choroba a hojenie, a čo pribudlo v tvrzi. Čistá funkcia: v družine ňou
   prejdú aj kroky, ktoré sa dajú vrátiť. */
const passQuarter = (char, track) => {
    const poisoned = poisonRunsOut(char);
    const result = advanceQuarter(poisoned.char, { track });
    let next = { ...result.char, talentState: clearPreparedCombatEffects(result.char.talentState) };
    let healed = [];
    let lasting = [];
    let sickness = null;
    if (result.newDay) {
        sickness = breakOutDisease(next, Number(next.day) || 1);
        next = { ...sickness.char, mounts: wakeMounts(sickness.char.mounts) };
        const healing = healInjuriesOneDay(next);
        next = healing.char;
        healed = healing.healed;
        lasting = healing.lasting;
    }
    const home = passTime(char, next);
    return { ...result, char: home.char, poisoned, sickness, healed, lasting, finished: home.notes };
};

/* Povie hráčovi, čo mu čtvrtden priniesol. `before` = čo sa stalo pred ním
   (odpočinok), `who` = kto v družine čas posunul. */
const announce = ({ char, timeOfDay, newDay, events, poisoned, sickness, healed, lasting, finished }, { silent = false, before = [], who = '' } = {}) => {
    const notes = [...poisoned.notes, ...events.map(event => (
        event.type === 'effect' ? `${event.name} – konec` : event.type === 'condition'
            ? CONDITION_BY_ID[event.id].name
            : `${ATTRIBUTE_BY_ID[event.attribute].name} −1 (${CONDITION_BY_ID[event.condition].name.toLocaleLowerCase('cs')})`
    ))];
    if (sickness?.hit) notes.push('nemoc propukla: Síla −1, Obratnost −1');
    healed.forEach(injury => notes.push(`zahojeno: ${injury.injury || injury.description}`));
    lasting.forEach(injury => notes.push(`už navždy: ${injury.injury || injury.description}`));
    const news = [...before, ...notes, ...finished];
    const now = `${QUARTERS[timeOfDay].name}${newDay ? `, ${dayWords(char.day, onCalendar())}` : ''}`;
    playPage();
    logEvent('time', `${now}${news.length ? ` – ${list(news)}` : ''}`);
    if (notes.length > 0) buzz('warning');
    else if (news.length > 0) buzz('success');
    const damage = events.filter(event => event.type === 'damage');
    const fallen = damage.find(event => event.broken)?.attribute || sickness?.broken;
    if (sickness?.sick) {
        toast('Jsi nemocný. Dnes tě čeká hod na nemoc.', 'info', { label: 'Hodit', onAction: () => openLayer('hazard', { kind: 'disease' }) });
    } else if (!silent) toast(`${who}${now}.${news.length ? ` ${list(news)}.` : ''}`, notes.length ? 'info' : 'success');

    owePain(poisoned.pain + damage.filter(event => event.attribute === 'strength').length + (sickness?.pain || 0));
    if (poisoned.fallen) openLayer('broken', { attribute: poisoned.fallen.attribute, damageType: poisoned.fallen.damageType, note: poisoned.fallen.end });
    else if (fallen) openLayer('broken', { attribute: fallen, damageType: 'none' });
    return news;
};

/* Ďalší čtvrtden. V družine sa posunú spoločné hodiny a každý si ho odohrá
   vo svojom zariadení. */
export const nextQuarter = ({ silent = false } = {}) => {
    if (sharesParty()) return turnParty({ silent });
    const result = passQuarter(getChar(), getSettings().trackDays);
    updateChar(result.char, { label: QUARTERS[result.timeOfDay].name });
    tickWeather(result.timeOfDay);
    return { ...result, notes: announce(result, { silent }), sick: Boolean(result.sickness?.sick) };
};

/* --- Spoločný čas družiny --------------------------------------------------- */

/* Koľko zmeškaných čtvrtdní sa ešte odohrá; dlhší skok už len prestaví hodiny. */
const CATCH_UP = 12;
let turned = null; // posledný posun v tomto zariadení, aby sa dal vrátiť aj s následkami

const quarterAt = ({ day, quarter }, by) => {
    const at = Math.max(4, (Number(day) || 1) * 4 + (Number(quarter) || 0) + by);
    return { day: Math.floor(at / 4), quarter: at % 4 };
};
const forbidden = () => {
    if (mayMoveTime()) return false;
    toast('Čas a počasí v téhle družině posouvá Vypravěč.', 'info');
    return true;
};

/* Posunie čas všetkým. `last` je stav pred posunom, nech sa dá vrátiť. */
export const turnParty = ({ silent = false } = {}) => {
    if (forbidden()) return null;
    const { turns } = changeShared('world', world => {
        const now = quarterAt(world, 1);
        const season = seasonAfter(world, now.day);
        return {
            ...world, ...now, ...season, turns: (Number(world.turns) || 0) + 1,
            weatherDuration: Math.max(0, (Number(world.weatherDuration) || 0) - 1),
            last: {
                day: world.day, quarter: world.quarter, weatherRoll: world.weatherRoll, weatherDuration: world.weatherDuration,
                ...(season && { year: world.year, season: world.season })
            }
        };
    });
    const result = followWorld({ silent, mine: true });
    if (getChar().id) rememberStep('Čas družiny', () => turnPartyBack(turns));
    return result;
};
/* Vráti posledný posun. `turns` = len ak medzitým čas neposunul niekto iný. */
export const turnPartyBack = (turns = null) => {
    const { world } = getParty().shared;
    if (!world?.last || (turns !== null && world.turns !== turns)) {
        toast('Čas už mezitím posunul někdo jiný.', 'info');
        return;
    }
    if (forbidden()) return;
    changeShared('world', ({ last, ...now }) => ({ ...now, ...last, turns: now.turns - 1 }));
    followWorld({ silent: true });
    toast(`Čas je zpátky: ${QUARTERS[world.last.quarter]?.when}, ${dayWords(world.last.day, world.calendar)}.`, 'info');
};
/* Oprava spoločných hodín: nič sa neodohrá, len ukazujú iný čas. */
export const setPartyClock = ({ day, quarter }) => {
    if (forbidden()) return;
    changeShared('world', ({ last: _last, ...world }) => {
        const today = day === undefined ? world.day : Math.max(1, Math.floor(Number(day) || 1));
        return { ...world, day: today, quarter: quarter === undefined ? world.quarter : quarter, ...seasonAfter(world, today) };
    });
    followWorld({ silent: true });
};

/* Hodiny postavy podľa spoločných; `turns` hovorí, koľko čtvrtdní už odohrala. */
const setTo = (char, world, party) => {
    const day = Number(world.day) || 1;
    const timeOfDay = Number(world.quarter) || 0;
    const terrain = world.terrain || char.journey?.terrain;
    const clock = { party, turns: Number(world.turns) || 0 };
    if (same([char.day, char.timeOfDay, char.clock, char.journey?.terrain], [day, timeOfDay, clock, terrain])) return char;
    const next = { ...char, day, timeOfDay, clock, journey: { ...char.journey, terrain } };
    return day > (Number(char.day) || 1) ? passTime(char, { ...next, mounts: wakeMounts(char.mounts) }).char : next;
};
const restThenPass = (char, track) => {
    const { restful, activity } = char.quarter || {};
    const rest = restful ? restNow(char, activity === 'sleep') : null;
    return { rest, ...passQuarter(rest ? rest.char : char, track) };
};

/* Dobehne spoločný čas: odohrá zmeškané čtvrtdny a zladí hodiny, počasie a terén.
   Volá sa po každej zmene sveta, po otvorení postavy aj po štarte appky. */
export const followWorld = ({ silent = false, mine = false, who = '' } = {}) => {
    const char = getChar();
    const { id: party, shared: { world } } = getParty();
    if (!world || !sharesParty(char.id)) return null;
    adoptWeather(world);
    if (!char.id) return null;
    const joined = char.clock?.party === party;
    const missed = joined ? (Number(world.turns) || 0) - char.clock.turns : 0;
    if (missed === 0 && setTo(char, world, party) === char) return null;

    // Posun sa vrátil: zahodíme aj to, čo s postavou spravil, a necháme, čo hráč zmenil potom.
    if (missed === -1 && turned?.id === char.id && turned.party === party && turned.to === char.clock.turns) {
        const { before, after } = turned;
        turned = null;
        const back = (current) => setTo(merge(after, current, before), world, party);
        rewriteCharacter(char.id, back);
        return null;
    }

    const track = getSettings().trackDays;
    const steps = missed > 0 && missed <= CATCH_UP ? missed : 0;
    const results = [];
    const go = (seen) => (current) => {
        // Do cudzieho kalendára vstupuje postava aj s dňami, ktoré si pamätá.
        let next = joined ? current : moveCalendar(current, (Number(world.day) || 1) - (Number(current.day) || 1));
        for (let step = 0; step < steps; step += 1) {
            const result = restThenPass(next, track);
            next = result.char;
            seen.push(result);
        }
        return setTo(next, world, party);
    };
    const before = char;
    const after = rewriteCharacter(char.id, go(results), joined ? go([]) : null);
    turned = steps === 1 ? { id: char.id, party, to: Number(world.turns) || 0, before, after } : null;
    if (steps === 0) {
        if (missed > CATCH_UP) toast(`Družina je o kus dál: ${QUARTERS[after.timeOfDay].when}, ${dayWords(after.day, world.calendar)}. Jídlo, spánek a zranění si doplň podle toho, co se dělo.`, 'info');
        return null;
    }
    const news = results.map((result, index) => announce(result, {
        silent: silent || index < results.length - 1,
        who: results.length > 1 ? `Uběhlo ${counted(results.length, ['čtvrtden', 'čtvrtdny', 'čtvrtdnů'])}. ` : who,
        before: result.rest ? restNews(result.rest) : []
    }));
    const last = results[results.length - 1];
    const mended = news[news.length - 1];
    if (mine && !silent && !last.sickness?.sick) {
        toast(`${QUARTERS[last.timeOfDay].name}${last.newDay ? `, ${dayWords(after.day, world.calendar)}` : ''} pro celou družinu.${mended.length ? ` ${list(mended)}.` : ''}`, 'success');
    }
    return { ...last, char: after, notes: news.flat(), sick: Boolean(last.sickness?.sick) };
};

/* --- Odpočinok --------------------------------------------------------------- */

const restNow = (char, sleep) => {
    const result = restQuarter(char, { sleep });
    return {
        ...result,
        sleep,
        char: {
            ...result.char,
            mounts: restMounts(result.char.mounts),
            ...(sleep ? { quarter: { ...createQuarter(), ...result.char.quarter, sleptToday: true } } : {})
        }
    };
};
const restNews = (rest) => {
    const { gained, cured, blocked } = describeRest(rest);
    return [...gained, ...cured, ...blocked];
};

/* Odpočinok alebo spánok trvá celý čtvrtden, takže hneď posunie čas. V družine
   sa čas hýbe všetkým naraz: postava odpočíva a účinok príde s ďalším čtvrtdňom. */
export const restForQuarter = ({ sleep = false, advance = true } = {}) => {
    if (sharesParty()) {
        updateChar(char => ({ ...char, quarter: { ...createQuarter(), ...char.quarter, activity: sleep ? 'sleep' : 'rest', restful: true } }), { label: sleep ? 'Spánek' : 'Odpočinek' });
        toast(`${sleep ? 'Spíš' : 'Odpočíváš'}. Body se vrátí, až se posune čas.`, 'success', mayMoveTime() ? { label: 'Další čtvrtden', onAction: () => nextQuarter() } : null);
        return null;
    }
    const result = restNow(getChar(), sleep);
    updateChar(result.char, { label: sleep ? 'Spánek' : 'Odpočinek' });
    const { gained, cured, blocked } = describeRest(result);
    const summary = [...gained, ...cured, ...blocked];
    logEvent('rest', `${sleep ? 'Spánek' : 'Odpočinek'}${summary.length ? ` – ${list(summary)}` : ' – vše plné'}`);
    const moved = advance ? nextQuarter({ silent: true }) : null;
    toast([
        gained.length ? list(gained) : 'Vlastnosti byly plné',
        ...cured, ...blocked, ...(moved?.notes || [])
    ].join('. ') + '.', blocked.length || moved?.notes.length ? 'info' : 'success', moved?.sick ? { label: 'Hod na nemoc', onAction: () => openLayer('hazard', { kind: 'disease' }) } : null);
    return { ...result, moved };
};

export const setQuarterFlag = (flag, value) => updateChar(char => ({
    ...char, quarter: { ...createQuarter(), ...char.quarter, [flag]: value }
}), { merge: `quarter:${flag}` });

export const setClock = ({ day, timeOfDay }) => {
    if (sharesParty()) { setPartyClock({ day, quarter: timeOfDay }); return; }
    const char = getChar();
    const today = Number(char.day) || 1;
    const moved = day === undefined ? today : Math.max(1, Math.floor(Number(day) || 1));
    const { char: next, notes } = passTime(char, {
        ...char,
        day: moved,
        timeOfDay: timeOfDay === undefined ? char.timeOfDay : timeOfDay,
        mounts: moved > today ? wakeMounts(char.mounts) : char.mounts
    });
    updateChar(next, { merge: 'clock' });
    if (notes.length === 0) return;
    logEvent('hold', list(notes));
    toast(`${list(notes)}.`);
};

export const standUpAlone = () => {
    const names = brokenAttributes(getChar()).map(id => ATTRIBUTE_BY_ID[id].name);
    const result = recoverAlone(getChar());
    updateChar(result.char, { label: 'Vlastními silami' });
    logEvent('heal', `Vlastními silami na nohy – ${names.join(', ')} 1`);
};
