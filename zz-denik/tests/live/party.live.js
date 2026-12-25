/* Skutočné prostredie Cloudflare (workerd) na tomto počítači: `npm run test:server`.
   Pred spustením treba `npm run build`, server posiela aj web. S premennou
   PARTY_URL sa skúša nasadený server; skúšobné družiny po sebe zmaže. */
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { unstable_startWorker as startWorker } from 'wrangler';
import { KORUNNI_SVEDCI } from '../../src/data/korunniSvedci.js';
import { LIMITS } from '../../src/party/protocol.js';
import { createItem } from '../../src/utils/gear.js';

let worker = null;
let url = process.env.PARTY_URL ? new URL(process.env.PARTY_URL).origin : '';
before(async () => {
    if (url) return;
    worker = await startWorker({ config: 'wrangler.jsonc', dev: { logLevel: 'error', watch: false, persist: false, server: { hostname: '127.0.0.1', port: 0 }, inspector: false } });
    url = (await worker.url).origin;
});
after(() => worker?.dispose());

const post = async (path, body) => {
    const response = await fetch(`${url}${path}`, { method: 'POST', body: JSON.stringify(body) });
    return { status: response.status, headers: response.headers, ...(await response.json()) };
};

/* Hráč pripojený naozajstným WebSocketom. */
const join = async ({ party, token }, known = {}) => {
    const socket = new WebSocket(`${url.replace('http', 'ws')}/api/party/${party}/live`);
    const raw = [];
    const waiting = new Set();
    let count = 0;
    const until = (match) => new Promise((resolve, reject) => {
        const found = raw.map(text => (text === 'pong' ? text : JSON.parse(text))).find(match);
        if (found) { resolve(found); return; }
        const timer = setTimeout(() => reject(new Error('Správa neprišla')), 8000);
        waiting.add((message) => { if (match(message)) { clearTimeout(timer); resolve(message); return true; } return false; });
    });
    socket.onmessage = ({ data }) => {
        raw.push(data);
        const message = data === 'pong' ? data : JSON.parse(data);
        waiting.forEach(check => { if (check(message)) waiting.delete(check); });
    };
    const closed = new Promise(resolve => { socket.onclose = ({ code }) => resolve(code); });
    await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
    socket.send(JSON.stringify({ t: 'hello', v: 1, token, known }));
    const welcome = await Promise.race([until(({ t }) => t === 'welcome' || t === 'bye'), closed.then(code => ({ closed: code }))]);
    const ask = (message) => {
        count += 1;
        socket.send(JSON.stringify({ ...message, n: count }));
        const n = count;
        return until(answer => answer.n === n);
    };
    return { socket, raw, until, ask, welcome, closed, me: welcome.me };
};

/* Zakladateľ družinu skončí. Namiesto odpovede dostane rozlúčku. */
const end = async (founder) => {
    founder.socket.send(JSON.stringify({ t: 'end' }));
    assert.equal((await founder.until(({ t }) => t === 'bye')).why, 'ended');
};

test('web, zdravie servera a povolené volania z appky', async () => {
    const page = await fetch(`${url}/`);
    assert.match(await page.text(), /Zapovězené země/);
    assert.equal((await fetch(`${url}/assets/neexistuje.js`)).status, 404, 'neznámy súbor nesmie byť stránka appky');
    assert.deepEqual(await (await fetch(`${url}/api/health`)).json(), { ok: true });
    assert.equal((await fetch(`${url}/api/party/XX/live`)).status, 404);
    const preflight = await fetch(`${url}/api/party`, { method: 'OPTIONS', headers: { Origin: 'https://localhost', 'Access-Control-Request-Method': 'POST' } });
    assert.deepEqual([preflight.status, preflight.headers.get('access-control-allow-origin')], [204, '*']);
    assert.equal((await post('/api/party/K7QM29XT/enter', { secret: 'XXXXXXXX' })).status, 404);
});

test('offline režim nájde na serveri každý súbor, ktorý si chce uložiť', async () => {
    const files = JSON.parse((await (await fetch(`${url}/sw.js`)).text()).match(/const FILES = (\[.*\]);/)[1]);
    assert.ok(files.length > 50);
    const wrong = await Promise.all(files.map(async file => {
        const response = await fetch(new URL(file, `${url}/`));
        await response.arrayBuffer();
        return response.ok && response.headers.get('content-type')?.includes('text/html') === file.endsWith('.html') ? null : `${file}: ${response.status}`;
    }));
    assert.deepEqual(wrong.filter(Boolean), []);
});

test('rozohraná družina: príbeh dostane každý a skrátená kronika nechá, čo napísali ľudia', async () => {
    const { name, day, tale } = KORUNNI_SVEDCI;
    const founded = await post('/api/party', { name, player: 'Radka', world: { day, quarter: 3, calendar: true } });
    const radka = await join(founded);
    assert.equal((await radka.ask({ t: 'save', doc: 'tale', base: 0, set: { list: tale } })).t, 'ok');
    await radka.ask({ t: 'say', text: 'Přespali jsme ve stodole.' });
    await Promise.all(Array.from({ length: LIMITS.log + 25 }, (_, index) => radka.ask({ t: 'say', kind: 'time', text: `Čtvrtden ${index}` })));
    const borek = await join(await post(`/api/party/${founded.party}/enter`, { secret: radka.welcome.party.join, name: 'Borek' }));
    const { docs, log } = borek.welcome;
    const body = (id) => docs.find(({ doc }) => doc === id).body;
    assert.deepEqual([body('tale').list, body('world').calendar, body('world').day], [tale, true, 359]);
    assert.ok(log.length >= LIMITS.log && log.length <= LIMITS.log + 20);
    assert.equal(log.at(-1).text, 'Přespali jsme ve stodole.');
    borek.socket.close();
    assert.equal(await borek.closed, 1000, 'odchod má server potvrdiť hneď');
    await end(radka);
});

test('celá družina: založenie, vstup, skrytá vec, presun a odchod', async () => {
    const founded = await post('/api/party', { name: 'Havrani', player: 'Radka', world: { day: 5, quarter: 2 } });
    assert.match(founded.party, /^[0-9A-Z]{8}$/);
    const radka = await join(founded);
    const { join: secret, dm } = radka.welcome.party;
    assert.equal((await post(`/api/party/${founded.party}/peek`, { secret })).name, 'Havrani');
    const borek = await join(await post(`/api/party/${founded.party}/enter`, { secret, name: 'Borek' }));
    const petr = await join(await post(`/api/party/${founded.party}/enter`, { secret: dm, name: 'Petr' }));
    assert.equal(petr.welcome.members.at(-1).dm, true);

    const doc = `char:${radka.me}:radka`;
    const inventory = [createItem({ id: 'lano', name: 'Lano' }), createItem({ id: 'mapa', name: 'Mapa pokladu', seen: 'me' })];
    assert.equal((await radka.ask({ t: 'save', doc, base: 0, set: { name: 'Radka', inventory, money: { gold: 2, silver: 0, copper: 0 } } })).t, 'ok');
    const seen = await borek.until(message => message.t === 'view' && message.doc === doc);
    assert.deepEqual(seen.set.inventory.map(({ name }) => name), ['Lano']);
    await petr.until(message => message.t === 'view' && message.doc === doc);
    assert.equal((await borek.ask({ t: 'save', doc, base: 1, set: { name: 'x' } })).why, 'yours');
    assert.equal((await radka.ask({ t: 'move', from: doc, to: 'stash', item: 'lano' })).t, 'ok');
    assert.equal((await borek.until(message => message.t === 'log' && message.log[0].kind === 'move')).log[0].name, 'Lano');
    assert.ok(![...borek.raw, ...petr.raw].some(text => text.includes('Mapa pokladu')));

    borek.socket.send('ping');
    assert.equal(await borek.until(message => message === 'pong'), 'pong');
    await radka.ask({ t: 'kick', member: borek.me });
    assert.equal(await borek.closed, 4401);
    await end(radka);
    assert.equal(await petr.closed, 4401);
    assert.equal((await join(founded)).welcome.why, 'unknown');
});
