/* Družina na serveri: kto je kto, kto čo vidí a kto čo smie zmeniť.

   Všetko sú dokumenty s číslom znenia (`rev`): postavy (`char:<hráč>:<id>`),
   spoločné listy (karta, svet, úkoly, truhla, tvrz) a poznámky Vypravěče.
   Kto zapisuje, povie, z ktorého znenia vychádzal. Keď medzitým zapísal niekto
   iný, dostane nové znenie, zlúči si ho a pošle zápis znova (src/party/merge.js).

   Trieda nevie nič o Cloudflare: databázu, zásuvky aj hodiny dostane zvonka,
   preto sa dá celá vyskúšať v teste. */
import { randomCode } from '../src/party/code.js';
import { diff, patch, same } from '../src/party/merge.js';
import { viewFor } from '../src/party/privacy.js';
import { LIMITS, PROTOCOL, hasSave, noteSave, readCharDoc } from '../src/party/protocol.js';
import { clearSlot, createItem, isEmptyItem, newItemId, putInInventory } from '../src/utils/gear.js';
import { itemQty } from '../src/utils/items.js';
import { settlePurse } from '../src/utils/money.js';

/* Tabuľky vzniknú pri založení. Keď sa neskôr zmenia, treba ich doplniť aj družinám,
   ktoré už hrajú (v `open`), lebo ich databáza po nasadení novej verzie ostáva. */
const SCHEMA = [
    'CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)',
    'CREATE TABLE IF NOT EXISTS members (id TEXT PRIMARY KEY, name TEXT NOT NULL, dm INTEGER NOT NULL, founder INTEGER NOT NULL, joined INTEGER NOT NULL, seen INTEGER NOT NULL)',
    'CREATE TABLE IF NOT EXISTS keys (hash TEXT PRIMARY KEY, kind TEXT NOT NULL, member TEXT NOT NULL, ends INTEGER)',
    // `saves` = kam sa so zápismi dostalo ktoré spustenie appky (kvôli potvrdeniam, ktoré nedorazili).
    "CREATE TABLE IF NOT EXISTS docs (id TEXT PRIMARY KEY, owner TEXT, rev INTEGER NOT NULL, saves TEXT NOT NULL DEFAULT '[]', body TEXT NOT NULL)",
    // Postavy, ktoré z družiny odišli, ale ich hráč nie. Nevidí ich nikto; čakajú, či sa vrátia.
    'CREATE TABLE IF NOT EXISTS away (id TEXT PRIMARY KEY, owner TEXT NOT NULL, saves TEXT NOT NULL, body TEXT NOT NULL)',
    'CREATE TABLE IF NOT EXISTS log (id INTEGER PRIMARY KEY, body TEXT NOT NULL)'
];

/* Spoločné listy a kto do nich smie písať. */
const SHARED = {
    card: () => true,
    world: (member, party) => party.mayMoveTime(member),
    goals: () => true,
    stash: () => true,
    hold: () => true,
    tale: () => true, // príbeh, s ktorým družina prišla
    dm: (member) => member.dm
};
const SAID = new Set(['note', 'goal', 'hold', 'wound', 'time']);

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const line = (value, length) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, length);
const hashOf = async (text) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(text))))]
    .map(byte => byte.toString(16).padStart(2, '0')).join('');

/* Krátky odtlačok pohľadu na cudziu postavu. Podľa neho sa pri pripojení
   neposiela, čo už appka má. Číslo znenia by prezradilo, že sa zmenilo niečo skryté. */
export const markOf = (text) => {
    let a = 0xdeadbeef;
    let b = 0x41c6ce57;
    for (let index = 0; index < text.length; index += 1) {
        const code = text.charCodeAt(index);
        a = Math.imul(a ^ code, 2654435761);
        b = Math.imul(b ^ code, 1597334677);
    }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
};

/* Vyberie vec z batohu, zo slotu alebo zo zvieraťa. `body` je postava alebo truhla. */
export const takeItem = (body, id, wanted) => {
    const fromList = (list) => {
        const at = Array.isArray(list) ? list.findIndex(item => item?.id === id && !isEmptyItem(item)) : -1;
        if (at < 0) return null;
        const have = itemQty(list[at]);
        const qty = Math.min(have, Math.max(1, Math.floor(Number(wanted) || have)));
        const rest = have === qty ? list.filter((_, index) => index !== at) : list.map((item, index) => (index === at ? { ...item, qty: have - qty } : item));
        return { rest, item: { ...list[at], qty } };
    };
    const pack = fromList(body.inventory);
    if (pack) return { body: { ...body, inventory: pack.rest }, item: pack.item };
    const slot = [
        ...(Array.isArray(body.weapons) ? body.weapons : []).map((item, index) => ({ item, target: { slot: 'weapons', index } })),
        ...['armor', 'helmet', 'shield'].map(kind => ({ item: body[kind], target: { slot: kind } }))
    ].find(({ item }) => item?.id === id && !isEmptyItem(item));
    if (slot) return { body: clearSlot(body, slot.target), item: slot.item };
    const mounts = Array.isArray(body.mounts) ? body.mounts : [];
    for (let index = 0; index < mounts.length; index += 1) {
        const load = fromList(mounts[index]?.inventory);
        if (load) return { body: { ...body, mounts: mounts.map((mount, at) => (at === index ? { ...mount, inventory: load.rest } : mount)) }, item: load.item };
    }
    return null;
};

export class Party {
    /* db: { all(sql, ...args), run(sql, ...args), tx(fn), wipe() }
       sockets(): otvorené zásuvky { key, open, get(), set(value), send(message), close(code, reason) } */
    constructor({ db, sockets, now = Date.now }) {
        Object.assign(this, { db, sockets, now, held: null, misses: [] });
    }

    /* Stav družiny z databázy; po uspaní servera sa načíta znova. */
    open() {
        if (this.held) return this.held;
        if (this.db.all("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'members'").length === 0) return null;
        const meta = Object.fromEntries(this.db.all('SELECT key, value FROM meta').map(({ key, value }) => [key, value]));
        if (!meta.id) return null;
        this.held = {
            meta,
            members: new Map(this.db.all('SELECT * FROM members ORDER BY joined').map(row => [row.id, { ...row, dm: Boolean(row.dm), founder: Boolean(row.founder) }])),
            docs: new Map(this.db.all('SELECT * FROM docs').map(({ id, owner, rev, saves, body }) => [id, { owner, rev, saves: JSON.parse(saves), body: JSON.parse(body) }]))
        };
        return this.held;
    }

    /* --- Vstup do družiny (HTTP) ------------------------------------------ */

    /* Založenie: kto zakladá, je zakladateľ a môže byť aj Vypravěč. */
    async found({ id, name, player, dm = false, world = {} }) {
        if (this.open()) return { error: 'exists' };
        const token = randomCode(32);
        const hash = await hashOf(token);
        if (this.open()) return { error: 'exists' };
        const at = this.now();
        const member = { id: randomCode(6), name: line(player, LIMITS.name) || 'Hráč', dm: Boolean(dm), founder: true, joined: at, seen: at };
        const meta = { id, founded: String(at), join: randomCode(), dm: randomCode() };
        const docs = {
            card: { name: line(name, LIMITS.name) || 'Naše družina', place: '', timeBy: 'all' },
            world: { ...(isObject(world) ? world : {}), turns: 0 },
            goals: { list: [] },
            stash: { inventory: [], money: { gold: 0, silver: 0, copper: 0 } }
        };
        this.db.tx(() => {
            SCHEMA.forEach(sql => this.db.run(sql));
            Object.entries(meta).forEach(([key, value]) => this.db.run('INSERT INTO meta (key, value) VALUES (?, ?)', key, value));
            this.#keepMember(member);
            this.#keepKey(hash, 'device', member.id);
            Object.entries(docs).forEach(([doc, body]) => this.db.run('INSERT INTO docs (id, owner, rev, body) VALUES (?, NULL, ?, ?)', doc, at, JSON.stringify(body)));
        });
        return { party: id, member: member.id, token };
    }

    #keepMember({ id, name, dm, founder, joined, seen }) {
        this.db.run(
            'INSERT INTO members (id, name, dm, founder, joined, seen) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET name = excluded.name, dm = excluded.dm, founder = excluded.founder, seen = excluded.seen',
            id, name, dm ? 1 : 0, founder ? 1 : 0, joined, seen
        );
    }

    #keepKey(hash, kind, member, ends = null) {
        this.db.run('INSERT INTO keys (hash, kind, member, ends) VALUES (?, ?, ?, ?)', hash, kind, member, ends);
    }

    /* Čo je to za kód: pozvánka pre hráča, pre Vypravěče, alebo ďalšie zariadenie. */
    #readSecret(secret, hash) {
        const state = this.open();
        if (!state) return { error: 'unknown' };
        const recent = this.now() - 10 * 60_000;
        this.misses = this.misses.filter(at => at > recent);
        if (this.misses.length >= LIMITS.guesses) return { error: 'slow' };
        if (secret === state.meta.join) return { kind: 'join' };
        if (secret === state.meta.dm) return { kind: 'dm' };
        const [key] = this.db.all("SELECT member, ends FROM keys WHERE hash = ? AND kind = 'pair'", hash);
        if (key && key.ends > this.now() && state.members.has(key.member)) return { kind: 'pair', member: key.member, hash };
        this.misses.push(this.now());
        return { error: key ? 'late' : 'unknown' };
    }

    async peek({ secret }) {
        const code = this.#readSecret(secret, await hashOf(secret));
        if (code.error) return code;
        const { members, docs } = this.open();
        return {
            kind: code.kind,
            name: docs.get('card')?.body.name || '',
            members: [...members.values()].map(({ name, dm }) => ({ name, dm })),
            ...(code.member ? { as: members.get(code.member).name } : {})
        };
    }

    async enter({ secret, name }) {
        const token = randomCode(32);
        const hash = await hashOf(token);
        const secretHash = await hashOf(secret);
        // Odtiaľto už bez čakania: kód na jedno použitie použije len prvý.
        const code = this.#readSecret(secret, secretHash);
        if (code.error) return code;
        const { meta, members } = this.open();
        if (code.kind === 'pair') {
            this.db.tx(() => {
                this.db.run('DELETE FROM keys WHERE hash = ?', code.hash);
                this.#keepKey(hash, 'device', code.member);
            });
            return { party: meta.id, member: code.member, token };
        }
        if (members.size >= LIMITS.members) return { error: 'crowded' };
        const at = this.now();
        const member = { id: randomCode(6), name: line(name, LIMITS.name) || 'Hráč', dm: code.kind === 'dm', founder: false, joined: at, seen: at };
        this.db.tx(() => {
            this.#keepMember(member);
            this.#keepKey(hash, 'device', member.id);
            if (code.kind === 'dm') this.#setMeta('dm', randomCode());
        });
        members.set(member.id, member);
        this.#log(member, { kind: 'join' });
        this.#tellMembers();
        return { party: meta.id, member: member.id, token };
    }

    #setMeta(key, value) {
        this.db.run('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', key, value);
        this.held.meta[key] = value;
    }

    /* --- Spojenie (WebSocket) --------------------------------------------- */

    async message(socket, text) {
        let input = null;
        try {
            if (text.length <= 2 * LIMITS.doc) input = JSON.parse(text);
        } catch { /* nečitateľná správa */ }
        if (!isObject(input)) { socket.close(4400, 'bad'); return; }
        if (input.t === 'hello') { await this.#hello(socket, input); return; }
        const member = this.open()?.members.get(socket.get()?.member);
        if (!member) { this.#bye(socket, 'stranger'); return; }
        const answer = await this.#handle(member, input, socket);
        if (answer) socket.send({ ...answer, n: input.n });
    }

    static #ACTIONS = {
        save: (party, member, input, socket) => party.#save(member, input, socket),
        drop: (party, member, input, socket) => party.#drop(member, input, socket),
        move: (party, member, input) => party.#move(member, input),
        say: (party, member, input) => party.#say(member, input),
        unsay: (party, member, input) => party.#unsay(member, input),
        rename: (party, member, input) => party.#rename(member, input),
        role: (party, member, input) => party.#role(member, input),
        invite: (party, member, input) => party.#invite(member, input),
        kick: (party, member, input) => party.#kick(member, input),
        leave: (party, member) => party.#remove(member),
        end: (party, member) => party.#end(member)
    };

    async #handle(member, input, socket) {
        if (!Object.hasOwn(Party.#ACTIONS, input.t)) return { t: 'no', why: 'what' };
        try {
            return (await Party.#ACTIONS[input.t](this, member, input, socket)) || { t: 'ok' };
        } catch (error) {
            // Najčastejšie došiel denný limit zápisov; appka to skúsi neskôr.
            console.error('Zápis sa nepodaril', error);
            this.held = null;
            return { t: 'no', why: 'failed' };
        }
    }

    #bye(socket, why) {
        socket.send({ t: 'bye', why });
        socket.close(4401, why);
    }

    async #hello(socket, { v, token, known, flying, log }) {
        const hash = await hashOf(token);
        const state = this.open();
        if (!state) { this.#bye(socket, 'unknown'); return; }
        if (v !== PROTOCOL) { this.#bye(socket, 'version'); return; }
        const [key] = this.db.all("SELECT member FROM keys WHERE hash = ? AND kind = 'device'", hash);
        const member = key && state.members.get(key.member);
        if (!member) { this.#bye(socket, 'stranger'); return; }
        socket.set({ member: member.id });
        this.#seen(member);
        const have = isObject(known) ? known : {};
        // Kroniku pošleme od posledného známeho zápisu; keď z nej medzitým niekto škrtal, celú.
        const last = Number(log?.last) || 0;
        const [{ count }] = this.db.all('SELECT count(*) AS count FROM log WHERE id <= ?', last);
        const since = count === Number(log?.count) ? last : 0;
        const visible = [...state.docs].map(([id, doc]) => this.#seenBy(member, id, doc)).filter(Boolean);
        socket.send({
            t: 'welcome',
            v: PROTOCOL,
            me: member.id,
            party: this.#partyFor(member),
            members: this.#members(),
            here: this.#here(),
            docs: visible.filter(({ doc, rev, mark }) => have[doc] !== (rev ?? mark)),
            gone: Object.keys(have).filter(id => !visible.some(({ doc }) => doc === id)),
            // Zápisy, na ktoré appka pred výpadkom nedostala odpoveď, a predsa prešli.
            landed: Object.entries(isObject(flying) ? flying : {}).filter(([id, key]) => hasSave(state.docs.get(id)?.saves || [], key)).map(([id]) => id),
            log: this.db.all('SELECT id, body FROM log WHERE id > ? ORDER BY id DESC', since).map(({ id, body }) => ({ id, ...JSON.parse(body) })),
            logAll: since === 0,
            at: this.now()
        });
        this.#tellHere(socket);
    }

    closed(socket) {
        const state = this.open();
        const member = state?.members.get(socket.get()?.member);
        if (!member) return;
        socket.set(null);
        this.#seen(member);
        this.#tellHere(socket);
    }

    /* Kedy tu kto bol naposledy. Keď došiel denný limit zápisov, nesmie to nikomu
       zabrániť pripojiť sa a aspoň čítať. */
    #seen(member) {
        member.seen = this.now();
        this.#maybe(() => this.db.run('UPDATE members SET seen = ? WHERE id = ?', member.seen, member.id));
    }

    /* Vedľajší zápis: keď sa nepodarí, to hlavné platí aj bez neho. */
    #maybe(write) {
        try {
            write();
        } catch (error) {
            console.warn('Vedľajší zápis sa nepodaril', error);
        }
    }

    /* --- Kto čo vidí -------------------------------------------------------- */

    /* Dokument tak, ako ho smie vidieť `member`; null = nevidí ho vôbec. */
    #seenBy(member, id, { owner, rev, body }) {
        if (id.startsWith('char:')) {
            if (owner === member.id) return { doc: id, owner, rev, body };
            const view = viewFor(body, member.dm ? 'dm' : 'player');
            return { doc: id, owner, mark: markOf(JSON.stringify(view)), body: view };
        }
        if (id === 'dm' && !member.dm) return null;
        return { doc: id, rev, body };
    }

    #connected() {
        const { members } = this.open();
        return [...this.sockets()].filter(({ open }) => open)
            .map(socket => ({ socket, member: members.get(socket.get()?.member) }))
            .filter(({ member }) => member);
    }

    #here(except = null) {
        return [...new Set(this.#connected().filter(({ socket }) => socket.key !== except?.key).map(({ member }) => member.id))];
    }

    #members() {
        return [...this.open().members.values()].map(({ id, name, dm, founder, joined, seen }) => ({ id, name, dm, founder, joined, seen }));
    }

    /* Pozvánku pre hráčov vidí každý, pre Vypravěče len ten, kto družinu spravuje. */
    #partyFor(member) {
        const { meta } = this.open();
        return { id: meta.id, join: meta.join, ...(isKeeper(member) ? { dm: meta.dm } : {}) };
    }

    #tell(message, except = null) {
        this.#connected().forEach(({ socket }) => { if (socket.key !== except?.key) socket.send(message); });
    }

    #tellHere(socket) {
        const here = this.#here(socket.get()?.member ? null : socket);
        this.#connected().forEach(({ socket: other }) => { if (other.key !== socket.key) other.send({ t: 'here', here, members: this.#members() }); });
    }

    #tellMembers() {
        this.#connected().forEach(({ socket, member }) => socket.send({ t: 'members', members: this.#members(), here: this.#here(), party: this.#partyFor(member) }));
    }

    /* Zmeny zapíše naraz (všetky, alebo žiadnu) a každému pošle len to, čo smie vidieť.
       `except` = zásuvka, z ktorej zmena prišla; dostane len potvrdenie. Čo sa nezmenilo,
       nedostane ani nové číslo: nikto by sa o ňom nedozvedel. */
    #commit(changes, by, except = null) {
        const { docs } = this.open();
        const done = changes.filter(({ id, body }) => !same(docs.get(id)?.body, body)).map(({ id, owner = null, saves: known = [], key = null, body }) => {
            const before = docs.get(id) || null;
            const saves = noteSave(before?.saves || known, key);
            // Čas ako číslo znenia: zmazaný a znova pridaný dokument nezačne od rovnakého čísla.
            return { id, before, after: { owner: before ? before.owner : owner, rev: Math.max(this.now(), (before?.rev || 0) + 1), saves, body }, text: JSON.stringify(body) };
        });
        this.db.tx(() => done.forEach(({ id, after, text }) => this.db.run(
            'INSERT INTO docs (id, owner, rev, saves, body) VALUES (?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET rev = excluded.rev, saves = excluded.saves, body = excluded.body',
            id, after.owner, after.rev, JSON.stringify(after.saves), text
        )));
        done.forEach(({ id, after }) => docs.set(id, after));
        done.forEach(change => this.#tellChange(change, by, except));
        return done;
    }

    #tellChange({ id, before, after }, by, except) {
        const whole = diff(before?.body || {}, after.body);
        this.#connected().forEach(({ socket, member }) => {
            if (socket.key === except?.key) return;
            const now = this.#seenBy(member, id, after);
            if (!now) return;
            if (now.rev !== undefined) {
                if (whole || !before) socket.send({ t: 'doc', doc: id, owner: after.owner, by: by.id, from: before?.rev || 0, rev: after.rev, ...whole });
                return;
            }
            const last = before && this.#seenBy(member, id, before);
            const change = diff(last?.body || {}, now.body);
            // Zmenilo sa len niečo skryté: spoluhráč sa nedozvie ani to, že sa niečo stalo.
            if (change) socket.send({ t: 'view', doc: id, owner: after.owner, from: last?.mark || '', mark: now.mark, ...change });
        });
    }

    /* --- Dokumenty ---------------------------------------------------------- */

    /* Kedy čas a počasie riadi len Vypravěč. Bez Vypravěče by sa družina zasekla. */
    mayMoveTime(member) {
        const { docs, members } = this.open();
        return member.dm || docs.get('card')?.body.timeBy !== 'dm' || ![...members.values()].some(({ dm }) => dm);
    }

    #forbidden(member, id, change) {
        const { docs } = this.open();
        const char = readCharDoc(id);
        if (char) {
            if (char.member !== member.id) return 'yours';
            return !docs.has(id) && [...docs.values()].filter(({ owner }) => owner === member.id).length >= LIMITS.chars ? 'chars' : null;
        }
        if (!Object.hasOwn(SHARED, id)) return 'what';
        if (!SHARED[id](member, this)) return 'role';
        const touchesRules = id === 'card' && (Object.hasOwn(change.set || {}, 'timeBy') || change.drop?.includes?.('timeBy'));
        return touchesRules && !isKeeper(member) ? 'role' : null;
    }

    #save(member, { doc, base, key, set, drop }, socket) {
        const id = String(doc);
        if (!isObject(set) || (drop !== undefined && !Array.isArray(drop))) return { t: 'no', why: 'what' };
        const why = this.#forbidden(member, id, { set, drop });
        if (why) return { t: 'no', why };
        const held = this.open().docs.get(id) || this.#comeBack(member, id, Number(base) || 0, socket);
        if ((held?.rev || 0) !== (Number(base) || 0)) return { t: 'stale', doc: id, rev: held?.rev || 0, body: held?.body || null };
        const body = patch(held?.body || {}, { set, drop });
        if (held && same(body, held.body)) return { t: 'ok', doc: id, rev: held.rev };
        if (JSON.stringify(body).length > LIMITS.doc) return { t: 'no', why: 'big' };
        if (id.startsWith('char:')) {
            // Čo by sa nedalo ukázať ostatným, neprijmeme.
            try { ['player', 'dm'].forEach(viewer => viewFor(body, viewer)); } catch { return { t: 'no', why: 'what' }; }
        }
        const [{ after }] = this.#commit([{ id, owner: id.startsWith('char:') ? member.id : null, key: line(key, 24), body }], member, socket);
        return { t: 'ok', doc: id, rev: after.rev };
    }

    /* Postava sa vracia: pokračuje sa tam, kde odišla. Inak by zariadenie, ktoré sa
       o poslednom dare ešte nedozvedelo, vrátilo postavu bez neho. */
    #comeBack(member, id, base, socket) {
        const [last] = base === 0 && id.startsWith('char:') ? this.db.all('SELECT saves, body FROM away WHERE id = ?', id) : [];
        if (!last) return null;
        const [{ after }] = this.#commit([{ id, owner: member.id, saves: JSON.parse(last.saves), body: JSON.parse(last.body) }], member, socket);
        this.db.run('DELETE FROM away WHERE id = ?', id);
        return after;
    }

    /* Postava odchádza z družiny (v zariadení hráča ostane). `rev` = posledné znenie,
       ktoré má; keď jej medzitým niekto niečo dal, najprv si to vezme so sebou. Bez
       `rev` ju hráč zmazal a už sa nevráti. */
    #drop(member, { doc, rev }, socket) {
        const id = String(doc);
        const held = this.open().docs.get(id);
        if (!held) return { t: 'ok' };
        if (held.owner !== member.id) return { t: 'no', why: 'yours' };
        if (rev !== undefined && rev !== held.rev) return { t: 'stale', doc: id, rev: held.rev, body: held.body };
        this.db.tx(() => {
            this.db.run('DELETE FROM away WHERE id = ?', id);
            if (rev !== undefined) this.db.run('INSERT INTO away (id, owner, saves, body) VALUES (?, ?, ?, ?)', id, member.id, JSON.stringify(held.saves), JSON.stringify(held.body));
            this.db.run('DELETE FROM docs WHERE id = ?', id);
        });
        this.#forget([id], socket);
        return { t: 'ok' };
    }

    /* Z databázy už zmizli. Kto o to požiadal, tomu stačí odpoveď: postavu mohol
       medzitým pridať naspäť. */
    #forget(ids, except = null) {
        ids.forEach(id => {
            this.open().docs.delete(id);
            this.#tell({ t: 'gone', doc: id }, except);
        });
    }

    /* Presun veci alebo mincí medzi postavami a truhlou. Obe strany sa zapíšu
       naraz, takže sa nič nestratí ani nezdvojí, ani keď má druhý vypnutý telefón. */
    #move(member, { from = null, to, item, qty, copper, thing }) {
        const { docs } = this.open();
        if (to === 'all') return this.#share(member, { from, copper });
        const target = docs.get(String(to));
        const source = from === null ? null : docs.get(String(from));
        const place = (id) => id === 'stash' || readCharDoc(id) !== null;
        if (!target || from === to || !place(String(to)) || (from !== null && (!source || !place(String(from))))) return { t: 'no', why: 'where' };
        const own = from !== null && from !== 'stash';
        if (own && source.owner !== member.id) return { t: 'no', why: 'yours' };
        // Do cudzieho batohu dáva hráč len zo svojho; z truhly alebo novú vec tam vloží Vypravěč.
        if (!own && to !== 'stash' && target.owner !== member.id && !member.dm) return { t: 'no', why: 'role' };

        const amount = Math.floor(Number(copper) || 0);
        let given = null;
        let left = null;
        if (amount > 0) {
            if (amount > 10_000_000) return { t: 'no', why: 'what' };
            const paid = source ? settlePurse(source.body.money, -amount) : { ok: true };
            if (!paid.ok) return { t: 'no', why: 'poor' };
            left = source && { ...source.body, money: paid.money };
            given = { ...target.body, money: settlePurse(target.body.money, amount).money };
        } else {
            const taken = source ? takeItem(source.body, item, qty) : { item: isObject(thing) ? createItem({ ...thing, qty: qty ?? thing.qty }) : null };
            if (!taken?.item || isEmptyItem(taken.item)) return { t: 'no', why: 'missing' };
            left = source && taken.body;
            // Do spoločnej truhly sa nedá odložiť niečo skryté.
            const { seen, ...piece } = taken.item;
            const moved = { ...piece, ...(seen && to !== 'stash' ? { seen } : {}), id: newItemId() };
            given = putInInventory(target.body, moved).char;
            item = moved;
        }
        const news = { from: this.#placeName(from, member), name: amount > 0 ? null : line(item.name, 80), qty: amount > 0 ? null : item.qty, copper: amount > 0 ? amount : null };
        if (to !== 'stash' && target.owner !== member.id) given = this.#withMail(given, news);
        if (JSON.stringify(given).length > LIMITS.doc) return { t: 'no', why: 'big' };
        this.#commit([...(source ? [{ id: from, body: left }] : []), { id: to, body: given }], member);
        // Do spoločnej kroniky patrí, čo sa deje s truhlou. Čo si podali dvaja, vedia len oni.
        if (from === 'stash' || to === 'stash') this.#log(member, { kind: 'move', ...news, from: from === 'stash' ? null : news.from, to: to === 'stash' ? null : line(target.body.name, 80) });
        return { t: 'ok' };
    }

    /* Mince rovným dielom všetkým postavám, z truhly alebo práve nájdené. Čo sa
       rozdeliť nedá, ostane v truhle. */
    #share(member, { from, copper }) {
        const { docs } = this.open();
        const chars = [...docs].filter(([id]) => readCharDoc(id) !== null);
        if ((from !== null && from !== 'stash') || chars.length === 0) return { t: 'no', why: 'where' };
        const amount = Math.floor(Number(copper) || 0);
        const share = Math.floor(amount / chars.length);
        if (amount > 10_000_000) return { t: 'no', why: 'what' };
        const { body } = docs.get('stash');
        const paid = settlePurse(body.money, (from ? 0 : amount) - share * chars.length);
        if (share < 1 || !paid.ok) return { t: 'no', why: 'poor' };
        const news = { from: member.name, copper: share, share: true };
        this.#commit([
            { id: 'stash', body: { ...body, money: paid.money } },
            ...chars.map(([id, { owner, body: char }]) => {
                const given = { ...char, money: settlePurse(char.money, share).money };
                return { id, body: owner === member.id ? given : this.#withMail(given, news) };
            })
        ], member);
        this.#log(member, { kind: 'share', copper: share });
        return { t: 'ok', share };
    }

    /* Dar od niekoho iného oznámi appka hráčovi, keď sa k nemu dostane. */
    #withMail(body, news) {
        const mail = Array.isArray(body.mail) ? body.mail : [];
        return { ...body, mail: [...mail, { id: randomCode(6), at: this.now(), ...news }].slice(-10) };
    }

    #placeName(from, member) {
        const char = from && from !== 'stash' ? this.open().docs.get(from) : null;
        return line(char?.body.name, 80) || member.name;
    }

    /* --- Spoločná kronika --------------------------------------------------- */

    #write(member, entry) {
        const { docs } = this.open();
        const world = docs.get('world')?.body || {};
        const body = { at: this.now(), by: member.id, who: member.name, day: Number(world.day) || 1, quarter: Number(world.quarter) || 0, ...entry };
        const [{ last, rows }] = this.db.all('SELECT coalesce(max(id), 0) AS last, count(*) AS rows FROM log');
        // Čas ako číslo: číslo vyškrtnutého zápisu nedostane iný, ktorý by potom niekomu chýbal.
        const id = Math.max(body.at, last + 1);
        this.db.tx(() => {
            this.db.run('INSERT INTO log (id, body) VALUES (?, ?)', id, JSON.stringify(body));
            // Najprv idú riadky, ktoré písala appka sama; čo napísali ľudia, až keď iné nezostane.
            if (rows >= LIMITS.log + 20) this.db.run("DELETE FROM log WHERE id IN (SELECT id FROM log ORDER BY json_extract(body, '$.kind') IN ('note', 'goal'), id LIMIT ?)", rows + 1 - LIMITS.log);
        });
        this.#tell({ t: 'log', log: [{ id, ...body }] });
    }

    /* Zápis o niečom, čo sa už stalo. */
    #log(member, entry) {
        this.#maybe(() => this.#write(member, entry));
    }

    #say(member, { kind = 'note', text }) {
        const said = String(text ?? '').trim().slice(0, LIMITS.text);
        if (!said || !SAID.has(kind)) return { t: 'no', why: 'what' };
        this.#write(member, { kind, text: said });
        return { t: 'ok' };
    }

    #unsay(member, { id }) {
        const [row] = this.db.all('SELECT body FROM log WHERE id = ?', Number(id) || 0);
        if (!row) return { t: 'ok' };
        if (JSON.parse(row.body).by !== member.id && !isKeeper(member)) return { t: 'no', why: 'yours' };
        this.db.run('DELETE FROM log WHERE id = ?', Number(id));
        this.#tell({ t: 'unlog', id: Number(id) });
        return { t: 'ok' };
    }

    /* --- Ľudia -------------------------------------------------------------- */

    #rename(member, { member: id = member.id, name }) {
        const target = this.open().members.get(id);
        const next = line(name, LIMITS.name);
        if (!target || !next) return { t: 'no', why: 'what' };
        if (target !== member && !isKeeper(member)) return { t: 'no', why: 'role' };
        this.#keepMember({ ...target, name: next });
        target.name = next;
        this.#tellMembers();
        return { t: 'ok' };
    }

    /* Nový Vypravěč uvidí viac, bývalý menej: jeho zariadenia sa pripoja nanovo. */
    #role(member, { member: id, dm }) {
        const target = this.open().members.get(id);
        if (!target) return { t: 'no', why: 'what' };
        if (!isKeeper(member)) return { t: 'no', why: 'role' };
        if (target.dm === Boolean(dm)) return { t: 'ok' };
        const next = { ...target, dm: Boolean(dm) };
        this.db.tx(() => {
            this.#keepMember(next);
            if (!isKeeper(next)) this.#shutOut();
        });
        target.dm = next.dm;
        this.#log(target, { kind: 'role', dm: target.dm });
        this.#tellMembers();
        this.#connected().filter(({ member: other }) => other === target).forEach(({ socket }) => socket.close(4205, 'again'));
        return { t: 'ok' };
    }

    /* Kto družinu prestal spravovať, nesmie sa k tomu vrátiť starou pozvánkou ani
       cudzím kódom na návrat, ktorý si predtým vyrobil. */
    #shutOut() {
        this.#setMeta('dm', randomCode());
        this.db.run("DELETE FROM keys WHERE kind = 'pair'");
    }

    /* pair = moje ďalšie zariadenie, back = návrat hráča, ktorý o zariadenie prišiel,
       join / dm = nová pozvánka, stará prestane platiť. */
    async #invite(member, { kind, member: id }) {
        if (kind === 'join' || kind === 'dm') {
            if (!isKeeper(member)) return { t: 'no', why: 'role' };
            this.#setMeta(kind, randomCode());
            this.#tellMembers();
            return { t: 'ok', secret: this.open().meta[kind] };
        }
        const target = kind === 'back' ? this.open().members.get(id) : kind === 'pair' ? member : null;
        if (!target) return { t: 'no', why: 'what' };
        if (kind === 'back' && !isKeeper(member)) return { t: 'no', why: 'role' };
        const secret = randomCode();
        const hash = await hashOf(secret);
        const ends = this.now() + (kind === 'back' ? LIMITS.back : LIMITS.pair);
        this.db.tx(() => {
            this.db.run("DELETE FROM keys WHERE kind = 'pair' AND (member = ? OR ends < ?)", target.id, this.now());
            this.#keepKey(hash, 'pair', target.id, ends);
        });
        // Kto má tento kód, dostane sa aj k veciam „jen já“. Preto o ňom vedia všetci.
        if (kind === 'back') this.#write(member, { kind: 'back', name: target.name });
        return { t: 'ok', secret, ends };
    }

    #kick(member, { member: id }) {
        const target = this.open().members.get(id);
        if (!target) return { t: 'ok' };
        if (!isKeeper(member) || target.founder || target === member) return { t: 'no', why: 'role' };
        return this.#remove(target, { out: true });
    }

    /* Kto odchádza, berie si aj postavy; správu po zakladateľovi preberie Vypravěč
       alebo ten, kto je v družine najdlhšie. `out` = vyradili ho, takže sa nemá vrátiť
       ani pozvánkou pre hráčov, ktorú pozná. */
    #remove(member, { out = false } = {}) {
        const { members, docs } = this.open();
        if (members.size === 1) return this.#end(member);
        const chars = [...docs].filter(([, { owner }]) => owner === member.id).map(([id]) => id);
        const rest = [...members.values()].filter(other => other !== member);
        const heir = member.founder ? rest.find(({ dm }) => dm) || rest[0] : null;
        this.db.tx(() => {
            this.db.run('DELETE FROM keys WHERE member = ?', member.id);
            this.db.run('DELETE FROM members WHERE id = ?', member.id);
            this.db.run('DELETE FROM docs WHERE owner = ?', member.id);
            this.db.run('DELETE FROM away WHERE owner = ?', member.id);
            if (heir) this.#keepMember({ ...heir, founder: true });
            if (isKeeper(member)) this.#shutOut();
            if (out) this.#setMeta('join', randomCode());
        });
        this.#connected().filter(({ member: other }) => other === member).forEach(({ socket }) => this.#bye(socket, 'left'));
        members.delete(member.id);
        if (heir) heir.founder = true;
        this.#forget(chars);
        this.#log(member, { kind: 'leave' });
        this.#tellMembers();
        return null;
    }

    #end(member) {
        if (!member.founder) return { t: 'no', why: 'role' };
        const sockets = this.#connected();
        this.db.wipe();
        this.held = null;
        sockets.forEach(({ socket }) => this.#bye(socket, 'ended'));
        return null;
    }
}

/* Družinu spravuje zakladateľ a Vypravěč. */
const isKeeper = (member) => member.founder || member.dm;
