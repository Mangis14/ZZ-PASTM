import test from 'node:test';
import assert from 'node:assert/strict';
import { createSync } from '../src/party/sync.js';
import { same } from '../src/party/merge.js';
import { PROTOCOL } from '../src/party/protocol.js';
import { connect, createServer, PARTY } from './party.helpers.js';

/* Zariadenie hráča: vlastné znenia dokumentov a synchronizácia. Správy zo
   servera čakajú v rade, kým ich test nedoručí. */
const device = (server, { token, member }, { chars = [] } = {}) => {
    const mine = {};
    const inbox = [];
    let socket = null;
    let counter = 0;
    const unit = { mine, inbox, member, connected: () => Boolean(socket?.open), resyncs: 0 };
    const sync = createSync({
        send: (message) => {
            counter += 1;
            outbox.push(JSON.stringify({ ...message, n: counter }));
            return counter;
        },
        read: (id) => mine[id],
        write: (id, next) => { mine[id] = next; },
        lost: (id) => { delete mine[id]; },
        refused: (id, why) => { unit.why = why; return why === 'role'; },
        resync: () => { unit.resyncs += 1; unit.disconnect(); }
    });
    const outbox = [];
    unit.sync = sync;
    unit.connect = async () => {
        inbox.length = 0;
        outbox.length = 0;
        socket = server.socket(message => inbox.push(message));
        await server.party.message(socket, JSON.stringify({ t: 'hello', v: PROTOCOL, token, known: sync.known(), flying: sync.flying(), log: {} }));
        while (inbox.length && !unit.online) unit.take();
    };
    unit.disconnect = () => {
        if (!socket) return;
        const old = socket;
        socket = null;
        unit.online = false;
        sync.offline();
        inbox.length = 0;
        outbox.length = 0;
        old.leave();
    };
    unit.take = () => {
        const message = inbox.shift();
        if (!message) return false;
        if (message.t === 'welcome') unit.online = true;
        sync.receive(message);
        return true;
    };
    unit.post = async () => {
        const text = outbox.shift();
        if (!text || !socket) return false;
        await server.party.message(socket, text);
        return true;
    };
    unit.settle = async () => { while (await unit.post() || unit.take()); };
    unit.change = (id, change) => { mine[id] = change(mine[id] || {}); sync.flush(); };
    chars.forEach(id => { mine[`char:${member}:${id}`] = { name: id, inventory: [], will: 0 }; sync.track(`char:${member}:${id}`); });
    return unit;
};
const settleAll = async (devices) => {
    let busy = true;
    while (busy) {
        busy = false;
        for (const unit of devices) {
            while (await unit.post() || unit.take()) busy = true;
        }
    }
};
const table = async () => {
    const server = createServer();
    const radka = await server.party.found({ id: PARTY, name: 'Havrani', player: 'Radka', world: { day: 1, quarter: 0 } });
    const borek = await server.party.enter({ secret: server.party.open().meta.join, name: 'Borek' });
    return { server, radka, borek };
};

test('zmena doputuje spoluhráčovi, vlastník drží celé znenie', async () => {
    const { server, radka, borek } = await table();
    const [a, b] = [device(server, radka, { chars: ['radka'] }), device(server, borek)];
    await a.connect();
    await b.connect();
    await settleAll([a, b]);
    const doc = `char:${radka.member}:radka`;
    a.change(doc, char => ({ ...char, inventory: [{ id: '1', name: 'Lano' }, { id: '2', name: 'Mapa', seen: 'me' }] }));
    await settleAll([a, b]);
    assert.deepEqual(b.sync.views()[doc].body.inventory, [{ id: '1', name: 'Lano' }]);
    assert.equal(server.party.open().docs.get(doc).body.inventory.length, 2);
    assert.equal(a.sync.waiting(), false);
});

test('bez signálu sa hrá ďalej a po návrate sa zmeny spoja', async () => {
    const { server, radka, borek } = await table();
    const [phone, web] = [device(server, radka, { chars: ['radka'] }), device(server, radka)];
    const b = device(server, borek);
    await phone.connect();
    await settleAll([phone]);
    await web.connect();
    await b.connect();
    const doc = `char:${radka.member}:radka`;
    assert.equal(web.mine[doc].name, 'radka', 'druhé zariadenie dostane celú postavu');
    phone.disconnect();
    phone.change(doc, char => ({ ...char, will: 3, inventory: [{ id: 'a', name: 'Houby' }] }));
    phone.change('goals', () => ({ list: [{ id: 'g1', title: 'Najít meč' }] }));
    assert.equal(phone.sync.waiting(), true);
    web.change(doc, char => ({ ...char, notes: 'z webu', inventory: [{ id: 'b', name: 'Lano' }] }));
    b.change('goals', () => ({ list: [{ id: 'g2', title: 'Zabít trolla' }] }));
    await settleAll([web, b]);
    server.sleep();
    await phone.connect();
    await settleAll([phone, web, b]);
    assert.deepEqual([phone.mine[doc].will, phone.mine[doc].notes, phone.mine[doc].inventory.map(({ name }) => name).sort()], [3, 'z webu', ['Houby', 'Lano']]);
    [web, phone].forEach(unit => assert.ok(same(unit.mine[doc], server.party.open().docs.get(doc).body)));
    [phone, web, b].forEach(unit => assert.deepEqual(unit.mine.goals.list.map(({ id }) => id).sort(), ['g1', 'g2']));
});

test('čas posunie viac hráčov naraz len raz', async () => {
    const { server, radka, borek } = await table();
    const [a, b] = [device(server, radka), device(server, borek)];
    await a.connect();
    await b.connect();
    [a, b].forEach(unit => unit.change('world', world => ({ ...world, quarter: world.quarter + 1 })));
    await settleAll([a, b]);
    [a, b].forEach(unit => assert.deepEqual(unit.mine.world, { day: 1, quarter: 1, turns: 0 }));
});

test('nedovolená zmena spoločného sa vráti, neuložiteľná postava ostane u hráča', async () => {
    const { server, radka, borek } = await table();
    const petr = await server.party.enter({ secret: server.party.open().meta.dm, name: 'Petr' });
    const [a, b, dm] = [device(server, radka), device(server, borek, { chars: ['borek'] }), device(server, petr)];
    for (const unit of [a, b, dm]) await unit.connect();
    dm.change('card', card => ({ ...card, timeBy: 'dm' }));
    await settleAll([a, b, dm]);
    b.change('world', world => ({ ...world, day: 99 }));
    await settleAll([a, b, dm]);
    assert.deepEqual([b.mine.world.day, b.why, a.mine.world.day], [1, 'role', 1]);
    const doc = `char:${borek.member}:borek`;
    b.change(doc, char => ({ ...char, notes: 'x'.repeat(400_000) }));
    await settleAll([a, b, dm]);
    assert.deepEqual([b.why, b.mine[doc].notes.length, b.sync.waiting()], ['big', 400_000, true]);
    b.change(doc, char => ({ ...char, notes: 'krátké' }));
    await settleAll([a, b, dm]);
    assert.equal(server.party.open().docs.get(doc).body.notes, 'krátké', 'po skrátení sa uloží sama');
});

test('postava odobratá inde sa z tohto zariadenia len odpojí', async () => {
    const { server, radka } = await table();
    const [phone, web] = [device(server, radka, { chars: ['radka'] }), device(server, radka)];
    await phone.connect();
    await settleAll([phone]);
    await web.connect();
    const doc = `char:${radka.member}:radka`;
    phone.disconnect();
    phone.change(doc, char => ({ ...char, will: 5 }));
    const { rev } = server.party.open().docs.get(doc);
    await (await connect(server, radka)).ask({ t: 'drop', doc, rev });
    await settleAll([web]);
    assert.equal(web.sync.tracks(doc), false);
    await phone.connect();
    await settleAll([phone, web]);
    assert.equal(phone.sync.tracks(doc), false, 'nevytvorí ju na serveri znova');
});

test('postava sa vráti tam, kde odišla: čo druhé zariadenie nevidelo, to dostane', async () => {
    const { server, radka } = await table();
    const [phone, web] = [device(server, radka, { chars: ['radka'] }), device(server, radka)];
    const doc = `char:${radka.member}:radka`;
    await phone.connect();
    await settleAll([phone]);
    await web.connect();
    await settleAll([web]);
    // Telefón je bez signálu, keď na webe pribudne dar a postava z družiny odíde.
    phone.disconnect();
    web.change(doc, char => ({ ...char, inventory: [{ id: 'dar', name: 'Prsten' }] }));
    await settleAll([web]);
    const other = await connect(server, radka);
    const { rev } = server.party.open().docs.get(doc);
    assert.deepEqual(await other.ask({ t: 'drop', doc, rev: rev - 1 }), { t: 'stale', doc, rev, body: server.party.open().docs.get(doc).body, n: 1 }, 'kto o dare nevie, najprv sa to dozvie');
    assert.equal((await other.ask({ t: 'drop', doc, rev })).t, 'ok');
    assert.deepEqual([other.got('gone'), server.party.open().docs.has(doc)], [[], false], 'kto o to žiadal, tomu stačí odpoveď');
    const kept = { ...web.mine[doc] };
    await phone.connect();
    await settleAll([phone, web]);
    Object.assign(web.mine, { [doc]: kept });
    phone.mine[doc] = { name: 'radka', inventory: [], will: 4 };
    // Vráti ju telefón so starším znením.
    phone.sync.track(doc);
    await settleAll([phone, web]);
    [phone.mine[doc], web.mine[doc], server.party.open().docs.get(doc).body].forEach(body => assert.deepEqual([body.will, body.inventory.map(({ name }) => name)], [4, ['Prsten']]));
    // Zmazaná postava sa už nemá odkiaľ vrátiť.
    await other.ask({ t: 'drop', doc });
    assert.deepEqual(server.db.all('SELECT id FROM away'), []);
});

test('uložený stav prežije zavretie appky', async () => {
    const { server, radka } = await table();
    const first = device(server, radka, { chars: ['radka'] });
    await first.connect();
    await settleAll([first]);
    const doc = `char:${radka.member}:radka`;
    first.disconnect();
    first.change(doc, char => ({ ...char, will: 7 }));
    const saved = JSON.parse(JSON.stringify({ mine: first.mine, sync: first.sync.save() }));
    const second = device(server, radka);
    Object.assign(second.mine, saved.mine);
    second.sync.restore(saved.sync);
    await second.connect();
    await settleAll([second]);
    assert.equal(server.party.open().docs.get(doc).body.will, 7);
});

/* Náhodná hra: päť zariadení, výpadky, správy v ľubovoľnom poradí. Na konci
   musia mať všetci to isté, spoločné príspevky sa musia sčítať do posledného
   kusa a nikdy nesmie uniknúť skrytá vec. */
test('náhodná hra s výpadkami vždy skončí rovnako u všetkých', async () => {
    for (let seed = 1; seed <= (Number(process.env.GAMES) || 60); seed += 1) {
        let state = seed * 7919;
        const random = (limit) => { state = (state * 48271) % 2147483647; return state % limit; };
        const { server, radka, borek } = await table();
        const units = [device(server, radka, { chars: ['radka'] }), device(server, radka), device(server, borek, { chars: ['borek'] }), device(server, borek), device(server, await server.party.enter({ secret: server.party.open().meta.dm, name: 'Petr' }))];
        const docOf = (unit) => `char:${unit.member}:${unit.member === radka.member ? 'radka' : 'borek'}`;
        for (const unit of units) { await unit.connect(); await unit.settle(); }
        units[4].change('goals', () => ({ list: [{ id: 'marks', title: 'Čiarky', of: 0, count: 0 }] }));
        units[4].change('hold', () => ({ name: 'Skála', stores: {}, treasury: 0, weekDay: 1 }));
        units[4].sync.track('hold');
        await settleAll(units);
        let made = 0;
        let marks = 0;
        let wood = 0;
        const added = new Set();
        const removed = new Set();
        for (let step = 0; step < 120; step += 1) {
            const unit = units[random(5)];
            const doc = docOf(unit);
            const choice = random(14);
            if (choice < 3 && unit.mine[doc] && unit !== units[4]) {
                made += 1;
                const id = `v${made}`;
                added.add(id);
                unit.change(doc, char => ({ ...char, inventory: [...char.inventory, { id, name: random(3) ? `Věc ${made}` : `TAJNE ${made}`, ...(random(3) ? {} : { seen: 'me', name: `TAJNE ${made}` }) }] }));
            } else if (choice === 3 && unit !== units[4] && unit.mine[doc]?.inventory.length) {
                const list = unit.mine[doc].inventory;
                const gone = list[random(list.length)].id;
                removed.add(gone);
                unit.change(doc, char => ({ ...char, inventory: char.inventory.filter(({ id }) => id !== gone) }));
            } else if (choice === 4) unit.change('goals', goals => ({ list: [...(goals.list || []), { id: `g${step}`, title: `Úkol ${step}` }] }));
            else if (choice === 5) unit.change('world', world => ({ ...world, quarter: (world.quarter || 0) + 1 }));
            else if (choice === 6 && unit.connected()) unit.disconnect();
            else if (choice === 7 && !unit.connected()) await unit.connect();
            else if (choice === 8 && random(4) === 0) server.sleep();
            else if (choice === 12) {
                marks += 1;
                unit.change('goals', goals => ({ list: goals.list.map(goal => (goal.id === 'marks' ? { ...goal, count: goal.count + 1 } : goal)) }));
            } else if (choice === 13) {
                const amount = 1 + random(2);
                wood += amount;
                unit.change('hold', hold => ({ ...hold, stores: { 'Dřevo': (hold.stores['Dřevo'] || 0) + amount }, treasury: hold.treasury + 10 * amount }));
            }
            else if (choice % 2) await unit.post();
            else unit.take();
        }
        for (const unit of units) if (!unit.connected()) await unit.connect();
        await settleAll(units);
        const { docs } = server.party.open();
        units.forEach((unit, index) => {
            Object.entries(unit.mine).forEach(([id, body]) => assert.ok(same(body, docs.get(id).body), `hra ${seed}, zariadenie ${index}, ${id}`));
            assert.equal(unit.sync.waiting(), false);
            assert.equal(unit.resyncs, 0, `hra ${seed}: zbytočné nové pripojenie`);
        });
        const kept = new Set([docOf(units[0]), docOf(units[2])].flatMap(id => docs.get(id).body.inventory.map(item => item.id)));
        added.forEach(id => assert.equal(kept.has(id), !removed.has(id), `hra ${seed}: vec ${id}`));
        const goals = docs.get('goals').body.list.map(({ id }) => id);
        assert.equal(new Set(goals).size, goals.length);
        assert.equal(docs.get('goals').body.list.find(({ id }) => id === 'marks').count, marks, `hra ${seed}: čiarky`);
        const { stores, treasury } = docs.get('hold').body;
        assert.deepEqual([stores['Dřevo'] || 0, treasury], [wood, wood * 10], `hra ${seed}: sklad a pokladna`);
        [[units[0], docOf(units[2])], [units[2], docOf(units[0])], [units[4], docOf(units[0])]].forEach(([unit, id]) => {
            const list = unit.sync.views()[id].body.inventory;
            assert.ok(list.every(({ seen }) => seen === undefined), `hra ${seed}: skrytá vec u cudzieho`);
            assert.deepEqual(list.map(item => item.id), docs.get(id).body.inventory.filter(({ seen }) => !seen).map(item => item.id));
        });
    }
});
