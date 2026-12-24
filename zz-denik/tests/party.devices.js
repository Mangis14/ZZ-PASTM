/* Celá družina v teste: jadro servera v hlavnom vlákne a zariadenia hráčov, každé
   so skutočným stavom appky vo svojom vlákne (party.device.js). */
import { Worker } from 'node:worker_threads';
import { randomCode } from '../src/party/code.js';
import { createServer } from './party.helpers.js';

export const createTable = () => {
    let server = createServer();
    const devices = [];
    let party = null;
    const http = async (path, body) => {
        if (path === '/api/health') return { ok: true };
        if (path === '/api/party') { party = randomCode(); return server.party.found({ ...body, id: party }); }
        const [, , , id, action] = path.split('/');
        return id === party ? server.party[action](body) : { error: 'unknown' };
    };
    const device = (storage = {}) => new Promise((resolve, reject) => {
        const worker = new Worker(new URL('./party.device.js', import.meta.url), { workerData: { storage } });
        const sockets = new Map();
        const waiting = new Map();
        let count = 0;
        let chain = Promise.resolve();
        const unit = {
            /* Spustí funkciu vo vlákne zariadenia; dostane moduly appky a `args`. */
            run: (action, ...args) => new Promise((done, failed) => {
                count += 1;
                waiting.set(count, { done, failed });
                worker.postMessage({ type: 'run', id: count, source: action.toString(), args });
            }),
            /* Čaká, kým `check` vo vlákne nevráti niečo pravdivé. */
            until: async (check, ...args) => {
                for (let attempt = 0; attempt < 200; attempt += 1) {
                    const value = await unit.run(check, ...args);
                    if (value) return value;
                    await new Promise(next => { setTimeout(next, 20); });
                }
                throw new Error(`Nestalo sa: ${check}`);
            },
            stop: () => worker.terminate()
        };
        worker.on('error', reject);
        worker.on('message', (message) => {
            const { type, id, text, path, body, value, error } = message;
            if (type === 'ready') { devices.push(unit); resolve(unit); return; }
            if (type === 'done') {
                const { done, failed } = waiting.get(id);
                waiting.delete(id);
                if (error) failed(new Error(error)); else done(value);
                return;
            }
            // Ako po skutočnej sieti: správy jedna po druhej, v poradí, v akom odišli.
            chain = chain.then(async () => {
                if (type === 'open') {
                    const socket = server.socket(sent => worker.postMessage({ type: 'text', id, text: JSON.stringify(sent) }));
                    socket.onClose = ({ code }) => worker.postMessage({ type: 'closed', id, code });
                    sockets.set(id, socket);
                    worker.postMessage({ type: 'opened', id });
                }
                if (type === 'text' && text === 'ping') worker.postMessage({ type: 'text', id, text: 'pong' });
                else if (type === 'text' && sockets.get(id)?.open) await server.party.message(sockets.get(id), text);
                if (type === 'close') { if (sockets.get(id)?.open) sockets.get(id).leave(); sockets.delete(id); }
                if (type === 'fetch') worker.postMessage({ type: 'fetched', id, answer: await http(path, body) });
            });
        });
    });
    /* Server sa presťahoval na iný účet: o družine nič nevie a všetkých odpojí. */
    const move = () => {
        const { sockets } = server;
        server = createServer();
        [...sockets].forEach(socket => socket.close(1006, ''));
    };
    return { get server() { return server; }, move, device, body: (doc) => server.party.open()?.docs.get(doc)?.body, stop: () => Promise.all(devices.map(({ stop }) => stop())) };
};
