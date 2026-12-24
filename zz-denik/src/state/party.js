/* Družina: spojenie so serverom, moje postavy v nej, spoločné listy a pohľad na
   ostatných. Všetko sa mení hneď v zariadení a server sa to dozvie, keď je
   signál. Pravidlá hry tu nie sú: čas rieši actions/time.js, zvyšok
   actions/party.js. */
import { mergeDoc, mergeOwner } from '../party/documents.js';
import { free, holdFor, holdFrom, isBound, isCopy, isShared, ownHold, unbound } from '../party/hold.js';
import { createLink } from '../party/link.js';
import { merge, same } from '../party/merge.js';
import { PROTOCOL, charDoc, readCharDoc } from '../party/protocol.js';
import { createSync } from '../party/sync.js';
import { normalizeCharacter } from './characterModel.js';
import { flushSave, getChar, getSaved, insertCharacter, onSaved, rewriteCharacter } from './characters.js';
import { createStore, useStore } from './store.js';

const KEY = 'fl_party';
const SEND_AFTER = 120;
const KEEP_AFTER = 1000;
const ANSWER_WITHIN = 12000;
const TRY_AGAIN = 60000;

/* link: 'connecting' | 'online' | 'offline'. end: prečo sa družina pre toto
   zariadenie skončila ('left', 'stranger', 'ended', 'unknown', 'version'). */
const NOBODY = {
    on: false, link: 'offline', waiting: false, end: null,
    server: null, id: null, me: null, join: null, dmCode: null,
    members: [], here: [], chars: [], shared: {}, views: {}, log: [], seenLog: 0
};
const store = createStore(NOBODY);
/* Čo obrazovka nepotrebuje: { token, seenMail, drops, stored }. */
let started = false; // vieme už, či nejakú družinu máme?
let session = null;
let sync = null;
let link = null;

export const getParty = () => store.get();
export const useParty = (selector) => useStore(store, selector);
const put = (patch) => store.set(state => (Object.keys(patch).every(key => Object.is(state[key], patch[key])) ? state : { ...state, ...patch }));

/* Kto reaguje na to, čo prišlo: { world(by), mail(postava, dary), refused(list, dôvod), ended(prečo) }. */
let hooks = {};
export const setPartyHooks = (next) => { hooks = next; };

/* --- Kto sme ---------------------------------------------------------------- */

const active = ({ on, end } = store.get()) => on && !end;
export const isActive = (state) => active(state);
/* Hrá táto postava s družinou? Bez postavy (Vypravěč) platí družina sama. */
export const sharesParty = (id = getChar().id) => active() && (id ? store.get().chars.includes(id) : true);
/* Počíta táto postava dni podľa kalendára („12. Jarazrodu“), alebo len od jednotky? */
export const onCalendar = (id = getChar().id) => sharesParty(id) && Boolean(store.get().shared.world?.calendar);
export const myself = ({ members, me } = store.get()) => members.find(({ id }) => id === me) || null;
export const isKeeper = (member) => Boolean(member?.founder || member?.dm);
/* Čas, počasie a terén: všetci, alebo len Vypravěč. Bez Vypravěče by sa hra zasekla. */
export const mayMoveTime = (state = store.get()) => (
    Boolean(myself(state)?.dm) || state.shared.card?.timeBy !== 'dm' || !state.members.some(({ dm }) => dm)
);

/* --- Otázky na server ------------------------------------------------------- */

const asked = new Map();
let counter = 0;
const nextNumber = () => { counter += 1; return counter; };
const settle = (n, answer) => {
    const done = asked.get(n);
    asked.delete(n);
    done?.(answer);
};
const settleAll = (why) => [...asked.keys()].forEach(n => settle(n, { t: 'no', why }));
/* Vráti odpoveď servera. 'offline' = správa neodišla, 'lost' = odišla, ale
   spojenie padlo skôr, než prišla odpoveď. */
export const askParty = (message) => new Promise(resolve => {
    const n = nextNumber();
    if (store.get().link !== 'online' || !link?.send({ ...message, n })) { resolve({ t: 'no', why: 'offline' }); return; }
    const timer = setTimeout(() => settle(n, { t: 'no', why: 'lost' }), ANSWER_WITHIN);
    asked.set(n, (answer) => { clearTimeout(timer); resolve(answer); });
});

/* --- Dokumenty -------------------------------------------------------------- */

const localId = (doc) => {
    const char = readCharDoc(doc);
    return char && char.member === store.get().me ? char.id : null;
};
const docOf = (id) => charDoc(store.get().me, id);
export const docOfChar = docOf;

/* Postava pre server: bez toho, čo platí len v tomto zariadení. Spoločná tvrz
   má svoj vlastný list. */
const wires = new WeakMap();
const wire = (char) => {
    if (!wires.has(char)) {
        const { id: _id, lastSaved: _saved, stronghold, ...rest } = char;
        wires.set(char, stronghold && !isShared(stronghold) ? { ...rest, stronghold } : rest);
    }
    return wires.get(char);
};
const unwire = (body, char) => ({ ...body, stronghold: body.stronghold || (isShared(char?.stronghold) ? char.stronghold : null) });

const read = (doc) => {
    const id = localId(doc);
    if (id === null) return store.get().shared[doc];
    const char = getSaved()[id];
    return char && wire(char);
};

const putShared = (doc, body) => store.set(state => ({ ...state, shared: { ...state.shared, [doc]: body } }));

const write = (doc, next, { base, theirs, strange }) => {
    const id = localId(doc);
    if (id === null) { putShared(doc, next); return; }
    if (!getSaved()[id]) {
        insertCharacter(id, unwire(next));
        session.seenMail = [...session.seenMail, ...mailOf(next).map(({ id: mail }) => mail)];
        return;
    }
    rewriteCharacter(id, char => unwire(next, char), strange ? null : char => unwire(mergeOwner(base, wire(char), theirs, { prefer: 'theirs' }), char));
};

const tidy = (doc, body) => {
    const id = localId(doc);
    return id === null ? body : wire(normalizeCharacter({ ...body, id }));
};

/* Postava tak, ako ostane mimo družiny: s kópiou spoločnej tvrze, akú mala, keď odišla. */
const loose = (doc, body, before) => {
    const hold = getSaved()[localId(doc)]?.stronghold;
    const copy = isShared(hold) ? ownHold(hold) : body.stronghold || before?.stronghold;
    return { ...unbound(body), ...(copy ? { stronghold: copy } : {}) };
};

/* Vracia sa: kópiu tvrze, na ktorej medzitým nič nezmenila, nahradí spoločná. */
const back = (doc, { stronghold }) => {
    const id = localId(doc);
    if (isCopy(getSaved()[id]?.stronghold, stronghold)) rewriteCharacter(id, char => ({ ...char, stronghold: null }), null);
};

const tracked = () => (sync ? Object.keys(sync.save().docs).map(localId).filter(Boolean) : []);

/* --- Spoločná tvrz ---------------------------------------------------------- */

const commonHold = () => (store.get().shared.hold?.name === undefined ? null : store.get().shared.hold);

/* Odraz spoločnej tvrze v mojich postavách. Kto má vlastnú, tomu ostane. */
const mirrorHold = () => tracked().forEach(id => {
    const char = getSaved()[id];
    const mine = char?.stronghold || null;
    const hold = commonHold();
    if (!char || (mine && !isShared(mine) && !isCopy(mine, hold))) return;
    const next = hold && holdFor(hold, char);
    if (same(mine, next)) return;
    rewriteCharacter(id, current => ({ ...current, stronghold: next }), (past, { stronghold: later }) => {
        const old = past.stronghold;
        if (isShared(old)) return { ...past, stronghold: next && merge(mine, old, next, 'theirs') };
        // Týmto krokom ju založil alebo dal k dispozícii. Odkedy ju zmenil niekto iný, späť si ju nevezme.
        if (isShared(later) && (!old || isCopy(old, later))) return null;
        return old ? past : { ...past, stronghold: next };
    });
});

/* Čo hráč v otvorenej postave spravil s tvrzou, patrí všetkým. Posiela sa zmena, nie
   celý odraz: ten môže byť starý (záloha, práve prijatá správa) a prepísal by ju. */
const shareHold = ({ before, after }) => {
    if (!sync.tracks(docOf(after.id))) return;
    const common = commonHold();
    const mine = after.stronghold || null;
    const was = isShared(before?.stronghold) ? holdFrom(before.stronghold, common) : null;
    if (isShared(mine)) {
        const now = holdFrom(mine, common);
        // Bez spoločnej tvrze ju práve založil alebo dal k dispozícii.
        const next = common ? (was ? mergeDoc('hold', was, now, common) : common) : was ? null : now;
        if (next && !same(next, common)) changeShared('hold', () => next);
    } else if (was && common && (!mine || isCopy(mine, common))) changeShared('hold', () => ({})); // vzal to späť
};

/* Družina sa tvrze vzdala; zmizne zo všetkých postáv. Vráti krok, ktorým sa dá
   obnoviť, kým si nezaložia inú. */
export const endHold = () => {
    const old = commonHold();
    const set = (next) => { changeShared('hold', () => next); mirrorHold(); };
    set({});
    return () => { if (active() && !commonHold()) set(old); };
};

/* Poriadok po každom uložení: kto s družinou nejde (kópia, záloha, postava odobratá
   na inom zariadení), má vlastné hodiny aj tvrz, a kto ide, má odraz tej spoločnej. */
let tidying = false;
const tidyChars = () => {
    if (!started || tidying) return;
    tidying = true;
    try {
        // Po aktualizácii appky ('version') sa s družinou pokračuje.
        const along = new Set(session && (active() || store.get().end === 'version') ? tracked() : []);
        Object.values(getSaved()).filter(char => !along.has(char.id) && isBound(char)).forEach(({ id }) => rewriteCharacter(id, free, null));
        if (active()) mirrorHold();
    } finally {
        tidying = false;
    }
};

/* --- Odosielanie ------------------------------------------------------------ */

let sendTimer = null;
let keepTimer = null;
let againTimer = null;
let urgent = false; // stav treba uložiť hneď, nie až o chvíľu
const ripples = new Set();

/* Server zápis nestihol, najskôr pre denný limit alebo preťaženie: skúsi sa to znova samo. */
const tryLater = () => {
    clearTimeout(againTimer);
    againTimer = setTimeout(() => link?.again(), TRY_AGAIN);
};

const refresh = () => {
    const chars = tracked();
    const before = store.get().chars;
    put({ waiting: sync.waiting(), views: sync.views(), chars: same(chars, before) ? before : chars });
    ripples.forEach(resolve => resolve());
    ripples.clear();
    if (urgent) keepParty();
    else if (!keepTimer) keepTimer = setTimeout(keepParty, KEEP_AFTER);
};

export const keepParty = () => {
    clearTimeout(keepTimer);
    keepTimer = null;
    urgent = false;
    // Keď sa nezmestili postavy, nesmie sa uložiť ani to, čo o nich vie server.
    if (!session || session.stored === false) return;
    const { server, id, me, join, dmCode, members, shared, log, seenLog, end } = store.get();
    try {
        localStorage.setItem(KEY, JSON.stringify({
            v: 1, server, id, me, join, dmCode, members, shared, log, seenLog, end,
            token: session.token, seenMail: session.seenMail.slice(-60), drops: session.drops, sync: sync.save()
        }));
    } catch (error) {
        console.warn('Stav družiny sa nezmestil, po štarte sa načíta zo servera', error);
    }
};

/* Oznámi odchod postavy. Keď jej na serveri medzitým niekto niečo dal, najprv si to
   prevezme (`stale`), potom skúsi znova. Zmazaná postava už nič nepreberá. */
const sendDrop = async (doc) => {
    const id = localId(doc);
    const answer = await askParty({ t: 'drop', doc, ...(getSaved()[id] ? { rev: sync.parted(doc)?.rev || 0 } : {}) });
    // Medzitým sa mohla vrátiť, alebo sme odišli celí.
    if (!session?.drops.includes(doc)) return;
    if (answer.t === 'stale') {
        flushSave(); // rozpísaná zmena sa musí uložiť skôr, než sa do postavy zlúči cudzia
        sync.catchUp(doc, answer.rev, answer.body);
        tellMail(id, answer.body);
        sendDrop(doc);
    } else if (answer.why === 'failed') tryLater();
    else if (answer.t === 'ok' || answer.why === 'yours') session.drops = session.drops.filter(item => item !== doc);
};
const sendDrops = () => session.drops.forEach(sendDrop);

/* Postava odchádza z družiny; v zariadení ostane, ak ju hráč nezmazal. */
const untrack = (id) => {
    const doc = docOf(id);
    sync.untrack(doc);
    session.drops = [...session.drops.filter(item => item !== doc), doc];
    sendDrop(doc);
};

const send = () => {
    clearTimeout(sendTimer);
    sendTimer = null;
    if (!active()) return;
    const saved = getSaved();
    tracked().filter(id => !saved[id]).forEach(untrack);
    sync.flush();
    refresh();
};

onSaved((stored, edit) => {
    if (session) session.stored = stored;
    if (edit && active()) shareHold(edit);
    tidyChars();
    if (active() && !sendTimer) sendTimer = setTimeout(send, SEND_AFTER);
});

/* Zmena spoločného listu: hneď u mňa, vzápätí u ostatných. */
export const changeShared = (doc, change) => {
    const before = store.get().shared[doc];
    const next = change(before || {});
    if (!active() || !next || next === before) return before;
    putShared(doc, next);
    sync.track(doc);
    urgent = true;
    refresh();
    return next;
};

/* Počká, kým server má všetko, čo som práve zmenil. Bez toho by sa nedala dať
   ďalej vec, ktorú som pred sekundou zdvihol. */
export const partySettled = async (limit = 6000) => {
    flushSave();
    send();
    const until = Date.now() + limit;
    while (sync?.waiting()) {
        if (store.get().link !== 'online' || Date.now() > until) return false;
        await new Promise(resolve => { ripples.add(resolve); setTimeout(resolve, 250); });
    }
    return store.get().link === 'online';
};

/* Zavretie alebo uspanie appky: pošli a ulož hneď. */
export const flushParty = () => {
    if (!session) return;
    flushSave();
    send();
    keepParty();
};

/* --- Prijímanie ------------------------------------------------------------- */

const mailOf = (char) => (Array.isArray(char?.mail) ? char.mail : []);
const tellMail = (id, char) => {
    const fresh = mailOf(char).filter(({ id: mail }) => !session.seenMail.includes(mail));
    if (fresh.length === 0) return;
    session.seenMail = [...session.seenMail, ...fresh.map(({ id: mail }) => mail)].slice(-60);
    hooks.mail?.(id, fresh);
};
const readMail = () => tracked().forEach(id => tellMail(id, getSaved()[id]));

/* Rovnaké id tu patrí inej postave než na serveri (záloha obnovená na dvoch
   miestach): platí tá z družiny, miestna ostane ako kópia. */
const keepCopy = (doc, theirs) => {
    const id = localId(doc);
    const char = getSaved()[id];
    const bare = (body) => {
        const { stronghold, ...rest } = unbound(body);
        return stronghold && !isCopy(stronghold, commonHold()) ? { ...rest, stronghold } : rest;
    };
    if (!same(bare(wire(char)), bare(theirs))) insertCharacter(`${Date.now()}-${id}`.slice(0, 60), { ...free(char), name: `${char.name} (kopie)` });
};

const people = ({ members, here, party }) => put({
    ...(members ? { members } : {}), ...(here ? { here } : {}), ...(party ? { join: party.join, dmCode: party.dm || null } : {})
});

const RECEIVE = {
    welcome: (message) => {
        const dropped = new Set(session.drops);
        const docs = message.docs.filter(({ doc }) => !dropped.has(doc));
        people(message);
        put({ link: 'online', me: message.me, log: message.logAll ? message.log : [...message.log, ...store.get().log] });
        sendDrops();
        sync.receive({ ...message, docs });
    },
    members: people,
    here: people,
    log: ({ log }) => put({ log: [...log, ...store.get().log] }),
    unlog: ({ id }) => put({ log: store.get().log.filter(entry => entry.id !== id) }),
    // Na môj vlastný odchod je rozlúčka odpoveďou, nie prekvapením.
    bye: ({ why }) => { if (session.leaving) settleAll('bye'); else finish(why); }
};

const receive = (message) => {
    if (!session) return;
    if (asked.has(message.n)) { settle(message.n, message); return; }
    // Postava odchádza; čo jej medzitým pribudlo, príde s odpoveďou.
    if (message.t === 'doc' && session.drops.includes(message.doc)) return;
    // Rozpísaná postava sa musí uložiť skôr, než sa do nej zlúči cudzia zmena.
    flushSave();
    const before = store.get().shared;
    if (RECEIVE[message.t]) RECEIVE[message.t](message);
    else sync.receive(message);
    if (!session) return;
    const { shared } = store.get();
    if (shared.hold !== before.hold || message.t === 'welcome') mirrorHold();
    refresh();
    readMail();
    if (shared.world !== before.world || message.t === 'welcome') hooks.world?.(message.t === 'doc' ? message.by : null);
};

/* --- Spojenie --------------------------------------------------------------- */

const liveUrl = ({ server, id }) => `${server.replace(/^http/, 'ws')}/api/party/${id}/live`;

/* Zápis, ktorý server neprijal. Vráti true, keď sa má moja zmena zahodiť. */
const refused = (doc, why) => {
    hooks.refused?.(doc, why);
    if (why === 'failed') tryLater();
    if (why === 'chars') { sync.untrack(doc); tidyChars(); return false; }
    return why === 'role' && localId(doc) === null;
};

const open = (saved, chars = []) => {
    session = { token: saved.token, seenMail: saved.seenMail || [], drops: saved.drops || [], stored: true };
    store.set({
        ...NOBODY, on: true, server: saved.server, id: saved.id, me: saved.me, join: saved.join || null, dmCode: saved.dmCode || null,
        members: saved.members || [], shared: saved.shared || {}, log: saved.log || [], seenLog: saved.seenLog || 0,
        // Staršia appka: po aktualizácii to stojí za nový pokus.
        end: saved.end === 'version' ? null : saved.end || null
    });
    sync = createSync({
        send: (message) => {
            const n = nextNumber();
            link.send({ ...message, n });
            return n;
        },
        read, write, tidy, loose, back, refused,
        moved: () => { urgent = true; },
        lost: (doc) => {
            if (localId(doc) !== null) tidyChars();
            else store.set(state => { const { [doc]: _gone, ...shared } = state.shared; return { ...state, shared }; });
        },
        apart: keepCopy,
        resync: () => link.again()
    });
    sync.restore(saved.sync);
    chars.forEach(id => sync.track(docOf(id)));
    link = createLink({
        url: liveUrl(saved),
        hello: () => ({ t: 'hello', v: PROTOCOL, token: session.token, known: sync.known(), flying: sync.flying(), log: { last: store.get().log[0]?.id || 0, count: store.get().log.length } }),
        onMessage: receive,
        onState: (state) => {
            if (state !== 'connecting') {
                sync.offline();
                settleAll('lost');
            }
            // Kým server nepovie `welcome`, nie sme dnu.
            put({ link: state === 'offline' ? 'offline' : 'connecting' });
        }
    });
    refresh();
    if (!store.get().end) link.start();
};

/* Koniec, ktorý oznámil server. Čo vieme, ostane na čítanie, kým to hráč nepotvrdí. */
const finish = (why) => {
    link?.stop();
    put({ end: why, link: 'offline', here: [] });
    tidyChars();
    keepParty();
    hooks.ended?.(why);
};

export const forgetParty = () => {
    if (!session) return;
    link?.stop();
    [sendTimer, keepTimer, againTimer].forEach(clearTimeout);
    sendTimer = null;
    keepTimer = null;
    session = null;
    sync = null;
    link = null;
    try { localStorage.removeItem(KEY); } catch { /* nič na zmazanie */ }
    store.set(NOBODY);
    tidyChars();
};

/* Odchod z družiny ('leave') alebo jej koniec pre všetkých ('end'). Vráti dôvod,
   prečo to nejde, alebo null. */
export const sayGoodbye = async (t) => {
    session.leaving = true;
    const { why } = await askParty({ t });
    if (!session) return null;
    session.leaving = false;
    if (why !== 'bye') return why;
    forgetParty();
    return null;
};

/* Vstup: odpoveď servera na založenie alebo pozvánku a moje postavy, ktoré idú so mnou. */
export const openParty = ({ server, party, member, token }, chars = []) => {
    forgetParty();
    flushSave();
    open({ server, id: party, me: member, token }, chars);
    keepParty();
};

export const addToParty = (id) => {
    if (!active() || sync.tracks(docOf(id))) return;
    flushSave();
    // Odchod, ktorý sa ešte nestihol, sa ruší.
    session.drops = session.drops.filter(doc => doc !== docOf(id));
    sync.track(docOf(id));
    mirrorHold();
    refresh();
    hooks.world?.(null);
};
export const takeFromParty = (id) => {
    if (!sync?.tracks(docOf(id))) return;
    flushSave();
    untrack(id);
    tidyChars();
    refresh();
};

export const markLogRead = () => { put({ seenLog: store.get().log[0]?.id || 0 }); if (session) refresh(); };
export const nudgeParty = () => { if (active()) link?.nudge(); };
export const doubtParty = () => { if (active()) link?.check(); };

/* Štart appky: pokračuj, kde sme skončili. */
export const startParty = () => {
    try {
        const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
        if (saved?.token && saved.id && saved.server) open(saved);
    } catch (error) {
        console.error('Družina sa nenačítala', error);
    }
    started = true;
    tidyChars();
    hooks.world?.(null);
};

/* V inom okne sme z družiny odišli alebo vstúpili do inej. */
export const followParty = (key, value) => {
    if (key !== KEY) return;
    if (!value) {
        if (!session) return;
        link?.stop();
        session = null;
        store.set(NOBODY);
        return;
    }
    const saved = JSON.parse(value);
    if (saved.token === session?.token) return;
    // Najprv nech postavy na server dostane okno, ktoré do družiny vstúpilo; dve by ich pridávali naraz.
    if (Object.entries(saved.sync?.docs || {}).some(([doc, { rev }]) => rev === 0 && readCharDoc(doc))) return;
    link?.stop();
    open(saved);
};
