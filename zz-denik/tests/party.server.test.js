import test from 'node:test';
import assert from 'node:assert/strict';
import { LIMITS } from '../src/party/protocol.js';
import { createItem } from '../src/utils/gear.js';
import { moneyToCopper } from '../src/utils/money.js';
import { connect, createGroup, createServer, PARTY } from './party.helpers.js';
import { makeChar } from './helpers.js';

const item = (name, extra = {}) => createItem({ id: `it-${name}`, name, ...extra });
const charId = (client, id = 'radka') => `char:${client.me}:${id}`;
const bring = async (client, id, extra = {}) => {
    const { id: _id, ...body } = makeChar({ name: id, ...extra });
    const answer = await client.ask({ t: 'save', doc: charId(client, id), base: 0, set: JSON.parse(JSON.stringify(body)) });
    assert.equal(answer.t, 'ok');
    return { doc: charId(client, id), rev: answer.rev };
};
const lastView = (client, doc) => client.got('view').filter(message => message.doc === doc).at(-1);

test('založenie: zakladateľ vidí obe pozvánky, hráč len tú pre hráčov', async () => {
    const { radka, borek, petr } = await createGroup();
    assert.equal(radka.welcome.party.id, PARTY);
    assert.equal(radka.welcome.members[0].founder, true);
    assert.match(radka.welcome.party.dm, /^[0-9A-Z]{8}$/);
    assert.equal(borek.welcome.party.dm, undefined);
    assert.ok(petr.welcome.party.dm);
    assert.notEqual(petr.welcome.party.dm, radka.welcome.party.dm, 'pozvánka pre Vypravěče platí len raz');
    assert.deepEqual(petr.welcome.members.map(({ name, dm }) => [name, dm]), [['Radka', false], ['Borek', false], ['Petr', true]]);
    assert.deepEqual(borek.welcome.docs.map(({ doc }) => doc).sort(), ['card', 'goals', 'stash', 'world']);
});

test('zlý kód, zlý kľúč ani neexistujúca družina nikoho nepustia', async () => {
    const { server, founded, radka } = await createGroup();
    assert.deepEqual(await server.party.enter({ secret: 'XXXXXXXX', name: 'Zloděj' }), { error: 'unknown' });
    assert.deepEqual(await server.party.enter({ secret: radka.welcome.party.dm, name: 'Zloděj' }), { error: 'unknown' }, 'použitá pozvánka Vypravěče');
    const stranger = await connect(server, { token: founded.token.toLowerCase() });
    assert.deepEqual([stranger.welcome, stranger.got('bye')[0].why, stranger.socket.open], [undefined, 'stranger', false]);
    const silent = server.socket();
    await server.party.message(silent, JSON.stringify({ t: 'save', doc: 'card', base: 0, set: {} }));
    assert.equal(silent.closed.reason, 'stranger', 'bez predstavenia sa zapisovať nedá');
    const empty = createServer();
    assert.deepEqual(await empty.party.peek({ secret: 'XXXXXXXX' }), { error: 'unknown' });
    assert.equal((await connect(empty, founded)).got('bye')[0].why, 'unknown');
    assert.equal(empty.db.writes, 0, 'cudzia adresa v úložisku nič nezaloží');
});

test('hádanie kódov server po chvíli odmietne', async () => {
    const { server, radka } = await createGroup();
    for (let index = 0; index < LIMITS.guesses; index += 1) await server.party.peek({ secret: `ZZZZ${1000 + index}` });
    assert.deepEqual(await server.party.peek({ secret: radka.welcome.party.join }), { error: 'slow' });
    server.clock += 11 * 60_000;
    assert.equal((await server.party.peek({ secret: radka.welcome.party.join })).kind, 'join');
});

test('kľúče zariadení sú v databáze len ako odtlačok', async () => {
    const { server, founded } = await createGroup();
    const rows = JSON.stringify(['meta', 'members', 'keys', 'docs', 'log'].map(table => server.db.all(`SELECT * FROM ${table}`)));
    assert.ok(!rows.includes(founded.token));
});

test('skrytú vec server cudzím nepošle a ani neprezradí, že sa zmenila', async () => {
    const { radka, borek, petr } = await createGroup();
    const { doc, rev } = await bring(radka, 'radka', {
        inventory: [item('Lano'), item('Mapa pokladu', { seen: 'me' }), item('Jed', { seen: 'dm' })],
        weapons: [item('Dýka v botě', { kind: 'weapon', seen: 'me' }), item('Meč', { kind: 'weapon' }), createItem({ kind: 'weapon' })],
        armor: item('Kroužková košile', { kind: 'armor', seen: 'dm', rating: '3' }),
        mounts: [{ type: 'Osel', name: 'Šedivák', inventory: [item('Zlatá soška', { seen: 'me' }), item('Seno')] }],
        darkSecret: 'Zabila jsem krále', notes: 'Borek krade', relationships: ['Borek je lhář', '', '', '']
    });
    const seenBy = (client) => lastView(client, doc).set;
    assert.deepEqual(seenBy(borek).inventory.map(({ name }) => name), ['Lano']);
    assert.deepEqual(seenBy(petr).inventory.map(({ name, seen }) => [name, seen]), [['Lano', undefined], ['Jed', 'dm']]);
    assert.deepEqual(seenBy(borek).mounts[0].inventory.map(({ name }) => name), ['Seno']);
    assert.deepEqual(seenBy(borek).weapons.map(({ id, name }) => [id, name]), [['slot-weapon-0', ''], ['it-Meč', 'Meč'], ['slot-weapon-2', '']], 'skrytá zbraň vyzerá ako prázdne miesto');
    assert.equal(seenBy(borek).armor.name, '');
    assert.equal(seenBy(petr).armor.name, 'Kroužková košile');
    assert.equal(seenBy(petr).darkSecret, 'Zabila jsem krále');
    const wire = borek.socket.raw.join('\n');
    ['Mapa pokladu', 'Jed', 'Dýka', 'soška', 'Kroužková', 'krále', 'krade', 'lhář', 'seen', 'privacy'].forEach(word => assert.ok(!wire.includes(word), word));
    const dmWire = petr.socket.raw.join('\n');
    ['Mapa pokladu', 'Dýka', 'soška', 'krade'].forEach(word => assert.ok(!dmWire.includes(word), `Vypravěč: ${word}`));

    [borek, petr].forEach(client => client.clear());
    const inventory = [item('Lano'), item('Mapa pokladu', { seen: 'me', notes: 'u starého dubu' }), item('Jed', { seen: 'dm' })];
    assert.equal((await radka.ask({ t: 'save', doc, base: rev, set: { inventory } })).t, 'ok');
    assert.deepEqual([borek.socket.raw, petr.socket.raw], [[], []], 'zmena skrytej veci neurobí ani správu');
});

test('po odkrytí vec uvidia všetci a po skrytí im zmizne', async () => {
    const { radka, borek } = await createGroup();
    const { doc, rev } = await bring(radka, 'radka', { inventory: [item('Mapa', { seen: 'me' })] });
    const open = await radka.ask({ t: 'save', doc, base: rev, set: { inventory: [item('Mapa')] } });
    assert.deepEqual(lastView(borek, doc).set.inventory.map(({ name }) => name), ['Mapa']);
    await radka.ask({ t: 'save', doc, base: open.rev, set: { inventory: [item('Mapa', { seen: 'me' })] } });
    assert.deepEqual(lastView(borek, doc).set.inventory, []);
});

test('mince a celý batoh sa dajú skryť naraz', async () => {
    const { radka, borek, petr } = await createGroup();
    const { doc } = await bring(radka, 'radka', { inventory: [item('Lano')], money: { gold: 7, silver: 0, copper: 0 }, privacy: { pack: 'dm', money: 'me' } });
    const view = lastView(borek, doc).set;
    assert.deepEqual([view.inventory, view.money, view.closed], [[], undefined, ['pack', 'money']]);
    assert.deepEqual([lastView(petr, doc).set.inventory.length, lastView(petr, doc).set.money, lastView(petr, doc).set.closed], [1, undefined, ['money']]);
});

test('cudziu postavu, poznámky Vypravěče ani pravidlá družiny hráč nezmení', async () => {
    const { radka, borek, petr } = await createGroup();
    const { doc, rev } = await bring(radka, 'radka');
    assert.equal((await borek.ask({ t: 'save', doc, base: rev, set: { willpower: 10 } })).why, 'yours');
    assert.equal((await petr.ask({ t: 'save', doc, base: rev, set: { willpower: 10 } })).why, 'yours', 'ani Vypravěč');
    assert.equal((await borek.ask({ t: 'drop', doc })).why, 'yours');
    assert.equal((await borek.ask({ t: 'save', doc: `char:${radka.me}:dalsi`, base: 0, set: { name: 'Podvrh' } })).why, 'yours');
    assert.equal((await borek.ask({ t: 'save', doc: 'dm', base: 0, set: { notes: 'x' } })).why, 'role');
    assert.equal((await petr.ask({ t: 'save', doc: 'dm', base: 0, set: { notes: 'Drak je mrtvý' } })).t, 'ok');
    assert.ok(![radka, borek].some(client => client.socket.raw.join('').includes('Drak je mrtvý')));
    assert.equal((await borek.ask({ t: 'save', doc: '__proto__', base: 0, set: {} })).why, 'what');
    assert.equal((await borek.ask({ t: 'constructor' })).why, 'what');
    assert.equal((await borek.ask({ t: 'save', doc: 'card', base: borek.welcome.docs.find(({ doc: id }) => id === 'card').rev, set: { timeBy: 'dm' } })).why, 'role');
    assert.equal((await borek.ask({ t: 'role', member: borek.me, dm: true })).why, 'role');
    assert.equal((await borek.ask({ t: 'kick', member: radka.me })).why, 'role');
    assert.equal((await borek.ask({ t: 'invite', kind: 'back', member: radka.me })).why, 'role');
    assert.equal((await petr.ask({ t: 'kick', member: radka.me })).why, 'role', 'zakladateľa nevyhodí nikto');
});

test('čas riadi Vypravěč, len keď to družina chce', async () => {
    const { radka, borek, petr } = await createGroup();
    const world = radka.welcome.docs.find(({ doc }) => doc === 'world');
    assert.deepEqual(world.body, { day: 3, quarter: 1, turns: 0 });
    const moved = await borek.ask({ t: 'save', doc: 'world', base: world.rev, set: { quarter: 2 } });
    assert.equal(moved.t, 'ok');
    assert.deepEqual(petr.got('doc').at(-1).set, { quarter: 2 });
    const card = radka.welcome.docs.find(({ doc }) => doc === 'card');
    assert.equal((await petr.ask({ t: 'save', doc: 'card', base: card.rev, set: { timeBy: 'dm' } })).t, 'ok');
    assert.equal((await borek.ask({ t: 'save', doc: 'world', base: moved.rev, set: { quarter: 3 } })).why, 'role');
    assert.equal((await petr.ask({ t: 'save', doc: 'world', base: moved.rev, set: { quarter: 3 } })).t, 'ok');
    await petr.ask({ t: 'leave' });
    const latest = radka.got('doc').filter(({ doc }) => doc === 'world').at(-1);
    assert.equal((await borek.ask({ t: 'save', doc: 'world', base: latest.rev, set: { quarter: 0, day: 4 } })).t, 'ok', 'bez Vypravěče sa hra nezasekne');
});

test('zápis zo starého znenia sa vráti na zlúčenie', async () => {
    const { radka, borek } = await createGroup();
    const goals = radka.welcome.docs.find(({ doc }) => doc === 'goals');
    const first = await radka.ask({ t: 'save', doc: 'goals', base: goals.rev, set: { list: [{ id: 'a', title: 'Najít meč' }] } });
    const late = await borek.ask({ t: 'save', doc: 'goals', base: goals.rev, set: { list: [{ id: 'b', title: 'Zabít trolla' }] } });
    assert.deepEqual([late.t, late.rev, late.body.list[0].title], ['stale', first.rev, 'Najít meč']);
    assert.equal((await borek.ask({ t: 'save', doc: 'goals', base: late.rev, set: { list: [...late.body.list, { id: 'b', title: 'Zabít trolla' }] } })).t, 'ok');
    assert.equal(radka.got('doc').at(-1).set.list.length, 2);
});

test('presun: jedna vec je vždy len na jednom mieste, aj keď je druhý odpojený', async () => {
    const { server, radka, borek, petr } = await createGroup();
    const from = await bring(radka, 'radka', { inventory: [item('Pochodeň', { qty: 5, weight: 0 }), item('Šátek', { seen: 'dm' })], money: { gold: 1, silver: 0, copper: 0 } });
    const to = await bring(borek, 'borek');
    const body = (id) => server.party.open().docs.get(id).body;
    borek.socket.leave();
    petr.clear();

    assert.equal((await radka.ask({ t: 'move', from: from.doc, to: to.doc, item: 'it-Pochodeň', qty: 2 })).t, 'ok');
    assert.deepEqual([body(from.doc).inventory[0].qty, body(to.doc).inventory.map(({ name, qty }) => [name, qty])], [3, [['Pochodeň', 2]]]);
    assert.notEqual(body(to.doc).inventory[0].id, 'it-Pochodeň');
    assert.equal((await radka.ask({ t: 'move', from: from.doc, to: to.doc, copper: 35 })).t, 'ok');
    assert.deepEqual([body(from.doc).money, body(to.doc).money], [{ gold: 0, silver: 6, copper: 5 }, { gold: 0, silver: 3, copper: 5 }]);
    assert.deepEqual(body(to.doc).mail.map(({ from: who, name, qty, copper }) => [who, name, qty, copper]), [['radka', 'Pochodeň', 2, null], ['radka', null, null, 35]]);

    assert.equal((await radka.ask({ t: 'move', from: from.doc, to: to.doc, copper: 100 })).why, 'poor');
    assert.equal((await radka.ask({ t: 'move', from: from.doc, to: to.doc, item: 'nic' })).why, 'missing');
    assert.equal((await radka.ask({ t: 'move', from: to.doc, to: from.doc, item: body(to.doc).inventory[0].id })).why, 'yours', 'z cudzieho batohu sa neberie');
    assert.equal((await radka.ask({ t: 'move', from: null, to: to.doc, thing: { name: 'Podvrh' } })).why, 'role');
    assert.equal((await radka.ask({ t: 'move', from: from.doc, to: 'world', item: 'it-Pochodeň' })).why, 'where');

    await radka.ask({ t: 'move', from: from.doc, to: to.doc, item: 'it-Šátek' });
    assert.equal(body(to.doc).inventory.find(({ name }) => name === 'Šátek').seen, 'dm', 'skrytá vec ostane skrytá aj u nového majiteľa');
    assert.deepEqual([radka.got('log'), petr.got('log')], [[], []], 'čo si dvaja podali, v spoločnej kronike nie je');
    assert.ok(!petr.socket.raw.join('').includes('mail'));
});

test('truhla: vložiť, vybrať, a kořist od Vypravěče', async () => {
    const { server, radka, borek, petr } = await createGroup();
    const from = await bring(radka, 'radka', { inventory: [item('Lano', { seen: 'me' })], weapons: [item('Meč', { kind: 'weapon', bonus: '2' }), createItem({ kind: 'weapon' }), createItem({ kind: 'weapon' })] });
    const to = await bring(borek, 'borek');
    const body = (id) => server.party.open().docs.get(id).body;
    await radka.ask({ t: 'move', from: from.doc, to: 'stash', item: 'it-Lano' });
    assert.deepEqual(body('stash').inventory.map(({ name, seen }) => [name, seen]), [['Lano', undefined]], 'v spoločnej truhle nie je nič skryté');
    await radka.ask({ t: 'move', from: from.doc, to: 'stash', item: 'it-Meč' });
    assert.deepEqual([body(from.doc).weapons.length, body(from.doc).weapons[0].name], [3, ''], 'slot ostane, len je prázdny');
    await petr.ask({ t: 'move', from: null, to: 'stash', copper: 250 });
    await petr.ask({ t: 'move', from: null, to: to.doc, thing: { name: 'Zaklínadlo', kind: 'gear', weight: 0.5 }, qty: 1 });
    assert.equal(body(to.doc).inventory[0].name, 'Zaklínadlo');
    const [rope] = body('stash').inventory;
    const both = await Promise.all([radka.ask({ t: 'move', from: 'stash', to: from.doc, item: rope.id }), borek.ask({ t: 'move', from: 'stash', to: to.doc, item: rope.id })]);
    assert.deepEqual(both.map(({ t }) => t), ['ok', 'no'], 'poslednú vec dostane len jeden');
    assert.equal((await borek.ask({ t: 'move', from: 'stash', to: from.doc, copper: 10 })).why, 'role', 'cudzej postave rozdáva len Vypravěč');
    assert.deepEqual(radka.got('log').map(({ log: [entry] }) => [entry.kind, entry.who, entry.from, entry.to, entry.name, entry.copper]), [
        ['move', 'Radka', 'radka', null, 'Lano', null], ['move', 'Radka', 'radka', null, 'Meč', null],
        ['move', 'Petr', 'Petr', null, null, 250], ['move', 'Radka', null, 'radka', 'Lano', null]
    ]);
});

test('delenie rovným dielom: každý dostane rovnako a zvyšok ostane v truhle', async () => {
    const { server, radka, borek, petr } = await createGroup();
    const a = await bring(radka, 'radka', { money: { gold: 0, silver: 1, copper: 0 } });
    const b = await bring(borek, 'borek');
    const second = await bring(borek, 'druha');
    const purse = (id) => moneyToCopper(server.party.open().docs.get(id).body.money);
    assert.equal((await radka.ask({ t: 'move', from: 'stash', to: 'all', copper: 30 })).why, 'poor', 'v truhle nič nie je');
    assert.equal((await radka.ask({ t: 'move', from: null, to: 'all', copper: 2 })).why, 'poor', 'na každého by nevyšiel ani meďák');
    assert.equal((await radka.ask({ t: 'move', from: a.doc, to: 'all', copper: 9 })).why, 'where', 'z vlastného mešca sa takto nedelí');
    const found = await radka.ask({ t: 'move', from: null, to: 'all', copper: 100 });
    assert.deepEqual([found.t, found.share], ['ok', 33]);
    assert.deepEqual([a, b, second].map(({ doc }) => purse(doc)), [43, 33, 33]);
    assert.equal(purse('stash'), 1);
    await petr.ask({ t: 'move', from: null, to: 'stash', copper: 20 });
    assert.equal((await borek.ask({ t: 'move', from: 'stash', to: 'all', copper: 20 })).share, 6);
    assert.deepEqual([a, b, second, { doc: 'stash' }].map(({ doc }) => purse(doc)), [49, 39, 39, 3], 'spolu je toho rovnako');
    const mail = (id) => (server.party.open().docs.get(id).body.mail || []).map(({ from, copper, share }) => [from, copper, share]);
    assert.deepEqual([mail(a.doc), mail(b.doc)], [[['Borek', 6, true]], [['Radka', 33, true]]], 'správu dostane len ten, kto sám nedelil');
    assert.deepEqual(petr.got('log').map(({ log }) => log[0]).filter(({ kind }) => kind === 'share').map(({ who, copper }) => [who, copper]), [['Radka', 33], ['Borek', 6]]);
    // Bez zvyšku sa truhla nezmení, preto nesmie dostať ani nové číslo znenia: nikto by sa o ňom nedozvedel.
    const { rev, body } = server.party.open().docs.get('stash');
    assert.equal((await radka.ask({ t: 'move', from: null, to: 'all', copper: 30 })).share, 10);
    assert.equal(server.party.open().docs.get('stash').rev, rev);
    assert.equal((await borek.ask({ t: 'save', doc: 'stash', base: rev, set: { ...body, notes: 'pod dubem' } })).t, 'ok');
});

test('ďalšie zariadenie: ten istý hráč, celá postava a zmeny idú oboma smermi', async () => {
    const { server, radka, borek } = await createGroup();
    const { doc, rev } = await bring(radka, 'radka', { notes: 'moje' });
    const { secret } = await radka.ask({ t: 'invite', kind: 'pair' });
    assert.deepEqual((await server.party.peek({ secret })).as, 'Radka');
    const both = await Promise.all([server.party.enter({ secret }), server.party.enter({ secret })]);
    const entered = both.filter(({ member }) => member === radka.me);
    assert.deepEqual([entered.length, both.filter(({ error }) => error === 'unknown').length], [1, 1], 'kód na zariadenie platí raz');
    const phone = await connect(server, entered[0]);
    assert.equal(phone.welcome.docs.find(({ doc: id }) => id === doc).body.notes, 'moje');
    const saved = await phone.ask({ t: 'save', doc, base: rev, set: { willpower: 4 } });
    assert.deepEqual(radka.got('doc').at(-1), { t: 'doc', doc, owner: radka.me, by: radka.me, from: rev, rev: saved.rev, set: { willpower: 4 } });
    assert.equal(phone.got('doc').length, 0, 'vlastnú zmenu si nikto neposiela späť');
    assert.deepEqual(borek.got('here').at(-1)?.here.length, 3);

    const late = await radka.ask({ t: 'invite', kind: 'pair' });
    server.clock += LIMITS.pair + 1;
    assert.deepEqual(await server.party.enter({ secret: late.secret }), { error: 'late' });
});

test('pripojenie po výpadku pošle len to, čo sa zmenilo', async () => {
    const { server, founded, radka, borek } = await createGroup();
    const { doc, rev } = await bring(borek, 'borek', { inventory: [item('Mapa', { seen: 'me' })] });
    const full = await connect(server, founded);
    const known = Object.fromEntries(full.welcome.docs.map(({ doc: id, rev: number, mark }) => [id, number ?? mark]));
    const log = { last: full.welcome.log[0].id, count: full.welcome.log.length };
    server.sleep();
    const quiet = await connect(server, founded, { known, log });
    assert.deepEqual([quiet.welcome.docs, quiet.welcome.log, quiet.welcome.logAll], [[], [], false]);
    await borek.ask({ t: 'save', doc, base: rev, set: { inventory: [] } });
    assert.deepEqual((await connect(server, founded, { known, log })).welcome.docs, [], 'zahodená skrytá vec sa neprezradí ani po výpadku');
    await borek.ask({ t: 'drop', doc });
    assert.deepEqual((await connect(server, founded, { known })).welcome.gone, [doc]);
    assert.deepEqual(radka.got('gone'), [{ t: 'gone', doc }]);
});

test('kronika: zápis, škrtnutie a doplnenie po návrate', async () => {
    const { server, founded, radka, borek } = await createGroup();
    await borek.ask({ t: 'say', text: '  Našli jsme jeskyni. ' });
    const [entry] = radka.got('log').at(-1).log;
    assert.deepEqual([entry.text, entry.who, entry.day, entry.quarter], ['Našli jsme jeskyni.', 'Borek', 3, 1]);
    assert.equal((await borek.ask({ t: 'say', text: 'x', kind: 'move' })).why, 'what', 'presun vecí sa nedá vymyslieť');
    const before = (await connect(server, founded)).welcome.log;
    assert.equal((await radka.ask({ t: 'unsay', id: entry.id })).t, 'ok', 'zakladateľ smie škrtať');
    assert.deepEqual(borek.got('unlog'), [{ t: 'unlog', id: entry.id }]);
    const after = await connect(server, founded, { log: { last: before[0].id, count: before.length } });
    assert.deepEqual([after.welcome.logAll, after.welcome.log.length], [true, before.length - 1]);
    // Číslo škrtnutého zápisu nedostane iný: kto bol medzitým preč, by si myslel, že ho už má.
    await borek.ask({ t: 'say', text: 'Jeskyně byla prázdná.' });
    const late = await connect(server, founded, { log: { last: entry.id, count: before.length } });
    assert.deepEqual([late.welcome.logAll, late.welcome.log[0].text], [true, 'Jeskyně byla prázdná.']);
});

test('kronika sa skracuje a po návrate sa neposiela celá znova', async () => {
    const { server, founded, borek } = await createGroup();
    for (let index = 0; index < LIMITS.log + 25; index += 1) await borek.ask({ t: 'say', text: `Zápis ${index}` });
    const { log } = (await connect(server, founded)).welcome;
    assert.ok(log.length >= LIMITS.log && log.length <= LIMITS.log + 20);
    assert.deepEqual([log[0].text, new Set(log.map(({ id }) => id)).size], [`Zápis ${LIMITS.log + 24}`, log.length]);
    const again = await connect(server, founded, { log: { last: log[0].id, count: log.length } });
    assert.deepEqual([again.welcome.logAll, again.welcome.log], [false, []]);
});

test('pri skracovaní kroniky idú preč najprv riadky appky, zápisy ľudí ostanú', async () => {
    const { server, founded, borek } = await createGroup();
    await borek.ask({ t: 'say', text: 'První večer v Kotlinách.' });
    await borek.ask({ t: 'say', kind: 'goal', text: 'Najít brod' });
    for (let index = 0; index < LIMITS.log + 60; index += 1) await borek.ask({ t: 'say', kind: 'time', text: `Čtvrtden ${index}` });
    const { log } = (await connect(server, founded)).welcome;
    assert.ok(log.length >= LIMITS.log && log.length <= LIMITS.log + 20);
    assert.deepEqual(log.slice(-2).map(({ text }) => text), ['Najít brod', 'První večer v Kotlinách.']);
    assert.equal(log[0].text, `Čtvrtden ${LIMITS.log + 59}`);
});

test('ľudia: rola sa prejaví hneď, vyhodený sa nevráti, správa prejde ďalej', async () => {
    const { server, radka, borek, petr } = await createGroup();
    const { doc } = await bring(borek, 'borek');
    await radka.ask({ t: 'role', member: petr.me, dm: false });
    assert.equal(petr.socket.closed.code, 4205, 'zmena role si vypýta nové pripojenie');
    const invite = await radka.ask({ t: 'invite', kind: 'back', member: borek.me });
    const back = await server.party.enter({ secret: invite.secret });
    assert.equal(back.member, borek.me);
    await radka.ask({ t: 'kick', member: borek.me });
    assert.deepEqual([borek.got('bye').at(-1).why, borek.socket.open], ['left', false]);
    assert.equal((await connect(server, back)).got('bye')[0].why, 'stranger');
    assert.deepEqual(radka.got('gone').at(-1), { t: 'gone', doc });
    await radka.ask({ t: 'leave' });
    assert.deepEqual([...server.party.open().members.values()].map(({ name, founder }) => [name, founder]), [['Petr', true]]);
});

test('vyradený ani odvolaný Vypravěč sa starým kódom nevráti', async () => {
    const { server, radka, borek, petr } = await createGroup();
    const kind = async (secret) => { const { kind: found, error } = await server.party.peek({ secret }); return found || error; };
    const { dm } = petr.welcome.party;
    const back = await petr.ask({ t: 'invite', kind: 'back', member: borek.me });
    assert.deepEqual([await kind(dm), await kind(back.secret)], ['dm', 'pair']);
    assert.deepEqual(borek.got('log').at(-1).log.map(({ kind: what, who, name }) => [what, who, name]), [['back', 'Petr', 'Borek']], 'o kóde na cudzie postavy vedia všetci');
    await radka.ask({ t: 'role', member: petr.me, dm: false });
    assert.deepEqual([await kind(dm), await kind(back.secret)], ['unknown', 'unknown']);
    const { join } = radka.welcome.party;
    assert.equal(await kind(join), 'join', 'pozvánka pre hráčov platí ďalej');
    await radka.ask({ t: 'kick', member: petr.me });
    assert.equal(await kind(join), 'unknown', 'vyradený ju pozná, preto je nová');
    const { party } = borek.got('members').at(-1);
    assert.deepEqual([await kind(party.join), party.dm], ['join', undefined]);
    // Zakladateľ spravuje družinu ďalej, aj keď prestane vyprávať.
    await radka.ask({ t: 'role', member: radka.me, dm: true });
    const code = radka.got('members').at(-1).party.dm;
    await radka.ask({ t: 'role', member: radka.me, dm: false });
    assert.equal(await kind(code), 'dm');
});

test('koniec družiny zmaže všetko a kód prestane platiť', async () => {
    const { server, founded, radka, borek } = await createGroup();
    assert.equal((await borek.ask({ t: 'end' })).why, 'role');
    await radka.ask({ t: 'end' });
    assert.equal(borek.got('bye').at(-1).why, 'ended');
    assert.equal(server.party.open(), null);
    assert.equal((await connect(server, founded)).got('bye')[0].why, 'unknown');
});

test('keď databáza odmietne zápis, nikto nedostane polovičnú zmenu', async () => {
    const { server, radka, borek } = await createGroup();
    const { doc, rev } = await bring(radka, 'radka', { willpower: 1 });
    borek.clear();
    const { run } = server.db;
    server.db.run = () => { throw new Error('Exceeded allowed rows written in Durable Objects free tier.'); };
    const { error } = console;
    console.error = () => {};
    const answer = await radka.ask({ t: 'save', doc, base: rev, set: { willpower: 9 } });
    console.error = error;
    server.db.run = run;
    assert.deepEqual([answer.t, answer.why, borek.socket.raw], ['no', 'failed', []]);
    assert.equal(server.party.open().docs.get(doc).body.willpower, 1);
    assert.equal((await radka.ask({ t: 'save', doc, base: rev, set: { willpower: 9 } })).t, 'ok', 'neskôr to prejde');
});

test('denný limit zápisov nikoho nevymkne a hotový presun nezopakuje', async () => {
    const { server, founded, petr } = await createGroup();
    const { run } = server.db;
    const { error, warn } = console;
    Object.assign(console, { error: () => {}, warn: () => {} });
    try {
        server.db.run = () => { throw new Error('Exceeded allowed rows written in Durable Objects free tier.'); };
        const again = await connect(server, founded);
        assert.equal(again.welcome.docs.length, 4, 'čítať sa dá');
        assert.equal((await again.ask({ t: 'say', text: 'Haló' })).why, 'failed');
        // Vec už v truhle je, len zápis do kroniky sa nezmestil: hráč nesmie dostať chybu a dať ju tam znova.
        server.db.run = (sql, ...values) => { if (sql.startsWith('INSERT INTO log')) throw new Error('limit'); run(sql, ...values); };
        assert.equal((await petr.ask({ t: 'move', from: null, to: 'stash', thing: { name: 'Pohár' } })).t, 'ok');
    } finally {
        server.db.run = run;
        Object.assign(console, { error, warn });
    }
    assert.deepEqual(server.party.open().docs.get('stash').body.inventory.map(({ name }) => name), ['Pohár']);
});

test('hranice: veľký zápis, veľa postáv a nezmyselné správy', async () => {
    const { server, radka } = await createGroup();
    assert.equal((await radka.ask({ t: 'save', doc: charId(radka), base: 0, set: { notes: 'x'.repeat(LIMITS.doc) } })).why, 'big');
    assert.equal((await radka.ask({ t: 'save', doc: charId(radka), base: 0, set: { inventory: [{ name: 5 }] } })).why, 'what');
    assert.equal((await radka.ask({ t: 'save', doc: charId(radka), base: 0, set: { inventory: [{ name: 5 }], privacy: { pack: 'dm' } } })).why, 'what', 'Vypravěč by sa kvôli tomu nepripojil');
    for (let index = 0; index < LIMITS.chars; index += 1) await bring(radka, `p${index}`);
    assert.equal((await radka.ask({ t: 'save', doc: charId(radka, 'navyse'), base: 0, set: { name: 'x' } })).why, 'chars');
    const noise = server.socket();
    await server.party.message(noise, 'toto nie je JSON');
    assert.equal(noise.closed.code, 4400);
});
