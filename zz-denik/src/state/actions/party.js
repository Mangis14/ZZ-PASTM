/* Družina: založenie, pozvánky, ľudia, úkoly, truhla, dary a spoločná kronika.
   Spojenie a dokumenty sú v state/party.js, tu je to, čo robí hráč. */
import { appLink, inviteLink, readServer, sayCode } from '../../party/code.js';
import { holdFor } from '../../party/hold.js';
import { withNotes } from '../../party/tale.js';
import { seasonOn } from '../../rules/calendar.js';
import { strongholdOf } from '../../rules/stronghold.js';
import { newItemId } from '../../utils/gear.js';
import { itemQty } from '../../utils/items.js';
import { formatCoins } from '../../utils/money.js';
import { buzz } from '../../native/haptics.js';
import { isNativePlatform, onAppBackground } from '../../native/platform.js';
import { playCoins, playStamp } from '../../ui/sound.js';
import { clockNow, closeCharacter, getChar, getSaved, onOpened, openCharacter, updateChar } from '../characters.js';
import { logEvent, setChronicleClock } from '../chronicle.js';
import {
    addToParty, askParty, changeShared, docOfChar, doubtParty, flushParty, followParty, getParty, isActive, mayMoveTime, myself, nudgeParty, onCalendar, openParty, partySettled,
    sayGoodbye, setPartyHooks, sharesParty, startParty, takeFromParty
} from '../party.js';
import { navigate, openLayer, toast } from '../ui.js';
import { readWeather, shareWeather } from '../weather.js';
import { followWorld } from './time.js';

/* --- Server ----------------------------------------------------------------- */

const WHY = {
    unknown: 'Tenhle kód nikam nevede. Zkontroluj ho, nebo si řekni o nový.',
    late: 'Platnost kódu vypršela. Řekni si o nový.',
    slow: 'Moc pokusů za sebou. Zkus to za deset minut.',
    crowded: 'Družina už je plná.',
    full: 'Na tomhle serveru už se další družina nevejde.',
    failed: 'Server teď nestíhá. Zkus to za chvíli.',
    offline: 'Server se neozval. Zkontroluj připojení k internetu.',
    lost: 'Spojení vypadlo uprostřed. Podívej se, jestli se to povedlo.',
    role: 'Tohle může jen zakladatel nebo Vypravěč.',
    yours: 'Tohle patří někomu jinému.',
    missing: 'Ta věc už tam není.',
    poor: 'Tolik peněz tam není.',
    where: 'Tahle postava už v družině není.',
    chars: 'V družině můžeš mít nejvýš šest postav.',
    big: 'Deník je moc velký, server ho nepřijal. Zkrať poznámky.'
};
export const whyNot = (why) => WHY[why] || 'Nepovedlo se to. Zkus to znovu.';

const call = async (server, path, body) => {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 15000);
    try {
        const response = await fetch(`${server}${path}`, { signal: stop.signal, ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}) });
        return await response.json();
    } catch {
        return { error: 'offline' };
    } finally {
        clearTimeout(timer);
    }
};

/* Adresa servera: tá, z ktorej je web, alebo tá, s ktorou bola appka zostavená. */
const BUILT_IN = readServer(import.meta.env?.VITE_PARTY_SERVER);
export const findServer = async () => {
    const places = [getParty().server, isNativePlatform ? null : location.origin, BUILT_IN].filter(Boolean);
    for (const server of new Set(places)) {
        // eslint-disable-next-line no-await-in-loop
        if ((await call(server, '/api/health')).ok) return server;
    }
    return null;
};

/* --- Založenie a vstup ------------------------------------------------------ */

const worldFrom = (char) => {
    const { season, year, weatherRoll, weatherDuration } = readWeather();
    return { day: Number(char.day) || 1, quarter: Number(char.timeOfDay) || 0, season, year, weatherRoll, weatherDuration, terrain: char.journey?.terrain || 'plains' };
};

/* `chars` = moje postavy, ktoré idú so mnou. Vráti chybu slovami, alebo null. */
export const foundParty = async ({ server, name, player, dm = false, chars = [], keep = null }) => {
    const first = getSaved()[chars[0]] || getChar();
    const answer = await call(server, '/api/party', { name, player, dm, world: keep?.world || worldFrom(first) });
    if (answer.error) return whyNot(answer.error);
    openParty({ server, ...answer }, chars);
    playStamp();
    buzz('success');
    return null;
};
/* Rozohraná družina: spoločný deň, ročné obdobie a príbeh má hotové už pri založení. */
export const foundStarted = async ({ started, day, ...input }) => {
    const { name, place, quarter, terrain, tale } = started;
    const world = { calendar: true, day, quarter, terrain, ...seasonOn(day), weatherRoll: null, weatherDuration: 0 };
    const problem = await foundParty({ ...input, name, keep: { world } });
    if (problem) return problem;
    // S menom: keď spojenie padne hneď po založení, nech je aj bez neho jasné, na koho sa čaká.
    editCard({ name, place });
    changeShared('tale', () => ({ list: tale }));
    return null;
};
export const peekInvite = async ({ server, party, secret }) => {
    const answer = await call(server, `/api/party/${party}/peek`, { secret });
    return answer.error ? { problem: whyNot(answer.error) } : answer;
};
export const enterParty = async ({ server, party, secret, name, chars = [] }) => {
    const answer = await call(server, `/api/party/${party}/enter`, { secret, name });
    if (answer.error) return whyNot(answer.error);
    // Zo starej družiny až teraz: s neplatnou pozvánkou by hráč ostal bez oboch.
    if (isActive()) await sayGoodbye('leave');
    openParty({ server, ...answer }, chars);
    playStamp();
    buzz('success');
    return null;
};

/* Po vstupe otvorí kartu družiny. Kto neprišiel s postavou, tomu ostane denník
   zavretý, aby si niekto nemyslel, že jeho otvorená postava hrá s nami. */
export const settleIn = (chars, { known = false } = {}) => {
    if (chars.length > 0 && !chars.includes(getChar().id)) openCharacter(chars[0]);
    else if (chars.length === 0 && !known && getChar().id) closeCharacter();
    navigate('party');
};
/* Nová postava hráča, ktorý v družine ešte žiadnu nemá, ide rovno s ním. */
export const welcomeNew = (id) => {
    if (isActive() && getParty().chars.length === 0 && !myself()?.dm) bringChar(id);
};

const NO_SIGNAL = 'Bez spojení to nejde. Zkus to, až bude signál.';
const refuse = (why) => toast(why === 'offline' ? NO_SIGNAL : whyNot(why), 'error');
/* Pošle otázku a chybu povie hráčovi. Vráti odpoveď, alebo null. */
const ask = async (message) => {
    const answer = await askParty(message);
    if (answer.t === 'ok') return answer;
    refuse(answer.why);
    return null;
};

const goodbye = async (kind) => {
    const why = await sayGoodbye(kind);
    if (why) refuse(why);
    return !why;
};
export const leaveParty = () => goodbye('leave');
export const endParty = () => goodbye('end');

/* Server družinu nepozná (iný účet, zmazaná databáza): to, čo mám, stačí na novú. */
export const foundAgain = async (chars) => {
    const { server, shared: known, members, me, log } = getParty();
    const shared = known.world?.calendar ? { ...known, tale: { list: withNotes(known.tale?.list, log) } } : known;
    const mine = members.find(({ id }) => id === me);
    const problem = await foundParty({ server, name: shared.card?.name, player: mine?.name, dm: mine?.dm, chars, keep: shared });
    if (problem) return problem;
    ['card', 'goals', 'stash', 'hold', 'tale', ...(mine?.dm ? ['dm'] : [])].forEach(doc => { if (shared[doc]) changeShared(doc, () => shared[doc]); });
    return null;
};

/* --- Pozvánky --------------------------------------------------------------- */

export const APP_SCHEME = 'com.zz.denik2';
/* Odkazy na jednu pozvánku: na web, do nainštalovanej appky a na nadiktovanie. */
export const inviteFor = (secret, { server, id } = getParty()) => {
    const code = { party: id, secret };
    return { code: sayCode(code), web: inviteLink(server, code), app: appLink(APP_SCHEME, server, code) };
};
/* Nový kód: 'join' a 'dm' zneplatnia ten starý, 'pair' je moje ďalšie zariadenie,
   'back' návrat hráča, ktorý o svoje prišiel. */
export const makeInvite = async (kind, member) => {
    const answer = await ask({ t: 'invite', kind, ...(member ? { member } : {}) });
    return answer && { ...inviteFor(answer.secret), ends: answer.ends || null };
};

/* --- Ľudia ------------------------------------------------------------------ */

export const renameMember = (name, member) => ask({ t: 'rename', name, ...(member ? { member } : {}) });
export const setNarrator = (member, dm) => ask({ t: 'role', member, dm });
export const kickMember = (member) => ask({ t: 'kick', member });

export const bringChar = (id) => {
    addToParty(id);
    toast(`${getSaved()[id]?.name || 'Postava'} jde s družinou.`);
};
/* Hotová postava má čo skrývať: čo o nej ostatní uvidia, si hráč prejde hneď. */
export const bringReady = (id) => {
    openCharacter(id);
    bringChar(id);
    openLayer('privacy');
};
export const takeCharAway = (id) => {
    takeFromParty(id);
    toast(`${getSaved()[id]?.name || 'Postava'} už s družinou nejde.`, 'info');
};

/* --- Spoločné listy --------------------------------------------------------- */

export const editCard = (patch) => changeShared('card', card => ({ ...card, ...patch }));
export const editNarratorNotes = (text) => changeShared('dm', notes => ({ ...notes, text }));

const goals = (change) => changeShared('goals', ({ list = [], ...rest }) => ({ ...rest, list: change(list) }));
/* Úkol: `of` = koľkokrát treba niečo splniť (0 = len raz), `count` = koľko už je. */
export const saveGoal = ({ id = newItemId(), ...goal }) => {
    const known = (getParty().shared.goals?.list || []).some(item => item.id === id);
    goals(list => (known ? list.map(item => (item.id === id ? { ...item, ...goal } : item)) : [{ id, count: 0, of: 0, done: false, ...goal }, ...list]));
    return id;
};
export const countGoal = (goal, by) => {
    const count = Math.max(0, Math.min(goal.of || 99, (Number(goal.count) || 0) + by));
    saveGoal({ id: goal.id, count });
};
export const finishGoal = (goal, done = true) => {
    saveGoal({ id: goal.id, done });
    if (!done) return;
    playStamp();
    buzz('success');
    askParty({ t: 'say', kind: 'goal', text: goal.title });
};
export const removeGoal = (id) => goals(list => list.filter(item => item.id !== id));

/* Príbeh, s ktorým družina prišla. Opraviť ho môže každý, komu patrí. */
const tale = (change) => changeShared('tale', ({ list = [], ...rest }) => ({ ...rest, list: change(list) }));
export const editTale = (id, text) => tale(list => list.map(entry => (entry.id === id ? { ...entry, text } : entry)));
export const dropTale = (id) => tale(list => list.filter(entry => entry.id !== id));

export const sayToParty = (text) => ask({ t: 'say', kind: 'note', text });
export const unsay = (id) => ask({ t: 'unsay', id });

/* --- Truhla a dary ---------------------------------------------------------- */

const placeName = (to) => (to === 'stash' ? 'do truhly' : 'předáno');
/* Presun robí server v jednom kroku, aby sa vec nestratila ani nezdvojila. */
const move = async (message) => {
    if (!(await partySettled())) { refuse('offline'); return null; }
    return ask({ t: 'move', ...message });
};
export const giveItem = async ({ from, to, item, qty = itemQty(item) }) => {
    if (!(await move({ from, to, item: item.id, qty }))) return false;
    buzz('success');
    const amount = qty > 1 ? `${qty}× ` : '';
    toast(from === 'stash' ? `${amount}${item.name}: z truhly.` : `${amount}${item.name}: ${placeName(to)}.`);
    if (from === docOfChar(getChar().id)) logEvent('gear', `${amount}${item.name} – ${to === 'stash' ? 'do společné truhly' : `dostává ${nameOf(to)}`}`);
    return true;
};
/* `to` = 'all' rozdelí mince rovným dielom všetkým, zvyšok ide do truhly. */
export const giveCoins = async ({ from, to, copper }) => {
    const done = await move({ from, to, copper });
    if (!done) return false;
    playCoins();
    if (to === 'all') {
        toast(`Každý dostává ${formatCoins(done.share)}.`);
        if (getChar().id && sharesParty()) logEvent('money', `+${formatCoins(done.share)} – podíl z ${formatCoins(copper)}`);
        return true;
    }
    toast(`${formatCoins(copper)}: ${from === 'stash' ? 'z truhly' : placeName(to)}.`);
    if (from === docOfChar(getChar().id)) logEvent('money', `${formatCoins(copper)} – ${to === 'stash' ? 'do společné truhly' : `dostává ${nameOf(to)}`}`);
    return true;
};
/* Korisť od Vypravěče alebo nález: nová vec rovno do truhly či do batohu. */
export const addLoot = async ({ to = 'stash', thing, qty = 1 }) => {
    if (!(await move({ from: null, to, thing, qty }))) return false;
    buzz('success');
    toast(`${qty > 1 ? `${qty}× ` : ''}${thing.name}: ${placeName(to)}.`);
    return true;
};
export const editStash = (change) => changeShared('stash', stash => ({ ...stash, inventory: change(stash.inventory || []) }));

/* Meno postavy podľa jej listu, mojej aj cudzej. */
export const nameOf = (doc) => {
    const { views, me } = getParty();
    if (views[doc]) return views[doc].body.name || 'Bezejmenný';
    return getSaved()[doc.replace(`char:${me}:`, '')]?.name || 'Bezejmenný';
};

/* --- Spoločná tvrz ---------------------------------------------------------- */

export const shareStronghold = () => {
    updateChar(char => ({ ...char, stronghold: { ...strongholdOf(char), shared: true } }), { label: 'Společná tvrz' });
    toast('Tvrz teď vede celá družina.');
};
export const joinStronghold = () => {
    const { hold } = getParty().shared;
    updateChar(char => ({ ...char, stronghold: holdFor(hold, { ...char, stronghold: null }) }), { label: 'Společná tvrz' });
    toast(`${hold.name}: teď tu bydlíš s ostatními.`);
};

/* --- Napojenie na zvyšok appky ---------------------------------------------- */

const REFUSED = {
    world: 'Čas a počasí v téhle družině posouvá Vypravěč.',
    card: 'Tohle může měnit jen zakladatel nebo Vypravěč.'
};
let warned = 0;

/* Počasie, ročné obdobie a terén pre všetkých. */
export const changeWorld = (patch) => {
    if (!isActive()) return false;
    if (!mayMoveTime()) { toast(REFUSED.world, 'info'); return false; }
    changeShared('world', world => ({ ...world, ...patch }));
    return true;
};

export const initParty = () => {
    setPartyHooks({
        world: (by) => {
            const name = getParty().members.find(({ id }) => id === by)?.name;
            followWorld({ who: name ? `Čas posouvá ${name}. ` : '' });
        },
        mail: (id, gifts) => gifts.forEach(({ from, name, qty, copper, share }) => {
            const what = copper ? formatCoins(copper) : `${qty > 1 ? `${qty}× ` : ''}${name}`;
            if (id === getChar().id) logEvent(copper ? 'money' : 'gear', share ? `+${what} – podíl z kořisti` : `${what} – dává ${from}`);
            if (copper) playCoins();
            buzz('success');
            toast(share ? `${from} dělí kořist, máš z ní ${what}.` : `${from} ti dává: ${what}.`);
        }),
        refused: (doc, why) => {
            if (why !== 'role' && why !== 'big' && why !== 'chars') return;
            if (Date.now() - warned < 5000) return;
            warned = Date.now();
            toast(why === 'role' ? REFUSED[doc] || whyNot(why) : whyNot(why), 'error');
        },
        ended: (why) => {
            if (why === 'version') toast('Server už mluví novější řečí. Aktualizuj appku.', 'error');
        }
    });
    shareWeather((patch) => {
        if (!sharesParty()) return undefined;
        return changeWorld(patch);
    });
    // Kronika postavy si pamätá, že sa vtedy počítalo podľa kalendára.
    setChronicleClock(() => ({ ...clockNow(), ...(onCalendar() && { calendar: true }) }));
    onOpened(() => followWorld());
    window.addEventListener('storage', ({ key, newValue }) => followParty(key, newValue));
    window.addEventListener('online', nudgeParty);
    window.addEventListener('offline', doubtParty);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') nudgeParty(); });
    onAppBackground(flushParty);
    startParty();
};

