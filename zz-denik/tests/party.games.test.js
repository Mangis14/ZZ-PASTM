/* Náhodné hry na skutočných zariadeniach. Hráči naraz míňajú, dávajú si veci, strácajú
   signál, berú postavy z družiny a späť. Na konci musia mať všetci to isté a nič sa
   nesmie stratiť ani zdvojiť.

   Viac hier:   GAMES=100 node --test tests/party.games.test.js
   Jedna znova: SEED=17 node --test tests/party.games.test.js (vypíše aj ťahy) */
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { same } from '../src/party/merge.js';
import { isEmptyItem } from '../src/utils/gear.js';
import { itemQty } from '../src/utils/items.js';
import { moneyToCopper } from '../src/utils/money.js';
import { addTablet, createGroup, makeHero, online, signal, stopTables } from './party.group.js';

after(stopTables);

const STEPS = 90;
const PILE = 12;
const PURSE = { gold: 5, silver: 5, copper: 50 };
const pause = (ms) => new Promise(next => { setTimeout(next, ms); });
const createDice = (seed) => {
    let state = (seed * 2654435761) % 4294967296;
    const roll = () => { state = (state * 1664525 + 1013904223) % 4294967296; return state / 4294967296; };
    return { roll, pick: (list) => list[Math.floor(roll() * list.length)] };
};
const kit = (who) => ({
    money: PURSE,
    inventory: [
        ...['weapon', 'gear', 'weapon', 'armor', 'helmet'].map((kind, index) => ({ id: `${who}${index}`, name: `Vec ${who}${index}`, kind, weight: 1 })),
        { id: `${who}p`, name: 'Mast', qty: PILE, weight: 0 }
    ],
    mounts: [{ type: 'kun', name: 'Kůň', inventory: [] }]
});

/* Ťahy hráča. Bežia v zariadení: `roll` je číslo z kocky, `to` náhodná postava alebo
   truhla. Vrátia, čo pri tom pribudlo alebo ubudlo, aby sa to dalo na konci spočítať. */
const MOVES = {
    vule: ({ characters }, { roll }) => { characters.updateChar(char => ({ ...char, willpower: Math.floor(roll * 10) }), { label: 'Vůle' }); },
    poznamka: ({ characters }, { roll }) => { characters.updateChar(char => ({ ...char, notes: `${char.notes || ''}\n${roll}` }), { label: 'Poznámka' }); },
    utrata: ({ characters }, { roll }) => {
        const spent = 1 + Math.floor(roll * 5);
        if (characters.getChar().money.copper < spent) return null;
        characters.updateChar(char => ({ ...char, money: { ...char.money, copper: char.money.copper - spent } }), { label: 'Útrata' });
        return { spent };
    },
    mast: ({ characters }) => {
        const pile = characters.getChar().inventory.find(({ name }) => name === 'Mast');
        if (!pile) return null;
        characters.updateChar(char => ({ ...char, inventory: char.inventory.map(item => (item === pile ? { ...pile, qty: pile.qty - 1 } : item)).filter(({ qty }) => qty !== 0) }), { label: 'Mast' });
        return { used: 1 };
    },
    doRuky: ({ characters, gear }, { roll }) => {
        const list = characters.getChar().inventory.filter(({ kind }) => ['weapon', 'armor', 'helmet'].includes(kind));
        if (list.length > 0) gear.equipFromPack(list[Math.floor(roll * list.length)].id);
    },
    zRuky: ({ characters, gear }) => {
        const index = characters.getChar().weapons.findIndex(({ name }) => name);
        if (index >= 0) gear.unequip({ slot: 'weapons', index });
    },
    naKona: ({ characters }, { roll }) => {
        const { inventory: pack, mounts: [horse] } = characters.getChar();
        const list = roll < 0.5 ? pack : horse.inventory;
        const item = list[Math.floor(roll * 7919) % list.length];
        if (!item) return;
        const [from, to] = [list.filter(other => other !== item), [...(roll < 0.5 ? horse.inventory : pack), item]];
        characters.updateChar(char => ({ ...char, inventory: roll < 0.5 ? from : to, mounts: [{ ...horse, inventory: roll < 0.5 ? to : from }] }), { label: 'Náklad' });
    },
    dar: async ({ characters, actions, party }, { roll, to }) => {
        const { id, inventory, weapons } = characters.getChar();
        const list = [...inventory, ...weapons].filter(({ name }) => name);
        const item = list[Math.floor(roll * list.length)];
        if (!item || party.docOfChar(id) === to || !party.sharesParty(id)) return;
        await actions.giveItem({ from: party.docOfChar(id), to, item, qty: 1 + (Math.floor(roll * 7919) % (item.qty || 1)) });
    },
    mince: async ({ characters, actions, party }, { roll, to }) => {
        const { id } = characters.getChar();
        if (party.docOfChar(id) !== to && party.sharesParty(id)) await actions.giveCoins({ from: party.docOfChar(id), to, copper: 1 + Math.floor(roll * 9) });
    },
    zTruhly: async ({ characters, actions, party }, { roll }) => {
        const { id } = characters.getChar();
        const { inventory } = party.getParty().shared.stash;
        const item = inventory[Math.floor(roll * inventory.length)];
        if (item && party.sharesParty(id)) await actions.giveItem({ from: 'stash', to: party.docOfChar(id), item });
    },
    drevo: ({ characters, hold, party }, { roll }) => {
        const { id, stronghold } = characters.getChar();
        const wood = 1 + Math.floor(roll * 5);
        if (!stronghold?.shared || !party.sharesParty(id)) return null;
        hold.setStore('Dřevo', (stronghold.stores['Dřevo'] || 0) + wood);
        return { wood };
    },
    ctvrtden: ({ time }) => { time.nextQuarter(); },
    precASpat: ({ characters, actions, party }) => {
        const { id } = characters.getChar();
        if (party.sharesParty(id)) actions.takeCharAway(id); else actions.bringChar(id);
    },
    krokSpat: ({ characters }) => {
        const purse = () => { const { gold, silver, copper } = characters.getChar().money; return gold * 100 + silver * 10 + copper; };
        const before = purse();
        characters.undo();
        return { spent: before - purse() };
    },
    // Aj Vypravěč:
    korist: async ({ actions }, { name }) => { await actions.addLoot({ to: 'stash', thing: { name, weight: 1 } }); },
    podiel: async ({ actions }, { roll }) => { const copper = 20 + Math.floor(roll * 30); return await actions.giveCoins({ from: null, to: 'all', copper }) ? { minted: copper } : null; },
    ukol: ({ actions, party }, { roll }) => {
        const { list } = party.getParty().shared.goals;
        if (list.length === 0 || roll < 0.3) actions.saveGoal({ title: `Úkol ${roll}` }); else actions.countGoal(list[Math.floor(roll * list.length)], 1);
    }
};
const FOR_ANYONE = ['korist', 'podiel', 'ukol'];

/* Čo sa v tejto hre nedá spočítať presne: tá istá útrata z telefónu aj tabletu platí raz
   a krok späť vracia aj masť a drevo. */
const KINDS = [
    { name: 'krok späť', leave: [], uncounted: ['used', 'wood'] },
    { name: 'telefón aj tablet', tablet: true, leave: ['krokSpat', 'utrata'], uncounted: ['used'] },
    { name: 'všetko sa ráta', leave: ['krokSpat'], uncounted: [] }
];

const thingsIn = ({ inventory = [], weapons = [], armor, helmet, shield, mounts = [] }) => (
    [...inventory, ...weapons, armor, helmet, shield, ...mounts.flatMap(mount => mount.inventory)].filter(item => item && !isEmptyItem(item))
);

const play = async (seed) => {
    const { roll, pick } = createDice(seed);
    const kind = KINDS[seed % KINDS.length];
    const group = await createGroup({ radka: kit('r'), borek: kit('b') });
    const { table, radka, borek, petr } = group;
    await borek.run(({ characters, actions }, second) => { characters.addCharacter(second); actions.bringChar('druha'); }, makeHero('Druha', kit('d')));
    // Do tvrze prispejú hneď dvaja, inak by ju Radka mohla krokom späť odvolať.
    await radka.run(({ hold }) => { hold.foundStronghold({ name: 'Tvrz' }); });
    await borek.until(({ characters }) => characters.getChar().stronghold);
    const sum = { spent: 0, used: 0, minted: 0, ...await borek.run(MOVES.drevo, { roll: 0 }) };
    await radka.until(({ characters }) => characters.getChar().stronghold.stores['Dřevo']);
    const devices = { radka, borek, petr, ...(kind.tablet ? { tablet: await addTablet(group) } : {}) };
    for (const device of [radka, borek]) await online(device);
    const docs = { ...group.docs, druha: group.docs.borek.replace(/borek$/, 'druha') };
    const moves = Object.keys(MOVES).filter(move => !kind.leave.includes(move));
    const on = Object.fromEntries(Object.keys(devices).map(name => [name, true]));
    const played = [];

    /* Čo sa deje okolo hráčov. */
    const EVENTS = {
        signal: async (name) => { on[name] = !on[name]; await signal(devices[name], on[name]); },
        server: async () => { table.server.sleep(); },
        chvila: async () => { await pause(Math.floor(roll() * 700)); },
        druhaPostava: async () => { await borek.run(({ characters }) => { characters.openCharacter(characters.getChar().id === 'borek' ? 'druha' : 'borek'); }); }
    };
    for (let step = 0; step < STEPS; step += 1) {
        const name = pick(Object.keys(devices));
        const move = pick([...(name === 'petr' ? FOR_ANYONE : moves), ...Object.keys(EVENTS)]);
        const dice = { roll: roll(), to: pick([...Object.values(docs), 'stash']), name: `Kořist ${step}` };
        const change = EVENTS[move] ? await EVENTS[move](name) : await devices[name].run(MOVES[move], dice);
        Object.entries(change || {}).forEach(([key, value]) => { sum[key] += value; });
        played.push(`${name} ${move} ${dice.roll.toFixed(3)} ${dice.to} ${JSON.stringify(change ?? null)}`);
    }

    // Všetci sa vrátia, aj postavy, a dobehne, čo je na ceste.
    for (const device of Object.values(devices)) { await signal(device, true); await online(device); }
    for (const device of Object.values(devices)) {
        await device.run(({ characters, actions, party }) => { Object.keys(characters.getSaved()).filter(id => !party.getParty().chars.includes(id)).forEach(id => actions.bringChar(id)); });
        await online(device);
    }
    // Posledná zmena sa uloží po 400 ms a odíde o ďalších 120 ms, preto jeden oneskorený
    // zápis nič neznamená. Keď ich server dostáva stále, zariadenia sa o niečo preťahujú;
    // jedno kolo je dlhšie než zmena tam aj späť.
    let quiet = false;
    for (let round = 0; round < 5 && !quiet; round += 1) {
        const { writes } = table.server.db;
        await pause(1100);
        for (const device of Object.values(devices)) await online(device);
        quiet = table.server.db.writes === writes;
    }

    const wrong = [];
    const check = (what, fine) => { if (!fine) wrong.push(what); };
    check('server v pokoji stále zapisuje', quiet);
    const known = Object.fromEntries(['card', 'world', 'goals', 'stash', 'hold', ...Object.values(docs)].map(doc => [doc, table.body(doc)]));
    for (const [name, device] of Object.entries(devices)) {
        const { shared, saved } = await device.run(({ party, characters }) => ({ shared: party.getParty().shared, saved: characters.getSaved() }));
        ['card', 'world', 'goals', 'stash', 'hold'].forEach(doc => check(`${name}: ${doc} nie je ako na serveri`, same(shared[doc], known[doc])));
        Object.entries(saved).forEach(([id, char]) => {
            check(`${name}: zbytočná kópia ${char.name}`, docs[id]);
            const { id: _id, lastSaved: _saved, stronghold, ...body } = char;
            check(`${name}: ${id} nie je ako na serveri`, same(body, known[docs[id]]));
            check(`${name}: ${id} má starú tvrz`, same(stronghold?.stores, known.hold.stores));
        });
    }
    const owners = [...Object.values(docs), 'stash'].map(doc => known[doc] || {});
    const counts = {};
    owners.flatMap(thingsIn).forEach(item => { counts[item.name] = (counts[item.name] || 0) + itemQty(item); });
    const { Mast: balm = 0, ...rest } = counts;
    ['r', 'b', 'd'].forEach(who => [0, 1, 2, 3, 4].forEach(index => check(`Vec ${who}${index} sa stratila`, rest[`Vec ${who}${index}`])));
    Object.entries(rest).forEach(([name, count]) => check(`${name} je ${count}×`, count === 1));
    const counted = (key, have, want) => check(`${key}: ${have} namiesto ${want}`, kind.uncounted.includes(key) || have === want);
    counted('used', balm, 3 * PILE - sum.used);
    counted('wood', known.hold.stores['Dřevo'] || 0, sum.wood);
    counted('coins', owners.reduce((all, { money }) => all + moneyToCopper(money || {}), 0), 3 * moneyToCopper(PURSE) + sum.minted - sum.spent);
    await stopTables();
    if (process.env.SEED) console.log(played.join('\n'));
    assert.deepEqual(wrong, [], `hra ${seed} (${kind.name})`);
};

const { SEED, GAMES } = process.env;
const seeds = SEED ? [Number(SEED)] : Array.from({ length: Number(GAMES) || KINDS.length }, (_, index) => index + 1);
test('náhodné hry: všetci majú to isté a nič sa nestratí ani nezdvojí', async (t) => {
    for (const seed of seeds) await t.test(`hra ${seed}`, () => play(seed));
});
