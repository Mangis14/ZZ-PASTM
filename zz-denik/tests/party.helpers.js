/* Družina bez siete: skutočné jadro servera nad SQLite v pamäti a zásuvky,
   ktoré si pamätajú, čo cez ne prešlo. */
import { DatabaseSync } from 'node:sqlite';
import { Party } from '../server/party.js';
import { PROTOCOL } from '../src/party/protocol.js';

export const database = () => {
    let db = new DatabaseSync(':memory:');
    const api = {
        all: (sql, ...values) => db.prepare(sql).all(...values).map(row => ({ ...row })),
        run: (sql, ...values) => { api.writes += 1; db.prepare(sql).run(...values); },
        tx: (action) => {
            db.exec('BEGIN');
            try {
                const result = action();
                db.exec('COMMIT');
                return result;
            } catch (error) {
                db.exec('ROLLBACK');
                throw error;
            }
        },
        wipe: () => { db = new DatabaseSync(':memory:'); },
        writes: 0
    };
    return api;
};

export const createServer = () => {
    const db = database();
    const sockets = new Set();
    const server = { db, sockets, clock: 1_700_000_000_000 };
    const boot = () => { server.party = new Party({ db, sockets: () => [...sockets], now: () => { server.clock += 1; return server.clock; } }); };
    boot();
    /* Uspatie: pamäť zmizne, databáza a otvorené zásuvky ostanú. */
    server.sleep = boot;
    server.socket = (onMessage = () => {}) => {
        const socket = {
            open: true, data: null, sent: [], raw: [], closed: null,
            get: () => socket.data,
            set: (value) => { socket.data = value === null ? null : structuredClone(value); },
            send: (message) => {
                if (!socket.open) return;
                const text = JSON.stringify(message);
                socket.raw.push(text);
                socket.sent.push(JSON.parse(text));
                onMessage(JSON.parse(text));
            },
            close: (code, reason) => { socket.open = false; socket.closed = { code, reason }; sockets.delete(socket); socket.onClose?.({ code, reason }); },
            /* Klient sa odpojil sám. */
            leave: () => { socket.open = false; sockets.delete(socket); server.party.closed(socket); }
        };
        socket.key = socket;
        sockets.add(socket);
        return socket;
    };
    return server;
};

/* Pripojený hráč: `ask` pošle správu a vráti odpoveď na ňu. */
export const connect = async (server, { token }, { known = {}, log = {} } = {}) => {
    const socket = server.socket();
    let counter = 0;
    const client = {
        socket,
        send: (message) => server.party.message(socket, JSON.stringify(message)),
        ask: async (message) => {
            counter += 1;
            await client.send({ ...message, n: counter });
            return socket.sent.find(({ n }) => n === counter);
        },
        got: (type) => socket.sent.filter(({ t }) => t === type),
        clear: () => { socket.sent.length = 0; socket.raw.length = 0; }
    };
    await client.send({ t: 'hello', v: PROTOCOL, token, known, log });
    [client.welcome] = client.got('welcome');
    client.me = client.welcome?.me;
    return client;
};

export const PARTY = 'K7QM29XT';
/* Družina s Vypravěčem Petrom a hráčmi Radkou a Borkom. */
export const createGroup = async () => {
    const server = createServer();
    const founded = await server.party.found({ id: PARTY, name: 'Havrani', player: 'Radka', world: { day: 3, quarter: 1 } });
    const radka = await connect(server, founded);
    const borek = await connect(server, await server.party.enter({ secret: radka.welcome.party.join, name: 'Borek' }));
    const petr = await connect(server, await server.party.enter({ secret: radka.welcome.party.dm, name: 'Petr' }));
    [radka, borek, petr].forEach(client => client.clear());
    return { server, founded, radka, borek, petr };
};
