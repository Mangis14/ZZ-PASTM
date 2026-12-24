/* Jedno zariadenie hráča vo vlastnom vlákne: skutočný stav appky, náhrada
   úložiska, okna a siete. Sieť vedie cez hlavné vlákno k jadru servera. */
import { parentPort, workerData } from 'node:worker_threads';

const memory = new Map(Object.entries(workerData.storage || {}));
globalThis.localStorage = {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => { memory.set(key, String(value)); },
    removeItem: (key) => memory.delete(key)
};
globalThis.window = new EventTarget();
globalThis.document = Object.assign(new EventTarget(), { visibilityState: 'visible', documentElement: { dataset: {}, style: { setProperty: () => {} } } });
globalThis.location = { origin: 'http://localhost:8787', pathname: '/', search: '', hash: '' };

let signal = true;
let sockets = 0;
const open = new Map();
globalThis.WebSocket = class {
    constructor(url) {
        sockets += 1;
        this.id = sockets;
        this.readyState = 0;
        open.set(this.id, this);
        if (signal) parentPort.postMessage({ type: 'open', id: this.id, url });
        else setTimeout(() => this.lost(1006), 5);
    }
    lost(code) {
        if (this.readyState === 3) return;
        this.readyState = 3;
        open.delete(this.id);
        this.onclose?.({ code });
    }
    send(text) { if (signal) parentPort.postMessage({ type: 'text', id: this.id, text }); }
    close() { this.readyState = 3; open.delete(this.id); parentPort.postMessage({ type: 'close', id: this.id }); }
};
let requests = 0;
const answers = new Map();
globalThis.fetch = (url, { body } = {}) => new Promise((resolve, reject) => {
    if (!signal) { reject(new Error('offline')); return; }
    requests += 1;
    answers.set(requests, (answer) => resolve({ json: async () => answer }));
    parentPort.postMessage({ type: 'fetch', id: requests, path: new URL(url).pathname, body: body ? JSON.parse(body) : null });
});

const app = {
    characters: await import('../src/state/characters.js'),
    party: await import('../src/state/party.js'),
    actions: await import('../src/state/actions/party.js'),
    time: await import('../src/state/actions/time.js'),
    journey: await import('../src/state/actions/journey.js'),
    hold: await import('../src/state/actions/stronghold.js'),
    chronicle: await import('../src/state/chronicle.js'),
    weather: await import('../src/state/weather.js'),
    effects: await import('../src/state/actions/effects.js'),
    gear: await import('../src/state/actions/gear.js'),
    ui: await import('../src/state/ui.js'),
    memory,
    /* Signál telefónu: bez neho sa správy strácajú a spojenie padne. */
    setSignal: (on) => {
        signal = on;
        if (!on) [...open.values()].forEach(socket => { parentPort.postMessage({ type: 'close', id: socket.id }); socket.lost(1006); });
        else window.dispatchEvent(new Event('online'));
    }
};
app.characters.loadCharacters();
app.actions.initParty();

parentPort.on('message', async ({ type, id, text, code, answer, source, args }) => {
    const socket = open.get(id);
    if (type === 'opened') { if (socket) { socket.readyState = 1; socket.onopen?.(); } return; }
    if (type === 'text') { socket?.onmessage?.({ data: text }); return; }
    if (type === 'closed') { socket?.lost(code); return; }
    if (type === 'fetched') { answers.get(id)(answer); answers.delete(id); return; }
    try {
        const value = await (0, eval)(`(${source})`)(app, ...args);
        parentPort.postMessage({ type: 'done', id, value: value === undefined ? null : JSON.parse(JSON.stringify(value)) });
    } catch (error) {
        parentPort.postMessage({ type: 'done', id, error: error.stack || String(error) });
    }
});
parentPort.postMessage({ type: 'ready' });
