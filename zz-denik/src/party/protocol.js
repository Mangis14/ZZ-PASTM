/* Na čom sa appka a server musia zhodnúť. */

/* Verzia reči. Zvýš ju, keď si staršia appka s novým serverom prestane rozumieť. */
export const PROTOCOL = 1;

export const LIMITS = {
    members: 12, chars: 6, // ľudí v družine a postáv na človeka
    doc: 300_000, runs: 40, log: 400, // znakov v liste, spustení appky pamätaných pri liste, riadkov kroniky
    text: 2000, name: 40,
    guesses: 20, // zlých kódov za desať minút
    pair: 15 * 60_000, back: 24 * 60 * 60_000 // platnosť kódu na ďalšie zariadenie a na návrat
};

/* Kľúč zápisu: spustenie appky a poradie zápisu v ňom. Zápisy do jedného listu
   idú za sebou, preto stačí vedieť, kam sa ktoré spustenie dostalo. */
export const saveKey = (run, count) => `${run}.${count}`;
const readKey = (key) => {
    const [, run, count] = String(key).match(/^(\w{1,16})\.(\d{1,12})$/) || [];
    return run ? { run, count: Number(count) } : null;
};
export const noteSave = (saves, key) => {
    const { run, count } = readKey(key) || {};
    return run ? [...saves.filter(([known]) => known !== run), [run, count]].slice(-LIMITS.runs) : saves;
};
export const hasSave = (saves, key) => {
    const { run, count } = readKey(key) || {};
    return saves.some(([known, reached]) => known === run && reached >= count);
};

/* Dokument postavy: `char:<hráč>:<postava v jeho zariadení>`. */
const CHAR = /^char:([0-9A-Z]{6}):([\w.-]{1,64})$/;
export const charDoc = (member, id) => `char:${member}:${id}`;
export const readCharDoc = (doc) => {
    const [, member, id] = String(doc).match(CHAR) || [];
    return member ? { member, id } : null;
};
