/* Hotová družina na skutočných zariadeniach: Radka ju založila, Borek hrá, Petr je
   Vypravěč bez postavy. Spoločné pre party.play.test.js a party.games.test.js. */
import assert from 'node:assert/strict';
import { createTable } from './party.devices.js';

export const tables = [];
export const stopTables = () => Promise.all(tables.splice(0).map(({ stop }) => stop()));

export const makeHero = (name, extra = {}) => ({
    id: name.toLowerCase(), name, kin: 'Člověk',
    attributes: Object.fromEntries(['strength', 'agility', 'wits', 'empathy'].map(id => [id, { current: 3, max: 4 }])),
    ...extra
});
/* Zariadenie s jednou postavou. */
export const withHero = async (table, name, extra) => {
    const device = await table.device();
    await device.run(({ characters }, hero) => characters.addCharacter(hero), makeHero(name, extra));
    return device;
};

export const online = (device) => device.until(({ party }) => party.getParty().link === 'online' && !party.getParty().waiting);
export const signal = (device, on) => device.run(({ setSignal }, state) => setSignal(state), on);
export const hero = (device) => device.run(({ characters }) => characters.getChar());

export const createGroup = async (heroes = {}) => {
    const table = createTable();
    tables.push(table);
    const [radka, borek, petr] = [await withHero(table, 'Radka', heroes.radka), await withHero(table, 'Borek', heroes.borek), await table.device()];
    assert.equal(await radka.run(({ actions }) => actions.foundParty({ server: 'http://localhost:8787', name: 'Havrani', player: 'Radka', chars: ['radka'] })), null);
    await online(radka);
    const codes = await radka.run(({ party, actions }) => { const { join, dmCode } = party.getParty(); return { join: actions.inviteFor(join).web, dm: actions.inviteFor(dmCode).web }; });
    const enter = (device, link, name, chars) => device.run(async ({ actions }, link, name, chars) => {
        const [server, hash] = link.split('/#pozvanka=');
        const code = hash.replace(/-/g, '');
        return actions.enterParty({ server, party: code.slice(0, 8), secret: code.slice(8), name, chars });
    }, link, name, chars);
    assert.equal(await enter(borek, codes.join, 'Borek', ['borek']), null);
    assert.equal(await enter(petr, codes.dm, 'Petr', []), null);
    await Promise.all([radka, borek, petr].map(online));
    const me = async (device) => device.run(({ party }) => party.getParty().me);
    return { table, radka, borek, petr, enter, codes, docs: { radka: `char:${await me(radka)}:radka`, borek: `char:${await me(borek)}:borek` } };
};
/* Druhé zariadenie toho istého hráča. */
export const addTablet = async ({ table, radka, enter }) => {
    const tablet = await table.device();
    const { web } = await radka.run(({ actions }) => actions.makeInvite('pair'));
    assert.equal(await enter(tablet, web, '', []), null);
    await tablet.until(({ characters }) => characters.getChar().name === 'Radka');
    await online(tablet);
    return tablet;
};
