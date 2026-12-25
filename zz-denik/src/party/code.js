/* Kódy pozvánok: 8 znakov je číslo družiny, 8 znakov tajomstvo. Abeceda je bez
   písmen, ktoré sa pri diktovaní mýlia (I, L, O, U). */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const PART = 8;
const HASH = 'pozvanka';

export const randomCode = (length = PART) => (
    [...crypto.getRandomValues(new Uint8Array(length))].map(byte => ALPHABET[byte % 32]).join('')
);

const tidy = (text) => String(text || '').toUpperCase().replace(/[\s\-–—_.]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
const isCode = (text) => [...text].every(sign => ALPHABET.includes(sign));

export const readCode = (text) => {
    const code = tidy(text);
    return code.length === 2 * PART && isCode(code) ? { party: code.slice(0, PART), secret: code.slice(PART) } : null;
};
export const isPartyId = (text) => typeof text === 'string' && text.length === PART && isCode(text);
export const sayCode = ({ party, secret }) => `${party}${secret}`.match(/.{4}/g).join('-');

/* Môj počítač alebo domáca sieť. */
const isLocal = (host) => /(^|\.)localhost$/.test(host)
    || (/^\d+\.\d+\.\d+\.\d+$/.test(host) && /^(127|10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(host));
/* Adresa servera: bez lomky na konci, bez cesty. Na vlastnom počítači stačí http. */
export const readServer = (text) => {
    const raw = String(text || '').trim();
    if (!raw) return null;
    try {
        const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
        const local = isLocal(url.hostname);
        if (url.protocol === 'http:' && !local) return null;
        return local || url.hostname.includes('.') ? url.origin : null;
    } catch {
        return null;
    }
};

/* Adresa, ako ju človek spozná. */
export const hostOf = (server) => String(server || '').replace(/^https?:\/\//, '');

/* Kód je za mriežkou: tú časť adresy prehliadač nikam neposiela. */
export const inviteLink = (server, code) => `${server}/#${HASH}=${sayCode(code)}`;
/* Ten istý odkaz pre nainštalovanú appku. */
export const appLink = (scheme, server, code) => `${scheme}://${HASH}?server=${encodeURIComponent(server)}&kod=${sayCode(code)}`;

/* Prečíta celý odkaz, správu s odkazom aj samotný kód. `server` je null, keď
   ho text neobsahuje. */
export const readInvite = (text) => {
    const raw = String(text || '').trim();
    const web = raw.match(/(https?:\/\/[^\s#?]+)\S*#pozvanka=([0-9A-Za-z-]+)/i);
    if (web) {
        const code = readCode(web[2]);
        const server = readServer(web[1]);
        return code && server ? { ...code, server } : null;
    }
    const app = raw.match(/:\/\/pozvanka\/?\?(\S+)/i);
    if (app) {
        const query = new URLSearchParams(app[1]);
        const code = readCode(query.get('kod'));
        const server = readServer(query.get('server'));
        return code && server ? { ...code, server } : null;
    }
    const code = readCode(raw) || readCode(raw.match(/(?:[0-9A-Za-z]{4}[-–\s]?){3}[0-9A-Za-z]{4}/)?.[0]);
    return code ? { ...code, server: null } : null;
};
