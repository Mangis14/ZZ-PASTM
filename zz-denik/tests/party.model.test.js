import test from 'node:test';
import assert from 'node:assert/strict';
import { appLink, inviteLink, randomCode, readCode, readInvite, readServer, sayCode } from '../src/party/code.js';
import { mergeDoc, mergeOwner } from '../src/party/documents.js';
import { diff, merge, patch, same } from '../src/party/merge.js';
import { partSeen, seenLike, seenOf, viewFor } from '../src/party/privacy.js';
import { LIMITS, hasSave, noteSave, saveKey } from '../src/party/protocol.js';
import { canStack, createItem, emptyItem, isEmptyItem, linkItemToCatalog, putInInventory } from '../src/utils/gear.js';
import { makeChar } from './helpers.js';

test('rozdiel a jeho použitie dajú presne nové znenie', () => {
    const before = { a: 1, b: { x: [1, 2] }, c: 'zmizne', d: undefined };
    const after = { a: 1, b: { x: [1, 3] }, e: null, f: undefined };
    assert.deepEqual(diff(before, after), { set: { b: { x: [1, 3] }, e: null }, drop: ['c'] });
    assert.ok(same(patch(before, diff(before, after)), after));
    assert.equal(diff({ a: { b: 1 }, c: undefined }, { a: { b: 1 } }), null);
    assert.equal(({}).polluted, undefined);
    patch({}, JSON.parse('{"set":{"__proto__":{"polluted":true}}}'));
    assert.equal(({}).polluted, undefined);
    assert.equal(patch({}, JSON.parse('{"set":{"__proto__":{"polluted":true}}}')).polluted, undefined);
});

test('zlúčenie: každý zmenil niečo iné, platí oboje', () => {
    const base = { willpower: 1, attributes: { strength: { current: 4, max: 4 }, wits: { current: 3, max: 3 } }, notes: 'a' };
    const mine = { ...base, attributes: { ...base.attributes, strength: { current: 2, max: 4 } } };
    const theirs = { ...base, willpower: 5, attributes: { ...base.attributes, wits: { current: 1, max: 3 } } };
    assert.deepEqual(merge(base, mine, theirs), { willpower: 5, attributes: { strength: { current: 2, max: 4 }, wits: { current: 1, max: 3 } }, notes: 'a' });
    assert.equal(merge(base, base, theirs), theirs);
    assert.equal(merge(base, mine, base), mine);
    assert.equal(merge(base, mine, JSON.parse(JSON.stringify(mine))), mine, 'rovnaká zmena nič neprekreslí');
});

test('zlúčenie: spor rozhodne moja zmena, pri čase tá zo servera', () => {
    assert.equal(merge({ a: 1 }, { a: 2 }, { a: 3 }).a, 2);
    assert.equal(merge({ a: 1 }, { a: 2 }, { a: 3 }, 'theirs').a, 3);
    assert.deepEqual(merge({ day: 3, quarter: 1 }, { day: 3, quarter: 2 }, { day: 3, quarter: 2 }, 'theirs'), { day: 3, quarter: 2 }, 'dvaja posunuli čas naraz: len o jeden čtvrtden');
});

test('zlúčenie batohu: prírastky ostanú, zahodené sa nevráti', () => {
    const [rope, torch, map] = ['Lano', 'Pochodeň', 'Mapa'].map(name => ({ id: name, name, qty: 1 }));
    const base = [rope, torch];
    assert.deepEqual(merge(base, [torch], [rope, torch, map]).map(({ name }) => name), ['Pochodeň', 'Mapa'], 'ja som lano zahodil, spoluhráč mi dal mapu');
    assert.deepEqual(merge(base, [rope, { ...torch, qty: 3 }], [{ ...rope, notes: 'dlhé' }, torch]), [{ ...rope, notes: 'dlhé' }, { ...torch, qty: 3 }]);
    assert.deepEqual(merge(base, [rope, { ...torch, qty: 2 }], [rope]), [rope, { ...torch, qty: 2 }], 'čo som práve zmenil, nezmizne');
    assert.deepEqual(merge([1], [1, 2], [1, 3]), [1, 2], 'zoznam bez id sa nemieša');
    assert.deepEqual(merge([], [{ id: 1 }, { id: 1 }], [{ id: 2 }]), [{ id: 1 }, { id: 1 }], 'ani zoznam s dvojníkmi');
});

test('zlúčenie mincí: predaj aj dar platia naraz', () => {
    const purse = (gold, silver = 0, copper = 0) => ({ money: { gold, silver, copper } });
    assert.deepEqual(merge(purse(10), purse(12), purse(20)), purse(22), 'predal som za 2, Vypravěč mi dal 10');
    assert.deepEqual(merge(purse(1), purse(0, 7), purse(0, 5)), purse(0, 2), 'platil som tu aj na druhom zariadení');
    assert.deepEqual(merge(purse(1), purse(0, 2), purse(0, 2, 1)), purse(0), 'viac, než som mal, sa minúť nedá');
    assert.deepEqual(merge(purse(1), purse(1), purse(5)), purse(5));
});

test('zlúčenie času: deň a čtvrtden sa nerozdelia', () => {
    const at = (day, quarter, turns, rest = {}) => ({ day, quarter, turns, ...rest });
    assert.deepEqual(mergeDoc('world', at(1, 3, 7), at(2, 0, 8), at(1, 2, 6)), at(1, 2, 6));
    assert.deepEqual(mergeDoc('world', at(1, 3, 7), at(2, 0, 8, { terrain: 'plains' }), at(1, 3, 7, { weatherRoll: 21, weatherDuration: 3 })),
        at(2, 0, 8, { terrain: 'plains', weatherRoll: 21, weatherDuration: 3 }), 'každý zmenil niečo iné');
    const mine = at(1, 1, 1);
    assert.equal(mergeDoc('world', at(1, 0, 0), mine, at(1, 1, 1)), mine);
});

test('zlúčenie tvrze: zásoby sa sčítajú, týždeň platí raz', () => {
    const hold = (stores, treasury, weekDay = 1) => ({ stores, treasury, weekDay, built: {} });
    assert.deepEqual(mergeDoc('hold', hold({ 'Dřevo': 10 }, 100), hold({ 'Dřevo': 4 }, 100), hold({ 'Dřevo': 12, 'Kámen': 3 }, 150)), hold({ 'Dřevo': 6, 'Kámen': 3 }, 150));
    assert.deepEqual(mergeDoc('hold', hold({ 'Dřevo': 10 }, 100), hold({}, 100), hold({ 'Dřevo': 2 }, 100)), hold({}, 100));
    const closed = hold({ 'Obilí': 300 }, 40, 8);
    assert.equal(mergeDoc('hold', hold({}, 100), hold({ 'Obilí': 300 }, 60, 8), closed), closed);
    const named = { name: 'Skála', ...hold({ 'Dřevo': 10 }, 100) };
    const more = { name: 'Skála', ...hold({ 'Dřevo': 15 }, 100) };
    assert.deepEqual([mergeDoc('hold', named, {}, more), mergeDoc('hold', named, more, {})], [{}, {}], 'opustenú tvrz neoživí, čo do nej kto medzitým priniesol');
});

test('spoločný list: aj rovnaký príspevok platí dvakrát, tá istá zmena postavy raz', () => {
    const goals = (count, of = 5) => ({ list: [{ id: 'a', title: 'Vlčí kožky', of, count }] });
    assert.equal(mergeDoc('goals', goals(1), goals(2), goals(2)).list[0].count, 3, 'dvaja pridali po čiarke');
    assert.equal(mergeDoc('goals', goals(1), goals(4), goals(3)).list[0].count, 5, 'viac, než treba, sa nepočíta');
    assert.equal(mergeDoc('goals', goals(4), goals(3), goals(3)).list[0].count, 2, 'aj uberať môžu dvaja');
    assert.equal(mergeDoc('goals', goals(1, 0), goals(6, 0), goals(4, 0)).list[0].count, 9, 'bez cieľa niet stropu');
    assert.deepEqual(mergeDoc('goals', { list: [] }, goals(1), goals(1)), goals(1), 'nový úkol nemá od čoho počítať');
    const hold = (wood, treasury) => ({ name: 'Skála', stores: { 'Dřevo': wood }, treasury, weekDay: 1 });
    assert.deepEqual(mergeDoc('hold', hold(0, 0), hold(10, 100), hold(10, 100)), hold(20, 200), 'obaja priniesli to isté');
    const purse = { money: { gold: 0, silver: 5, copper: 0 } };
    assert.deepEqual(mergeDoc('char:AAAAAA:1', { money: { gold: 1, silver: 0, copper: 0 } }, purse, { ...purse }), purse, 'dve okná tej istej postavy');
});

test('kľúč zápisu: server vie, kam sa ktoré spustenie appky dostalo', () => {
    let saves = noteSave([], saveKey('prvy', 3));
    saves = noteSave(saves, saveKey('druhy', 1));
    saves = noteSave(saves, saveKey('prvy', 9));
    assert.deepEqual([hasSave(saves, 'prvy.9'), hasSave(saves, 'prvy.4'), hasSave(saves, 'prvy.10'), hasSave(saves, 'druhy.1'), hasSave(saves, 'cudzi.1')], [true, true, false, true, false]);
    for (let run = 0; run < LIMITS.runs - 1; run += 1) saves = noteSave(saves, saveKey(`r${run}`, 1));
    assert.deepEqual([saves.length, hasSave(saves, 'druhy.1'), hasSave(saves, 'prvy.9')], [LIMITS.runs, false, true]);
    ['', 'bez', '.5', 'a.b', '__proto__', null, undefined, { a: 1 }].forEach(key => assert.deepEqual([noteSave([], key), hasSave([], key)], [[], false]));
});

test('zlúčenie poznámok: riadok z druhého zariadenia sa nestratí', () => {
    assert.equal(merge({ notes: 'a\nb' }, { notes: 'a\nb\nz telefónu' }, { notes: 'a\nb\nz počítača' }).notes, 'a\nb\nz telefónu\nz počítača');
    assert.equal(merge({ notes: 'a\nb' }, { notes: 'a' }, { notes: 'a\nb\nc' }).notes, 'a\nc');
    assert.equal(merge({}, { notes: '' }, { notes: 'nové' }).notes, 'nové');
});

/* Postava s vecami: { pack, hands, armor, load } sú zoznamy vecí. */
const thing = (id, extra = {}) => createItem({ id, name: id, ...extra });
const owner = ({ pack = [], hands = [], armor = null, load = null }) => ({
    inventory: pack, weapons: [0, 1].map(index => hands[index] || emptyItem('weapon')), armor: armor || emptyItem('armor'),
    ...(load ? { mounts: [{ type: 'kun', name: 'Šemík', inventory: load }] } : {})
});
/* Kde čo je a koľko: { Meč: 'ruka 0', Lano: 'batoh 3×' }. */
const whereIs = ({ inventory, weapons, armor, mounts = [] }) => {
    const places = [...inventory.map(item => [item, 'batoh']), ...weapons.map((item, index) => [item, `ruka ${index}`]), [armor, 'zbroj'], ...mounts.flatMap(mount => mount.inventory.map(item => [item, 'kôň']))].filter(([item]) => !isEmptyItem(item));
    return Object.fromEntries(places.map(([item, place]) => [`${item.name}${places.filter(([other]) => other.name === item.name).length > 1 ? ` ${place}` : ''}`, `${place}${item.qty > 1 ? ` ${item.qty}×` : ''}`]));
};

test('zlúčenie vecí: každá je len jedna, nech ju kto kam presunul', () => {
    const [sword, axe, rope] = ['Meč', 'Sekera', 'Lano'].map(name => thing(name));
    const base = owner({ pack: [sword, axe], load: [rope] });
    const after = (mine, theirs, options) => whereIs(mergeOwner(base, mine, theirs, options));
    const swordInHand = owner({ pack: [axe], hands: [sword], load: [rope] });
    const axeInHand = owner({ pack: [sword], hands: [axe], load: [rope] });
    assert.deepEqual(after(swordInHand, axeInHand), { 'Meč': 'ruka 0', Sekera: 'batoh', Lano: 'kôň' }, 'do tej istej ruky dali dve rôzne: jedna ostane v batohu');
    assert.deepEqual(after(swordInHand, axeInHand, { prefer: 'theirs' }), { 'Meč': 'batoh', Sekera: 'ruka 0', Lano: 'kôň' });
    assert.deepEqual(after(owner({ pack: [axe], load: [rope] }), axeInHand), { Sekera: 'ruka 0', Lano: 'kôň' }, 'meč som dal preč, sekeru na druhom telefóne do ruky');
    const named = { ...sword, name: 'Runový meč' };
    assert.deepEqual(after(owner({ pack: [named, axe], load: [rope] }), swordInHand), { 'Runový meč': 'ruka 0', Sekera: 'batoh', Lano: 'kôň' }, 'nové meno aj nové miesto');
    assert.deepEqual(after(owner({ pack: [sword, axe] }), owner({ pack: [axe], load: [rope, sword] })), { 'Meč': 'batoh', Sekera: 'batoh' }, 'koňa som predal, čo naň medzitým naložili, ostane mne');
    // Zbraň v ruke, ktorú mi medzitým niekto vzal (daroval som ju z druhého telefónu), sa nevráti ani s poznámkou.
    const armed = owner({ hands: [sword, axe] });
    assert.deepEqual(whereIs(mergeOwner(armed, owner({ hands: [{ ...sword, notes: 'po dědovi' }, axe] }), owner({ hands: [null, axe] }))), { Sekera: 'ruka 1' });
    const merged = mergeOwner(base, swordInHand, axeInHand);
    assert.deepEqual([merged.weapons.length, merged.inventory.length], [2, 1]);
    assert.deepEqual(whereIs(mergeOwner(base, merged, axeInHand)), whereIs(merged), 'druhé zlúčenie už nič nemení');
});

test('zlúčenie hromádok: čo som minul, minul som, čo mi dali, to mám', () => {
    const pile = (qty, extra) => (qty ? { inventory: [thing('Mast', { qty, weight: 0, ...extra })] } : { inventory: [] });
    const left = (base, mine, theirs, options) => mergeOwner(pile(base), pile(...[mine].flat()), pile(theirs), options).inventory.map(({ qty }) => qty);
    assert.deepEqual([left(1, 0, 4), left(4, 3, 7), left(4, 7, 3), left(2, 0, 2), left(5, 1, 0)], [[3], [6], [6], [], []]);
    assert.deepEqual(left(2, 1, 1), [1], 'tá istá zmena z dvoch zariadení je jedna');
    assert.deepEqual([left(3, 2, 2, { together: true }), left(2, 1, 1, { together: true })], [[1], []], 'z truhly si vzali dvaja');
    assert.deepEqual(mergeDoc('stash', pile(3), pile(2), pile(2)).inventory[0].qty, 1);
    // Posledný nôž som si vzal do ruky, medzitým mi k nemu dva pridali.
    const knife = thing('Nůž');
    const merged = mergeOwner(owner({ pack: [knife] }), owner({ hands: [knife] }), owner({ pack: [{ ...knife, qty: 3 }] }));
    assert.deepEqual([whereIs(merged), new Set([merged.weapons[0].id, merged.inventory[0].id]).size], [{ 'Nůž ruka 0': 'ruka 0', 'Nůž batoh': 'batoh 2×' }, 2]);
    // Veci bez id (cudzia záloha) sa podľa nich zlučovať nedajú, no nič nespadne.
    assert.deepEqual(mergeOwner({ inventory: [] }, { inventory: [{ name: 'Lano' }] }, { inventory: [], willpower: 2 }), { inventory: [{ name: 'Lano' }], willpower: 2 });
});

test('zlúčenie zbraní drží miesta', () => {
    const slot = (id, name = '') => ({ id, name });
    const base = { weapons: [slot('a', 'Meč'), slot('b'), slot('c')] };
    const mine = { weapons: [slot('a', 'Meč'), slot('luk', 'Luk'), slot('c')] };
    const theirs = { weapons: [slot('d'), slot('b'), slot('c')] };
    assert.deepEqual(merge(base, mine, theirs).weapons.map(({ name }) => name), ['', 'Luk', '']);
});

test('kto čo vidí: neznáma hodnota je tajná, poznámky len moje', () => {
    assert.deepEqual([undefined, 'all', 'dm', 'me', 'kdokoli'].map(seen => seenOf({ seen })), ['all', 'all', 'dm', 'me', 'me']);
    assert.deepEqual(['money', 'pack', 'darkSecret', 'relationships', 'notes'].map(id => partSeen({}, id)), ['all', 'all', 'dm', 'dm', 'me']);
    assert.equal(partSeen({ privacy: { notes: 'all' } }, 'notes'), 'all');
    const char = makeChar({ name: 'Radka', noveTajnePole: 'x', effects: [{ id: 'e', name: 'Lektvar' }] });
    const view = viewFor(char, 'player');
    assert.deepEqual([view.noveTajnePole, view.effects, view.session, view.mail, view.secret], [undefined, undefined, undefined, undefined, undefined], 'čo nie je v zozname, to sa neposiela');
    assert.deepEqual(viewFor(char, 'dm').secret, ['darkSecret', 'relationships']);
    assert.deepEqual(viewFor({}, 'player').inventory, []);
});

test('čo vznikne zo skrytej veci, je skryté tiež', () => {
    assert.deepEqual([seenLike(), seenLike({}, null), seenLike({ seen: 'dm' }, {}), seenLike({ seen: 'dm' }, { seen: 'me' })], [{}, {}, { seen: 'dm' }, { seen: 'me' }]);
    const char = makeChar({ effects: [{ id: 'a', name: 'Pochodeň' }, { id: 'b', name: 'Jed', seen: 'dm' }, { id: 'c', name: 'Elixír', seen: 'me' }] });
    assert.deepEqual(viewFor(char, 'dm').effects.map(({ name }) => name), ['Pochodeň', 'Jed']);
    assert.equal(viewFor(char, 'player').effects, undefined);
    assert.equal(linkItemToCatalog(createItem({ name: 'Dýka', seen: 'dm' }), { id: 'dyka', 'Předmět': 'Dýka', Category: 'Zbraně nablízko' }).seen, 'dm', 'štatistiky z katalógu ju neodhalia');
});

test('skrytá vec sa neprilepí k viditeľnej', () => {
    const torch = (seen) => createItem({ name: 'Pochodeň', weight: 0, seen });
    assert.equal(createItem({ name: 'x', seen: 'hocičo' }).seen, undefined);
    assert.deepEqual([canStack(torch(), torch()), canStack(torch(), torch('me')), canStack(torch('me'), torch('me'))], [true, false, true]);
    assert.equal(putInInventory({ inventory: [torch()] }, torch('me')).char.inventory.length, 2);
});

test('kód pozvánky sa dá nadiktovať a opísať s chybami', () => {
    const code = { party: 'K7QM29XT', secret: '4RZ8W0K1' };
    assert.equal(sayCode(code), 'K7QM-29XT-4RZ8-W0K1');
    ['K7QM-29XT-4RZ8-W0K1', 'k7qm 29xt 4rz8 wokl', 'K7QM29XT4RZ8WOKI'].forEach(text => assert.deepEqual(readCode(text), code, text));
    ['', 'K7QM-29XT', 'K7QM-29XT-4RZ8-W0K!', null].forEach(text => assert.equal(readCode(text), null));
    const codes = new Set(Array.from({ length: 500 }, () => randomCode()));
    assert.equal(codes.size, 500);
    assert.ok([...codes].every(text => /^[0-9A-HJKMNP-TV-Z]{8}$/.test(text)));
});

test('pozvánku appka nájde v odkaze, v správe aj v samotnom kóde', () => {
    const code = { party: 'K7QM29XT', secret: '4RZ8W0K1' };
    const server = 'https://zz-denik.havrani.workers.dev';
    const link = inviteLink(server, code);
    assert.equal(link, 'https://zz-denik.havrani.workers.dev/#pozvanka=K7QM-29XT-4RZ8-W0K1');
    [link, `Ahoj, přidej se k nám: ${link} Petr`, appLink('com.zz.denik2', server, code)].forEach(text => assert.deepEqual(readInvite(text), { ...code, server }, text));
    assert.deepEqual(readInvite('kód je K7QM-29XT-4RZ8-W0K1, díky'), { ...code, server: null });
    assert.deepEqual(readInvite('http://192.168.1.20:8787/#pozvanka=K7QM-29XT-4RZ8-W0K1').server, 'http://192.168.1.20:8787');
    ['', 'ahoj', 'https://example.com/', 'http://example.com/#pozvanka=K7QM-29XT-4RZ8-W0K1'].forEach(text => assert.equal(readInvite(text), null, text));
});

test('adresa servera: bez https len vlastná sieť', () => {
    assert.equal(readServer(' zz-denik.havrani.workers.dev/ '), 'https://zz-denik.havrani.workers.dev');
    assert.equal(readServer('http://localhost:8787/api'), 'http://localhost:8787');
    assert.equal(readServer('http://jana.localhost:5173/#x'), 'http://jana.localhost:5173');
    ['http://example.com', 'http://10.example.com', 'http://localhost.example.com', 'javascript:alert(1)', 'slovo', '', 'https://'].forEach(text => assert.equal(readServer(text), null, text));
});
