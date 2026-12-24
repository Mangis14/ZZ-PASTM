/* Čas: odpočinok, spánok, krátky odpočinok a ďalší čtvrtden. */
import { ATTRIBUTE_BY_ID, CONDITION_BY_ID, brokenAttributes } from '../../rules/attributes.js';
import { healInjuriesOneDay } from '../../rules/criticals.js';
import { poisonRunsOut } from '../../rules/hazards.js';
import { restMounts, wakeMounts } from '../../rules/mounts.js';
import { passTime } from '../../rules/stronghold.js';
import { QUARTERS, advanceQuarter, createQuarter, recoverAlone, restQuarter, shortRest } from '../../rules/rest.js';
import { clearPreparedCombatEffects } from '../../utils/combat.js';
import { buzz } from '../../native/haptics.js';
import { playPage } from '../../ui/sound.js';
import { getChar, updateChar } from '../characters.js';
import { logEvent } from '../chronicle.js';
import { getSettings } from '../settings.js';
import { openLayer, toast } from '../ui.js';
import { tickWeather } from '../weather.js';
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

/* Ďalší čtvrtden: vynuluje použitia, na prelome dňa vyhodnotí hlad, smäd,
   spánok a posunie hojenie zranení. */
export const nextQuarter = ({ silent = false } = {}) => {
    const { trackDays } = getSettings();
    const poisoned = poisonRunsOut(getChar());
    const result = advanceQuarter(poisoned.char, { track: trackDays });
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
    const home = passTime(getChar(), next);
    updateChar(home.char, { label: QUARTERS[result.timeOfDay].name });
    tickWeather(result.timeOfDay);
    playPage();

    const notes = [...poisoned.notes, ...result.events.map(event => (
        event.type === 'effect' ? `${event.name} – konec` : event.type === 'condition'
            ? CONDITION_BY_ID[event.id].name
            : `${ATTRIBUTE_BY_ID[event.attribute].name} −1 (${CONDITION_BY_ID[event.condition].name.toLocaleLowerCase('cs')})`
    ))];
    if (sickness?.hit) notes.push('nemoc propukla: Síla −1, Obratnost −1');
    healed.forEach(injury => notes.push(`zahojeno: ${injury.injury || injury.description}`));
    lasting.forEach(injury => notes.push(`už navždy: ${injury.injury || injury.description}`));
    const news = [...notes, ...home.notes];
    logEvent('time', `${QUARTERS[result.timeOfDay].name}${result.newDay ? `, den ${next.day}` : ''}${news.length ? ` – ${list(news)}` : ''}`);
    if (notes.length > 0) buzz('warning');
    else if (news.length > 0) buzz('success');
    const damage = result.events.filter(event => event.type === 'damage');
    const fallen = damage.find(event => event.broken)?.attribute || sickness?.broken;
    if (sickness?.sick) {
        toast('Jsi nemocný. Dnes tě čeká hod na nemoc.', 'info', { label: 'Hodit', onAction: () => openLayer('hazard', { kind: 'disease' }) });
    } else if (!silent) toast(`${QUARTERS[result.timeOfDay].name}${result.newDay ? `, den ${next.day}` : ''}.${news.length ? ` ${list(news)}.` : ''}`, notes.length ? 'info' : 'success');

    owePain(poisoned.pain + damage.filter(event => event.attribute === 'strength').length + (sickness?.pain || 0));
    if (poisoned.fallen) openLayer('broken', { attribute: poisoned.fallen.attribute, damageType: poisoned.fallen.damageType, note: poisoned.fallen.end });
    else if (fallen) openLayer('broken', { attribute: fallen, damageType: 'none' });
    return { ...result, notes: news, healed, sick: Boolean(sickness?.sick) };
};

/* Odpočinok alebo spánok trvá celý čtvrtden, takže hneď posunie čas. */
export const restForQuarter = ({ sleep = false, advance = true } = {}) => {
    const result = restQuarter(getChar(), { sleep });
    const next = {
        ...result.char,
        mounts: restMounts(result.char.mounts),
        ...(sleep ? { quarter: { ...createQuarter(), ...result.char.quarter, sleptToday: true } } : {})
    };
    updateChar(next, { label: sleep ? 'Spánek' : 'Odpočinek' });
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
