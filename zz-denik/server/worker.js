/* Vstupné dvere na Cloudflare: web appky, /api a živé spojenie na jednej adrese.
   Každá družina je jeden Durable Object s vlastnou databázou SQLite. Pravidlá sú
   v party.js, tu je len napojenie na Cloudflare. */
import { DurableObject } from 'cloudflare:workers';
import { isPartyId, randomCode } from '../src/party/code.js';
import { Party } from './party.js';

const COUNTER = '#count';
const roomOf = (env, id) => env.PARTY.get(env.PARTY.idFromName(id));

const wrap = (ws) => ({
    key: ws,
    open: ws.readyState === WebSocket.OPEN,
    get: () => ws.deserializeAttachment(),
    set: (value) => { try { ws.serializeAttachment(value); } catch { /* už zavretý */ } },
    send: (message) => { try { ws.send(JSON.stringify(message)); } catch { /* už zavretý */ } },
    close: (code, reason) => { try { ws.close(code, reason); } catch { /* už zavretý */ } }
});

export class PartyRoom extends DurableObject {
    constructor(ctx, env) {
        super(ctx, env);
        const { sql } = ctx.storage;
        // „ping“ vybaví Cloudflare sám, spiacu družinu nebudí.
        ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
        this.party = new Party({
            db: {
                all: (query, ...values) => sql.exec(query, ...values).toArray(),
                run: (query, ...values) => { sql.exec(query, ...values); },
                tx: (action) => ctx.storage.transactionSync(action),
                wipe: () => {
                    ['log', 'away', 'docs', 'keys', 'members', 'meta'].forEach(table => sql.exec(`DROP TABLE IF EXISTS ${table}`));
                    ctx.waitUntil(roomOf(env, COUNTER).discount());
                }
            },
            sockets: () => ctx.getWebSockets().map(wrap)
        });
    }

    found(input) { return this.party.found(input); }
    peek(input) { return this.party.peek(input); }
    enter(input) { return this.party.enter(input); }

    /* Jeden objekt so zvláštnym menom počíta založené družiny, aby cudzí človek
       nezaplnil bezplatné úložisko. */
    async count(limit) {
        const count = (await this.ctx.storage.get('count')) || 0;
        if (count >= limit) return false;
        await this.ctx.storage.put('count', count + 1);
        return true;
    }
    async discount() { await this.ctx.storage.put('count', Math.max(0, ((await this.ctx.storage.get('count')) || 0) - 1)); }

    fetch() {
        const { 0: client, 1: server } = new WebSocketPair();
        this.ctx.acceptWebSocket(server);
        return new Response(null, { status: 101, webSocket: client });
    }

    webSocketMessage(ws, message) { return this.party.message(wrap(ws), message); }
    webSocketClose(ws) {
        const socket = wrap(ws);
        this.party.closed(socket);
        // Bez odpovede by odchádzajúci čakal na zavretie desať sekúnd.
        socket.close(1000);
    }
    webSocketError(ws) { this.party.closed(wrap(ws)); }
}

/* Nainštalovaná appka volá z inej adresy než web. Nič sa nepovoľuje cez cookies,
   všetko stojí na kóde v tele správy, preto smie prísť odkiaľkoľvek. */
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Max-Age': '86400' };
const reply = (body, status = 200) => Response.json(body, { status, headers: { ...CORS, 'Cache-Control': 'no-store' } });
const STATUS = { unknown: 404, late: 410, slow: 429, crowded: 409, exists: 409, full: 507 };
const answer = (result) => reply(result, result.error ? STATUS[result.error] || 400 : 200);

const readBody = async (request) => {
    try {
        const body = await request.json();
        return body !== null && typeof body === 'object' && !Array.isArray(body) ? body : null;
    } catch {
        return null;
    }
};

const api = async (request, env, path) => {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (path === '/api/health') return reply({ ok: true });
    const [, id = null, action = null] = path.match(/^\/api\/party(?:\/([^/]+)\/(live|peek|enter))?$/) || [null, undefined];
    if (id === undefined) return reply({ error: 'unknown' }, 404);
    if (id !== null && !isPartyId(id)) return reply({ error: 'unknown' }, 404);
    if (action === 'live') {
        if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return reply({ error: 'websocket' }, 426);
        return roomOf(env, id).fetch(request);
    }
    if (request.method !== 'POST') return reply({ error: 'method' }, 405);
    const body = await readBody(request);
    if (!body) return reply({ error: 'body' }, 400);
    if (action) return answer(await roomOf(env, id)[action](body));
    if (!(await roomOf(env, COUNTER).count(Number(env.MAX_PARTIES) || 20))) return answer({ error: 'full' });
    const party = randomCode();
    return answer(await roomOf(env, party).found({ ...body, id: party }));
};

export default {
    async fetch(request, env) {
        const { pathname } = new URL(request.url);
        if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
        try {
            return await api(request, env, pathname);
        } catch (error) {
            // Vyčerpaný denný limit alebo chyba servera; appka hrá ďalej zo svojho úložiska.
            console.error('Požiadavka zlyhala', error);
            return reply({ error: 'failed' }, 503);
        }
    }
};
