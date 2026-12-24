import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createTable } from './party.devices.js';
import { hero, makeHero, online, stopTables, tables, withHero } from './party.group.js';

after(stopTables);

const party = (device) => device.run(({ party }) => { const { shared, chars, log, me } = party.getParty(); return { ...shared, chars, log, me }; });
const time = ({ day, quarter, year, season }) => [day, quarter, year, season];

/* Radka založí Korunných svedkov bez postavy, Borek príde na pozvánku so svojou. */
const createWitnesses = async ({ day } = {}) => {
    const table = createTable();
    tables.push(table);
    const [radka, borek] = [await table.device(), await withHero(table, 'Borek', { day: 6, timeOfDay: 1 })];
    assert.equal(await radka.run(async ({ actions }, at) => {
        const { KORUNNI_SVEDCI: started } = await import('../src/data/korunniSvedci.js');
        return actions.foundStarted({ started, day: at || started.day, server: 'http://localhost:8787', player: 'Radka', dm: true, chars: [] });
    }, day), null);
    await online(radka);
    const { id, join } = await radka.run(({ party }) => { const { id, join } = party.getParty(); return { id, join }; });
    const enter = (device, name, chars) => device.run(({ actions }, input) => actions.enterParty({ server: 'http://localhost:8787', ...input }), { party: id, secret: join, name, chars });
    assert.equal(await enter(borek, 'Borek', ['borek']), null);
    await online(borek);
    await borek.until(({ party }) => party.getParty().shared.tale);
    return { table, radka, borek, enter };
};

test('Korunní svědci: kto príde na pozvánku, má dátum, zimu aj celý príbeh a svoju postavu', async () => {
    const { borek } = await createWitnesses();
    const { card, world, tale, goals, stash, chars } = await party(borek);
    assert.deepEqual([card.name, card.place], ['Korunní svědci', 'Na cestě, kousek od Kostidrti']);
    assert.deepEqual([...time(world), world.calendar], [359, 3, 'winter', 'winter', true]);
    assert.equal(tale.list.length, 107);
    assert.deepEqual([goals.list, stash.inventory, chars], [[], [], ['borek']], 'postavy, úkoly ani veci si družina neprinesie');
    const char = await hero(borek);
    assert.deepEqual([char.day, char.timeOfDay], [359, 3]);
    assert.equal(await borek.run(({ party }) => party.onCalendar('borek')), true);
    // Vlastná kronika postavy si pamätá, že sa vtedy počítalo podľa kalendára.
    const [entry] = await borek.run(({ chronicle }) => { chronicle.logEvent('note', 'Mrzne'); chronicle.flushChronicle(); return chronicle.readChronicle('borek'); });
    assert.deepEqual([entry.day, entry.calendar], [359, true]);
});

test('kto príde bez postavy, tomu nová ide s družinou sama a má jej deň', async () => {
    const { table, radka, enter } = await createWitnesses();
    const petr = await table.device();
    assert.equal(await enter(petr, 'Petr', []), null);
    await online(petr);
    await petr.run(({ characters, actions }, char) => { characters.addCharacter(char); actions.welcomeNew(char.id); }, makeHero('Wyrr', { day: 2 }));
    const char = await hero(petr);
    assert.deepEqual([char.day, char.timeOfDay, (await party(petr)).chars], [359, 3, ['wyrr']]);
    await radka.until(({ party }) => Object.values(party.getParty().views).some(({ body }) => body.name === 'Wyrr'));
});

test('hotová postava zo zálohy starej appky ide rovno k družine: výbavu má svoju, deň spoločný', async () => {
    const { table, radka, enter } = await createWitnesses();
    const petr = await table.device();
    assert.equal(await enter(petr, 'Petr', []), null);
    await online(petr);
    // Celá záloha z verzie 1.8: mapa id → postava, veci ešte bez druhu a s prázdnymi riadkami.
    const old = (id, name) => ({
        ...makeHero(name), id, profession: 'Lovec', timeOfDay: 1, notes: 'Dlužím Radce tři zlaté.', luckUsedThisQuarterDay: false,
        weapons: [{ name: 'Krátký luk', bonus: '+1', damage: '1', range: 'Daleký', weight: 1 }, { name: '', weight: 1 }],
        inventory: [{ name: 'Lano, 10 metrů', weight: 1, qty: 2 }, { name: '', weight: 1 }]
    });
    const backup = JSON.stringify({ 1719999999999: old('1719999999999', 'Wyrr'), 1720000000000: old('1720000000000', 'Zwor') });
    const after = await petr.run(async ({ characters, actions, party, ui }, text) => {
        const { readBackup } = await import('../src/state/backup.js');
        const { characters: found } = readBackup(text);
        actions.bringReady(characters.addCharacter(found.find(({ name }) => name === 'Wyrr')).id);
        return { found: found.length, saved: Object.values(characters.getSaved()).map(({ name }) => name), chars: party.getParty().chars, layer: ui.getUi().layers.at(-1)?.type };
    }, backup);
    assert.deepEqual(after, { found: 2, saved: ['Wyrr'], chars: ['1719999999999'], layer: 'privacy' }, 'druhá postava ostane v zálohe');
    const char = await hero(petr);
    assert.deepEqual([char.day, char.timeOfDay, char.weapons[0].name, char.inventory.map(({ name, qty }) => [name, qty]), char.notes], [359, 3, 'Krátký luk', [['Lano, 10 metrů', 2]], 'Dlužím Radce tři zlaté.']);
    const find = ({ party }) => Object.values(party.getParty().views).find(({ body }) => body.name === 'Wyrr')?.body;
    await radka.until(find);
    const seen = await radka.run(find);
    assert.deepEqual([seen.day, seen.weapons[0].name, seen.inventory.length, seen.notes || null], [359, 'Krátký luk', 1, null], 'poznámky ostanú doma');
});

test('signál vypadne hneď po založení: príbeh prežije reštart appky a dorazí na server neskôr', async () => {
    const table = createTable();
    tables.push(table);
    const before = await table.device();
    const kept = await before.run(async ({ actions, setSignal, memory }) => {
        const { KORUNNI_SVEDCI: started } = await import('../src/data/korunniSvedci.js');
        await actions.foundStarted({ started, day: 350, server: 'http://localhost:8787', player: 'Radka', chars: [] });
        setSignal(false);
        return Object.fromEntries(memory);
    });
    const { card, world } = await party(before);
    assert.deepEqual([card.name, world], ['Korunní svědci', undefined], 'deň pozná až od servera, meno hneď');
    assert.equal(table.body('tale'), undefined);
    await before.stop();
    const after = await table.device(kept);
    await online(after);
    const now = await party(after);
    assert.deepEqual([now.card.name, now.card.place, now.card.timeBy, now.tale.list.length], ['Korunní svědci', 'Na cestě, kousek od Kostidrti', 'all', 107]);
    assert.deepEqual([...time(now.world), now.world.calendar], [350, 3, 'winter', 'winter', true]);
    assert.deepEqual([table.body('tale').list.length, table.body('card').place], [107, now.card.place]);
});

test('príbeh sa dá opraviť aj škrtnúť a dve opravy naraz sa nestratia', async () => {
    const { radka, borek } = await createWitnesses();
    await borek.run(({ setSignal }) => setSignal(false));
    await borek.run(({ actions }) => { actions.editTale('s006', 'Bránili Kotliny celou noc.'); });
    await radka.run(({ actions }) => { actions.editTale('s001', 'Vyrazili ze Zlomeného meče.'); actions.dropTale('s003'); });
    await radka.until(({ party }) => !party.getParty().waiting);
    await borek.run(({ setSignal }) => setSignal(true));
    for (const device of [radka, borek]) {
        await device.until(({ party }) => {
            const texts = new Map(party.getParty().shared.tale.list.map(({ id, text }) => [id, text]));
            return texts.get('s006') === 'Bránili Kotliny celou noc.' && texts.get('s001') === 'Vyrazili ze Zlomeného meče.' && !texts.has('s003');
        });
    }
    assert.equal((await party(borek)).tale.list.length, 106);
});

test('s novým mesiacom príde ročné obdobie všetkým a vrátenie času ho vráti', async () => {
    const { radka, borek } = await createWitnesses({ day: 365 });
    await borek.run(({ time }) => { time.nextQuarter(); });
    await radka.until(({ party }) => party.getParty().shared.world.day === 366);
    assert.deepEqual(time((await party(radka)).world), [366, 0, 'early_spring', 'spring_rise']);
    assert.match(await borek.run(({ ui }) => ui.getUi().toast.message), /^Ráno, 1\. Jarazrodu pro celou družinu/);
    assert.equal(await borek.run(({ weather }) => weather.readWeather().year), 'early_spring', 'počasie postavy ide s družinou');
    await borek.run(({ characters }) => { characters.undo(); });
    await radka.until(({ party }) => party.getParty().shared.world.day === 365);
    assert.deepEqual(time((await party(radka)).world), [365, 3, 'winter', 'winter']);
    assert.match(await borek.run(({ ui }) => ui.getUi().toast.message), /46\. Zimyskonu/);
});

test('oprava dátumu: iný mesiac má svoje obdobie, vnútri mesiaca ostáva nastavené', async () => {
    const { radka, borek } = await createWitnesses();
    await radka.run(({ weather }) => { weather.setYearPart('late_autumn'); });
    await radka.run(({ time }) => { time.setPartyClock({ day: 350 }); });
    await borek.until(({ party }) => party.getParty().shared.world.day === 350);
    assert.equal((await party(borek)).world.year, 'late_autumn', 'dlhšia jeseň platí, kým mesiac trvá');
    await radka.run(({ time }) => { time.setPartyClock({ day: 60 }); });
    await borek.until(({ party }) => party.getParty().shared.world.day === 60);
    assert.equal((await party(borek)).world.year, 'late_spring');
});

test('družina založená znova si nesie kalendár, príbeh aj to, čo si zapísala', async () => {
    const { table, radka, borek } = await createWitnesses();
    await borek.run(({ actions }) => actions.sayToParty('Přespali jsme ve stodole.'));
    await radka.until(({ party }) => party.getParty().log.some(({ kind }) => kind === 'note'));
    table.move();
    await radka.until(({ party }) => party.getParty().end === 'unknown');
    assert.equal(await radka.run(({ actions }) => actions.foundAgain([])), null);
    await online(radka);
    const { world, tale, card, log } = await party(radka);
    assert.deepEqual([world.calendar, world.day, card.place, tale.list.length], [true, 359, 'Na cestě, kousek od Kostidrti', 108]);
    const { id: _id, ...last } = tale.list.at(-1);
    assert.deepEqual(last, { day: 359, kind: 'note', text: 'Přespali jsme ve stodole.', who: 'Borek' });
    assert.deepEqual(log.filter(({ kind }) => kind === 'note'), []);
});
