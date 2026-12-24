/* Synchronizácia dokumentov družiny. Nevedie žiadnu frontu zmien: čo treba
   poslať, je vždy rozdiel medzi mojím znením a posledným známym zo servera.
   Preto je jedno, či bol hráč chvíľu bez signálu alebo zavrel appku.

   Čistá logika bez siete aj bez obrazovky; `state/party.js` jej dá postavy
   a spoločné listy, `link.js` správy. */
import { mergeDoc } from './documents.js';
import { diff, owns, patch, same } from './merge.js';
import { LIMITS, readCharDoc, saveKey } from './protocol.js';

const without = (map, id) => { const { [id]: _gone, ...rest } = map; return rest; };

/* send(správa) → číslo správy
   read(id) → moje terajšie znenie (undefined = nemám)
   write(id, znenie, { base, theirs, strange }) → prevezmi zlúčené znenie; `strange` = moje
     predošlé s ním nemá nič spoločné
   tidy(id, telo) → telo zo servera v tvare, v akom ho drží táto verzia appky
   lost(id) → dokument na serveri už nie je
   loose(id, znenie, predošlé) → postava v podobe, v akej ostane mimo družiny
   back(id, znenie) → postava, ktorá v tejto podobe odišla, sa práve vracia
   apart(id, znenie) → moja postava a tá na serveri nemajú nič spoločné, len id; platí tá
     zo servera, moju treba odložiť bokom
   refused(id, dôvod) → server zápis neprijal; vráti true, keď sa má moja zmena zahodiť
   moved() → odišiel zápis alebo prišlo nové znenie; stav treba uložiť spolu s postavami,
     inak by sa po páde appky tá istá zmena započítala dvakrát
   resync() → niečo nesedí, pripoj sa nanovo */
export const createSync = ({
    send, read, write, tidy = (_, body) => body, loose = (_, body) => body, back = () => {},
    lost = () => {}, apart = () => {}, refused = () => false, moved = () => {}, resync = () => {}
}) => {
    let docs = {}; // moje a spoločné: { rev, base }
    let parted = {}; // moje postavy, ktoré už s družinou nejdú: { rev, base }, na čom sme sa zhodli naposledy
    let views = {}; // cudzie postavy: { owner, mark, body }
    let online = false;
    const flying = new Map(); // dokument → { n, key, body }, čaká na potvrdenie
    const unsure = new Map(); // dokument → { key, body }, spojenie padlo skôr, než prišla odpoveď
    const stuck = new Map(); // dokument → znenie, ktoré server odmietol
    // Kľúč zápisu musí byť jedinečný aj po novom spustení appky.
    const run = Math.random().toString(36).slice(2, 10);
    let count = 0;

    /* Posledné znenie, na ktorom sme sa so serverom zhodli; undefined = ešte nikdy. */
    const isAgreed = (entry) => Boolean(entry) && (entry.rev > 0 || Object.keys(entry.base).length > 0);
    const agreed = (id) => (isAgreed(docs[id]) ? docs[id] : parted[id])?.base;

    /* Server má toto znenie, ďalšie zmeny sa počítajú od neho. Platí aj pre postavu,
       ktorá medzitým odišla (`inside` = false): keď sa vráti, zlúči sa podľa toho s tým,
       čo zažila inde. */
    const agree = (id, rev, body, inside = Boolean(docs[id])) => {
        if (inside) {
            docs = { ...docs, [id]: { rev, base: body } };
            parted = without(parted, id);
        } else if (readCharDoc(id)) {
            parted = { ...parted, [id]: { rev, base: loose(id, body, parted[id]?.base) } };
        }
    };

    /* Prevezme znenie zo servera do toho, čo mám ja. */
    const take = (id, rev, theirs, inside) => {
        const mine = read(id);
        const known = agreed(id);
        // Rovnaká záloha na dvoch miestach: nedá sa povedať, kto čo zmenil, ani čo sčítať.
        const strange = known === undefined && mine !== undefined && readCharDoc(id) !== null;
        const base = strange ? mine : known ?? docs[id]?.base ?? mine;
        agree(id, rev, theirs, inside);
        if (strange) apart(id, theirs);
        const next = mine === undefined ? theirs : mergeDoc(id, base, mine, theirs);
        if (!same(next, mine)) write(id, next, { base: base ?? {}, theirs, strange });
        moved();
    };
    const welcomeBack = (id) => { if (!docs[id] && parted[id]) back(id, parted[id].base); };
    const adopt = (id, rev, body) => {
        welcomeBack(id);
        take(id, rev, tidy(id, body), true);
    };

    /* Dokument prestáva patriť k družine. Zápis, ktorý je na ceste, ešte dobehne. */
    const leave = (id) => {
        const last = isAgreed(docs[id]) ? docs[id] : parted[id];
        stuck.delete(id);
        docs = without(docs, id);
        if (last) agree(id, last.rev, last.base);
    };
    const forget = (id) => {
        views = without(views, id);
        if (!docs[id]) return;
        leave(id);
        lost(id);
    };

    const flush = () => {
        if (!online) return;
        Object.keys(docs).forEach(id => {
            if (flying.has(id)) return;
            const mine = read(id);
            if (mine === undefined || stuck.get(id) === mine) return;
            const change = diff(docs[id].base, mine);
            if (!change) return;
            if (JSON.stringify(mine).length > LIMITS.doc) {
                stuck.set(id, mine);
                refused(id, 'big');
                return;
            }
            count += 1;
            const flight = { n: null, key: saveKey(run, count), body: mine };
            flying.set(id, flight);
            moved();
            flight.n = send({ t: 'save', doc: id, base: docs[id].rev, key: flight.key, ...change });
        });
    };

    const landed = (message) => {
        const [id, flight] = [...flying].find(([, { n }]) => n === message.n) || [];
        if (!id) return false;
        flying.delete(id);
        if (message.t === 'ok') agree(id, message.rev, flight.body);
        else if (!docs[id]) return true; // postava medzitým odišla, o zvyšok sa postará jej odchod
        else if (message.t === 'stale') {
            if (message.body) adopt(id, message.rev, message.body);
            else forget(id);
        } else if (refused(id, message.why)) {
            write(id, docs[id].base, { base: flight.body, theirs: docs[id].base });
        } else if (docs[id]) {
            stuck.set(id, flight.body);
        }
        flush();
        return true;
    };

    const HANDLE = {
        welcome: ({ docs: news, gone, landed: passed = [] }) => {
            online = true;
            stuck.clear();
            // Čo prešlo tesne pred výpadkom, to už server má: počítaj zmeny odtiaľ.
            passed.forEach(id => { if (unsure.has(id)) agree(id, (docs[id] || parted[id])?.rev || 0, unsure.get(id).body); });
            unsure.clear();
            flying.clear();
            gone.forEach(forget);
            news.forEach(({ doc, owner, rev, mark, body }) => {
                if (mark === undefined) adopt(doc, rev, body);
                else views = { ...views, [doc]: { owner, mark, body } };
            });
            flush();
        },
        doc: ({ doc, from, rev, set, drop }) => {
            if ((docs[doc]?.rev || 0) !== from) { resync(); return; }
            adopt(doc, rev, patch(docs[doc]?.base || {}, { set, drop }));
            flush();
        },
        view: ({ doc, owner, from, mark, set, drop }) => {
            if ((views[doc]?.mark || '') !== from) { resync(); return; }
            views = { ...views, [doc]: { owner, mark, body: patch(views[doc]?.body || {}, { set, drop }) } };
        },
        gone: ({ doc }) => forget(doc),
        ok: landed,
        stale: landed,
        no: landed
    };

    return {
        /* Vráti true, keď správa patrila synchronizácii. */
        receive: (message) => {
            if (!owns(HANDLE, message.t)) return false;
            return HANDLE[message.t](message) !== false;
        },
        flush,
        offline: () => {
            online = false;
            flying.forEach(({ key, body }, id) => unsure.set(id, { key, body }));
            flying.clear();
        },
        /* Zápisy bez odpovede; server po pripojení povie, ktoré prešli. */
        flying: () => Object.fromEntries([...unsure].map(([id, { key }]) => [id, key])),
        /* Dokument, ktorý na serveri ešte nie je: moja postava alebo nový spoločný list. */
        track: (id) => {
            welcomeBack(id);
            if (!docs[id]) docs = { ...docs, [id]: { rev: 0, base: {} } };
            flush();
        },
        untrack: leave,
        tracks: (id) => Boolean(docs[id]),
        /* Kde sme sa so serverom rozišli pri postave, ktorá odišla: { rev, base }. */
        parted: (id) => parted[id] || null,
        /* Odišla skôr, než sme sa dozvedeli, čo jej na serveri pribudlo. */
        catchUp: (id, rev, body) => take(id, rev, loose(id, tidy(id, body), parted[id]?.base), false),
        /* Znenia, ktoré už mám; server pošle len ostatné. */
        known: () => ({
            ...Object.fromEntries(Object.entries(docs).filter(([, { rev }]) => rev > 0).map(([id, { rev }]) => [id, rev])),
            ...Object.fromEntries(Object.entries(views).map(([id, { mark }]) => [id, mark]))
        }),
        views: () => views,
        /* Je niečo, čo server ešte nemá? */
        waiting: () => Object.keys(docs).some(id => {
            const mine = read(id);
            return mine !== undefined && diff(docs[id].base, mine) !== null;
        }),
        save: () => ({ docs, views, parted, unsure: [...unsure, ...[...flying].map(([id, { key, body }]) => [id, { key, body }])] }),
        restore: (saved) => {
            docs = saved?.docs || {};
            views = saved?.views || {};
            parted = saved?.parted || {};
            unsure.clear();
            (saved?.unsure || []).forEach(([id, flight]) => unsure.set(id, flight));
        }
    };
};
