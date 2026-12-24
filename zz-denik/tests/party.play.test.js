import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { addTablet, createGroup, hero, online, signal, stopTables, withHero } from './party.group.js';

after(stopTables);

const change = (device, patch) => device.run(({ characters, party }, next) => { characters.updateChar(char => ({ ...char, ...next }), { label: 'Změna' }); party.flushParty(); }, patch);
const store = (device, name, amount) => device.run(({ hold, party }, id, count) => { hold.setStore(id, count); party.flushParty(); }, name, amount);
const world = (device) => device.run(({ party }) => party.getParty().shared.world);
const view = (device, doc) => device.run(({ party }, id) => party.getParty().views[id]?.body, doc);

test('založenie a vstup: každý vidí postavy ostatných a má spoločný čas', async () => {
    const { radka, borek, petr, docs } = await createGroup({ radka: { day: 5, timeOfDay: 2 }, borek: { day: 1 } });
    await borek.until(({ party }, doc) => party.getParty().views[doc], docs.radka);
    await petr.until(({ party }) => Object.keys(party.getParty().views).length === 2);
    assert.deepEqual(await petr.run(({ party }) => Object.values(party.getParty().views).map(({ body }) => body.name).sort()), ['Borek', 'Radka']);
    const char = await hero(borek);
    assert.deepEqual([char.day, char.timeOfDay], [5, 2], 'kto príde, prevezme deň družiny');
    assert.equal((await petr.run(({ party }) => party.getParty().members.find(({ name }) => name === 'Petr'))).dm, true);
    assert.deepEqual(await radka.run(({ party }) => party.getParty().here.length), 3);
});

test('čtvrtden: posunie ho jeden, odohrá sa každému a dá sa vrátiť všetkým', async () => {
    const { radka, borek, petr } = await createGroup({ radka: { day: 3, timeOfDay: 3 }, borek: { quarter: { ateToday: true, drankToday: true, sleptToday: false } } });
    await borek.run(({ time }) => time.restForQuarter({ sleep: true }));
    await borek.run(({ characters }) => { characters.updateChar(char => ({ ...char, willpower: 4 }), { label: 'Vůle' }); });
    await online(borek);
    assert.equal((await hero(borek)).attributes.strength.current, 3, 'účinok príde, až keď sa čas posunie');
    await radka.run(({ time }) => { time.nextQuarter(); });
    await borek.until(({ characters }) => characters.getChar().day === 4);
    const slept = await hero(borek);
    assert.deepEqual([slept.timeOfDay, slept.attributes.strength.current, slept.conditions.sleepy, slept.conditions.hungry], [0, 4, false, false]);
    const awake = await hero(radka);
    assert.deepEqual([awake.day, awake.conditions.hungry, awake.conditions.sleepy], [4, true, true], 'Radka nejedla ani nespala');
    assert.match(await borek.run(({ ui }) => ui.getUi().toast.message), /Čas posouvá Radka\. Ráno, den 4/);
    await petr.until(({ party }) => party.getParty().shared.world.day === 4);

    // Borek medzitým niečo zmenil; vrátenie času mu to nezoberie.
    await borek.run(({ characters }) => { characters.updateChar(char => ({ ...char, willpower: 5 }), { label: 'Vůle' }); });
    await radka.run(({ characters }) => { characters.undo(); });
    await borek.until(({ characters }) => characters.getChar().day === 3);
    const back = await hero(borek);
    assert.deepEqual([back.timeOfDay, back.attributes.strength.current, back.willpower, back.quarter.activity], [3, 3, 5, 'sleep']);
    assert.equal((await hero(radka)).conditions.hungry, false);
    // Krok späť u Borka vráti jeho vlastnú zmenu, nie čas.
    await borek.run(({ characters }) => { characters.undo(); });
    assert.deepEqual([(await hero(borek)).willpower, (await hero(borek)).day], [4, 3]);
});

test('čas len pre Vypravěče: hráč ho neposunie, ani keď si to appka myslí', async () => {
    const { radka, borek, petr } = await createGroup();
    await petr.run(({ actions }) => { actions.editCard({ timeBy: 'dm' }); });
    await borek.until(({ party }) => party.getParty().shared.card.timeBy === 'dm');
    await borek.run(({ time, weather }) => { time.nextQuarter(); weather.rollWeather(); time.setClock({ day: 9 }); });
    assert.deepEqual((await world(borek)).turns, 0);
    await borek.run(({ party }) => { party.changeShared('world', state => ({ ...state, day: 50, turns: 9 })); });
    await borek.until(({ party }) => party.getParty().shared.world.day === 1);
    assert.equal((await world(radka)).day, 1);
    await petr.run(({ time, weather }) => { time.nextQuarter(); weather.setWeather(21, 4); });
    await radka.until(({ characters, weather }) => characters.getChar().timeOfDay === 1 && weather.readWeather().weatherRoll === 21);
});

test('bez signálu sa hrá ďalej a po návrate sa všetko dobehne', async () => {
    const { table, radka, borek, docs } = await createGroup({ borek: { quarter: { ateToday: true, drankToday: true, sleptToday: true } } });
    await borek.run(({ setSignal }) => setSignal(false));
    await borek.until(({ party }) => party.getParty().link !== 'online');
    await borek.run(({ characters, actions }) => {
        characters.updateChar(char => ({ ...char, willpower: 7, notes: 'bez signálu' }));
        actions.saveGoal({ title: 'Najít brod' });
    });
    for (let step = 1; step <= 8; step += 1) {
        await radka.run(({ time }) => { time.nextQuarter(); });
    }
    await radka.run(({ actions }) => { actions.saveGoal({ title: 'Zabít trolla' }); });
    await online(radka);
    await borek.run(({ setSignal }) => setSignal(true));
    await online(borek);
    const char = await hero(borek);
    assert.deepEqual([char.willpower, char.day, char.timeOfDay], [7, 3, 0]);
    assert.deepEqual([char.conditions.hungry, char.attributes.strength.current], [true, 3], 'prvý deň jedol, druhý už nie: ako keby bol pri tom');
    await radka.until(({ party }) => party.getParty().shared.goals.list.length === 2);
    assert.equal(table.body(docs.borek).notes, 'bez signálu');
    assert.equal((await view(radka, docs.borek)).notes, undefined, 'poznámky sú len jeho');
});

test('skrytá vec: neuvidí ju spoluhráč ani Vypravěč, len vlastník', async () => {
    const thing = (id, name, seen) => ({ id, name, ...(seen ? { seen } : {}) });
    const { table, borek, petr, docs } = await createGroup({ radka: { inventory: [thing('a', 'Lano'), thing('b', 'Dopis', 'dm'), thing('c', 'Dýka', 'me')] } });
    await borek.until(({ party }, doc) => party.getParty().views[doc], docs.radka);
    await petr.until(({ party }, doc) => party.getParty().views[doc], docs.radka);
    const names = async (device) => (await view(device, docs.radka)).inventory.map(({ name }) => name);
    assert.deepEqual([await names(borek), await names(petr)], [['Lano'], ['Lano', 'Dopis']]);
    assert.equal(table.body(docs.radka).inventory.length, 3);
    assert.ok(!(await borek.run(({ memory }) => JSON.stringify([...memory]))).includes('Dýka'), 'nie je ani v úložisku telefónu');
});

test('dary: vec aj mince prejdú naraz a príjemca sa to dozvie', async () => {
    const { radka, borek, docs } = await createGroup({ radka: { inventory: [{ id: 'lano', name: 'Lano', qty: 3 }], money: { gold: 1, silver: 0, copper: 0 } } });
    await radka.run(({ characters }) => { characters.updateChar(char => ({ ...char, willpower: 2, inventory: char.inventory.map(item => ({ ...item, notes: 'mokré' })) }), { label: 'Vůle' }); });
    assert.equal(await radka.run(({ characters, actions }, from, to) => actions.giveItem({ from, to, item: characters.getChar().inventory[0], qty: 2 }), docs.radka, docs.borek), true);
    await borek.until(({ characters }) => characters.getChar().inventory.length === 1);
    assert.match(await borek.run(({ ui }) => ui.getUi().toast.message), /Radka ti dává: 2× Lano/);
    assert.equal((await hero(radka)).inventory[0].qty, 1);
    // Krok späť pred darovanie nesmie vrátiť, čo už má niekto iný.
    await radka.run(({ characters }) => { characters.undo(); });
    assert.deepEqual([(await hero(radka)).willpower, (await hero(radka)).inventory[0].qty], [0, 1]);
    // Zdvihol a hneď dáva ďalej; Vypravěč medzitým rozdáva peniaze.
    const [sword, coins] = await Promise.all([
        radka.run(({ characters, party, actions }, from) => {
            characters.updateChar(char => ({ ...char, willpower: 1 }));
            party.flushParty();
            characters.updateChar(char => ({ ...char, inventory: [...char.inventory, { ...char.inventory[0], id: 'mec', name: 'Meč', qty: 1 }] }));
            return actions.giveItem({ from, to: 'stash', item: characters.getChar().inventory[1] });
        }, docs.radka),
        borek.run(({ actions }, from, to) => actions.giveCoins({ from, to, copper: 5 }), docs.borek, docs.radka)
    ]);
    assert.deepEqual([sword, coins], [true, false], 'Borek nič nemá');
    await borek.until(({ party }) => party.getParty().shared.stash.inventory.length === 1);
    assert.equal(await radka.run(({ actions }, from, to) => actions.giveCoins({ from, to, copper: 30 }), docs.radka, docs.borek), true);
    await borek.until(({ characters }) => characters.getChar().money.silver === 3);
    assert.deepEqual((await hero(radka)).money, { gold: 0, silver: 7, copper: 0 });
});

test('súbežne: predaj a dar od Vypravěče sa nepobijú', async () => {
    const { radka, petr, docs } = await createGroup({ radka: { money: { gold: 10, silver: 0, copper: 0 } } });
    await Promise.all([
        radka.run(({ characters }) => { characters.updateChar(char => ({ ...char, money: { gold: 12, silver: 0, copper: 0 } })); characters.flushSave(); }),
        petr.run(({ actions }, to) => actions.giveCoins({ from: null, to, copper: 1000 }), docs.radka)
    ]);
    await radka.until(({ characters, party }) => characters.getChar().money.gold === 22 && !party.getParty().waiting);
});

test('spoločná tvrz: stavia jeden, vidia ju všetci, Vůli za návrat má každý svoju', async () => {
    const { radka, borek, petr } = await createGroup();
    await radka.run(({ hold }) => { hold.foundStronghold({ name: 'Havraní hnízdo' }); hold.setStore('Dřevo', 20); });
    await borek.until(({ characters }) => characters.getChar().stronghold?.stores?.['Dřevo'] === 20);
    await borek.run(({ hold }) => { hold.setStore('Dřevo', 15); hold.addExisting('well'); });
    await radka.until(({ characters }) => characters.getChar().stronghold.built.well);
    assert.equal((await hero(radka)).stronghold.stores['Dřevo'], 15);
    // Borek má v noci zamknutý telefón; o svoju Vůli nepríde.
    await online(borek);
    await borek.run(({ setSignal }) => setSignal(false));
    for (let step = 0; step < 4; step += 1) await radka.run(({ time }) => { time.nextQuarter(); });
    await radka.run(({ party }) => party.flushParty());
    await online(radka);
    await borek.run(({ setSignal }) => setSignal(true));
    await borek.until(({ characters }) => characters.getChar().day === 2);
    await online(borek);
    assert.deepEqual([(await hero(radka)).willpower, (await hero(borek)).willpower], [1, 1]);
    await borek.run(({ hold }) => { hold.abandonStronghold(); });
    await radka.until(({ characters }) => characters.getChar().stronghold === null);
    await petr.until(({ party }) => party.getParty().shared.hold.name === undefined);
});

test('spoločná tvrz: starý odraz v postave ju nikomu neprepíše', async () => {
    const { table, radka, borek, petr } = await createGroup();
    // Borek má v družine dve postavy a otvorená je tá druhá.
    await borek.run(({ characters, actions }) => { characters.addCharacter({ id: 'druha', name: 'Druhá' }); actions.bringChar('druha'); });
    const mirrors = ({ characters }, amount) => ['borek', 'druha'].every(id => characters.getSaved()[id].stronghold?.stores['Dřevo'] === amount);
    await radka.run(({ hold }) => { hold.foundStronghold({ name: 'Havraní hnízdo' }); });
    await store(radka, 'Dřevo', 5);
    await borek.until(mirrors, 5);
    await online(borek);
    await signal(borek, false);
    await store(radka, 'Dřevo', 30);
    await online(radka);
    // Kým je Borek bez signálu, zmení sa aj on: dostane podiel z koristi.
    assert.equal(await petr.run(({ actions }) => actions.giveCoins({ from: null, to: 'all', copper: 300 })), true);
    await signal(borek, true);
    await borek.until(mirrors, 30);
    await online(borek);
    await change(borek, { willpower: 3 });
    await online(borek);
    assert.deepEqual(table.body('hold').stores, { 'Dřevo': 30 });
    await radka.until(({ characters }) => characters.getChar().stronghold.stores['Dřevo'] === 30);
});

test('spoločná tvrz: záloha, zdvojená postava ani krok späť ju ostatným nevezmú', async () => {
    const { table, radka, borek } = await createGroup();
    await radka.run(({ hold }) => { hold.foundStronghold({ name: 'Havraní hnízdo' }); });
    await borek.until(({ characters }) => characters.getChar().stronghold);
    const backup = await borek.run(({ characters }) => characters.flushSave().borek);
    await store(radka, 'Dřevo', 40);
    await borek.until(({ characters }) => characters.getChar().stronghold.stores['Dřevo'] === 40);
    await borek.run(({ characters }, char) => { characters.replaceAllCharacters([char]); }, backup);
    await borek.until(({ characters }) => characters.getChar().stronghold?.stores['Dřevo'] === 40);
    // Zdvojená postava má vlastnú kópiu a tú môže aj opustiť.
    const copy = await borek.run(({ characters }) => { const { id: _id, ...char } = characters.getChar(); return characters.addCharacter({ ...char, name: 'Dvojník' }); });
    assert.deepEqual([copy.clock, copy.stronghold.shared, copy.stronghold.stores], [undefined, undefined, { 'Dřevo': 40 }]);
    await borek.run(({ hold, characters }) => { hold.abandonStronghold(); characters.openCharacter('borek'); });
    await online(borek);
    assert.deepEqual([table.body('hold').name, table.body('hold').stores], ['Havraní hnízdo', { 'Dřevo': 40 }]);
    // Kto ju založil, vezme to späť, len kým do nej neprispel nikto iný.
    const undoAll = (device) => device.run(({ characters, party }) => { while (characters.undo()); party.flushParty(); });
    await store(borek, 'Kámen', 7);
    await radka.until(({ characters }) => characters.getChar().stronghold.stores['Kámen'] === 7);
    await undoAll(radka);
    await online(radka);
    assert.deepEqual(table.body('hold').stores, { 'Kámen': 7 }, 'Radka vzala späť svoje drevo, Borkov kameň ostal');
    await borek.run(({ hold }) => { hold.abandonStronghold(); });
    await radka.until(({ characters }) => characters.getChar().stronghold === null);
    await radka.run(({ hold }) => { hold.foundStronghold({ name: 'Omyl' }); });
    await borek.until(({ characters }) => characters.getChar().stronghold?.name === 'Omyl');
    await undoAll(radka);
    await borek.until(({ characters }) => characters.getChar().stronghold === null);
});

test('postava odíde a vráti sa: dar ju dobehne a nič sa nestratí ani nezdvojí', async () => {
    const { table, radka, borek, docs } = await createGroup({ radka: { inventory: [{ id: 'prsten', name: 'Prsten' }] }, borek: { money: { gold: 5, silver: 0, copper: 0 } } });
    await radka.run(({ hold }) => { hold.foundStronghold({ name: 'Havraní hnízdo' }); });
    await borek.until(({ characters }) => characters.getChar().stronghold);
    await online(borek);
    await signal(borek, false);
    await borek.run(({ actions }) => { actions.takeCharAway('borek'); });
    assert.equal(await radka.run(({ characters, actions }, from, to) => actions.giveItem({ from, to, item: characters.getChar().inventory[0] }), docs.radka, docs.borek), true);
    await change(borek, { willpower: 8, money: { gold: 4, silver: 0, copper: 0 } });
    await signal(borek, true);
    await radka.until(({ party }, doc) => !party.getParty().views[doc], docs.borek);
    const alone = await hero(borek);
    assert.deepEqual([alone.inventory.map(({ name }) => name), alone.willpower, alone.money.gold, alone.clock, alone.mail, alone.stronghold.shared], [['Prsten'], 8, 4, undefined, undefined, undefined]);
    assert.match(await borek.run(({ ui }) => ui.getUi().toast.message), /Radka ti dává: Prsten/);
    // Kým je preč, tvrz rastie. Kto sa vráti, býva zas v tej spoločnej.
    await store(radka, 'Dřevo', 12);
    await online(radka);
    await borek.run(({ actions }) => { actions.bringChar('borek'); });
    await radka.until(({ party }, doc) => party.getParty().views[doc]?.body.willpower === 8, docs.borek);
    await online(borek);
    const there = table.body(docs.borek);
    assert.deepEqual([there.inventory.map(({ name }) => name), there.money.gold, there.stronghold], [['Prsten'], 4, undefined]);
    assert.deepEqual((await hero(borek)).stronghold.stores, { 'Dřevo': 12 });
    // Vybraná a hneď vrátená: ostane v družine a jej zmeny chodia ďalej.
    for (const [on, willpower] of [[true, 1], [false, 2]]) {
        await signal(borek, on);
        await borek.run(({ actions }) => { actions.takeCharAway('borek'); actions.bringChar('borek'); });
        await signal(borek, true);
        await online(borek);
        await change(borek, { willpower });
        await online(borek);
        assert.deepEqual([table.body(docs.borek).willpower, await borek.run(({ party, characters }) => [party.getParty().chars, Object.keys(characters.getSaved())])], [willpower, [['borek'], ['borek']]]);
    }
});

test('čo hráč práve ťuká, sa nestratí, keď k postave dobieha dar', async () => {
    const { table, radka, borek, docs } = await createGroup({ radka: { money: { gold: 1, silver: 0, copper: 0 } }, borek: { money: { gold: 0, silver: 0, copper: 200 } } });
    // Pomalá sieť: kým príde odpoveď, hráč niečo zmení.
    const { party } = table.server;
    const answer = party.message.bind(party);
    party.message = async (...message) => { await new Promise(next => { setTimeout(next, 30); }); await answer(...message); };
    const gift = () => radka.run(({ actions }, from, to) => actions.giveCoins({ from, to, copper: 10 }), docs.radka, docs.borek);
    const spend = () => borek.run(async ({ characters, setSignal }) => {
        setSignal(true);
        for (let step = 0; step < 40; step += 1) {
            characters.updateChar(char => ({ ...char, money: { ...char.money, copper: char.money.copper - 1 } }));
            await new Promise(next => { setTimeout(next, 5); });
        }
    });
    const total = async () => { const { gold, silver, copper } = (await hero(borek)).money; return gold * 100 + silver * 10 + copper; };
    await signal(borek, false);
    assert.equal(await gift(), true);
    await spend();
    await online(borek);
    assert.equal(await total(), 170);
    // To isté, keď postava z družiny práve odchádza.
    await signal(borek, false);
    await borek.run(({ actions }) => { actions.takeCharAway('borek'); });
    assert.equal(await gift(), true);
    await spend();
    await radka.until(({ party }, doc) => !party.getParty().views[doc], docs.borek);
    assert.equal(await total(), 140);
});

test('dar pribudne k hromádke, z ktorej príjemca medzitým bral', async () => {
    const balm = (id, qty) => ({ inventory: [{ id, name: 'Mast', qty, weight: 0 }] });
    const { table, radka, borek, docs } = await createGroup({ radka: balm('r', 5), borek: balm('b', 1) });
    await signal(borek, false);
    await change(borek, { inventory: [] });
    assert.equal(await radka.run(({ characters, actions }, from, to) => actions.giveItem({ from, to, item: characters.getChar().inventory[0], qty: 3 }), docs.radka, docs.borek), true);
    await signal(borek, true);
    await borek.until(({ characters }) => characters.getChar().inventory[0]?.qty === 3);
    await online(borek);
    assert.deepEqual([docs.radka, docs.borek].map(doc => table.body(doc).inventory.map(({ qty }) => qty)), [[2], [3]]);
});

test('účinok skrytého lektvaru Vypravěč neuvidí', async () => {
    const { radka, petr, docs } = await createGroup({ radka: { inventory: [{ id: 'a', name: 'Elixír síly', seen: 'me' }, { id: 'b', name: 'Elixír rychlosti' }] } });
    await radka.run(({ effects, characters }) => { effects.drink('a'); effects.drink('b'); characters.flushSave(); });
    await petr.until(({ party }, doc) => party.getParty().views[doc]?.body.effects.length === 1, docs.radka);
    assert.deepEqual((await view(petr, docs.radka)).effects.map(({ name }) => name), ['Elixír rychlosti']);
    assert.equal((await hero(radka)).effects.length, 2);
});

test('druhé zariadenie: rovnaká postava, zmeny idú oboma smermi', async () => {
    const { table, radka, enter } = await createGroup();
    const { web } = await radka.run(({ actions }) => actions.makeInvite('pair'));
    const tablet = await table.device();
    assert.equal(await enter(tablet, web, '', []), null);
    await tablet.until(({ characters }) => characters.getChar().name === 'Radka');
    await tablet.run(({ characters }) => { characters.updateChar(char => ({ ...char, willpower: 6 }), { label: 'Vůle' }); });
    await radka.until(({ characters }) => characters.getChar().willpower === 6);
    await radka.run(({ time }) => { time.nextQuarter(); });
    await tablet.until(({ characters }) => characters.getChar().timeOfDay === 1);
    await online(tablet);
    await online(radka);
    assert.deepEqual((await hero(tablet)).conditions, (await hero(radka)).conditions);
    assert.match(await enter(tablet, web, '', []), /nikam nevede/, 'kód platí len raz');
});

test('druhé zariadenie: postavu vyberie jedno, vráti druhé a nič sa nestratí', async () => {
    const group = await createGroup({ borek: { inventory: [{ id: 'prsten', name: 'Prsten' }] } });
    const { table, radka, borek, docs } = group;
    const tablet = await addTablet(group);
    // Telefón je bez signálu a o dare nevie. Tablet ho vidí a postavu z družiny vyberie.
    await signal(radka, false);
    assert.equal(await borek.run(({ characters, actions }, from, to) => actions.giveItem({ from, to, item: characters.getChar().inventory[0] }), docs.borek, docs.radka), true);
    await tablet.until(({ characters }) => characters.getChar().inventory.length === 1);
    await tablet.run(({ actions }) => { actions.takeCharAway('radka'); });
    await borek.until(({ party }, doc) => !party.getParty().views[doc], docs.radka);
    await change(tablet, { willpower: 6 });
    await signal(radka, true);
    await radka.until(({ party }) => party.getParty().link === 'online' && party.getParty().chars.length === 0);
    await change(radka, { notes: 'z telefonu' });
    await radka.run(({ actions }) => { actions.bringChar('radka'); });
    for (const device of [radka, tablet]) {
        await device.until(({ characters }) => { const { inventory, willpower, notes } = characters.getChar(); return inventory.length === 1 && willpower === 6 && notes === 'z telefonu'; });
        await online(device);
        assert.deepEqual(await device.run(({ characters }) => Object.values(characters.getSaved()).map(({ name }) => name)), ['Radka'], 'bez zbytočnej kópie');
    }
    assert.deepEqual([table.body(docs.radka).willpower, table.body(docs.radka).inventory.length], [6, 1]);
});

test('rovnaká záloha na dvoch zariadeniach: platí tá z družiny, druhá ostane ako kópia', async () => {
    const { table, radka, enter, docs } = await createGroup({ radka: { money: { gold: 5, silver: 0, copper: 0 } } });
    const tablet = await withHero(table, 'Radka', { money: { gold: 9, silver: 0, copper: 0 }, inventory: [{ id: 'mapa', name: 'Mapa' }] });
    const { web } = await radka.run(({ actions }) => actions.makeInvite('pair'));
    assert.equal(await enter(tablet, web, '', []), null);
    await online(tablet);
    const saved = await tablet.run(({ characters }) => Object.values(characters.getSaved()).map(({ name, money, inventory, clock }) => [name, money.gold, inventory.length, Boolean(clock)]).sort());
    assert.deepEqual(saved, [['Radka (kopie)', 9, 1, false], ['Radka', 5, 0, true]]);
    assert.equal(table.body(docs.radka).money.gold, 5, 'nič sa nesčítalo');
});

test('odchod, vyhodenie a koniec: postavy ostanú, spoločné hodiny pustia', async () => {
    const { table, radka, borek, petr } = await createGroup();
    const id = await radka.run(({ party }) => party.getParty().members.find(({ name }) => name === 'Borek').id);
    await radka.run(({ actions }, member) => actions.kickMember(member), id);
    await borek.until(({ party }) => party.getParty().end === 'left');
    const free = await hero(borek);
    assert.deepEqual([free.name, free.clock], ['Borek', undefined]);
    await borek.run(({ time }) => { time.nextQuarter(); });
    assert.deepEqual([(await hero(borek)).timeOfDay, (await world(radka)).turns], [1, 0], 'už hrá sám za seba');
    assert.equal(await petr.run(({ actions }) => actions.leaveParty()), true);
    assert.equal(await petr.run(({ party }) => party.getParty().on), false);
    assert.equal(await radka.run(({ actions }) => actions.endParty()), true);
    assert.equal(table.server.party.open(), null);
    assert.equal((await hero(radka)).name, 'Radka');
});

test('do ďalšej družiny sa odchádza, až keď pozvánka platí', async () => {
    const { table, borek, enter, codes, docs } = await createGroup();
    assert.match(await enter(borek, codes.join.replace(/.{4}$/, 'XXXX'), 'Borek', ['borek']), /nikam nevede/);
    assert.deepEqual(await borek.run(({ party }) => [party.getParty().link, party.getParty().chars]), ['online', ['borek']], 'so zlým kódom ostáva, kde bol');
    assert.equal(await enter(borek, codes.join, 'Borek', ['borek']), null);
    await online(borek);
    const doc = `char:${await borek.run(({ party }) => party.getParty().me)}:borek`;
    assert.deepEqual([table.body(docs.borek), table.body(doc).name, table.server.party.open().members.size], [undefined, 'Borek', 3]);
});

test('zavretá appka pokračuje, kde skončila', async () => {
    const { table, radka, borek } = await createGroup();
    await borek.run(({ setSignal }) => setSignal(false));
    await borek.run(({ characters, party }) => { characters.updateChar(char => ({ ...char, willpower: 9 })); party.flushParty(); });
    const storage = await borek.run(({ memory }) => Object.fromEntries(memory));
    await borek.stop();
    await radka.run(({ time }) => { time.nextQuarter(); });
    await online(radka);
    const again = await table.device(storage);
    await online(again);
    const char = await hero(again);
    assert.deepEqual([char.name, char.willpower, char.timeOfDay], ['Borek', 9, 1]);
});

test('príspevky viacerých sa sčítajú, aj keď sú rovnaké a jeden bol bez signálu', async () => {
    const { table, radka, borek } = await createGroup();
    await radka.run(({ hold, actions }) => { hold.foundStronghold({ name: 'Havraní hnízdo' }); actions.saveGoal({ id: 'kozky', title: 'Vlčí kožky', of: 5 }); });
    await borek.until(({ characters, party }) => characters.getChar().stronghold && party.getParty().shared.goals.list.length === 1);
    await online(borek);
    await borek.run(({ setSignal }) => setSignal(false));
    const work = ({ hold, actions, party, characters }) => {
        hold.setStore('Dřevo', 10);
        actions.countGoal(party.getParty().shared.goals.list[0], 1);
        characters.flushSave();
    };
    await radka.run(work);
    await borek.run(work);
    await online(radka);
    await borek.run(({ setSignal }) => setSignal(true));
    await online(borek);
    for (const device of [radka, borek]) await device.until(({ party, characters }) => party.getParty().shared.goals.list[0].count === 2 && characters.getChar().stronghold.stores['Dřevo'] === 20);
    assert.deepEqual([table.body('goals').list[0].count, table.body('hold').stores['Dřevo']], [2, 20]);
});

test('pád appky hneď po zápise nič nezapočíta dvakrát', async () => {
    const { table, radka, borek } = await createGroup();
    await radka.run(({ hold }) => { hold.foundStronghold({ name: 'Havraní hnízdo' }); });
    await borek.until(({ characters }) => characters.getChar().stronghold);
    await online(borek);
    await borek.run(({ hold, characters, party }) => { party.keepParty(); hold.setStore('Dřevo', 10); characters.flushSave(); });
    while (table.body('hold').stores['Dřevo'] !== 10) await new Promise(next => { setTimeout(next, 5); });
    // Telefón práve teraz zhasol: v úložisku je len to, čo sa stihlo zapísať.
    const storage = await borek.run(({ memory }) => Object.fromEntries(memory));
    await borek.stop();
    const again = await table.device(storage);
    await again.run(({ characters }) => { characters.updateChar(char => ({ ...char, willpower: 2 })); characters.flushSave(); });
    await online(again);
    assert.deepEqual([(await hero(again)).willpower, (await hero(again)).stronghold.stores['Dřevo'], table.body('hold').stores['Dřevo']], [2, 10, 10]);
});
