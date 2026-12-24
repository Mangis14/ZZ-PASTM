/* Živé spojenie so serverom družiny. Samo sa vracia: po výpadku signálu,
   po uspaní telefónu aj po aktualizácii servera. */
const RETRY = [400, 1000, 2000, 4000, 8000, 15000, 30000];
const PING_EVERY = 25000;
const PONG_WITHIN = 8000;
/* Server si vypýtal nové pripojenie (zmenila sa rola). */
const AGAIN = 4205;

/* hello() → prvá správa; onMessage(správa); onState('connecting' | 'offline').
   Dnu sme, až keď príde `welcome`; `bye` znamená, že sa už vracať nemáme. */
export const createLink = ({ url, hello, onMessage, onState, Socket = globalThis.WebSocket, random = Math.random }) => {
    let socket = null;
    let tries = 0;
    let retry = null;
    let beat = null;
    let doubt = null;
    let running = false;

    const quiet = () => { clearInterval(beat); clearTimeout(doubt); beat = null; doubt = null; };

    const drop = () => {
        quiet();
        const old = socket;
        socket = null;
        if (!old) return;
        old.onopen = null;
        old.onmessage = null;
        old.onclose = null;
        old.onerror = null;
        try { old.close(); } catch { /* už zavretý */ }
    };

    const later = (delay = RETRY[Math.min(tries, RETRY.length - 1)] * (0.7 + random() * 0.6)) => {
        clearTimeout(retry);
        tries += 1;
        retry = setTimeout(open, delay);
    };

    const failed = (code) => {
        drop();
        if (!running) return;
        onState('offline');
        later(code === AGAIN ? 0 : undefined);
    };

    /* Zásuvka vie vyzerať otvorená dlho po tom, čo signál zmizol. */
    const ping = (within = PONG_WITHIN) => {
        if (doubt || socket?.readyState !== 1) return;
        socket.send('ping');
        doubt = setTimeout(failed, within);
    };

    const open = () => {
        clearTimeout(retry);
        retry = null;
        drop();
        if (!running) return;
        onState('connecting');
        try {
            socket = new Socket(url);
        } catch {
            failed();
            return;
        }
        doubt = setTimeout(failed, PONG_WITHIN * 2);
        socket.onopen = () => socket.send(JSON.stringify(hello()));
        socket.onmessage = ({ data }) => {
            clearTimeout(doubt);
            doubt = null;
            if (data === 'pong') return;
            let message = null;
            try {
                message = JSON.parse(data);
            } catch {
                return;
            }
            if (message.t === 'welcome') {
                tries = 0;
                beat ||= setInterval(ping, PING_EVERY);
            }
            if (message.t === 'bye') stop();
            onMessage(message);
        };
        socket.onclose = ({ code }) => failed(code);
        socket.onerror = () => { /* hneď po ňom príde onclose */ };
    };

    const stop = () => {
        running = false;
        clearTimeout(retry);
        retry = null;
        drop();
    };

    return {
        start: () => { if (!running) { running = true; tries = 0; open(); } },
        stop,
        /* Nezhoda s tým, čo tvrdí server: začni odznova. */
        again: () => { if (running) failed(AGAIN); },
        send: (message) => {
            if (socket?.readyState !== 1) return false;
            socket.send(JSON.stringify(message));
            // Server odpovie na každú správu; ticho znamená, že sme bez signálu.
            doubt ||= setTimeout(failed, PONG_WITHIN);
            return true;
        },
        /* Zariadenie hlási stratu signálu: over to hneď. */
        check: () => {
            if (!running || retry) return;
            clearTimeout(doubt);
            doubt = null;
            ping(1500);
        },
        /* Návrat do appky alebo signál je späť: nečakaj na ďalší pokus. */
        nudge: () => {
            if (!running) return;
            if (retry) { tries = 0; open(); } else ping(4000);
        }
    };
};
